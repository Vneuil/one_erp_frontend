"use client";

import * as React from "react";
import {
  ShieldAlert,
  Plus,
  Download,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Sparkles,
  Layers,
  Clock,
  Radio,
  Pencil,
  Trash2,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { Button } from "@/components/ui/button";
import { printQcRecord } from "@/lib/utils/print-qc-record";
import { resolveUserSignaturesByNames, lookupSignature } from "@/lib/utils/user-signature-resolver";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  qcApi,
  MetalCleaningItem,
  CreateMetalCleaningInput,
  MetalVerificationItem,
  CreateMetalVerificationInput,
  QCParameterItem,
} from "@/lib/api/qc";
import {
  exportCPPExcel,
  exportVMDExcel,
  cppSheetKey,
  cppLocationLabel,
  cppMonthLabel,
} from "@/lib/utils/export-qc-excel";
import { exportVMDGulaCairExcel } from "@/lib/utils/export-liquid-sugar-excel";
import { formatActionError } from "@/lib/utils/error-message";
import { getDocumentCompanyHeader, formatHtmlHeaderLeft } from "@/lib/utils/document-company-header";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";

type CPPSheetKey = "MD" | "MD GC" | "X-Ray";
const CPP_SHEETS: { key: CPPSheetKey; label: string; equipment: string; location: string }[] = [
  { key: "MD", label: "Metal Detector – R. Packing", equipment: "Metal Detector", location: "R. Packing" },
  { key: "MD GC", label: "Metal Detector – R. Gula Cair", equipment: "Metal Detector", location: "R. Gula Cair" },
  { key: "X-Ray", label: "X-Ray – R. Packing", equipment: "X-Ray", location: "R. Packing" },
];

const emptyCleaningForm = (): CreateMetalCleaningInput => ({
  checkDate: new Date().toISOString().slice(0, 10),
  machineNo: "MD-01",
  location: "R. Packing",
  equipmentName: "Metal Detector",
  fairtradeStatus: "",
  cleaningType: "post_operational",
  sensorCleanliness: "Bersih",
  beltCleanliness: "Bersih",
  rejectBinCleanliness: "Bersih & Kosong",
  physicalCondition: "Normal",
  productName: "",
  batchNo: "",
  customerName: "",
  quantity: "",
  startTime: "08:00",
  endTime: "16:00",
  finding: "",
  analysisResult: "",
  correctiveAction: "",
  cleaningStartTime: "16:00",
  cleaningEndTime: "16:15",
  operatorName: "",
  qcInspectorName: "",
  qaVerifiedDate: "",
  notes: "",
});

function TestBadge({ passed, size }: { passed: boolean; size?: string }) {
  return (
    <div className="inline-flex flex-col items-center gap-1">
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide border ${
          passed
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : "bg-red-50 text-red-700 border-red-200"
        }`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${passed ? "bg-emerald-500" : "bg-red-500"}`} />
        {passed ? "PASS" : "FAIL"}
      </span>
      <span className="text-[10px] text-muted-foreground leading-none">{size || "-"}</span>
    </div>
  );
}


