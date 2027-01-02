"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  PackageCheck,
  Plus,
  Printer,
  Box,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  Info,
  FileSpreadsheet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportPBKExcel } from "@/lib/utils/export-qc-excel";
import { getDocumentCompanyHeader } from "@/lib/utils/document-company-header";
import { resolveUserSignaturesByNames, lookupSignature } from "@/lib/utils/user-signature-resolver";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { errText, useReport } from "@/components/reports/report-ui";
import {
  qcApi,
  PackagingCheckItem,
  CreatePackagingCheckInput,
} from "@/lib/api/qc";
import { SupplierSelect, ProductSelect, ListSelect, EmployeeSelect, GoodsReceiptSelect } from "@/components/qc/master-pickers";
import { rawMaterialStockApi, LBMInboundContext } from "@/lib/api/raw-material-stock";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";

const MATERIAL_TYPES = [
  "Plastik PE",
  "Karung / Sak",
  "Kardus / Karton",
  "Jerigen",
  "Botol",
  "Pouch / Standing Pouch",
  "Pallet",
  "Label / Stiker",
  "Lakban",
] as const;

const selectCls =
  "w-full h-9 px-3 rounded-lg border border-border bg-white text-xs text-foreground focus:ring-1 focus:ring-primary";

const MONTH_NAMES_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function formatMonthYearID(monthStr?: string): { monthLabel: string; yearLabel: string } {
  if (!monthStr || !/^\d{4}-\d{2}/.test(monthStr)) {
    return { monthLabel: "", yearLabel: "" };
  }
  const [yr, mo] = monthStr.split("-");
  const idx = parseInt(mo, 10) - 1;
  return {
    monthLabel: MONTH_NAMES_ID[idx] || mo,
    yearLabel: yr,
  };
}

function formatDateID(dateStr?: string): string {
  if (!dateStr) return "";
  const iso = dateStr.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  }
  return dateStr;
}

