"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  Truck,
  Plus,
  Printer,
  Calendar,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Trash2,
  Edit2,
  Eye,
  ShieldCheck,
  ShieldAlert,
  Info,
  User,
  Car,
  Search,
  FileSpreadsheet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportCASExcel } from "@/lib/utils/export-qc-excel";
import { getDocumentCompanyHeader } from "@/lib/utils/document-company-header";
import { resolveUserSignaturesByNames, lookupSignature } from "@/lib/utils/user-signature-resolver";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { errText, useReport } from "@/components/reports/report-ui";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { SupplierSelect, EmployeeSelect, ListSelect, GoodsReceiptSelect } from "@/components/qc/master-pickers";
import { rawMaterialStockApi } from "@/lib/api/raw-material-stock";
import { CitySelect } from "@/components/shared/city-select";
import {
  qcApi,
  ArmadaCheckItem,
  CreateArmadaCheckInput,
  UpdateArmadaCheckInput,
} from "@/lib/api/qc";

const selectCls =
  "w-full h-9 px-3 rounded-lg border border-border bg-white text-xs text-foreground focus:ring-1 focus:ring-primary";

const RELIGIONS = ["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu"] as const;
const isDateValue = (v?: string) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v);

const CAS_ROWS = [
  { key: "cabin", label: "Ruang Kemudi", def: "Bebas dari bahan kimia / komoditas asing" },
  { key: "undercarriage", label: "Bagian Bawah Kendaraan", def: "Bebas dari tetesan oli / kontaminan" },
  { key: "cargoArea", label: "Bagian Dalam Kendaraan (Bak / Box)", def: "Hanya berisi muatan yang tertulis di surat jalan" },
  { key: "floor", label: "Lantai Kendaraan", def: "Bebas tumpahan cairan / sisa kotoran padat" },
  { key: "wallRight", label: "Dinding Kanan", def: "Bebas debu tebal / serangga / kontaminasi" },
  { key: "wallLeft", label: "Dinding Kiri", def: "Kering dan layak angkut pangan" },
  { key: "ceiling", label: "Atap (Plafon)", def: "Rapat, tidak bocor, tidak ada kotoran" },
  { key: "door", label: "Pintu Kendaraan", def: "Dapat menutup rapat dan tersegel" },
] as const;

type RowRemarks = Record<string, string>;

const defaultRemarks = (): RowRemarks =>
  Object.fromEntries(CAS_ROWS.map((r) => [r.key, r.def]));

// Parse stored JSON; fall back to default text for records saved before remarks existed.
const parseRemarks = (raw?: string): RowRemarks => {
  const base = defaultRemarks();
  if (!raw) return base;
  try {
    return { ...base, ...(JSON.parse(raw) as RowRemarks) };
  } catch {
    return base;
  }
};