const escapeHtml = (s?: string | number) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fmtDate = (d?: string) => {
  if (!d || d.length < 10) return d || "";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day}/${m}/${y}`;
};

async function printCPPForm(
  groups: { key: CPPSheetKey; rows: MetalCleaningItem[] }[],
  month: string,
  showSignature: boolean
) {
  const w = window.open("", "_blank");
  if (!w) return;
  const companyHeader = await getDocumentCompanyHeader();
  const headerLeftHtml = formatHtmlHeaderLeft(companyHeader);
  const qaNames = groups.map(({ rows }) => {
    const lastQA = [...rows].reverse().find((x) => x.qaVerifiedBy || x.qcInspectorName);
    return lastQA?.qaVerifiedBy || lastQA?.qcInspectorName || "";
  });
  const sigMap = showSignature
    ? await resolveUserSignaturesByNames(qaNames)
    : new Map<string, string>();
  const pages = groups
    .map(({ key, rows }) => {
      const minRows = 12;
      const body = Array.from({ length: Math.max(minRows, rows.length) })
        .map((_, i) => {
          const it = rows[i];
          if (!it) return `<tr>${"<td>&nbsp;</td>".repeat(14)}</tr>`;
          return `<tr>
            <td>${i + 1}</td><td>${fmtDate(it.checkDate)}</td><td class="l">${escapeHtml(it.productName)}</td>
            <td>${escapeHtml(it.batchNo)}</td><td>${escapeHtml(it.customerName)}</td><td>${escapeHtml(it.quantity)}</td>
            <td>${escapeHtml(it.startTime)}</td><td>${escapeHtml(it.endTime)}</td>
            <td class="l">${escapeHtml(it.finding || "-")}</td><td class="l">${escapeHtml(it.analysisResult || "-")}</td>
            <td class="l">${escapeHtml(it.correctiveAction || "-")}</td>
            <td>${escapeHtml(it.cleaningStartTime)}</td><td>${escapeHtml(it.cleaningEndTime)}</td>
            <td>${escapeHtml(it.operatorName)}</td></tr>`;
        })
        .join("");
      const lastQA = [...rows].reverse().find((x) => x.qaVerifiedBy || x.qcInspectorName);
      const ftVal = rows.find((x) => x.fairtradeStatus)?.fairtradeStatus;
      const ftHtml =
        ftVal === "FAIRTRADE"
          ? `FAIRTRADE / <span style="text-decoration:line-through;color:#666;">NON FAIRTRADE</span>`
          : ftVal === "NON FAIRTRADE"
            ? `<span style="text-decoration:line-through;color:#666;">FAIRTRADE</span> / NON FAIRTRADE`
            : `FAIRTRADE / NON FAIRTRADE`;
      return `<section class="page">
        <div class="hdr"><div>${headerLeftHtml}</div>
          <div class="r">PRO-007-CPP<br/>${ftHtml}</div></div>
        <h1>Catatan Pemakaian dan Pembersihan Alat</h1><h1>(CPP)</h1>
        <table class="info">
          <tr><td>Lokasi</td><td>: ${cppLocationLabel(key)}</td></tr>
          <tr><td>Nama Alat</td><td>: ${key === "X-Ray" ? "X-Ray" : "Metal Detector"}</td></tr>
          <tr><td>Bulan/Tahun</td><td>: ${cppMonthLabel(month)}</td></tr>
        </table>
        <table class="grid">
          <colgroup>${[3.6, 12.4, 7.9, 15, 11.1, 5.1, 8, 8.4, 14.1, 22.9, 19, 8.4, 7.6, 5.3]
            .map((w) => `<col style="width:${w}%"/>`)
            .join("")}</colgroup>
          <thead>
            <tr><th rowspan="3">No</th><th rowspan="3">Tanggal</th><th rowspan="3">Nama Produk</th><th rowspan="3">Kode Barang</th>
              <th rowspan="3">Customer</th><th rowspan="3">Jumlah</th><th colspan="5">Pemakaian</th><th colspan="2">Pembersihan</th><th rowspan="3">PIC</th></tr>
            <tr><th colspan="2">Jam (WIB)</th><th rowspan="2">Temuan</th><th rowspan="2">Hasil Analisa</th><th rowspan="2">Tindakan Perbaikan</th><th colspan="2">Jam (WIB)</th></tr>
            <tr><th>Mulai</th><th>Selesai</th><th>Mulai</th><th>Selesai</th></tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
        <div class="foot">
          <div class="notes"><b>Catatan :</b><br/> - Isi sebelum dan sesudah penggunaan alat<br/> - Bersihkan alat setiap selesai penggunaan<br/> - Jika ada temuan, catat hasil temuan, hasil analisa, dan tindakan yang dilakukan</div>
          <div class="sign"><div>Diketahui Oleh:</div><div class="sp"><span>Tgl. ${escapeHtml(fmtDate(lastQA?.qaVerifiedDate))}</span>${(() => {
            const qaName = lastQA?.qaVerifiedBy || lastQA?.qcInspectorName || "";
            const qaSig = showSignature ? lookupSignature(sigMap, qaName) : null;
            return qaSig ? `<img src="${qaSig}" alt="" style="max-height:22px;max-width:110px;object-fit:contain;" />` : "";
          })()}<span>${escapeHtml(lastQA?.qaVerifiedBy || lastQA?.qcInspectorName)}</span></div><div><b>QA</b></div></div>
        </div>
        <div class="rev">Revisi 01</div>
      </section>`;
    })
    .join("");

  w.document.write(`<!doctype html><html><head><title>PRO-007-CPP ${month}</title><style>
    @page { size: A4 landscape; margin: 10mm; }
    body { font-family: Arial, sans-serif; font-size: 10px; color: #000; }
    .page { page-break-after: always; position: relative; min-height: 180mm; }
    .page:last-child { page-break-after: auto; }
    .hdr { display: flex; justify-content: space-between; font-size: 9px; margin-bottom: 6px; }
    .hdr .r { text-align: right; }
    h1 { text-align: center; font-size: 16px; margin: 2px 0; }
    .info td { padding: 1px 8px 1px 0; font-size: 11px; }
    .info td:first-child { font-weight: bold; width: 90px; }
    table.grid { width: 100%; border-collapse: collapse; margin-top: 6px; table-layout: fixed; }
    .grid th, .grid td { border: 1px solid #000; padding: 2px 3px; text-align: center; vertical-align: middle; font-size: 9px; word-wrap: break-word; }
    .grid th { font-weight: bold; }
    .grid td { height: 18px; }
    .grid td.l { text-align: left; }
    .foot { display: flex; justify-content: space-between; margin-top: 8px; font-size: 9px; }
    .sign { width: 21%; text-align: center; }
    .sign .sp { height: 46px; padding-top: 4px; display: flex; flex-direction: column; justify-content: space-between; align-items: center; }
    .rev { text-align: center; font-size: 9px; margin-top: 8px; }
  </style></head><body>${pages}<script>window.onload=()=>{window.print();}</script></body></html>`);
  w.document.close();
}

export default function QCMetalDetectorPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = React.useState<"cpp" | "vmd">("vmd");
  const [productType, setProductType] = React.useState<"gula_semut" | "gula_cair">("gula_semut");
  const [month, setMonth] = React.useState<string>(new Date().toISOString().slice(0, 7));
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [showSignature, setShowSignature] = React.useState<boolean>(true);

  // Data states
  const [cleaningLogs, setCleaningLogs] = React.useState<MetalCleaningItem[]>([]);
  const [verifLogs, setVerifLogs] = React.useState<MetalVerificationItem[]>([]);
  const [vmdParams, setVmdParams] = React.useState<QCParameterItem[]>([]);

  const resolveVmdTestSizes = React.useCallback(
    (prodType: string, pkgCategory: string) => {
      const lookup = (code: string, fallback: string) => {
        const p = vmdParams.find((x) => x.processCode === code);
        if (!p) return fallback;
        const val = p.targetValue ?? p.minValue;
        return val !== undefined ? `${val} ${p.unitOfMeasure || "mm"}`.trim() : fallback;
      };
      if (prodType === "gula_cair") {
        return {
          fe: lookup("VMD_GC_FE", "1,5 mm"),
          nonFe: lookup("VMD_GC_NONFE", "1,5 mm"),
          ss: lookup("VMD_GC_SS", "2,5 mm"),
        };
      }
      if (pkgCategory === "> 12.5 kg") {
        return {
          fe: lookup("VMD_GS_GT12_FE", "2,5 mm"),
          nonFe: lookup("VMD_GS_GT12_NONFE", "3 mm"),
          ss: lookup("VMD_GS_GT12_SS", "3,5 mm"),
        };
      }
      return {
        fe: lookup("VMD_GS_LE12_FE", "2 mm"),
        nonFe: lookup("VMD_GS_LE12_NONFE", "2 mm"),
        ss: lookup("VMD_GS_LE12_SS", "3,5 mm"),
      };
    },
    [vmdParams]
  );

  // Dialog states
  const [isCleaningOpen, setIsCleaningOpen] = React.useState<boolean>(false);
  const [isVerifOpen, setIsVerifOpen] = React.useState<boolean>(false);

  // Form states
  const [cppSheet, setCppSheet] = React.useState<"all" | CPPSheetKey>("all");
  const [editingCleaningId, setEditingCleaningId] = React.useState<string | null>(null);
  const [editingCleaningItem, setEditingCleaningItem] = React.useState<MetalCleaningItem | null>(null);
  const [editVerif, setEditVerif] = React.useState<MetalVerificationItem | null>(null);
  const [postingId, setPostingId] = React.useState<string | null>(null);
  const [cleaningForm, setCleaningForm] = React.useState<CreateMetalCleaningInput>(emptyCleaningForm());

  const [verifForm, setVerifForm] = React.useState<CreateMetalVerificationInput>({
    fairtradeStatus: "",
    checkDate: new Date().toISOString().slice(0, 10),
    productType: "gula_semut",
    location: "Ruang Packing",
    packageCategory: "<= 12.5 kg",
    monitoringRound: 1,
    checkTime: "08:00",
    feTestPieceSize: "",
    feAlarmTriggered: true,
    feConveyorStopped: true,
    nonFeTestPieceSize: "",
    nonFeAlarmTriggered: true,
    nonFeConveyorStopped: true,
    ssTestPieceSize: "",
    ssAlarmTriggered: true,
    ssConveyorStopped: true,
    correctiveAction: "",
    picName: "",
    qcVerifierName: "",
    notes: "",
  });

  // Fetch data
  const fetchData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const [logsRes, paramsRes] = await Promise.allSettled([
        activeTab === "cpp"
          ? qcApi.listMetalCleaningLogs({ month })
          : qcApi.listMetalVerificationLogs({ month, productType }),
        qcApi.listParameters(),
      ]);
      if (paramsRes.status === "fulfilled" && Array.isArray(paramsRes.value.data)) {
        setVmdParams(paramsRes.value.data);
      }
      if (logsRes.status === "fulfilled") {
        if (activeTab === "cpp") {
          setCleaningLogs((logsRes.value.data as MetalCleaningItem[]) || []);
        } else {
          setVerifLogs((logsRes.value.data as MetalVerificationItem[]) || []);
        }
      }
    } catch (err) {
      console.error("Error fetching metal detector logs:", err);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, month, productType]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Submit handlers
  const filteredCleaningLogs = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cleaningLogs
      .filter((l) => cppSheet === "all" || cppSheetKey(l) === cppSheet)
      .filter((l) =>
        !q ||
        [l.documentNo, l.productName, l.batchNo, l.customerName, l.finding, l.operatorName]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      )
      .sort((a, b) => `${a.checkDate} ${a.startTime}`.localeCompare(`${b.checkDate} ${b.startTime}`));
  }, [cleaningLogs, cppSheet, searchQuery]);

  const openCreateCleaning = () => {
    const sheet = CPP_SHEETS.find((s) => s.key === cppSheet) || CPP_SHEETS[0];
    setEditingCleaningId(null);
    setEditingCleaningItem(null);
    setCleaningForm({ ...emptyCleaningForm(), equipmentName: sheet.equipment, location: sheet.location });
    setIsCleaningOpen(true);
  };

  const openEditCleaning = (log: MetalCleaningItem) => {
    setEditingCleaningId(log.id);
    setEditingCleaningItem(log);
    setCleaningForm({
      ...emptyCleaningForm(),
      checkDate: log.checkDate,
      machineNo: log.machineNo,
      location: cppLocationLabel(cppSheetKey(log)),
      equipmentName: cppSheetKey(log) === "X-Ray" ? "X-Ray" : "Metal Detector",
      fairtradeStatus: log.fairtradeStatus || "",
      cleaningType: log.cleaningType,
      sensorCleanliness: log.sensorCleanliness,
      beltCleanliness: log.beltCleanliness,
      rejectBinCleanliness: log.rejectBinCleanliness,
      physicalCondition: log.physicalCondition,
      productName: log.productName || "",
      batchNo: log.batchNo || "",
      customerName: log.customerName || "",
      quantity: log.quantity || "",
      startTime: log.startTime,
      endTime: log.endTime,
      finding: log.finding || "",
      analysisResult: log.analysisResult || "",
      correctiveAction: log.correctiveAction || "",
      cleaningStartTime: log.cleaningStartTime || "",
      cleaningEndTime: log.cleaningEndTime || "",
      operatorName: log.operatorName,
      qcInspectorName: log.qcInspectorName || "",
      qaVerifiedDate: log.qaVerifiedDate || "",
      notes: log.notes || "",
    });
    setIsCleaningOpen(true);
  };

  const handleSaveCleaning = async () => {
    if (!cleaningForm.checkDate || !cleaningForm.startTime || !cleaningForm.endTime || !cleaningForm.operatorName?.trim()) {
      await alert("Tanggal, jam pemakaian (mulai/selesai), dan PIC wajib diisi.");
      return;
    }
    try {
      if (editingCleaningId) {
        await qcApi.updateMetalCleaningLog(editingCleaningId, cleaningForm);
      } else {
        await qcApi.createMetalCleaningLog(cleaningForm);
      }
      setIsCleaningOpen(false);
      setEditingCleaningId(null);
      setEditingCleaningItem(null);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan catatan CPP", err));
    }
  };

  const handlePostCleaning = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postMetalCleaningLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal memposting catatan CPP", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDeleteCleaning = async (log: MetalCleaningItem) => {
    const ok = await confirm({
      title: "Hapus Catatan CPP",
      message: `Hapus catatan CPP ${log.documentNo}?`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteMetalCleaningLog(log.id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus catatan CPP", err));
    }
  };

  const handlePrintCPP = () => {
    const keys: CPPSheetKey[] = cppSheet === "all" ? ["MD GC", "X-Ray", "MD"] : [cppSheet];
    const groups = keys
      .map((key) => ({ key, rows: filteredCleaningLogs.filter((l) => cppSheetKey(l) === key) }))
      .filter((g) => g.rows.length > 0 || cppSheet !== "all");
    void printCPPForm(groups.length ? groups : [{ key: "MD", rows: [] }], month, showSignature);
  };

  const cppStatusBadge = (status: string) => {
    const map: Record<string, { label: string; cls: string }> = {
      passed: { label: "Bersih / OK", cls: "bg-emerald-100 text-emerald-700" },
      finding: { label: "Ada Temuan", cls: "bg-red-100 text-red-700" },
      needs_cleaning: { label: "Perlu Dibersihkan", cls: "bg-amber-100 text-amber-700" },
      maintenance: { label: "Perlu Perbaikan", cls: "bg-orange-100 text-orange-700" },
    };
    const s = map[status] || { label: status, cls: "bg-muted text-muted-foreground" };
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${s.cls}`}>
        {status === "passed" ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
        {s.label}
      </span>
    );
  };

  const openCreateVerif = () => {
    setEditVerif(null);
    const pkgCat = productType === "gula_cair" ? "Gula Cair" : "<= 12.5 kg";
    const defaults = resolveVmdTestSizes(productType, pkgCat);
    setVerifForm({
      fairtradeStatus: "",
      checkDate: new Date().toISOString().slice(0, 10),
      productType,
      location: productType === "gula_cair" ? "Gula Cair" : "Ruang Packing",
      packageCategory: pkgCat,
      monitoringRound: 1,
      checkTime: "08:00",
      feTestPieceSize: defaults.fe,
      feAlarmTriggered: true,
      feConveyorStopped: true,
      nonFeTestPieceSize: defaults.nonFe,
      nonFeAlarmTriggered: true,
      nonFeConveyorStopped: true,
      ssTestPieceSize: defaults.ss,
      ssAlarmTriggered: true,
      ssConveyorStopped: true,
      correctiveAction: "",
      picName: "",
      qcVerifierName: "",
      notes: "",
    });
    setIsVerifOpen(true);
  };

  const openEditVerif = (log: MetalVerificationItem) => {
    setEditVerif(log);
    setVerifForm({
      fairtradeStatus: log.fairtradeStatus || "",
      checkDate: log.checkDate,
      productType: log.productType || productType,
      location: log.location,
      packageCategory: log.packageCategory,
      monitoringRound: log.monitoringRound,
      checkTime: log.checkTime,
      feTestPieceSize: log.feTestPieceSize || "",
      feAlarmTriggered: log.feAlarmTriggered,
      feConveyorStopped: log.feConveyorStopped,
      nonFeTestPieceSize: log.nonFeTestPieceSize || "",
      nonFeAlarmTriggered: log.nonFeAlarmTriggered,
      nonFeConveyorStopped: log.nonFeConveyorStopped,
      ssTestPieceSize: log.ssTestPieceSize || "",
      ssAlarmTriggered: log.ssAlarmTriggered,
      ssConveyorStopped: log.ssConveyorStopped,
      correctiveAction: log.correctiveAction || "",
      picName: log.picName,
      qcVerifierName: log.qcVerifierName || "",
      notes: log.notes || "",
    });
    setIsVerifOpen(true);
  };

  const handleSaveVerif = async () => {
    try {
      if (editVerif) {
        await qcApi.updateMetalVerificationLog(editVerif.id, {
          ...verifForm,
          productType: editVerif.productType || productType,
        });
      } else {
        await qcApi.createMetalVerificationLog({ ...verifForm, productType });
      }
      setIsVerifOpen(false);
      setEditVerif(null);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan verifikasi metal detector", err));
    }
  };

  const handlePostVerif = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postMetalVerificationLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal memposting verifikasi metal detector", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDeleteVerif = async (log: MetalVerificationItem) => {
    const ok = await confirm({
      title: "Hapus Verifikasi CCP",
      message: `Hapus verifikasi CCP ${log.documentNo}?`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteMetalVerificationLog(log.id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus verifikasi CCP", err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Metal Detector CCP Control"
        description="Catatan pemakaian & pembersihan alat (PRO-007-CPP) & verifikasi rutin test piece sensor (VMD) untuk Critical Control Point keamanan pangan"
      >
        <div className="flex flex-wrap items-center gap-2">
          {activeTab === "cpp" ? (
            <>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 select-none print:hidden">
                <input
                  type="checkbox"
                  checked={showSignature}
                  onChange={(e) => setShowSignature(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Tampilkan Tanda Tangan
              </label>
              <Button variant="outline" size="sm" onClick={handlePrintCPP} className="flex items-center gap-1.5">
                <Printer className="h-4 w-4" />
                Cetak Form
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (verifLogs.length > 0) {
                  printQcRecord({
                    title: "Verifikasi Metal Detector (QC-017-VMD)",
                    docCode: "QC-017-VMD",
                    revision: verifLogs[0].revisionCode || (verifLogs[0].productType === "gula_cair" ? "01" : "03"),
                    isCcp: true,
                    record: verifLogs[0],
                  });
                }
              }}
              disabled={verifLogs.length === 0}
              className="flex items-center gap-1.5"
            >
              <Printer className="h-4 w-4" />
              Cetak PDF VMD
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (activeTab === "cpp") exportCPPExcel(filteredCleaningLogs, month);
              else {
                const gcLogs = verifLogs.filter(
                  (v) => v.productType === "gula_cair" || (v.location || "").toLowerCase().includes("gula cair")
                );
                if (gcLogs.length > 0 && gcLogs.length === verifLogs.length) {
                  exportVMDGulaCairExcel(gcLogs, month);
                } else {
                  exportVMDExcel(verifLogs);
                }
              }
            }}
            className="flex items-center gap-1.5"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            Export Excel
          </Button>
          {activeTab === "vmd" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const gcLogs = verifLogs.filter(
                  (v) => v.productType === "gula_cair" || (v.location || "").toLowerCase().includes("gula cair")
                );
                exportVMDGulaCairExcel(gcLogs.length > 0 ? gcLogs : verifLogs, month);
              }}
              className="flex items-center gap-1.5"
            >
              <Download className="h-4 w-4 text-amber-600" />
              Excel VMD Gula Cair
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => {
              if (activeTab === "cpp") openCreateCleaning();
              else openCreateVerif();
            }}
            className="flex items-center gap-1.5 bg-primary"
          >
            <Plus className="h-4 w-4" />
            Catat {activeTab === "cpp" ? "Pemakaian & Pembersihan" : "Verifikasi CCP"} Baru
          </Button>
        </div>
      </PageHeader>

      {/* Tabs & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Main Tab */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("vmd")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all border ${
                activeTab === "vmd"
                  ? "bg-primary text-white border-primary shadow-sm"
                  : "bg-card border-border text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Zap className="h-4 w-4" />
              VMD: Verifikasi Sensor (CCP)
            </button>
            <button
              onClick={() => setActiveTab("cpp")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all border ${
                activeTab === "cpp"
                  ? "bg-primary text-white border-primary shadow-sm"
                  : "bg-card border-border text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Sparkles className="h-4 w-4" />
              CPP: Pemakaian & Pembersihan (PRO-007)
            </button>
          </div>

          {/* Sub-toggle for CPP sheet (Alat + Lokasi) */}
          {activeTab === "cpp" && (
            <div className="flex items-center gap-1 bg-muted p-1 rounded-lg border border-border">
              {([{ key: "all", label: "Semua" }, ...CPP_SHEETS.map((s) => ({ key: s.key, label: s.key }))] as {
                key: "all" | CPPSheetKey;
                label: string;
              }[]).map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => setCppSheet(opt.key)}
                  title={CPP_SHEETS.find((s) => s.key === opt.key)?.label || "Semua alat & lokasi"}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                    cppSheet === opt.key ? "bg-card text-primary shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* Sub-toggle for VMD product type */}
          {activeTab === "vmd" && (
            <div className="flex items-center gap-1 bg-muted p-1 rounded-lg border border-border">
              <button
                onClick={() => {
                  setProductType("gula_semut");
                  const d = resolveVmdTestSizes("gula_semut", "<= 12.5 kg");
                  setVerifForm((f) => ({
                    ...f,
                    productType: "gula_semut",
                    location: "Ruang Packing",
                    packageCategory: "<= 12.5 kg",
                    feTestPieceSize: d.fe,
                    nonFeTestPieceSize: d.nonFe,
                    ssTestPieceSize: d.ss,
                  }));
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  productType === "gula_semut"
                    ? "bg-card text-primary shadow-sm ring-1 ring-border"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Gula Semut (QC-017 Rev 03)
              </button>
              <button
                onClick={() => {
                  setProductType("gula_cair");
                  const d = resolveVmdTestSizes("gula_cair", "Gula Cair");
                  setVerifForm((f) => ({
                    ...f,
                    productType: "gula_cair",
                    location: "Gula Cair",
                    packageCategory: "Gula Cair",
                    feTestPieceSize: d.fe,
                    nonFeTestPieceSize: d.nonFe,
                    ssTestPieceSize: d.ss,
                  }));
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  productType === "gula_cair"
                    ? "bg-card text-primary shadow-sm ring-1 ring-border"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Gula Cair (QC-017 Rev 01)
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-muted/40 px-3 py-1.5 rounded-lg border border-border">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Bulan:</span>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="bg-transparent text-xs font-medium focus:outline-none"
            />
          </div>
          <div className="relative">
            <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-muted-foreground" />
            <Input
              placeholder="Cari log..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 text-xs h-9 w-[180px]"
            />
          </div>
        </div>
      </div>

      {/* Content: VMD Verification */}
      {activeTab === "vmd" && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left [&_tbody_tr]:transition-colors">
                <thead className="bg-muted/70 text-muted-foreground font-semibold text-[11px] uppercase tracking-wide border-b border-border [&_th]:align-middle">
                  <tr>
                    <th className="py-2.5 px-3">No. Dokumen</th>
                    <th className="py-2.5 px-3">Tanggal & Jam</th>
                    <th className="py-2.5 px-3">Round</th>
                    <th className="py-2.5 px-3">Kategori Kemasan</th>
                    <th className="py-3 px-3 text-center">Uji Fe (Alarm / Stop)</th>
                    <th className="py-3 px-3 text-center">Uji Non-Fe (Alarm / Stop)</th>
                    <th className="py-3 px-3 text-center">Uji SS (Alarm / Stop)</th>
                    <th className="py-2.5 px-3">PIC / QC</th>
                    <th className="py-2.5 px-3 text-center">Status CCP</th>
                    <th className="py-2.5 px-3">Status Dok</th>
                    <th className="py-2.5 px-3">Audit Trail</th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {isLoading ? (
                    <tr>
                      <td colSpan={12} className="text-center py-8 text-muted-foreground">
                        Memuat verifikasi metal detector...
                      </td>
                    </tr>
                  ) : verifLogs.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="text-center py-8 text-muted-foreground">
                        Belum ada data verifikasi metal detector untuk filter ini.
                      </td>
                    </tr>
                  ) : (
                    verifLogs.map((log) => {
                      const isFail = log.overallStatus === "failed";
                      return (
                        <tr key={log.id} className={`hover:bg-muted/40 ${isFail ? "bg-red-50/60" : ""}`}>
                          <td className="py-3 px-3 font-mono font-semibold whitespace-nowrap text-foreground">{log.documentNo}</td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {log.checkDate} <span className="text-muted-foreground">({log.checkTime})</span>
                          </td>
                          <td className="py-3 px-3 font-semibold whitespace-nowrap">Monitoring #{log.monitoringRound}</td>
                          <td className="py-3 px-3 whitespace-nowrap">{log.packageCategory}</td>

                          {/* Fe */}
                          <td className="py-2.5 px-3 text-center">
                            <TestBadge passed={log.fePassed} size={log.feTestPieceSize} />
                          </td>

                          {/* Non-Fe */}
                          <td className="py-2.5 px-3 text-center">
                            <TestBadge passed={log.nonFePassed} size={log.nonFeTestPieceSize} />
                          </td>

                          {/* SS */}
                          <td className="py-2.5 px-3 text-center">
                            <TestBadge passed={log.ssPassed} size={log.ssTestPieceSize} />
                          </td>

                          <td className="py-3 px-3">
                            {log.picName || "-"} <span className="text-muted-foreground">/ {log.qcVerifierName || "-"}</span>
                            {log.qaVerifiedBy && (
                              <span className="block text-[10px] text-emerald-700">QA: {log.qaVerifiedBy}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {isFail ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap">
                                <AlertTriangle className="h-3 w-3" />
                                CCP Gagal
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                                <CheckCircle2 className="h-3 w-3" />
                                Lolos CCP
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <DocumentLockBadge status={log.documentStatus} postedBy={log.postedBy} postedAt={log.postedAt} />
                          </td>
                          <td className="py-2.5 px-3">
                            <AuditTrailCell
                              createdAt={log.createdAt}
                              createdBy={log.createdBy}
                              updatedAt={log.updatedAt}
                              updatedBy={log.updatedBy}
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <DocumentRowActions
                                status={log.documentStatus}
                                posting={postingId === log.id}
                                onPost={() => handlePostVerif(log.id)}
                                onEdit={() => openEditVerif(log)}
                                onCopy={() => { openEditVerif(log); setEditVerif(null); setVerifForm((f) => ({ ...f, checkDate: new Date().toISOString().slice(0, 10) })); }}
                                onPrint={() =>
                                  printQcRecord({
                                    title: "Verifikasi Metal Detector (QC-017-VMD)",
                                    docCode: "QC-017-VMD",
                                    revision: log.revisionCode || (log.productType === "gula_cair" ? "01" : "03"),
                                    isCcp: true,
                                    record: log,
                                  })
                                }
                                onDelete={() => handleDeleteVerif(log)}
                              />
                              {!log.qaVerifiedBy && (
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-7 w-7 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                                  title="Verifikasi QA (VMD)"
                                  onClick={async () => {
                                    try {
                                      await qcApi.verifyQADocument("vmd", log.id);
                                      fetchData();
                                    } catch (err) {
                                      await alert(formatActionError("Gagal verifikasi QA VMD", err));
                                    }
                                  }}
                                >
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Content: CPP Cleaning */}
      {activeTab === "cpp" && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left [&_tbody_tr]:transition-colors">
                <thead className="bg-muted/70 text-muted-foreground font-semibold text-[11px] uppercase tracking-wide border-b border-border [&_th]:align-middle">
                  <tr>
                    <th rowSpan={2} className="py-2 px-2">No. Dokumen</th>
                    <th rowSpan={2} className="py-2 px-2">Tanggal</th>
                    <th rowSpan={2} className="py-2 px-2">Alat / Lokasi</th>
                    <th rowSpan={2} className="py-2 px-2">Nama Produk</th>
                    <th rowSpan={2} className="py-2 px-2">Kode Barang</th>
                    <th rowSpan={2} className="py-2 px-2">Customer</th>
                    <th rowSpan={2} className="py-2 px-2 text-center">Jumlah</th>
                    <th colSpan={4} className="py-1 px-2 text-center border-l border-border">Pemakaian</th>
                    <th className="py-1 px-2 text-center border-l border-border">Pembersihan</th>
                    <th rowSpan={2} className="py-2 px-2 border-l border-border">PIC</th>
                    <th rowSpan={2} className="py-2 px-2 text-center">Status</th>
                    <th rowSpan={2} className="py-2 px-2">Status Dok</th>
                    <th rowSpan={2} className="py-2 px-2">Audit Trail</th>
                    <th rowSpan={2} className="py-2 px-2 text-center">Aksi</th>
                  </tr>
                  <tr>
                    <th className="py-1 px-2 text-center border-l border-border">Jam (WIB)</th>
                    <th className="py-1 px-2">Temuan</th>
                    <th className="py-1 px-2">Hasil Analisa</th>
                    <th className="py-1 px-2">Tindakan Perbaikan</th>
                    <th className="py-1 px-2 text-center border-l border-border">Jam (WIB)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {isLoading ? (
                    <tr>
                      <td colSpan={17} className="text-center py-8 text-muted-foreground">
                        Memuat catatan pemakaian & pembersihan alat...
                      </td>
                    </tr>
                  ) : filteredCleaningLogs.length === 0 ? (
                    <tr>
                      <td colSpan={17} className="text-center py-8 text-muted-foreground">
                        Belum ada catatan CPP untuk periode / filter ini.
                      </td>
                    </tr>
                  ) : (
                    filteredCleaningLogs.map((log) => {
                      const key = cppSheetKey(log);
                      const hasIssue = log.overallStatus !== "passed";
                      return (
                        <tr key={log.id} className={`hover:bg-muted/40 ${hasIssue ? "bg-red-50/60" : ""}`}>
                          <td className="py-2 px-2 font-mono font-medium">{log.documentNo}</td>
                          <td className="py-2 px-2 whitespace-nowrap">{fmtDate(log.checkDate)}</td>
                          <td className="py-2 px-2">
                            <span className="font-medium">{key === "X-Ray" ? "X-Ray" : "Metal Detector"}</span>
                            <span className="block text-muted-foreground text-[10px]">{cppLocationLabel(key)}</span>
                          </td>
                          <td className="py-2 px-2">{log.productName || "-"}</td>
                          <td className="py-2 px-2 font-mono">{log.batchNo || "-"}</td>
                          <td className="py-2 px-2">{log.customerName || "-"}</td>
                          <td className="py-2 px-2 text-center">{log.quantity || "-"}</td>
                          <td className="py-2 px-2 text-center whitespace-nowrap border-l border-border">
                            {log.startTime} - {log.endTime}
                          </td>
                          <td className="py-2 px-2 max-w-[160px]">{log.finding || "-"}</td>
                          <td className="py-2 px-2 max-w-[160px]">{log.analysisResult || "-"}</td>
                          <td className="py-2 px-2 max-w-[160px]">{log.correctiveAction || "-"}</td>
                          <td className="py-2 px-2 text-center whitespace-nowrap border-l border-border">
                            {log.cleaningStartTime || log.cleaningEndTime
                              ? `${log.cleaningStartTime || "?"} - ${log.cleaningEndTime || "?"}`
                              : "-"}
                          </td>
                          <td className="py-2 px-2 border-l border-border">
                            {log.operatorName}
                            {log.qcInspectorName && (
                              <span className="block text-muted-foreground text-[10px]">QA: {log.qcInspectorName}</span>
                            )}
                          </td>
                          <td className="py-2 px-2 text-center">{cppStatusBadge(log.overallStatus)}</td>
                          <td className="py-2 px-2">
                            <DocumentLockBadge status={log.documentStatus} postedBy={log.postedBy} postedAt={log.postedAt} />
                          </td>
                          <td className="py-2 px-2">
                            <AuditTrailCell
                              createdAt={log.createdAt}
                              createdBy={log.createdBy}
                              updatedAt={log.updatedAt}
                              updatedBy={log.updatedBy}
                            />
                          </td>
                          <td className="py-2 px-2 text-center whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <DocumentRowActions
                                status={log.documentStatus}
                                posting={postingId === log.id}
                                onPost={() => handlePostCleaning(log.id)}
                                onEdit={() => openEditCleaning(log)}
                                onCopy={() => { openEditCleaning(log); setEditingCleaningId(null); setEditingCleaningItem(null); setCleaningForm((f) => ({ ...f, checkDate: new Date().toISOString().slice(0, 10) })); }}
                                onPrint={() =>
                                  printQcRecord({
                                    title: "Pembersihan Metal Detector (PRO-007-CPP)",
                                    docCode: "PRO-007-CPP",
                                    revision: log.revisionCode || "01",
                                    record: log,
                                  })
                                }
                                onDelete={() => handleDeleteCleaning(log)}
                              />
                              {!log.qaVerifiedBy && (
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-7 w-7 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                                  title="Verifikasi QA (CPP)"
                                  onClick={async () => {
                                    try {
                                      await qcApi.verifyQADocument("cpp", log.id);
                                      fetchData();
                                    } catch (err) {
                                      await alert(formatActionError("Gagal verifikasi QA CPP", err));
                                    }
                                  }}
                                >
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modal Dialog: VMD Verifikasi CCP */}
      <GlobalModal
        open={isVerifOpen}
        onOpenChange={setIsVerifOpen}
        size="xl"
        bodyClassName="space-y-4"
        title={<span className="flex items-center gap-2 text-base"><Zap className="h-5 w-5 text-amber-500" />
              {editVerif ? `Edit Verifikasi Metal Detector (${editVerif.documentNo})` : "Catat Verifikasi Metal Detector CCP (Form QC-017-VMD)"}</span>}
      >

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs py-2">
            <div>
              <label className="font-semibold block mb-1">Tanggal</label>
              <Input
                type="date"
                value={verifForm.checkDate}
                onChange={(e) => setVerifForm({ ...verifForm, checkDate: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Jam Cek</label>
              <Input
                type="time"
                value={verifForm.checkTime}
                onChange={(e) => setVerifForm({ ...verifForm, checkTime: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Monitoring Ke</label>
              <Input
                type="number"
                value={verifForm.monitoringRound}
                onChange={(e) => setVerifForm({ ...verifForm, monitoringRound: parseInt(e.target.value) || 1 })}
                className="text-xs h-8"
              />
            </div>

            <div>
              <label className="font-semibold block mb-1">Status Fairtrade</label>
              <select
                value={verifForm.fairtradeStatus || ""}
                onChange={(e) => setVerifForm({ ...verifForm, fairtradeStatus: e.target.value })}
                className="w-full text-xs h-8 border rounded-md px-2 bg-background"
              >
                <option value="">FAIRTRADE / NON FAIRTRADE</option>
                <option value="FAIRTRADE">FAIRTRADE</option>
                <option value="NON FAIRTRADE">NON FAIRTRADE</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              {productType === "gula_cair" ? (
                (() => {
                  const gcSizes = resolveVmdTestSizes("gula_cair", "Gula Cair");
                  return (
                    <div className="p-2 rounded-md bg-blue-50 border border-blue-200 text-xs text-blue-900">
                      Test Piece Gula Cair (QC-017 Rev 01): <strong>Fe ≥ {gcSizes.fe}</strong>, <strong>Non-Fe ≥ {gcSizes.nonFe}</strong>, <strong>SS ≥ {gcSizes.ss}</strong> (Lokasi: Gula Cair).
                    </div>
                  );
                })()
              ) : (
                (() => {
                  const leSizes = resolveVmdTestSizes("gula_semut", "<= 12.5 kg");
                  const gtSizes = resolveVmdTestSizes("gula_semut", "> 12.5 kg");
                  return (
                    <>
                      <label className="font-semibold block mb-1">Ukuran Kemasan</label>
                      <select
                        value={verifForm.packageCategory}
                        onChange={(e) => {
                          const val = e.target.value;
                          const d = resolveVmdTestSizes("gula_semut", val);
                          setVerifForm({
                            ...verifForm,
                            packageCategory: val,
                            feTestPieceSize: d.fe,
                            nonFeTestPieceSize: d.nonFe,
                            ssTestPieceSize: d.ss,
                          });
                        }}
                        className="w-full text-xs h-8 border rounded-md px-2 bg-background"
                      >
                        <option value="<= 12.5 kg">
                          Kemasan &le; 12.5 kg (Fe &ge;{leSizes.fe}, Non-Fe &ge;{leSizes.nonFe}, SS &ge;{leSizes.ss})
                        </option>
                        <option value="> 12.5 kg">
                          Kemasan &gt; 12.5 kg (Fe &ge;{gtSizes.fe}, Non-Fe &ge;{gtSizes.nonFe}, SS &ge;{gtSizes.ss})
                        </option>
                      </select>
                    </>
                  );
                })()
              )}
            </div>

            {/* Test Piece 1: Fe */}
            <div className="sm:col-span-3 border-t pt-2 mt-1">
              <span className="font-bold text-amber-700 uppercase text-[10px]">
                1. Test Piece: Fe (Ferrous)
              </span>
            </div>
            <div className="sm:col-span-3 flex flex-wrap items-center gap-4 bg-muted/30 p-2 rounded-lg">
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={verifForm.feAlarmTriggered}
                  onChange={(e) => setVerifForm({ ...verifForm, feAlarmTriggered: e.target.checked })}
                  className="rounded text-primary"
                />
                Alarm Bunyi
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={verifForm.feConveyorStopped}
                  onChange={(e) => setVerifForm({ ...verifForm, feConveyorStopped: e.target.checked })}
                  className="rounded text-primary"
                />
                Konveyor Berhenti
              </label>
              <div className="flex items-center gap-1.5 ml-auto">
                <label className="text-[11px] font-medium text-muted-foreground whitespace-nowrap">Ukuran:</label>
                <Input
                  value={verifForm.feTestPieceSize || ""}
                  onChange={(e) => setVerifForm({ ...verifForm, feTestPieceSize: e.target.value })}
                  placeholder="Contoh: 2 mm"
                  className="text-xs h-7 w-28 bg-background"
                />
              </div>
            </div>

            {/* Test Piece 2: Non-Fe */}
            <div className="sm:col-span-3 border-t pt-2 mt-1">
              <span className="font-bold text-cyan-700 uppercase text-[10px]">
                2. Test Piece: Non-Fe (Non-Ferrous)
              </span>
            </div>
            <div className="sm:col-span-3 flex flex-wrap items-center gap-4 bg-muted/30 p-2 rounded-lg">
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={verifForm.nonFeAlarmTriggered}
                  onChange={(e) => setVerifForm({ ...verifForm, nonFeAlarmTriggered: e.target.checked })}
                  className="rounded text-primary"
                />
                Alarm Bunyi
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={verifForm.nonFeConveyorStopped}
                  onChange={(e) => setVerifForm({ ...verifForm, nonFeConveyorStopped: e.target.checked })}
                  className="rounded text-primary"
                />
                Konveyor Berhenti
              </label>
              <div className="flex items-center gap-1.5 ml-auto">
                <label className="text-[11px] font-medium text-muted-foreground whitespace-nowrap">Ukuran:</label>
                <Input
                  value={verifForm.nonFeTestPieceSize || ""}
                  onChange={(e) => setVerifForm({ ...verifForm, nonFeTestPieceSize: e.target.value })}
                  placeholder="Contoh: 2 mm"
                  className="text-xs h-7 w-28 bg-background"
                />
              </div>
            </div>

            {/* Test Piece 3: SS */}
            <div className="sm:col-span-3 border-t pt-2 mt-1">
              <span className="font-bold text-emerald-700 uppercase text-[10px]">
                3. Test Piece: SS (Stainless Steel)
              </span>
            </div>
            <div className="sm:col-span-3 flex flex-wrap items-center gap-4 bg-muted/30 p-2 rounded-lg">
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={verifForm.ssAlarmTriggered}
                  onChange={(e) => setVerifForm({ ...verifForm, ssAlarmTriggered: e.target.checked })}
                  className="rounded text-primary"
                />
                Alarm Bunyi
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={verifForm.ssConveyorStopped}
                  onChange={(e) => setVerifForm({ ...verifForm, ssConveyorStopped: e.target.checked })}
                  className="rounded text-primary"
                />
                Konveyor Berhenti
              </label>
              <div className="flex items-center gap-1.5 ml-auto">
                <label className="text-[11px] font-medium text-muted-foreground whitespace-nowrap">Ukuran:</label>
                <Input
                  value={verifForm.ssTestPieceSize || ""}
                  onChange={(e) => setVerifForm({ ...verifForm, ssTestPieceSize: e.target.value })}
                  placeholder="Contoh: 3,5 mm"
                  className="text-xs h-7 w-28 bg-background"
                />
              </div>
            </div>

            <div className="sm:col-span-3 border-t pt-2 mt-1">
              <span className="font-bold text-muted-foreground uppercase text-[10px]">PIC & Tindakan Perbaikan</span>
            </div>
            <div>
              <label className="font-semibold block mb-1">Nama PIC</label>
              <Input
                value={verifForm.picName}
                onChange={(e) => setVerifForm({ ...verifForm, picName: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Verifikator QC</label>
              <Input
                value={verifForm.qcVerifierName || ""}
                onChange={(e) => setVerifForm({ ...verifForm, qcVerifierName: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Tindakan Perbaikan (Bila Gagal)</label>
              <Input
                value={verifForm.correctiveAction || ""}
                onChange={(e) => setVerifForm({ ...verifForm, correctiveAction: e.target.value })}
                placeholder="Reset sensor / re-adjust"
                className="text-xs h-8"
              />
            </div>
          </div>

          {editVerif && (
            <AuditTrailPanel
              createdAt={editVerif.createdAt}
              createdBy={editVerif.createdBy}
              updatedAt={editVerif.updatedAt}
              updatedBy={editVerif.updatedBy}
              documentStatus={editVerif.documentStatus}
              postedAt={editVerif.postedAt}
              postedBy={editVerif.postedBy}
              isOverrideMode={isDocumentFinal(editVerif.documentStatus)}
            />
          )}

          <GlobalModalFooter>
            <Button variant="outline" size="sm" onClick={() => setIsVerifOpen(false)}>
              Batal
            </Button>
            <Button size="sm" onClick={handleSaveVerif} className="bg-primary">
              {editVerif ? "Simpan Perubahan" : "Simpan Draft VMD"}
            </Button>
          </GlobalModalFooter>
        </GlobalModal>

      {/* Modal Dialog: CPP Pembersihan */}
      <GlobalModal
        open={isCleaningOpen}
        onOpenChange={setIsCleaningOpen}
        size="3xl"
        bodyClassName="space-y-4"
        title={<span className="flex items-center gap-2 text-base"><Sparkles className="h-5 w-5 text-cyan-500" />
              {editingCleaningId ? "Edit" : "Catat"} Pemakaian & Pembersihan Alat (Form PRO-007-CPP Rev. 01)</span>}
      >

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs py-2">
            {/* Header form */}
            <div className="sm:col-span-2 lg:col-span-4">
              <span className="font-bold text-muted-foreground uppercase text-[10px]">Identitas Alat</span>
            </div>
            <div>
              <label className="font-semibold block mb-1">Nama Alat</label>
              <select
                value={cleaningForm.equipmentName}
                onChange={(e) => {
                  const equipmentName = e.target.value;
                  setCleaningForm({
                    ...cleaningForm,
                    equipmentName,
                    location: equipmentName === "X-Ray" ? "R. Packing" : cleaningForm.location,
                  });
                }}
                className="w-full text-xs h-8 border rounded-md px-2 bg-background"
              >
                <option value="Metal Detector">Metal Detector</option>
                <option value="X-Ray">X-Ray</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Lokasi</label>
              <select
                value={cleaningForm.location}
                onChange={(e) => setCleaningForm({ ...cleaningForm, location: e.target.value })}
                className="w-full text-xs h-8 border rounded-md px-2 bg-background"
              >
                <option value="R. Packing">R. Packing</option>
                {cleaningForm.equipmentName !== "X-Ray" && <option value="R. Gula Cair">R. Gula Cair</option>}
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">No Mesin</label>
              <Input
                value={cleaningForm.machineNo || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, machineNo: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Tanggal *</label>
              <Input
                type="date"
                value={cleaningForm.checkDate}
                onChange={(e) => setCleaningForm({ ...cleaningForm, checkDate: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Status Fairtrade</label>
              <select
                value={cleaningForm.fairtradeStatus || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, fairtradeStatus: e.target.value })}
                className="w-full text-xs h-8 border rounded-md px-2 bg-background"
              >
                <option value="">FAIRTRADE / NON FAIRTRADE</option>
                <option value="FAIRTRADE">FAIRTRADE</option>
                <option value="NON FAIRTRADE">NON FAIRTRADE</option>
              </select>
            </div>

            {/* Produk */}
            <div className="sm:col-span-2 lg:col-span-4 border-t pt-2 mt-1">
              <span className="font-bold text-muted-foreground uppercase text-[10px]">Produk</span>
            </div>
            <div>
              <label className="font-semibold block mb-1">Nama Produk</label>
              <Input
                value={cleaningForm.productName || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, productName: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Kode Barang</label>
              <Input
                value={cleaningForm.batchNo || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, batchNo: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Customer</label>
              <Input
                value={cleaningForm.customerName || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, customerName: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Jumlah</label>
              <Input
                value={cleaningForm.quantity || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, quantity: e.target.value })}
                placeholder="mis. 40 sak"
                className="text-xs h-8"
              />
            </div>

            {/* Pemakaian */}
            <div className="sm:col-span-2 lg:col-span-4 border-t pt-2 mt-1">
              <span className="font-bold text-amber-700 uppercase text-[10px]">Pemakaian</span>
            </div>
            <div>
              <label className="font-semibold block mb-1">Jam Mulai (WIB) *</label>
              <Input
                type="time"
                value={cleaningForm.startTime}
                onChange={(e) => setCleaningForm({ ...cleaningForm, startTime: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Jam Selesai (WIB) *</label>
              <Input
                type="time"
                value={cleaningForm.endTime}
                onChange={(e) => setCleaningForm({ ...cleaningForm, endTime: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold block mb-1">Temuan</label>
              <Input
                value={cleaningForm.finding || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, finding: e.target.value })}
                placeholder="Kosongkan / '-' bila tidak ada temuan"
                className="text-xs h-8"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold block mb-1">Hasil Analisa</label>
              <Input
                value={cleaningForm.analysisResult || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, analysisResult: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold block mb-1">Tindakan Perbaikan</label>
              <Input
                value={cleaningForm.correctiveAction || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, correctiveAction: e.target.value })}
                className="text-xs h-8"
              />
            </div>

            {/* Pembersihan */}
            <div className="sm:col-span-2 lg:col-span-4 border-t pt-2 mt-1">
              <span className="font-bold text-cyan-700 uppercase text-[10px]">Pembersihan</span>
            </div>
            <div>
              <label className="font-semibold block mb-1">Jam Mulai (WIB)</label>
              <Input
                type="time"
                value={cleaningForm.cleaningStartTime || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, cleaningStartTime: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Jam Selesai (WIB)</label>
              <Input
                type="time"
                value={cleaningForm.cleaningEndTime || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, cleaningEndTime: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Kebersihan Sensor</label>
              <select
                value={cleaningForm.sensorCleanliness}
                onChange={(e) => setCleaningForm({ ...cleaningForm, sensorCleanliness: e.target.value })}
                className="w-full text-xs h-8 border rounded-md px-2 bg-background"
              >
                <option value="Bersih">Bersih</option>
                <option value="Perlu Dibersihkan">Perlu Dibersihkan</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Kondisi Fisik</label>
              <select
                value={cleaningForm.physicalCondition}
                onChange={(e) => setCleaningForm({ ...cleaningForm, physicalCondition: e.target.value })}
                className="w-full text-xs h-8 border rounded-md px-2 bg-background"
              >
                <option value="Normal">Normal</option>
                <option value="Cacat">Cacat</option>
                <option value="Kabel Terbuka">Kabel Terbuka</option>
              </select>
            </div>

            {/* PIC & QA */}
            <div className="sm:col-span-2 lg:col-span-4 border-t pt-2 mt-1">
              <span className="font-bold text-muted-foreground uppercase text-[10px]">PIC & Diketahui Oleh QA</span>
            </div>
            <div>
              <label className="font-semibold block mb-1">PIC *</label>
              <Input
                value={cleaningForm.operatorName}
                onChange={(e) => setCleaningForm({ ...cleaningForm, operatorName: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">QA</label>
              <Input
                value={cleaningForm.qcInspectorName || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, qcInspectorName: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Tgl. Diketahui QA</label>
              <Input
                type="date"
                value={cleaningForm.qaVerifiedDate || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, qaVerifiedDate: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Catatan</label>
              <Input
                value={cleaningForm.notes || ""}
                onChange={(e) => setCleaningForm({ ...cleaningForm, notes: e.target.value })}
                className="text-xs h-8"
              />
            </div>
          </div>

          {editingCleaningItem && (
            <AuditTrailPanel
              createdAt={editingCleaningItem.createdAt}
              createdBy={editingCleaningItem.createdBy}
              updatedAt={editingCleaningItem.updatedAt}
              updatedBy={editingCleaningItem.updatedBy}
              documentStatus={editingCleaningItem.documentStatus}
              postedAt={editingCleaningItem.postedAt}
              postedBy={editingCleaningItem.postedBy}
              isOverrideMode={isDocumentFinal(editingCleaningItem.documentStatus)}
            />
          )}

          <GlobalModalFooter>
            <Button variant="outline" size="sm" onClick={() => setIsCleaningOpen(false)}>
              Batal
            </Button>
            <Button size="sm" onClick={handleSaveCleaning} className="bg-primary">
              {editingCleaningId ? "Simpan Perubahan" : "Simpan Data CPP"}
            </Button>
          </GlobalModalFooter>
        </GlobalModal>
    </div>
  );
}