function escHtml(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function PackagingQualityPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const searchParams = useSearchParams();
  const initialGrId = searchParams.get("goodsReceiptId") || "";

  const [reload, setReload] = React.useState(0);
  const [postingId, setPostingId] = React.useState<string | null>(null);
  const currentMonthStr = new Date().toISOString().slice(0, 7); // YYYY-MM
  const [filterMonth, setFilterMonth] = React.useState(currentMonthStr);
  const [searchKeyword, setSearchKeyword] = React.useState("");

  const { data: rawChecks, loading } = useReport(
    `qc-packaging|${reload}|${filterMonth}`,
    () =>
      qcApi
        .listPackagingChecks({
          month: filterMonth || undefined,
        })
        .then((r) => r.data || [])
  );
  const checks: PackagingCheckItem[] = React.useMemo(() => rawChecks ?? [], [rawChecks]);

  // Filtered in memory for search keyword
  const filteredChecks = React.useMemo(() => {
    if (!searchKeyword.trim()) return checks;
    const q = searchKeyword.toLowerCase();
    return checks.filter(
      (c) =>
        c.supplierName.toLowerCase().includes(q) ||
        c.itemName.toLowerCase().includes(q) ||
        c.materialType.toLowerCase().includes(q) ||
        (c.itemCode && c.itemCode.toLowerCase().includes(q)) ||
        (c.baseColor && c.baseColor.toLowerCase().includes(q)) ||
        (c.dimension && c.dimension.toLowerCase().includes(q)) ||
        (c.documentNo && c.documentNo.toLowerCase().includes(q))
    );
  }, [checks, searchKeyword]);

  // Statistics
  const totalChecks = checks.length;
  const passedChecks = checks.filter((c) => c.overallStatus === "passed").length;
  const partialChecks = checks.filter((c) => c.overallStatus === "partial").length;
  const failedChecks = checks.filter((c) => c.overallStatus === "failed").length;

  // Dialog State (Create / Edit)
  const [isOpen, setIsOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<PackagingCheckItem | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Detail View Modal
  const [viewItem, setViewItem] = React.useState<PackagingCheckItem | null>(null);
  const [showSignature, setShowSignature] = React.useState(true);

  // Form State
  const [formData, setFormData] = React.useState<CreatePackagingCheckInput>({
    fairtradeStatus: "NON FAIRTRADE",
    checkMonth: currentMonthStr,
    goodsReceiptId: initialGrId || undefined,
    checkDate: new Date().toISOString().slice(0, 10),
    supplierName: "",
    itemName: "",
    itemCode: "",
    materialType: "",
    baseColor: "",
    dimension: "",
    totalQty: 100,
    sampleQty: 5,
    passedQty: 100,
    passedCondition: "Bersih, utuh, tidak cacat",
    passedSpec: "Sesuai",
    failedQty: 0,
    failedCondition: "",
    qcName: "",
    qaName: "",
    notes: "",
  });

  const [lbmLines, setLbmLines] = React.useState<LBMInboundContext["lines"]>([]);
  const [lbmLineId, setLbmLineId] = React.useState("");
  const pickedGrId = React.useRef<string | undefined>(undefined);

  const resetLbmPick = () => {
    pickedGrId.current = undefined;
    setLbmLines([]);
    setLbmLineId("");
  };

  const applyLbmLine = (line: LBMInboundContext["lines"][number]) => {
    setLbmLineId(line.lineId);
    const qty = line.bagCount || line.weightNet || 0;
    setFormData((p) => ({
      ...p,
      itemName: line.productName || p.itemName,
      itemCode: line.productSku || line.lotNumber || p.itemCode,
      totalQty: qty > 0 ? qty : p.totalQty,
      passedQty: qty > 0 ? qty : p.passedQty,
    }));
  };

  const handlePickLbm = async (lbmNo: string, goodsReceiptId?: string) => {
    resetLbmPick();
    setFormError(null);
    pickedGrId.current = goodsReceiptId;
    setFormData((p) => ({ ...p, lbmNo, goodsReceiptId }));
    if (!goodsReceiptId) return;
    try {
      const ctx = (await rawMaterialStockApi.getLbmContext(goodsReceiptId)).data;
      if (!ctx || pickedGrId.current !== goodsReceiptId) return;
      setFormData((p) => ({
        ...p,
        supplierId: ctx.supplierId || undefined,
        supplierName: ctx.supplierName || p.supplierName,
      }));
      setLbmLines(ctx.lines || []);
      if (ctx.lines?.[0]) applyLbmLine(ctx.lines[0]);
    } catch (err: unknown) {
      setFormError(errText(err, "Data LBM/LBK tidak bisa diambil, isi manual."));
    }
  };

  const handleOpenCreate = () => {
    resetLbmPick();
    setEditTarget(null);
    setFormData({
      fairtradeStatus: "NON FAIRTRADE",
      checkMonth: filterMonth || currentMonthStr,
      goodsReceiptId: initialGrId || undefined,
      checkDate: new Date().toISOString().slice(0, 10),
      supplierName: "",
      itemName: "",
      itemCode: "",
      materialType: "",
      baseColor: "Bening / Putih",
      dimension: "25 kg (45x75 cm)",
      totalQty: 500,
      sampleQty: 10,
      passedQty: 500,
      passedCondition: "Bersih, utuh, tidak ada sobek / cacat",
      passedSpec: "Sesuai",
      failedQty: 0,
      failedCondition: "",
      qcName: "",
      qaName: "",
      notes: "",
    });
    setFormError(null);
    setIsOpen(true);
  };

  const handleOpenEdit = (item: PackagingCheckItem) => {
    resetLbmPick();
    setEditTarget(item);
    setFormData({
      fairtradeStatus: item.fairtradeStatus || "NON FAIRTRADE",
      checkMonth: item.checkMonth,
      goodsReceiptId: item.goodsReceiptId,
      checkDate: item.checkDate,
      supplierId: item.supplierId,
      supplierName: item.supplierName,
      itemName: item.itemName,
      itemCode: item.itemCode || "",
      materialType: item.materialType,
      baseColor: item.baseColor || "",
      dimension: item.dimension || "",
      totalQty: item.totalQty,
      sampleQty: item.sampleQty,
      passedQty: item.passedQty,
      passedCondition: item.passedCondition || "",
      passedSpec: item.passedSpec || "",
      failedQty: item.failedQty,
      failedCondition: item.failedCondition || "",
      qcName: item.qcName || "",
      qaName: item.qaName || "",
      notes: item.notes || "",
    });
    setFormError(null);
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.supplierName.trim()) {
      setFormError("Nama supplier wajib diisi");
      return;
    }
    if (!formData.itemName.trim()) {
      setFormError("Nama barang kemas wajib diisi");
      return;
    }
    if (!formData.materialType.trim()) {
      setFormError("Jenis bahan wajib diisi");
      return;
    }
    if (formData.totalQty <= 0) {
      setFormError("Jumlah kemasan harus lebih dari 0");
      return;
    }
    if (formData.sampleQty <= 0) {
      setFormError("Jumlah sampel harus lebih dari 0");
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      const payload: CreatePackagingCheckInput = {
        ...formData,
        materialType: formData.materialType.trim(),
        passedSpec: formData.passedSpec?.trim() || "",
      };
      if (editTarget) {
        await qcApi.updatePackagingCheck(editTarget.id, payload);
      } else {
        await qcApi.createPackagingCheck(payload);
      }
      setIsOpen(false);
      setReload((p) => p + 1);
    } catch (err: unknown) {
      setFormError(errText(err, "Gagal menyimpan data pemeriksaan kemasan"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Catatan PBK",
      message: "Hapus catatan pemeriksaan bahan kemas ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deletePackagingCheck(id);
      setReload((p) => p + 1);
    } catch (err: unknown) {
      await alert(errText(err, "Gagal menghapus data"));
    }
  };

  const handlePost = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postPackagingCheck(id);
      setReload((p) => p + 1);
    } catch (err: unknown) {
      await alert(errText(err, "Gagal memposting dokumen PBK"));
    } finally {
      setPostingId(null);
    }
  };

  // Export PDF sesuai format form-QC-003-PBK. 02 (Pemeriksaan Barang Kemas).docx (Revisi 03)
  const handleExportPdf = async (singleItem?: PackagingCheckItem) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      void alert("Gagal membuka jendela export PDF. Izinkan popup browser.");
      return;
    }
    const comp = await getDocumentCompanyHeader().catch(() => null);
    const certHtml = (comp?.certificationCodes || "")
      .split(/\r?\n|•|\//)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((c) => `<div>${escHtml(c)}</div>`)
      .join("");

    const itemsToPrint = singleItem ? [singleItem] : filteredChecks;
    const sample = itemsToPrint[0];
    const periodSource = filterMonth || sample?.checkMonth || currentMonthStr;
    const { monthLabel, yearLabel } = formatMonthYearID(periodSource);

    // Fairtrade status header: strikethrough the unselected side if all items share one status
    const distinctFt = Array.from(
      new Set(itemsToPrint.map((d) => (d.fairtradeStatus || "").trim().toUpperCase()).filter(Boolean))
    );
    const ft = distinctFt.length === 1 ? distinctFt[0] : "";
    const ftHeader =
      ft === "FAIRTRADE"
        ? `FAIRTRADE / <span style="text-decoration:line-through; color:#555;">NON FAIRTRADE</span>`
        : ft === "NON FAIRTRADE"
          ? `<span style="text-decoration:line-through; color:#555;">FAIRTRADE</span> / NON FAIRTRADE`
          : `FAIRTRADE / NON FAIRTRADE`;

    const minRows = Math.max(13, itemsToPrint.length);
    const rowsHtml = Array.from({ length: minRows }, (_, idx) => {
      const c = itemsToPrint[idx];
      if (!c) {
        return `<tr>${Array.from({ length: 17 }, () => `<td class="empty-cell">&nbsp;</td>`).join("")}</tr>`;
      }
      return `
        <tr>
          <td class="c">${idx + 1}</td>
          <td class="c">${escHtml(formatDateID(c.checkDate))}</td>
          <td class="l">${escHtml(c.supplierName)}</td>
          <td class="l">${escHtml(c.itemName)}</td>
          <td class="c mono">${escHtml(c.itemCode || "-")}</td>
          <td class="c">${escHtml(c.materialType)}</td>
          <td class="c">${escHtml(c.baseColor || "-")}</td>
          <td class="c">${escHtml(c.dimension || "-")}</td>
          <td class="c">${c.totalQty.toLocaleString("id-ID")}</td>
          <td class="c">${c.sampleQty.toLocaleString("id-ID")}</td>
          <td class="c">${c.passedQty.toLocaleString("id-ID")}</td>
          <td class="l">${escHtml(c.passedCondition || "-")}</td>
          <td class="c">${escHtml(c.passedSpec || "-")}</td>
          <td class="c">${c.failedQty > 0 ? c.failedQty.toLocaleString("id-ID") : "-"}</td>
          <td class="l">${escHtml(c.failedCondition || "-")}</td>
          <td class="c mono">${escHtml(c.lbmNo || "-")}</td>
          <td class="l">${escHtml(c.notes || "-")}</td>
        </tr>
      `;
    }).join("");

    const latestSig = [...itemsToPrint].reverse().find((x) => x.qcName || x.qaName) || sample;
    const sigMap = await resolveUserSignaturesByNames([latestSig?.qcName, latestSig?.qaName]);
    const qcSig = lookupSignature(sigMap, latestSig?.qcName);
    const qaSig = lookupSignature(sigMap, latestSig?.qaName);
    const qcDateStr = latestSig?.qcDate ? formatDateID(latestSig.qcDate) : "";
    const qaDateStr = latestSig?.qaDate ? formatDateID(latestSig.qaDate) : "";

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>QC-003-PBK - Pemeriksaan Kualitas Bahan Kemas (${escHtml(periodSource)})</title>
        <style>
          @page { size: A4 landscape; margin: 11mm 6mm 10mm 6mm; }
          * { box-sizing: border-box; }
          body {
            font-family: Calibri, Arial, Helvetica, sans-serif;
            font-size: 9pt;
            color: #000;
            margin: 0;
            padding: 0;
          }
          .no-print {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 8px 14px;
            background: #f8fafc;
            border-bottom: 1px solid #cbd5e1;
            margin-bottom: 10px;
            font-family: 'Segoe UI', Arial, sans-serif;
            font-size: 12px;
          }
          .no-print-actions { display: flex; gap: 8px; }
          .btn-pdf {
            background: #0f766e;
            color: #fff;
            border: none;
            padding: 6px 12px;
            border-radius: 5px;
            font-weight: 600;
            cursor: pointer;
          }
          .btn-close {
            background: #475569;
            color: #fff;
            border: none;
            padding: 6px 12px;
            border-radius: 5px;
            font-weight: 600;
            cursor: pointer;
          }
          @media print {
            .no-print { display: none !important; }
          }
          .doc-wrap {
            width: 100%;
          }
          .hdr-box-table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
          }
          .hdr-box-table td {
            padding: 2px 6px;
            font-size: 10.5pt;
            line-height: 1.2;
          }
          .hdr-left {
            border: 1px solid #000;
            text-align: left;
          }
          .hdr-mid {
            border-top: none;
            border-bottom: none;
            border-left: 1px solid #000;
            border-right: 1px solid #000;
          }
          .hdr-right {
            border: 1px solid #000;
            text-align: center;
          }
          .hdr-sub {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-top: 2px;
            font-size: 9.5pt;
            line-height: 1.2;
          }
          .hdr-ft {
            text-align: right;
            white-space: nowrap;
          }
          .doc-title {
            text-align: center;
            font-size: 14.5pt;
            line-height: 1.18;
            margin: 2px 0 6px 0;
          }
          .meta-row {
            margin: 0 0 6px 10px;
            font-size: 10.5pt;
          }
          table.pbk-grid {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
          }
          .pbk-grid th, .pbk-grid td {
            border: 1px solid #000;
            padding: 2px 3px;
            vertical-align: middle;
            word-wrap: break-word;
            overflow-wrap: break-word;
          }
          .pbk-grid th {
            font-size: 8pt;
            font-weight: bold;
            text-align: center;
            background: #fff;
            line-height: 1.15;
            height: 19px;
          }
          .pbk-grid td {
            font-size: 7.5pt;
            height: 22px;
            line-height: 1.18;
          }
          .pbk-grid td.empty-cell {
            height: 22px;
          }
          .pbk-grid td.c { text-align: center; }
          .pbk-grid td.l { text-align: left; }
          .pbk-grid td.mono { font-family: Consolas, monospace; font-size: 7pt; }
          .bottom-row {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-top: 6px;
            gap: 16px;
          }
          .notes-box {
            width: 53%;
            border: 1px solid #000;
            padding: 4px 8px;
            font-size: 7.5pt;
            line-height: 1.3;
            background: #fff;
          }
          .notes-list {
            margin: 1px 0 0 0;
            padding-left: 12px;
            list-style-type: none;
          }
          .notes-list li {
            text-indent: -8px;
          }
          table.sig-table {
            border-collapse: collapse;
            width: 225px;
            font-size: 7pt;
          }
          table.sig-table td {
            border: 1px solid #000;
            padding: 2px 5px;
          }
          .sig-space {
            height: 46px;
            vertical-align: top;
          }
          .sig-cell-inner {
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            height: 42px;
          }
          .sig-name {
            text-align: center;
            font-weight: bold;
            font-size: 7pt;
          }
          .sig-role {
            text-align: center;
          }
          .doc-rev {
            text-align: center;
            margin-top: 10px;
            font-size: 10pt;
          }
        </style>
      </head>
      <body>
        <div class="no-print">
          <div>
            <strong>Preview Export PDF — Form QC-003-PBK (Revisi 03)</strong>
            <span style="color:#475569; margin-left:8px;">Pilih tujuan <em>Save as PDF</em> pada dialog cetak browser.</span>
          </div>
          <div class="no-print-actions">
            <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;cursor:pointer;">
              <input type="checkbox" ${showSignature ? "checked" : ""} onchange="document.querySelectorAll('.sig-img-wrap').forEach(function(el){el.style.display=this.checked?'block':'none';}.bind(this))" />
              Tampilkan Tanda Tangan
            </label>
            <button class="btn-pdf" onclick="window.print()">Simpan PDF / Cetak</button>
            <button class="btn-close" onclick="window.close()">Tutup</button>
          </div>
        </div>

        <div class="doc-wrap">
          <table class="hdr-box-table">
            <colgroup>
              <col style="width: 28.14%;" />
              <col style="width: 59.60%;" />
              <col style="width: 12.26%;" />
            </colgroup>
            <tr>
              <td class="hdr-left">
                <div style="display: flex; align-items: center; gap: 8px;">
                  ${comp?.logoDataUrl ? `<img src="${comp.logoDataUrl}" alt="" style="max-height: 34px; max-width: 90px; object-fit: contain; flex-shrink: 0;" />` : ""}
                  <span>${escHtml(comp?.companyName || "")}</span>
                </div>
              </td>
              <td class="hdr-mid"></td>
              <td class="hdr-right">QC-003-PBK</td>
            </tr>
          </table>

          <div class="hdr-sub">
            <div>
              ${certHtml}
            </div>
            <div class="hdr-ft">${ftHeader}</div>
          </div>

          <div class="doc-title">
            Pemeriksaan Kualitas Bahan Kemas<br/>(PBK)
          </div>

          <div class="meta-row">
            <span>Bulan : <strong>${escHtml(monthLabel)}</strong></span>
            <span style="margin-left: 56px;">Tahun : <strong>${escHtml(yearLabel)}</strong></span>
          </div>

          <table class="pbk-grid">
            <colgroup>
              <col style="width: 2.39%;" />
              <col style="width: 6.95%;" />
              <col style="width: 9.89%;" />
              <col style="width: 12.64%;" />
              <col style="width: 7.78%;" />
              <col style="width: 5.20%;" />
              <col style="width: 5.20%;" />
              <col style="width: 8.74%;" />
              <col style="width: 6.59%;" />
              <col style="width: 6.04%;" />
              <col style="width: 5.20%;" />
              <col style="width: 5.79%;" />
              <col style="width: 5.20%;" />
              <col style="width: 5.24%;" />
              <col style="width: 7.15%;" />
            </colgroup>
            <thead>
              <tr>
                <th rowspan="2">No</th>
                <th rowspan="2">Tgl/Bln</th>
                <th rowspan="2">Supplier</th>
                <th rowspan="2">Nama Barang</th>
                <th rowspan="2">Kode Bahan Kemas</th>
                <th rowspan="2">Bahan</th>
                <th rowspan="2">Warna Dasar</th>
                <th rowspan="2">Dimensi</th>
                <th colspan="2">Jumlah</th>
                <th colspan="3">Lolos</th>
                <th colspan="2">Tidak Lolos</th>
                <th rowspan="2">No. LBM/LBK</th>
                <th rowspan="2">Keterangan</th>
              </tr>
              <tr>
                <th>Kemasan</th>
                <th>Sampel</th>
                <th>Jumlah</th>
                <th>Kondisi</th>
                <th>Spek</th>
                <th>Jumlah</th>
                <th>Kondisi</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>

          <div class="bottom-row">
            <div class="notes-box">
              <div>Keterangan :</div>
              <ul class="notes-list">
                <li>- Kondisi baik (plastic) : Bersih, utuh (tidak sobek/bolong/cacat/rusak)</li>
                <li>- Kondisi baik (kardus) : Bersih, tidak basah, utuh (tidak sobek, tidak mudah rusak)</li>
                <li>- Kondisi baik (jerigen) : Bersih, lubang jerigen tertutup, tidak ada kotoran didalamnya</li>
                <li>- Kondisi baik (pallet) : plastik (tidak berlubang, kering, tidak rapuh), kayu (tidak berlubang, tidak memiliki mata kayu, kering, tidak rapuh)</li>
              </ul>
            </div>

            <table class="sig-table">
              <colgroup>
                <col style="width: 47.2%;" />
                <col style="width: 52.8%;" />
              </colgroup>
              <tr>
                <td>Diketahui Oleh,</td>
                <td>Diverifikasi Oleh,</td>
              </tr>
              <tr>
                <td class="sig-space">
                  <div class="sig-cell-inner">
                    <div>Tgl. ${escHtml(qcDateStr)}</div>
                    ${qcSig ? `<div class="sig-img-wrap" style="text-align:center;line-height:0;${showSignature ? "" : "display:none;"}"><img src="${qcSig}" alt="" style="max-height:22px;max-width:95px;object-fit:contain;" /></div>` : ""}
                    <div class="sig-name">${escHtml(latestSig?.qcName || "")}</div>
                  </div>
                </td>
                <td class="sig-space">
                  <div class="sig-cell-inner">
                    <div>Tgl. ${escHtml(qaDateStr)}</div>
                    ${qaSig ? `<div class="sig-img-wrap" style="text-align:center;line-height:0;${showSignature ? "" : "display:none;"}"><img src="${qaSig}" alt="" style="max-height:22px;max-width:95px;object-fit:contain;" /></div>` : ""}
                    <div class="sig-name">${escHtml(latestSig?.qaName || "")}</div>
                  </div>
                </td>
              </tr>
              <tr>
                <td class="sig-role">QC</td>
                <td class="sig-role">QA</td>
              </tr>
            </table>
          </div>

          <div class="doc-rev">Revisi 03</div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() { window.print(); }, 250);
          };
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  const columns: Column<PackagingCheckItem>[] = [
    {
      key: "checkDate",
      header: "Tgl/Bln",
      render: (item: PackagingCheckItem) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-slate-900">{item.checkDate}</div>
          {item.documentNo && (
            <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border">
              {item.documentNo}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "supplierName",
      header: "Supplier",
      render: (item: PackagingCheckItem) => (
        <div className="space-y-0.5">
          <div className="font-medium text-slate-800">{item.supplierName}</div>
          {item.fairtradeStatus && (
            <div className="text-[10px] text-muted-foreground">{item.fairtradeStatus}</div>
          )}
        </div>
      ),
    },
    {
      key: "itemName",
      header: "Nama Kemas & Bahan",
      render: (item: PackagingCheckItem) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-slate-900">{item.itemName}</div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-200">
              {item.materialType}
            </span>
            {item.itemCode && <span className="font-mono">({item.itemCode})</span>}
          </div>
        </div>
      ),
    },
    {
      key: "dimension",
      header: "Dimensi / Warna Dasar",
      render: (item: PackagingCheckItem) => (
        <div className="text-xs text-slate-700 space-y-0.5">
          <div>{item.dimension || "-"}</div>
          <div className="text-[11px] text-muted-foreground">{item.baseColor || "-"}</div>
        </div>
      ),
    },
    {
      key: "totalQty",
      header: "Qty & Sampel",
      render: (item: PackagingCheckItem) => (
        <div className="text-right space-y-0.5">
          <div className="font-bold text-slate-900">{item.totalQty.toLocaleString("id-ID")} pcs</div>
          <div className="text-[10px] text-muted-foreground">Sampel: {item.sampleQty} pcs</div>
        </div>
      ),
    },
    {
      key: "overallStatus",
      header: "Hasil Uji",
      render: (item: PackagingCheckItem) => {
        let badgeCls = "bg-emerald-50 text-emerald-700 border-emerald-200";
        let label = "Lolos Penuh";
        if (item.overallStatus === "partial") {
          badgeCls = "bg-amber-50 text-amber-700 border-amber-200";
          label = "Lolos Sebagian";
        } else if (item.overallStatus === "failed") {
          badgeCls = "bg-rose-50 text-rose-700 border-rose-200";
          label = "Ditolak";
        }
        return (
          <div className="space-y-1">
            <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded border ${badgeCls}`}>
              {label}
            </span>
            <div className="text-[11px] flex items-center gap-2">
              <span className="text-emerald-700 font-semibold">✓ {item.passedQty}</span>
              {item.failedQty > 0 && <span className="text-rose-600 font-semibold">✗ {item.failedQty}</span>}
            </div>
            {item.passedSpec && (
              <div className="text-[10px] text-slate-600">Spek: {item.passedSpec}</div>
            )}
          </div>
        );
      },
    },
    {
      key: "qcName",
      header: "Petugas",
      render: (item: PackagingCheckItem) => (
        <div className="text-[11px] space-y-0.5">
          <div className="text-slate-700 font-medium">QC: {item.qcName || "-"}</div>
          <div className="text-muted-foreground">QA: {item.qaName || "-"}</div>
        </div>
      ),
    },
    {
      key: "docStatus",
      header: "Status Dok",
      render: (item: PackagingCheckItem) => (
        <DocumentLockBadge status={item.documentStatus} postedBy={item.postedBy} postedAt={item.postedAt} />
      ),
    },
    {
      key: "audit",
      header: "Audit Trail",
      render: (item: PackagingCheckItem) => (
        <AuditTrailCell
          createdAt={item.createdAt}
          createdBy={item.createdBy}
          updatedAt={item.updatedAt}
          updatedBy={item.updatedBy}
        />
      ),
    },
    {
      key: "actions",
      header: "Aksi",
      render: (item: PackagingCheckItem) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900"
            onClick={() => setViewItem(item)}
            title="Lihat Rincian"
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900"
            onClick={() => handleExportPdf(item)}
            title="Export PDF (QC-003-PBK)"
          >
            <Printer className="h-3.5 w-3.5" />
          </Button>
          <DocumentRowActions
            status={item.documentStatus}
            posting={postingId === item.id}
            onPost={() => handlePost(item.id)}
            onEdit={() => handleOpenEdit(item)}
            onDelete={() => handleDelete(item.id)}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <PageHeader
        title="Pemeriksaan Kualitas Bahan Kemas (PBK)"
        description="Form QC-003-PBK (Revisi 03) — Verifikasi fisik, warna dasar, dimensi, kondisi, dan kepatuhan spek bahan kemas yang masuk."
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs text-emerald-700 border-emerald-300"
            onClick={() => exportPBKExcel(checks)}
            disabled={loading}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export Excel (PBK)
          </Button>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 select-none print:hidden">
            <input
              type="checkbox"
              checked={showSignature}
              onChange={(e) => setShowSignature(e.target.checked)}
              className="rounded border-slate-300"
            />
            Tampilkan Tanda Tangan
          </label>
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs text-slate-700 border-slate-300"
            onClick={() => handleExportPdf()}
            disabled={loading}
          >
            <Printer className="h-3.5 w-3.5 text-slate-500" />
            Export PDF (QC-003-PBK)
          </Button>
          <Button variant="default" size="sm" className="h-8 gap-1.5 text-xs font-semibold" onClick={handleOpenCreate}>
            <Plus className="h-3.5 w-3.5" />
            Pemeriksaan Kemas Baru
          </Button>
        </div>
      </PageHeader>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="shadow-none border border-slate-200">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Item Diperiksa</p>
              <h3 className="text-xl font-bold text-slate-900 mt-1">{totalChecks}</h3>
            </div>
            <div className="h-9 w-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
              <Box className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none border border-emerald-200 bg-emerald-50/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-emerald-800 font-medium">Lolos Penuh (100% OK)</p>
              <h3 className="text-xl font-bold text-emerald-700 mt-1">{passedChecks}</h3>
            </div>
            <div className="h-9 w-9 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none border border-amber-200 bg-amber-50/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-amber-800 font-medium">Lolos Sebagian (Catatan)</p>
              <h3 className="text-xl font-bold text-amber-700 mt-1">{partialChecks}</h3>
            </div>
            <div className="h-9 w-9 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none border border-rose-200 bg-rose-50/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-rose-800 font-medium">Ditolak / Rusak (Reject)</p>
              <h3 className="text-xl font-bold text-rose-700 mt-1">{failedChecks}</h3>
            </div>
            <div className="h-9 w-9 rounded-lg bg-rose-100 flex items-center justify-center text-rose-700">
              <XCircle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dokumen Acuan Card */}
      <div className="p-3.5 rounded-lg border border-indigo-100 bg-gradient-to-r from-indigo-50/60 to-sky-50/40 text-xs text-slate-800 space-y-1.5">
        <div className="flex items-center gap-1.5 font-bold text-indigo-900">
          <Info className="h-4 w-4 text-indigo-600" />
          <span>Panduan Standar Kondisi Baik (QC-003-PBK Revisi 03):</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 pt-1 text-[11px]">
          <div className="bg-white/80 p-2 rounded border border-indigo-100">
            <strong>Plastic:</strong> Bersih, utuh (tidak sobek/bolong/cacat/rusak).
          </div>
          <div className="bg-white/80 p-2 rounded border border-indigo-100">
            <strong>Kardus:</strong> Bersih, tidak basah, utuh (tidak sobek, tidak mudah rusak).
          </div>
          <div className="bg-white/80 p-2 rounded border border-indigo-100">
            <strong>Jerigen:</strong> Bersih, lubang jerigen tertutup, tidak ada kotoran didalamnya.
          </div>
          <div className="bg-white/80 p-2 rounded border border-indigo-100">
            <strong>Pallet:</strong> Plastik (tidak berlubang, kering, tidak rapuh), Kayu (tidak berlubang, tidak memiliki mata kayu, kering, tidak rapuh).
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-lg border border-slate-200">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground whitespace-nowrap">Bulan:</span>
            <Input
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="h-8 w-36 text-xs"
            />
          </div>

          {(filterMonth || searchKeyword) && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-muted-foreground"
              onClick={() => {
                setFilterMonth("");
                setSearchKeyword("");
              }}
            >
              Reset Filter
            </Button>
          )}
        </div>

        <div className="w-full sm:w-72">
          <Input
            placeholder="Cari supplier / nama barang / jenis bahan..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            className="h-8 text-xs"
          />
        </div>
      </div>

      {/* Main Table */}
      <DataTable
        columns={columns}
        data={filteredChecks}
        isLoading={loading}
      />

      {/* Dialog: Create / Edit Check */}
      <GlobalModal
        open={isOpen}
        onOpenChange={setIsOpen}
        size="2xl"
        title={<span className="text-base font-bold text-slate-900 flex items-center gap-2"><PackageCheck className="h-5 w-5 text-indigo-600" />
              {editTarget ? "Edit Pemeriksaan Bahan Kemas" : "Catat Pemeriksaan Bahan Kemas (PBK)"}</span>}
      >

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3 space-y-1.5">
              <label className="text-xs font-semibold text-sky-900 block">No. LBM / LBK (Ref Gudang — Opsional)</label>
              <GoodsReceiptSelect
                receiptType="all"
                value={formData.lbmNo || ""}
                onChange={handlePickLbm}
                placeholder="-- Pilih No. LBM / LBK untuk isi otomatis --"
              />
              {lbmLines.length > 1 && (
                <select
                  aria-label="Barang di LBM/LBK"
                  className={`${selectCls} mt-1`}
                  value={lbmLineId}
                  onChange={(e) => {
                    const line = lbmLines.find((l) => l.lineId === e.target.value);
                    if (line) applyLbmLine(line);
                  }}
                >
                  {lbmLines.map((l) => (
                    <option key={l.lineId} value={l.lineId}>
                      {`${l.productName} · ${l.productSku || l.lotNumber}`}
                    </option>
                  ))}
                </select>
              )}
              <p className="text-[10px] text-sky-800">Otomatis mengisi supplier, nama/kode barang, dan jumlah.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Bulan Form (YYYY-MM) *</label>
                <Input
                  type="month"
                  value={formData.checkMonth}
                  onChange={(e) => setFormData((p) => ({ ...p, checkMonth: e.target.value }))}
                  required
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Tanggal Pemeriksaan *</label>
                <Input
                  type="date"
                  value={formData.checkDate}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      checkDate: e.target.value,
                      checkMonth: e.target.value ? e.target.value.slice(0, 7) : p.checkMonth,
                    }))
                  }
                  required
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Status Fairtrade</label>
                <select
                  className={selectCls}
                  value={formData.fairtradeStatus || "NON FAIRTRADE"}
                  onChange={(e) => setFormData((p) => ({ ...p, fairtradeStatus: e.target.value }))}
                >
                  <option value="NON FAIRTRADE">NON FAIRTRADE</option>
                  <option value="FAIRTRADE">FAIRTRADE</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Nama Supplier *</label>
                <SupplierSelect
                  vendorType="PCK"
                  value={formData.supplierName}
                  onChange={(name) => setFormData((p) => ({ ...p, supplierName: name }))}
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Nama Barang *</label>
                <ProductSelect
                  value={formData.itemName}
                  onChange={(name, prod) => {
                    const hasDim = prod && (prod.dimensionLength || prod.dimensionWidth || prod.dimensionHeight);
                    const autoDim = hasDim
                      ? `${prod.dimensionLength || 0} x ${prod.dimensionWidth || 0} x ${prod.dimensionHeight || 0} cm`
                      : "";
                    setFormData((p) => ({
                      ...p,
                      itemName: name,
                      itemCode: prod?.sku || p.itemCode,
                      materialType: prod ? prod.packagingType || p.materialType : p.materialType,
                      dimension: autoDim || p.dimension,
                    }));
                  }}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Kode Bahan Kemas</label>
                <Input
                  value={formData.itemCode || ""}
                  onChange={(e) => setFormData((f) => ({ ...f, itemCode: e.target.value }))}
                  placeholder="Otomatis dari produk"
                  className="h-9 text-xs font-mono bg-slate-50"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Jenis Bahan *</label>
                <ListSelect
                  values={MATERIAL_TYPES}
                  value={formData.materialType}
                  onChange={(v) => setFormData((p) => ({ ...p, materialType: v }))}
                  placeholder="-- Pilih Jenis Bahan --"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Warna Dasar</label>
                <Input
                  placeholder="Cth: Putih / Bening / Coklat"
                  value={formData.baseColor || ""}
                  onChange={(e) => setFormData((p) => ({ ...p, baseColor: e.target.value }))}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Dimensi</label>
                <Input
                  placeholder="Cth: 45 x 75 cm / 120 x 100 cm"
                  value={formData.dimension || ""}
                  onChange={(e) => setFormData((p) => ({ ...p, dimension: e.target.value }))}
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Jumlah Kemasan (pcs) *</label>
                <Input
                  type="number"
                  min="1"
                  value={formData.totalQty}
                  onChange={(e) => {
                    const total = Number(e.target.value);
                    setFormData((p) => ({
                      ...p,
                      totalQty: total,
                      passedQty: Math.max(0, total - (p.failedQty || 0)),
                    }));
                  }}
                  required
                  className="h-9 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Jumlah Sampel *</label>
                <Input
                  type="number"
                  min="1"
                  value={formData.sampleQty}
                  onChange={(e) => setFormData((p) => ({ ...p, sampleQty: Number(e.target.value) }))}
                  required
                  className="h-9 text-xs font-semibold"
                />
              </div>
            </div>

            {/* Hasil Pengujian Box */}
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/50 space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center justify-between">
                <span>Hasil Pengujian Mutu</span>
                <span className="text-[11px] font-normal lowercase text-muted-foreground">
                  Status otomatis dihitung:{" "}
                  {formData.failedQty === 0 ? (
                    <strong className="text-emerald-700">Lolos Penuh</strong>
                  ) : formData.passedQty === 0 ? (
                    <strong className="text-rose-600">Ditolak</strong>
                  ) : (
                    <strong className="text-amber-700">Lolos Sebagian</strong>
                  )}
                </span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-2.5 bg-emerald-50/50 border border-emerald-200 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-emerald-800">Jumlah Lolos (pcs)</label>
                    <Input
                      type="number"
                      min="0"
                      value={formData.passedQty}
                      onChange={(e) => setFormData((p) => ({ ...p, passedQty: Number(e.target.value) }))}
                      className="h-8 w-24 text-right text-xs font-bold text-emerald-700 bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-emerald-900 block mb-0.5">Kondisi (Lolos)</label>
                    <Input
                      placeholder="Cth: Bersih, utuh"
                      value={formData.passedCondition || ""}
                      onChange={(e) => setFormData((p) => ({ ...p, passedCondition: e.target.value }))}
                      className="h-7 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-emerald-900 block mb-0.5">Spek (Lolos)</label>
                    <Input
                      placeholder="Cth: Sesuai / 45x75 cm"
                      value={formData.passedSpec || ""}
                      onChange={(e) => setFormData((p) => ({ ...p, passedSpec: e.target.value }))}
                      className="h-7 text-xs bg-white"
                    />
                  </div>
                </div>

                <div className="p-2.5 bg-rose-50/50 border border-rose-200 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-rose-800">Jumlah Tidak Lolos (pcs)</label>
                    <Input
                      type="number"
                      min="0"
                      value={formData.failedQty}
                      onChange={(e) => {
                        const failed = Number(e.target.value);
                        setFormData((p) => ({
                          ...p,
                          failedQty: failed,
                          passedQty: Math.max(0, p.totalQty - failed),
                        }));
                      }}
                      className="h-8 w-24 text-right text-xs font-bold text-rose-700 bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-rose-900 block mb-0.5">Kondisi (Tidak Lolos)</label>
                    <Input
                      placeholder="Cth: Sobek, basah, berdebu tebal"
                      value={formData.failedCondition || ""}
                      onChange={(e) => setFormData((p) => ({ ...p, failedCondition: e.target.value }))}
                      className="h-7 text-xs bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Verifikator */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Diketahui Oleh (QC)</label>
                <EmployeeSelect value={formData.qcName || ""} onChange={(v) => setFormData((f) => ({ ...f, qcName: v }))} />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Diverifikasi Oleh (QA)</label>
                <EmployeeSelect value={formData.qaName || ""} onChange={(v) => setFormData((f) => ({ ...f, qaName: v }))} />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 mb-1 block">Catatan Tambahan</label>
              <Input
                placeholder="Catatan penanganan material kemasan..."
                value={formData.notes || ""}
                onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))}
                className="h-9 text-xs"
              />
            </div>

            {editTarget && (
              <AuditTrailPanel
                createdAt={editTarget.createdAt}
                createdBy={editTarget.createdBy}
                updatedAt={editTarget.updatedAt}
                updatedBy={editTarget.updatedBy}
                documentStatus={editTarget.documentStatus}
                postedAt={editTarget.postedAt}
                postedBy={editTarget.postedBy}
                isOverrideMode={isDocumentFinal(editTarget.documentStatus)}
              />
            )}

            <GlobalModalFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsOpen(false)} disabled={isSubmitting}>
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={isSubmitting} className="font-semibold">
                {isSubmitting ? "Menyimpan..." : editTarget ? "Perbarui Catatan" : "Simpan Draft PBK"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      {/* Modal: View Detail */}
      {viewItem && (
        <GlobalModal
          open={!!viewItem}
          onOpenChange={(open) => !open && setViewItem(null)}
          size="lg"
          bodyClassName="space-y-4"
          title={<span className="text-sm font-bold text-slate-900 flex items-center justify-between"><span>Rincian Form QC-003-PBK (Revisi 03)</span>
                <span className="font-mono text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded border">
                  {viewItem.itemCode || viewItem.documentNo || "PBK"}
                </span></span>}
        >

            <div className="space-y-3 py-2 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded border border-slate-200">
                <div>
                  <span className="text-muted-foreground block text-[10px]">Tanggal:</span>
                  <span className="font-semibold text-slate-800">{viewItem.checkDate}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px]">Periode Form:</span>
                  <span className="font-semibold text-slate-800">{viewItem.checkMonth}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px]">Supplier:</span>
                  <span className="font-semibold text-slate-800">{viewItem.supplierName}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px]">Status Fairtrade:</span>
                  <span className="font-semibold text-slate-800">{viewItem.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE"}</span>
                </div>
              </div>

              <div className="border border-slate-200 rounded p-2.5 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Nama Barang:</span>
                  <span className="font-bold text-slate-900">{viewItem.itemName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Kode Bahan Kemas:</span>
                  <span className="font-mono">{viewItem.itemCode || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Jenis Bahan:</span>
                  <span className="font-semibold text-indigo-700">{viewItem.materialType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Warna Dasar:</span>
                  <span>{viewItem.baseColor || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Dimensi:</span>
                  <span>{viewItem.dimension || "-"}</span>
                </div>
                <div className="flex justify-between pt-1 border-t">
                  <span className="text-muted-foreground">Jumlah Kemasan:</span>
                  <span className="font-bold">{viewItem.totalQty.toLocaleString("id-ID")} pcs</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Jumlah Sampel:</span>
                  <span>{viewItem.sampleQty.toLocaleString("id-ID")} pcs</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="bg-emerald-50 border border-emerald-200 p-2.5 rounded space-y-1">
                  <span className="text-[10px] font-bold text-emerald-800 uppercase block">Lolos</span>
                  <div className="text-base font-bold text-emerald-700">{viewItem.passedQty.toLocaleString("id-ID")} pcs</div>
                  <div className="text-[11px] text-emerald-900">Kondisi: {viewItem.passedCondition || "-"}</div>
                  <div className="text-[11px] text-emerald-900">Spek: {viewItem.passedSpec || "-"}</div>
                </div>

                <div className="bg-rose-50 border border-rose-200 p-2.5 rounded space-y-1">
                  <span className="text-[10px] font-bold text-rose-800 uppercase block">Tidak Lolos</span>
                  <div className="text-base font-bold text-rose-700">{viewItem.failedQty.toLocaleString("id-ID")} pcs</div>
                  <div className="text-[11px] text-rose-900">Kondisi: {viewItem.failedCondition || "-"}</div>
                </div>
              </div>

              <div className="border-t pt-2 flex justify-between text-muted-foreground text-[11px]">
                <div>QC: {viewItem.qcName || "-"}</div>
                <div>QA: {viewItem.qaName || "-"}</div>
              </div>

              <AuditTrailPanel
                createdAt={viewItem.createdAt}
                createdBy={viewItem.createdBy}
                updatedAt={viewItem.updatedAt}
                updatedBy={viewItem.updatedBy}
                documentStatus={viewItem.documentStatus}
                postedAt={viewItem.postedAt}
                postedBy={viewItem.postedBy}
              />
            </div>

            <GlobalModalFooter>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 select-none mr-auto print:hidden">
                <input
                  type="checkbox"
                  checked={showSignature}
                  onChange={(e) => setShowSignature(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Tampilkan Tanda Tangan
              </label>
              <Button variant="outline" size="sm" onClick={() => handleExportPdf(viewItem)} className="gap-1.5">
                <Printer className="h-3.5 w-3.5" />
                Export PDF
              </Button>
              <Button variant="outline" size="sm" onClick={() => setViewItem(null)}>
                Tutup
              </Button>
            </GlobalModalFooter>
          </GlobalModal>
      )}
    </div>
  );
}