const escHtml = (v: unknown) =>
  String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export default function SupplierArmadaPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const searchParams = useSearchParams();
  const initialLbmNo = searchParams.get("lbmNo") || "";
  const initialGrId = searchParams.get("goodsReceiptId") || "";

  const [reload, setReload] = React.useState(0);
  const [postingId, setPostingId] = React.useState<string | null>(null);
  const [filterDate, setFilterDate] = React.useState("");
  const [filterLbm, setFilterLbm] = React.useState(initialLbmNo);
  const [searchKeyword, setSearchKeyword] = React.useState("");

  const { data: rawChecks, loading, error } = useReport(
    `qc-armada|${reload}|${filterDate}|${filterLbm}`,
    () =>
      qcApi
        .listArmadaChecks({
          date: filterDate || undefined,
          lbmNo: filterLbm || undefined,
        })
        .then((r) => r.data || [])
  );
  const checks: ArmadaCheckItem[] = rawChecks ?? [];

  // Filter in memory for search
  const filteredChecks = React.useMemo(() => {
    if (!searchKeyword.trim()) return checks;
    const q = searchKeyword.toLowerCase();
    return checks.filter(
      (c) =>
        c.driverName.toLowerCase().includes(q) ||
        (c.licensePlate && c.licensePlate.toLowerCase().includes(q)) ||
        (c.companyOrigin && c.companyOrigin.toLowerCase().includes(q)) ||
        (c.cargoDesc && c.cargoDesc.toLowerCase().includes(q)) ||
        (c.lbmNo && c.lbmNo.toLowerCase().includes(q))
    );
  }, [checks, searchKeyword]);

  // Statistics
  const totalArmada = checks.length;
  const clearedArmada = checks.filter((c) => c.overallStatus === "cleared").length;
  const flaggedArmada = checks.filter((c) => c.overallStatus === "flagged").length;
  const rejectedArmada = checks.filter((c) => c.overallStatus === "rejected").length;

  // Dialog State (Create / Edit)
  const [showSignature, setShowSignature] = React.useState(true);
  const [isOpen, setIsOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<ArmadaCheckItem | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Detail View Modal
  const [viewItem, setViewItem] = React.useState<ArmadaCheckItem | null>(null);

  const [remarks, setRemarks] = React.useState<RowRemarks>(defaultRemarks());

  // Form State
  const [formData, setFormData] = React.useState<CreateArmadaCheckInput>({
    goodsReceiptId: initialGrId || undefined,
    lbmNo: initialLbmNo,
    checkDate: new Date().toISOString().slice(0, 10),
    driverName: "",
    idType: "KTP",
    idNumber: "",
    birthPlace: "",
    birthDate: "",
    gender: "Laki-laki",
    address: "",
    religion: "Islam",
    maritalStatus: "Menikah",
    idExpiry: "Seumur Hidup",
    companyOrigin: "",
    cargoDesc: "Bahan Baku Gula Kelapa",
    licensePlate: "",
    vehicleType: "Truk Engkel",
    cabinSafe: true,
    undercarriageSafe: true,
    cargoAreaSafe: true,
    floorClean: true,
    wallRightClean: true,
    wallLeftClean: true,
    ceilingClean: true,
    doorClean: true,
    qcName: "",
    qaName: "",
    notes: "",
  });

  const pickedGrId = React.useRef<string | undefined>(undefined);
  const handlePickLbm = async (lbmNo: string, goodsReceiptId?: string) => {
    pickedGrId.current = goodsReceiptId;
    setFormError(null);
    setFormData((p) => ({ ...p, lbmNo, goodsReceiptId }));
    if (!goodsReceiptId) return;
    try {
      const ctx = (await rawMaterialStockApi.getLbmContext(goodsReceiptId)).data;
      if (!ctx || pickedGrId.current !== goodsReceiptId) return;
      const cargoNames = (ctx.lines || []).map((l) => l.productName).filter(Boolean).join(", ");
      setFormData((p) => ({
        ...p,
        companyOrigin: ctx.supplierName || p.companyOrigin,
        cargoDesc: cargoNames || p.cargoDesc,
      }));
    } catch (err: unknown) {
      setFormError(errText(err, "Data LBM/LBK tidak bisa diambil, isi manual."));
    }
  };

  const handleOpenCreate = () => {
    pickedGrId.current = undefined;
    setEditTarget(null);
    setFormData({
      goodsReceiptId: initialGrId || undefined,
      lbmNo: filterLbm || "",
      checkDate: new Date().toISOString().slice(0, 10),
      driverName: "",
      idType: "KTP",
      idNumber: "",
      birthPlace: "",
      birthDate: "",
      gender: "Laki-laki",
      address: "",
      religion: "Islam",
      maritalStatus: "Menikah",
      idExpiry: "Seumur Hidup",
      companyOrigin: "",
      cargoDesc: "Bahan Baku Gula Kelapa",
      licensePlate: "",
      vehicleType: "Truk Engkel",
      cabinSafe: true,
      undercarriageSafe: true,
      cargoAreaSafe: true,
      floorClean: true,
      wallRightClean: true,
      wallLeftClean: true,
      ceilingClean: true,
      doorClean: true,
      qcName: "",
      qaName: "",
      notes: "",
    });
    setRemarks(defaultRemarks());
    setFormError(null);
    setIsOpen(true);
  };

  const handleOpenEdit = (item: ArmadaCheckItem) => {
    setEditTarget(item);
    setFormData({
      goodsReceiptId: item.goodsReceiptId,
      lbmNo: item.lbmNo || "",
      checkDate: item.checkDate,
      driverName: item.driverName,
      idType: item.idType || "KTP",
      idNumber: item.idNumber || "",
      birthPlace: item.birthPlace || "",
      birthDate: item.birthDate || "",
      gender: item.gender || "Laki-laki",
      address: item.address || "",
      religion: item.religion || "Islam",
      maritalStatus: item.maritalStatus || "Menikah",
      idExpiry: item.idExpiry || "",
      companyOrigin: item.companyOrigin || "",
      cargoDesc: item.cargoDesc || "",
      licensePlate: item.licensePlate || "",
      vehicleType: item.vehicleType || "Truk",
      cabinSafe: item.cabinSafe,
      undercarriageSafe: item.undercarriageSafe,
      cargoAreaSafe: item.cargoAreaSafe,
      floorClean: item.floorClean,
      wallRightClean: item.wallRightClean,
      wallLeftClean: item.wallLeftClean,
      ceilingClean: item.ceilingClean,
      doorClean: item.doorClean,
      qcName: item.qcName || "",
      qaName: item.qaName || "",
      notes: item.notes || "",
    });
    setRemarks(parseRemarks(item.rowRemarks));
    setFormError(null);
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.driverName.trim()) {
      setFormError("Nama pengemudi wajib diisi");
      return;
    }
    if (!formData.licensePlate?.trim()) {
      setFormError("Nomor polisi kendaraan wajib diisi");
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      const payload = { ...formData, rowRemarks: JSON.stringify(remarks) };
      if (editTarget) {
        await qcApi.updateArmadaCheck(editTarget.id, payload);
      } else {
        await qcApi.createArmadaCheck(payload);
      }
      setIsOpen(false);
      setReload((p) => p + 1);
    } catch (err: unknown) {
      setFormError(errText(err, "Gagal menyimpan checklist armada supplier"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Checklist Armada",
      message: "Hapus catatan checklist armada ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteArmadaCheck(id);
      setReload((p) => p + 1);
    } catch (err: unknown) {
      await alert(errText(err, "Gagal menghapus data"));
    }
  };

  const handlePost = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postArmadaCheck(id);
      setReload((p) => p + 1);
    } catch (err: unknown) {
      await alert(errText(err, "Gagal memposting dokumen CAS"));
    } finally {
      setPostingId(null);
    }
  };

  // Cetak Dokumen Resmi QC-007-CAS Rev 02 Per-Armada
  const handlePrintSingleCheck = async (item: ArmadaCheckItem) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      void alert("Gagal membuka jendela cetak. Izinkan popup browser.");
      return;
    }
    const comp = await getDocumentCompanyHeader().catch(() => null);
    const sigMap = showSignature
      ? await resolveUserSignaturesByNames([item.qcName, item.qaName])
      : new Map<string, string>();
    const qcSig = showSignature ? lookupSignature(sigMap, item.qcName) : null;
    const qaSig = showSignature ? lookupSignature(sigMap, item.qaName) : null;
    const certHtml = (comp?.certificationCodes || "")
      .split(/\r?\n|•|\//)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((c) => `<div>${escHtml(c)}</div>`)
      .join("");

    const rm = parseRemarks(item.rowRemarks);
    const safeCell = (ok: boolean) => ({
      cls: ok ? "check-ok" : "check-bad",
      txt: ok ? "✓ Aman" : "✗ Ada Barang Mencurigakan",
    });
    const cleanCell = (ok: boolean) => ({
      cls: ok ? "check-ok" : "check-bad",
      txt: ok ? "✓ Bersih" : "✗ Kotor",
    });
    const row = (no: number, key: string, cell: { cls: string; txt: string }) => {
      const meta = CAS_ROWS.find((r) => r.key === key)!;
      return `
            <tr>
              <td style="text-align: center;">${no}</td>
              <td>${meta.label}</td>
              <td style="text-align: center;" class="${cell.cls}">${cell.txt}</td>
              <td>${escHtml(rm[key])}</td>
            </tr>`;
    };

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>QC-007-CAS - Checklist Armada Supplier</title>
        <style>
          @page { size: portrait; margin: 15mm 15mm 18mm; }
          body { font-family: Arial, Helvetica, sans-serif; font-size: 9pt; color: #000; margin: 0; line-height: 1.4; }
          .top-row { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 4px; font-size: 8pt; line-height: 1.35; }
          .title { text-align: center; font-size: 11pt; font-weight: bold; margin: 8px 0 12px; line-height: 1.25; }
          .section-title { font-weight: bold; font-size: 9.5pt; background: #f1f5f9; padding: 4px 8px; border-left: 3px solid #000; margin: 12px 0 6px; }
          table.data-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
          table.data-table td { padding: 3px 6px; vertical-align: top; }
          .label { width: 28%; color: #333; font-weight: 500; }
          .val { width: 72%; font-weight: 600; }
          table.grid-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
          table.grid-table th, table.grid-table td { border: 1px solid #000; padding: 5px 8px; font-size: 8.5pt; }
          table.grid-table th { background: #fff; text-align: center; }
          .check-ok { color: #15803d; font-weight: bold; }
          .check-bad { color: #b91c1c; font-weight: bold; }
          .check-na { color: #475569; font-weight: bold; }
          .catatan-box { font-size: 8pt; border: 1px solid #777; padding: 8px; margin-top: 15px; }
          .signatures { display: flex; justify-content: space-around; margin-top: 30px; }
          .sig-box { width: 180px; text-align: center; }
          .sig-line { height: 55px; display: flex; align-items: flex-end; justify-content: center; border-bottom: 1px solid #000; padding-bottom: 2px; }
          .rev { position: fixed; left: 0; right: 0; bottom: 0; text-align: center; font-size: 7.5pt; }
        </style>
      </head>
      <body>
        <div class="top-row">
          <div style="display: flex; align-items: center; gap: 10px;">
            ${comp?.logoDataUrl ? `<img src="${comp.logoDataUrl}" alt="" style="max-height: 38px; max-width: 100px; object-fit: contain; flex-shrink: 0;" />` : ""}
            <div>
              ${comp?.companyName ? `<div style="font-weight: bold;">${escHtml(comp.companyName)}</div>` : ""}
              ${certHtml}
            </div>
          </div>
          <div style="text-align: right; font-weight: bold;">
            <div>${escHtml(item.documentCode || "QC-007-CAS")}</div>
          </div>
        </div>

        <div class="title">Checklist Armada Supplier<br/>(CAS)</div>

        <div class="section-title">1. IDENTITAS PENGEMUDI</div>
        <table class="data-table">
          <tr><td class="label">${escHtml(item.idType || "KTP/SIM")}</td><td class="val">: ${escHtml(item.idType || "KTP/SIM")}</td></tr>
          <tr><td class="label">No. Identitas</td><td class="val">: ${escHtml(item.idNumber || "-")}</td></tr>
          <tr><td class="label">Nama Lengkap</td><td class="val">: ${escHtml(item.driverName)}</td></tr>
          <tr><td class="label">TTL</td><td class="val">: ${escHtml(item.birthPlace || "-")}, ${escHtml(item.birthDate || "-")}</td></tr>
          <tr><td class="label">Jenis Kelamin</td><td class="val">: ${escHtml(item.gender || "-")}</td></tr>
          <tr><td class="label">Alamat</td><td class="val">: ${escHtml(item.address || "-")}</td></tr>
          <tr><td class="label">Agama</td><td class="val">: ${escHtml(item.religion || "-")}</td></tr>
          <tr><td class="label">Status</td><td class="val">: ${escHtml(item.maritalStatus || "-")}</td></tr>
          <tr><td class="label">Masa Berlaku</td><td class="val">: ${escHtml(item.idExpiry || "-")}</td></tr>
        </table>

        <div class="section-title">2. IDENTITAS KENDARAAN</div>
        <table class="data-table">
          <tr><td class="label">Asal Perusahaan</td><td class="val">: ${escHtml(item.companyOrigin || "-")}</td></tr>
          <tr><td class="label">Barang yang dibawa</td><td class="val">: ${escHtml(item.cargoDesc || "-")} ${item.lbmNo ? `(Ref LBM: ${escHtml(item.lbmNo)})` : ""}</td></tr>
          <tr><td class="label">Nomor Polisi Kendaraan</td><td class="val">: ${escHtml(item.licensePlate || "-")}</td></tr>
          <tr><td class="label">Jenis Armada</td><td class="val">: ${escHtml(item.vehicleType || "-")}</td></tr>
        </table>

        <div class="section-title">3. PEMERIKSAAN BARANG / BAHAN MENCURIGAKAN</div>
        <table class="grid-table">
          <thead>
            <tr>
              <th style="width: 40px;">No</th>
              <th>Area Pemeriksaan</th>
              <th style="width: 140px;">Hasil Pemeriksaan</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            ${row(1, "cabin", safeCell(item.cabinSafe))}
            ${row(2, "undercarriage", safeCell(item.undercarriageSafe))}
            ${row(3, "cargoArea", safeCell(item.cargoAreaSafe))}
          </tbody>
        </table>

        <div class="section-title">4. KEBERSIHAN KENDARAAN</div>
        <table class="grid-table">
          <thead>
            <tr>
              <th style="width: 40px;">No</th>
              <th>Bagian Kendaraan</th>
              <th style="width: 140px;">Kondisi Kebersihan</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            ${row(1, "floor", cleanCell(item.floorClean))}
            ${row(2, "wallRight", cleanCell(item.wallRightClean))}
            ${row(3, "wallLeft", cleanCell(item.wallLeftClean))}
            ${row(4, "ceiling", cleanCell(item.ceilingClean))}
            ${row(5, "door", cleanCell(item.doorClean))}
          </tbody>
        </table>

        <div class="catatan-box">
          <strong>Catatan:</strong><br/>
          &bull; Jika ditemukan barang/bahan mencurigakan selama pemeriksaan armada segera laporkan ke QA untuk tindakan lebih lanjut.<br/>
          &bull; Jika kebersihan kendaraan (Lantai, Dinding Kanan, Dinding Kiri, Atap, Pintu) tidak sesuai standar, lakukan pembersihan atau penolakan armada sesuai prosedur.<br/>
          ${item.notes ? `&bull; <strong>Catatan Tambahan:</strong> ${escHtml(item.notes)}` : ""}
        </div>

        <div class="signatures">
          <div class="sig-box">
            <div>Dibuat Oleh,</div>
            <div style="font-size: 8pt; color: #555; margin-top: 2px;">Tgl. ${escHtml(item.checkDate)}</div>
            <div class="sig-line">${qcSig ? `<img src="${qcSig}" alt="" style="max-height:50px;max-width:150px;object-fit:contain;" />` : ""}</div>
            <div style="font-weight: bold; margin-top: 4px;">QC (${escHtml(item.qcName || "-")})</div>
          </div>
          <div class="sig-box">
            <div>Diverifikasi Oleh,</div>
            <div style="font-size: 8pt; color: #555; margin-top: 2px;">Tgl. ${escHtml(item.qaDate || item.checkDate)}</div>
            <div class="sig-line">${qaSig ? `<img src="${qaSig}" alt="" style="max-height:50px;max-width:150px;object-fit:contain;" />` : ""}</div>
            <div style="font-weight: bold; margin-top: 4px;">QA (${escHtml(item.qaName || "-")})</div>
          </div>
        </div>

        <div class="rev">Revisi ${escHtml(item.revisionCode || "02")}</div>

        <script>
          window.onload = function() { window.print(); };
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  const columns: Column<ArmadaCheckItem>[] = [
    {
      key: "checkDate",
      header: "Tanggal / Ref LBM",
      render: (item: ArmadaCheckItem) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-slate-900">{item.checkDate}</div>
          {item.lbmNo ? (
            <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border">
              LBM: {item.lbmNo}
            </span>
          ) : (
            <span className="text-[10px] text-muted-foreground">-</span>
          )}
        </div>
      ),
    },
    {
      key: "licensePlate",
      header: "Armada & Plat",
      render: (item: ArmadaCheckItem) => (
        <div className="space-y-0.5">
          <div className="font-mono font-bold text-slate-900">{item.licensePlate}</div>
          <div className="text-[11px] text-muted-foreground capitalize">{item.vehicleType || "Truk"}</div>
        </div>
      ),
    },
    {
      key: "driverName",
      header: "Pengemudi & Asal",
      render: (item: ArmadaCheckItem) => (
        <div className="space-y-0.5">
          <div className="font-medium text-slate-800">{item.driverName}</div>
          <div className="text-[11px] text-muted-foreground">{item.companyOrigin || "-"}</div>
        </div>
      ),
    },
    {
      key: "cargoDesc",
      header: "Muatan",
      render: (item: ArmadaCheckItem) => (
        <div className="text-xs text-slate-700 max-w-[160px] truncate" title={item.cargoDesc}>
          {item.cargoDesc || "-"}
        </div>
      ),
    },
    {
      key: "safetyCleanliness",
      header: "Keamanan & Kebersihan",
      render: (item: ArmadaCheckItem) => {
        const isSafe = item.cabinSafe && item.undercarriageSafe && item.cargoAreaSafe;
        const isClean =
          item.floorClean &&
          item.wallRightClean &&
          item.wallLeftClean &&
          item.ceilingClean &&
          item.doorClean;
        return (
          <div className="text-[11px] space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground text-[10px]">Aman:</span>
              {isSafe ? (
                <span className="text-emerald-700 font-semibold flex items-center gap-0.5">
                  <CheckCircle2 className="h-3 w-3" /> Bebas Barang Asing
                </span>
              ) : (
                <span className="text-rose-600 font-semibold flex items-center gap-0.5">
                  <XCircle className="h-3 w-3" /> Ada Bahan Mencurigakan
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground text-[10px]">Bersih:</span>
              {isClean ? (
                <span className="text-emerald-700 font-semibold flex items-center gap-0.5">
                  <CheckCircle2 className="h-3 w-3" /> Sanitasi Bersih
                </span>
              ) : (
                <span className="text-amber-700 font-semibold flex items-center gap-0.5">
                  <AlertTriangle className="h-3 w-3" /> Perlu Pembersihan
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "overallStatus",
      header: "Status Kelayakan",
      render: (item: ArmadaCheckItem) => {
        let badgeCls = "bg-emerald-50 text-emerald-700 border-emerald-200";
        let label = "Cleared (Layak Masuk)";
        if (item.overallStatus === "flagged") {
          badgeCls = "bg-amber-50 text-amber-700 border-amber-200";
          label = "Flagged (Catatan)";
        } else if (item.overallStatus === "rejected") {
          badgeCls = "bg-rose-50 text-rose-700 border-rose-200";
          label = "Rejected (Tolak Masuk)";
        }
        return (
          <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded border ${badgeCls}`}>
            {label}
          </span>
        );
      },
    },
    {
      key: "docStatus",
      header: "Status Dok",
      render: (item: ArmadaCheckItem) => (
        <DocumentLockBadge status={item.documentStatus} postedBy={item.postedBy} postedAt={item.postedAt} />
      ),
    },
    {
      key: "audit",
      header: "Audit Trail",
      render: (item: ArmadaCheckItem) => (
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
      render: (item: ArmadaCheckItem) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900"
            onClick={() => setViewItem(item)}
            title="Lihat Detail Form CAS"
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900"
            onClick={() => handlePrintSingleCheck(item)}
            title="Cetak Formulir CAS (QC-007)"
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
        title="Checklist Armada Supplier (CAS)"
        description="Dokumen QC-007-CAS. 02 — Verifikasi keamanan muatan, deteksi barang mencurigakan, dan sanitasi armada pengangkut sebelum bongkar."
      >
        <div className="flex flex-wrap items-center gap-2">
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
            className="h-8 gap-1.5 text-xs text-emerald-700 border-emerald-300"
            onClick={() => exportCASExcel(checks)}
            disabled={loading}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export Excel (CAS)
          </Button>
          <Button variant="default" size="sm" className="h-8 gap-1.5 text-xs font-semibold" onClick={handleOpenCreate}>
            <Plus className="h-3.5 w-3.5" />
            Checklist Armada Baru
          </Button>
        </div>
      </PageHeader>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="shadow-none border border-slate-200">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Armada Diperiksa</p>
              <h3 className="text-xl font-bold text-slate-900 mt-1">{totalArmada}</h3>
            </div>
            <div className="h-9 w-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
              <Truck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none border border-emerald-200 bg-emerald-50/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-emerald-800 font-medium">Cleared (Aman & Bersih)</p>
              <h3 className="text-xl font-bold text-emerald-700 mt-1">{clearedArmada}</h3>
            </div>
            <div className="h-9 w-9 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none border border-amber-200 bg-amber-50/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-amber-800 font-medium">Flagged (Catatan Sanitasi)</p>
              <h3 className="text-xl font-bold text-amber-700 mt-1">{flaggedArmada}</h3>
            </div>
            <div className="h-9 w-9 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none border border-rose-200 bg-rose-50/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-rose-800 font-medium">Rejected (Ditolak Masuk)</p>
              <h3 className="text-xl font-bold text-rose-700 mt-1">{rejectedArmada}</h3>
            </div>
            <div className="h-9 w-9 rounded-lg bg-rose-100 flex items-center justify-center text-rose-700">
              <ShieldAlert className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dokumen Acuan Card */}
      <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/80 text-xs text-slate-800 space-y-1.5">
        <div className="flex items-center gap-1.5 font-bold text-slate-900">
          <Info className="h-4 w-4 text-indigo-600" />
          <span>Pedoman Inspeksi Armada Masuk (QC-007-CAS. 02):</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-[11px] text-slate-700">
          <div className="bg-white p-2.5 rounded border border-slate-200">
            <strong className="text-rose-700">Barang / Bahan Mencurigakan:</strong> Barang/komoditas yang tidak mendukung kedatangan bahan baku (khususnya bahan kimia beracun, insektisida, pestisida, atau muatan liar yang tidak tertera pada surat pengantar).
          </div>
          <div className="bg-white p-2.5 rounded border border-slate-200">
            <strong className="text-emerald-700">Standar Kebersihan Armada:</strong> Bebas dari genangan cairan (oli, air kotor, bahan bakar) dan bebas kotoran padat yang dapat mengontaminasi produk pangan pangan selama bongkar muat.
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-lg border border-slate-200">
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground whitespace-nowrap">Tanggal:</span>
            <Input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="h-8 w-36 text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground whitespace-nowrap">Ref LBM:</span>
            <Input
              placeholder="Cth: LBM-001-1126"
              value={filterLbm}
              onChange={(e) => setFilterLbm(e.target.value)}
              className="h-8 w-40 text-xs font-mono"
            />
          </div>

          {(filterDate || filterLbm) && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-muted-foreground"
              onClick={() => {
                setFilterDate("");
                setFilterLbm("");
              }}
            >
              Reset Filter
            </Button>
          )}
        </div>

        <div className="w-full sm:w-64">
          <Input
            placeholder="Cari supir / plat nomor..."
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

      {/* Dialog: Form CAS (Multi-Section) */}
      <GlobalModal
        open={isOpen}
        onOpenChange={setIsOpen}
        size="3xl"
        title={<span className="text-base font-bold text-slate-900 flex items-center gap-2"><Truck className="h-5 w-5 text-indigo-600" />
              {editTarget ? "Edit Checklist Armada Supplier" : "Checklist Armada Supplier (Form QC-007-CAS. 02)"}</span>}
      >

          <form onSubmit={handleSubmit} className="space-y-5 pt-2">
            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Bagian 1: Identitas Pengemudi */}
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50 space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 border-b pb-2">
                <User className="h-4 w-4 text-slate-500" />
                <span>1. Identitas Pengemudi (KTP / SIM)</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Jenis Identitas</label>
                  <select
                    className={selectCls}
                    value={formData.idType || "KTP"}
                    onChange={(e) => setFormData((p) => ({ ...p, idType: e.target.value }))}
                  >
                    <option value="KTP">KTP</option>
                    <option value="SIM">SIM</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">No. Identitas</label>
                  <Input
                    placeholder="3302xxxxxxxxxxxx"
                    value={formData.idNumber || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, idNumber: e.target.value }))}
                    className="h-9 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Nama Lengkap *</label>
                  <Input
                    placeholder="Nama supir..."
                    value={formData.driverName}
                    onChange={(e) => setFormData((p) => ({ ...p, driverName: e.target.value }))}
                    required
                    className="h-9 text-xs"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Jenis Kelamin</label>
                  <select
                    className={selectCls}
                    value={formData.gender || "Laki-laki"}
                    onChange={(e) => setFormData((p) => ({ ...p, gender: e.target.value }))}
                  >
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Tempat Lahir</label>
                  <CitySelect
                    country="Indonesia"
                    value={formData.birthPlace || ""}
                    onChange={(v) => setFormData((p) => ({ ...p, birthPlace: v }))}
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Tanggal Lahir</label>
                  <Input
                    type="date"
                    value={formData.birthDate || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, birthDate: e.target.value }))}
                    className="h-9 text-xs"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Agama</label>
                  <ListSelect
                    values={RELIGIONS}
                    value={formData.religion || ""}
                    onChange={(v) => setFormData((p) => ({ ...p, religion: v }))}
                    placeholder="-- Pilih Agama --"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Status Perkawinan</label>
                  <select
                    className={selectCls}
                    value={formData.maritalStatus || "Menikah"}
                    onChange={(e) => setFormData((p) => ({ ...p, maritalStatus: e.target.value }))}
                  >
                    <option value="Menikah">Menikah</option>
                    <option value="Belum Menikah">Belum Menikah</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Alamat Sesuai KTP</label>
                  <Input
                    placeholder="Alamat domisili..."
                    value={formData.address || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, address: e.target.value }))}
                    className="h-9 text-xs"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Masa Berlaku KTP/SIM</label>
                  <Input
                    type={isDateValue(formData.idExpiry) ? "date" : "text"}
                    value={formData.idExpiry || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, idExpiry: e.target.value }))}
                    className="h-9 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Bagian 2: Identitas Kendaraan */}
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50 space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 border-b pb-2">
                <Car className="h-4 w-4 text-slate-500" />
                <span>2. Identitas Kendaraan & Muatan</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Nomor Polisi *</label>
                  <Input
                    placeholder="Cth: R 1234 AB"
                    value={formData.licensePlate || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, licensePlate: e.target.value.toUpperCase() }))}
                    required
                    className="h-9 text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Jenis Armada</label>
                  <select
                    className={selectCls}
                    value={formData.vehicleType || "Truk Engkel"}
                    onChange={(e) => setFormData((p) => ({ ...p, vehicleType: e.target.value }))}
                  >
                    <option value="Pickup">Pickup</option>
                    <option value="Truk Engkel">Truk Engkel</option>
                    <option value="Truk Double">Truk Double</option>
                    <option value="Box / Wingbox">Box / Wingbox</option>
                    <option value="Tronton">Tronton</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Asal Perusahaan</label>
                  <SupplierSelect
                    value={formData.companyOrigin || ""}
                    onChange={(v) => setFormData((p) => ({ ...p, companyOrigin: v }))}
                    placeholder="-- Pilih Vendor (Master Vendor) --"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Ref LBM / LBK (Jika Ada)</label>
                  <GoodsReceiptSelect
                    receiptType="all"
                    value={formData.lbmNo || ""}
                    onChange={handlePickLbm}
                    placeholder="-- Pilih No. LBM / LBK --"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Barang / Komoditas yang Dibawa</label>
                <Input
                  placeholder="Cth: Gula Kelapa Semut / Kelapa Butir / Kemasan Sak"
                  value={formData.cargoDesc || ""}
                  onChange={(e) => setFormData((p) => ({ ...p, cargoDesc: e.target.value }))}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* Bagian 3: Barang Mencurigakan */}
            <div className="border border-slate-200 rounded-lg p-3.5 space-y-3 bg-white">
              <div className="border-b pb-2 flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                  <span>3. Pemeriksaan Barang / Bahan Mencurigakan</span>
                </h4>
                <span className="text-[11px] text-muted-foreground">Pilih &quot;Aman&quot; jika bebas kontaminan</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                  <span className="text-xs font-bold text-slate-800 block">Ruang Kemudi</span>
                  <div className="flex items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={formData.cabinSafe === true}
                        onChange={() => setFormData((p) => ({ ...p, cabinSafe: true }))}
                        className="text-emerald-600"
                      />
                      <span className="text-emerald-700 font-semibold">✓ Aman</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={formData.cabinSafe === false}
                        onChange={() => setFormData((p) => ({ ...p, cabinSafe: false }))}
                        className="text-rose-600"
                      />
                      <span className="text-rose-600 font-semibold">✗ Ada Temuan</span>
                    </label>
                  </div>
                  <Input
                    placeholder="Keterangan"
                    value={remarks.cabin || ""}
                    onChange={(e) => setRemarks((p) => ({ ...p, cabin: e.target.value }))}
                    className="h-8 text-[11px] bg-white"
                  />
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                  <span className="text-xs font-bold text-slate-800 block">Bagian Bawah Kendaraan</span>
                  <div className="flex items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={formData.undercarriageSafe === true}
                        onChange={() => setFormData((p) => ({ ...p, undercarriageSafe: true }))}
                        className="text-emerald-600"
                      />
                      <span className="text-emerald-700 font-semibold">✓ Aman</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={formData.undercarriageSafe === false}
                        onChange={() => setFormData((p) => ({ ...p, undercarriageSafe: false }))}
                        className="text-rose-600"
                      />
                      <span className="text-rose-600 font-semibold">✗ Ada Temuan</span>
                    </label>
                  </div>
                  <Input
                    placeholder="Keterangan"
                    value={remarks.undercarriage || ""}
                    onChange={(e) => setRemarks((p) => ({ ...p, undercarriage: e.target.value }))}
                    className="h-8 text-[11px] bg-white"
                  />
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                  <span className="text-xs font-bold text-slate-800 block">Bagian Dalam / Bak Box</span>
                  <div className="flex items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={formData.cargoAreaSafe === true}
                        onChange={() => setFormData((p) => ({ ...p, cargoAreaSafe: true }))}
                        className="text-emerald-600"
                      />
                      <span className="text-emerald-700 font-semibold">✓ Aman</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={formData.cargoAreaSafe === false}
                        onChange={() => setFormData((p) => ({ ...p, cargoAreaSafe: false }))}
                        className="text-rose-600"
                      />
                      <span className="text-rose-600 font-semibold">✗ Ada Temuan</span>
                    </label>
                  </div>
                  <Input
                    placeholder="Keterangan"
                    value={remarks.cargoArea || ""}
                    onChange={(e) => setRemarks((p) => ({ ...p, cargoArea: e.target.value }))}
                    className="h-8 text-[11px] bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Bagian 4: Kebersihan Kendaraan */}
            <div className="border border-slate-200 rounded-lg p-3.5 space-y-3 bg-white">
              <div className="border-b pb-2 flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>4. Kebersihan Fisik Kendaraan</span>
                </h4>
                <span className="text-[11px] text-muted-foreground">Tidak boleh ada cairan oli/kotoran padat</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {([
                  { key: "floor", field: "floorClean" },
                  { key: "wallRight", field: "wallRightClean" },
                  { key: "wallLeft", field: "wallLeftClean" },
                  { key: "ceiling", field: "ceilingClean" },
                  { key: "door", field: "doorClean" },
                ] as const).map((item) => {
                  const meta = CAS_ROWS.find((r) => r.key === item.key)!;
                  const state = (formData[item.field] as boolean) ? "clean" : "dirty";
                  const setState = (next: "clean" | "dirty") =>
                    setFormData((p) => ({ ...p, [item.field]: next === "clean" }));
                  const opts: { v: "clean" | "dirty"; label: string; on: string }[] = [
                    { v: "clean", label: "✓ Bersih", on: "bg-emerald-100 text-emerald-800 border-emerald-300" },
                    { v: "dirty", label: "✗ Kotor", on: "bg-rose-100 text-rose-800 border-rose-300" },
                  ];
                  return (
                    <div key={item.key} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-800 block">{meta.label}</span>
                      <div className="flex gap-1">
                        {opts.map((o) => (
                          <button
                            key={o.v}
                            type="button"
                            onClick={() => setState(o.v)}
                            className={`flex-1 py-1 text-[11px] font-semibold rounded border transition-colors ${
                              state === o.v ? o.on : "bg-white text-slate-500 border-slate-200"
                            }`}
                          >
                            {o.label}
                          </button>
                        ))}
                      </div>
                      <Input
                        placeholder="Keterangan"
                        value={remarks[item.key] || ""}
                        onChange={(e) => setRemarks((p) => ({ ...p, [item.key]: e.target.value }))}
                        className="h-8 text-[11px] bg-white"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bagian 5: Verifikasi & Catatan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Dibuat Oleh (QC Inspector)</label>
                <EmployeeSelect
                  value={formData.qcName || ""}
                  onChange={(v) => setFormData((p) => ({ ...p, qcName: v }))}
                  placeholder="-- Pilih QC Inspector --"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Diverifikasi Oleh (QA)</label>
                <EmployeeSelect
                  value={formData.qaName || ""}
                  onChange={(v) => setFormData((p) => ({ ...p, qaName: v }))}
                  placeholder="-- Pilih Verifikator QA --"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 mb-1 block">Catatan Tambahan Pemeriksa</label>
              <Input
                placeholder="Cth: Armada bersih, muatan terpal rapat, supir membawa surat jalan lengkap..."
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
                {isSubmitting ? "Menyimpan..." : editTarget ? "Perbarui Checklist" : "Simpan Draft CAS"}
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
          title={<span className="text-sm font-bold text-slate-900 flex items-center justify-between"><span>Rincian Form QC-007-CAS. 02</span>
                <span className="font-mono text-xs bg-slate-100 text-slate-800 px-2 py-0.5 rounded border">
                  {viewItem.licensePlate}
                </span></span>}
        >

            <div className="space-y-3 py-2 text-xs">
              <div className="bg-slate-50 p-2.5 rounded border border-slate-200 space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Pengemudi:</span>
                  <span className="font-bold text-slate-900">{viewItem.driverName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">No. KTP/SIM:</span>
                  <span className="font-mono">{viewItem.idNumber || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Asal Perusahaan:</span>
                  <span>{viewItem.companyOrigin || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Muatan:</span>
                  <span>{viewItem.cargoDesc || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Ref LBM:</span>
                  <span className="font-mono">{viewItem.lbmNo || "-"}</span>
                </div>
              </div>

              <div className="border border-slate-200 rounded p-2.5 space-y-1.5">
                <div className="font-bold text-slate-800">Status Keamanan Muatan:</div>
                <div className="grid grid-cols-3 gap-1 text-[11px] text-center">
                  <div className={`p-1.5 rounded border ${viewItem.cabinSafe ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"}`}>
                    Kemudi: {viewItem.cabinSafe ? "Aman" : "Temuan"}
                  </div>
                  <div className={`p-1.5 rounded border ${viewItem.undercarriageSafe ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"}`}>
                    Bawah: {viewItem.undercarriageSafe ? "Aman" : "Temuan"}
                  </div>
                  <div className={`p-1.5 rounded border ${viewItem.cargoAreaSafe ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"}`}>
                    Dalam: {viewItem.cargoAreaSafe ? "Aman" : "Temuan"}
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded p-2.5 space-y-1.5">
                <div className="font-bold text-slate-800">Status Kebersihan Fisik:</div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 text-[10px] text-center">
                  <div className={`p-1 rounded border ${viewItem.floorClean ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"}`}>
                    Lantai
                  </div>
                  <div className={`p-1 rounded border ${viewItem.wallRightClean ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"}`}>
                    Dinding Ka
                  </div>
                  <div className={`p-1 rounded border ${viewItem.wallLeftClean ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"}`}>
                    Dinding Ki
                  </div>
                  <div className={`p-1 rounded border ${viewItem.ceilingClean ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"}`}>
                    Atap
                  </div>
                  <div className={`p-1 rounded border ${viewItem.doorClean ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"}`}>
                    Pintu
                  </div>
                </div>
              </div>

              {viewItem.notes && (
                <div className="text-[11px] text-slate-700 bg-amber-50/60 border border-amber-200 p-2 rounded">
                  <strong>Catatan:</strong> {viewItem.notes}
                </div>
              )}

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

            <GlobalModalFooter className="flex justify-between sm:justify-between">
              <div className="flex flex-wrap items-center gap-3">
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
                  className="gap-1.5 text-xs"
                  onClick={() => handlePrintSingleCheck(viewItem)}
                >
                  <Printer className="h-3.5 w-3.5" /> Cetak Form
                </Button>
              </div>
              <Button variant="default" size="sm" onClick={() => setViewItem(null)}>
                Tutup
              </Button>
            </GlobalModalFooter>
          </GlobalModal>
      )}
    </div>
  );
}
