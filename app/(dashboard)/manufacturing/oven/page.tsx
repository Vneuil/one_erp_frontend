"use client";

import * as React from "react";
import {
  Flame,
  Plus,
  Printer,
  Calendar,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Activity,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { EmployeeSelect, BatchSelect } from "@/components/qc/master-pickers";
import { errText, useReport } from "@/components/reports/report-ui";
import {
  manufacturingApi,
  OvenProductionLogItem,
  CreateOvenLogInput,
  OvenCycleItem,
} from "@/lib/api/manufacturing";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { useDocumentCompanyHeader } from "@/lib/utils/document-company-header";
import { TrayGrid, emptyTrayRows, filledTrays, invalidTrayRows, summarizeCycle } from "./_components/tray-grid";

const selectCls = "w-full h-9 px-3 rounded-lg border border-border bg-white text-xs text-foreground focus:ring-1 focus:ring-primary";

const newCycle = (cycleNumber: number, timeIn: string, timeOut: string): OvenCycleItem => ({
  cycleNumber,
  timeIn,
  timeOut,
  temperature: 65,
  trays: emptyTrayRows(),
  trayWeight: 0,
  paperWeight: 0,
  grossInWeight: 0,
  grossOutWeight: 0,
  netWetWeight: 0,
  netDryWeight: 0,
  moistureLossPercent: 0,
  notes: "",
});

export default function OvenProductionPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const { header: companyHeader } = useDocumentCompanyHeader();
  const [reload, setReload] = React.useState(0);
  const [filterDate, setFilterDate] = React.useState("");
  const [filterOven, setFilterOven] = React.useState("");

  const { data: rawLogs, loading, error } = useReport(
    `mfg-oven-logs|${reload}|${filterDate}|${filterOven}`,
    () => manufacturingApi.listOvenLogs({ date: filterDate || undefined, ovenNumber: filterOven || undefined }).then((r) => r.data || [])
  );
  const logs: OvenProductionLogItem[] = rawLogs ?? [];

  // Print state
  const [printLog, setPrintLog] = React.useState<OvenProductionLogItem | null>(null);

  // New / Edit Dialog State
  const [isOpen, setIsOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<OvenProductionLogItem | null>(null);
  const [postingId, setPostingId] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const [formData, setFormData] = React.useState<CreateOvenLogInput>({
    date: new Date().toISOString().slice(0, 10),
    ovenNumber: "Oven 01",
    operatorName: "Operator Oven",
    shift: "Shift 1 (Pagi)",
    orderNumber: "",
    notes: "",
    cycles: [newCycle(1, "08:00", "11:30")],
  });

  const handleOpenDialog = () => {
    setEditTarget(null);
    setFormData({
      date: new Date().toISOString().slice(0, 10),
      ovenNumber: "Oven 01",
      operatorName: "Operator Oven",
      shift: "Shift 1 (Pagi)",
      orderNumber: "",
      notes: "",
      cycles: [newCycle(1, "08:00", "11:30")],
    });
    setFormError(null);
    setIsOpen(true);
  };

  const handleOpenEdit = (r: OvenProductionLogItem) => {
    setEditTarget(r);
    setFormData({
      date: r.date?.slice(0, 10) || new Date().toISOString().slice(0, 10),
      ovenNumber: r.ovenNumber || "Oven 01",
      operatorName: r.operatorName || "",
      shift: r.shift || "Shift 1 (Pagi)",
      orderNumber: r.orderNumber || "",
      notes: r.notes || "",
      cycles: (r.cycles && r.cycles.length > 0 ? r.cycles : []).map((c, idx) => ({
        cycleNumber: c.cycleNumber || idx + 1,
        timeIn: c.timeIn,
        timeOut: c.timeOut,
        temperature: c.temperature,
        finalTemperature: c.finalTemperature || undefined,
        trayCount: c.trayCount,
        trays: c.trays?.length ? c.trays : emptyTrayRows(),
        trayWeight: c.trayWeight,
        paperWeight: c.paperWeight,
        grossInWeight: c.grossInWeight,
        grossOutWeight: c.grossOutWeight,
        netWetWeight: c.netWetWeight,
        netDryWeight: c.netDryWeight,
        moistureLossPercent: c.moistureLossPercent,
        moistureContent: c.moistureContent || undefined,
        notes: c.notes,
      })),
    });
    setFormError(null);
    setIsOpen(true);
  };

  const addCycle = () => {
    setFormData((prev) => ({
      ...prev,
      cycles: [...(prev.cycles || []), newCycle((prev.cycles?.length || 0) + 1, "12:00", "15:30")],
    }));
  };

  const removeCycle = (idx: number) => {
    setFormData((prev) => ({
      ...prev,
      cycles: (prev.cycles || []).filter((_, i) => i !== idx),
    }));
  };

  const updateCycle = (idx: number, updates: Partial<OvenCycleItem>) => {
    setFormData((prev) => ({
      ...prev,
      cycles: (prev.cycles || []).map((c, i) => (i === idx ? { ...c, ...updates } : c)),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.cycles || formData.cycles.length === 0) {
      setFormError("Minimal satu siklus pengeringan oven wajib dicatat");
      return;
    }
    for (const c of formData.cycles) {
      const bad = invalidTrayRows(c.trays);
      if (bad.length > 0) {
        setFormError(`Siklus #${c.cycleNumber}: lengkapi berat kotor & berat loyang pada loyang ${bad.join(", ")} (berat loyang harus lebih kecil dari berat kotor).`);
        return;
      }
      if (summarizeCycle(c).netDryWeight <= 0) {
        setFormError(`Siklus #${c.cycleNumber}: belum ada penimbangan loyang.`);
        return;
      }
    }
    const payload: CreateOvenLogInput = {
      ...formData,
      cycles: formData.cycles.map((c) => {
        const { lossKg, ...totals } = summarizeCycle(c);
        void lossKg;
        const trays = filledTrays(c.trays);
        return { ...c, ...totals, trays: trays.length > 0 ? trays : undefined };
      }),
    };
    setIsSubmitting(true);
    setFormError(null);
    try {
      if (editTarget) {
        await manufacturingApi.updateOvenLog(editTarget.id, payload);
      } else {
        await manufacturingApi.createOvenLog(payload);
      }
      setEditTarget(null);
      setIsOpen(false);
      setReload((v) => v + 1);
    } catch (err) {
      setFormError(errText(err, "Gagal mencatat laporan harian oven"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePost = async (id: string) => {
    setPostingId(id);
    try {
      await manufacturingApi.postOvenLog(id);
      setReload((v) => v + 1);
    } catch (err) {
      await alert(errText(err, "Gagal memposting LHO"));
    } finally {
      setPostingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Laporan Oven",
      message: "Hapus laporan harian oven (LHO) ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await manufacturingApi.deleteOvenLog(id);
      setReload((v) => v + 1);
    } catch (err) {
      await alert(errText(err, "Gagal menghapus LHO"));
    }
  };

  const triggerPrint = (log: OvenProductionLogItem) => {
    setPrintLog(log);
    setTimeout(() => {
      window.print();
    }, 200);
  };

  const totalWetWeightSum = logs.reduce((acc, l) => acc + l.totalWetWeight, 0);
  const totalDryWeightSum = logs.reduce((acc, l) => acc + l.totalDryWeight, 0);
  const totalCyclesSum = logs.reduce((acc, l) => acc + l.totalCycles, 0);

  const columns: Column<OvenProductionLogItem>[] = [
    {
      key: "logNo",
      header: "No. LHO & Tanggal",
      render: (r: OvenProductionLogItem) => (
        <div>
          <div className="font-mono font-bold text-foreground text-xs">{r.logNo}</div>
          <div className="text-[11px] text-muted-foreground">{r.date} ({r.shift})</div>
        </div>
      ),
    },
    {
      key: "oven",
      header: "No. Oven & Operator",
      render: (r: OvenProductionLogItem) => (
        <div>
          <div className="font-semibold text-foreground text-xs flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-600" />
            {r.ovenNumber}
          </div>
          <div className="text-[11px] text-muted-foreground">Operator: {r.operatorName}</div>
        </div>
      ),
    },
    {
      key: "cycles",
      header: "Ringkasan Siklus Pengeringan",
      render: (r: OvenProductionLogItem) => (
        <div className="text-xs space-y-0.5">
          <div className="font-medium text-foreground">{r.totalCycles} Siklus Pengeringan</div>
          <div className="text-[11px] text-muted-foreground">
            Basah: <span className="font-semibold text-foreground">{r.totalWetWeight.toFixed(2)} KG</span> &rarr; Kering:{" "}
            <span className="font-semibold text-emerald-700">{r.totalDryWeight.toFixed(2)} KG</span>
          </div>
        </div>
      ),
    },
    {
      key: "loss",
      header: "Susut",
      render: (r: OvenProductionLogItem) => (
        <div className="text-xs">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold bg-amber-100 text-amber-800">
            <TrendingDown className="w-3.5 h-3.5 text-amber-600" />
            {(r.totalWetWeight - r.totalDryWeight).toFixed(2)} KG ({r.avgMoistureLoss.toFixed(2)}%)
          </span>
        </div>
      ),
    },
    {
      key: "documentStatus",
      header: "Status Dok",
      render: (r: OvenProductionLogItem) => (
        <DocumentLockBadge
          status={r.documentStatus}
          postedBy={r.postedBy}
          postedAt={r.postedAt}
        />
      ),
    },
    {
      key: "audit",
      header: "Audit Trail",
      render: (r: OvenProductionLogItem) => (
        <AuditTrailCell
          createdAt={r.createdAt}
          createdBy={r.createdBy}
          updatedAt={r.updatedAt}
          updatedBy={r.updatedBy}
        />
      ),
    },
    {
      key: "action",
      header: "Aksi",
      align: "right",
      render: (r: OvenProductionLogItem) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => triggerPrint(r)}
            className="h-7 text-xs gap-1 text-muted-foreground hover:text-foreground"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak LHO
          </Button>
          <DocumentRowActions
            status={r.documentStatus}
            posting={postingId === r.id}
            onEdit={() => handleOpenEdit(r)}
            onPost={() => handlePost(r.id)}
            onDelete={() => handleDelete(r.id)}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Screen Header */}
      <div className="print:hidden">
        <PageHeader
          title="Laporan Harian Produksi Oven (LHO)"
          description="Pencatatan siklus oven pengering gula semut: suhu operasional, penimbangan kotor/bersih, tare loyang & kertas, serta penghitungan susut kadar air harian (Doc: LHO)."
        >
          <Button size="sm" onClick={handleOpenDialog} className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white">
            <Plus className="w-4 h-4" />
            Catat Siklus Oven Baru
          </Button>
        </PageHeader>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 print:hidden">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Siklus Selesai</p>
              <p className="text-2xl font-bold text-foreground mt-1">{totalCyclesSum} Siklus</p>
            </div>
            <Flame className="w-8 h-8 text-amber-500/40" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Bahan Basah Masuk Oven</p>
              <p className="text-2xl font-bold text-foreground mt-1">{totalWetWeightSum.toFixed(2)} KG</p>
            </div>
            <Activity className="w-8 h-8 text-blue-500/40" />
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-emerald-500">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Hasil Kering Keluar Oven</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{totalDryWeightSum.toFixed(2)} KG</p>
            </div>
            <CheckCircle2 className="w-8 h-8 text-emerald-500/40" />
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Penguapan Air (Susut)</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">
                {(totalWetWeightSum - totalDryWeightSum).toFixed(2)} KG
              </p>
            </div>
            <TrendingDown className="w-8 h-8 text-amber-500/40" />
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card className="print:hidden">
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <Input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="h-9 w-40 text-xs"
              />
            </div>
            <select
              value={filterOven}
              onChange={(e) => setFilterOven(e.target.value)}
              className="h-9 px-3 rounded-lg border border-border bg-white text-xs"
            >
              <option value="">Semua Mesin Oven</option>
              <option value="Oven 01">Oven 01</option>
              <option value="Oven 02">Oven 02</option>
              <option value="Oven 03">Oven 03</option>
            </select>
            {(filterDate || filterOven) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFilterDate("");
                  setFilterOven("");
                }}
                className="text-xs text-muted-foreground"
              >
                Reset Filter
              </Button>
            )}
          </div>
          <div className="text-xs text-muted-foreground">
            Menampilkan <span className="font-semibold text-foreground">{logs.length}</span> laporan harian
          </div>
        </CardContent>
      </Card>

      {/* Table in Screen Mode */}
      <div className="print:hidden">
        <DataTable
          columns={columns}
          data={logs}
          isLoading={loading}

        />
      </div>

      {/* Printable View: Official LAPORAN HARIAN PRODUKSI OVEN (LHO) */}
      {printLog && (
        <div className="hidden print:block font-serif text-black p-4 text-xs">
          <div className="border-b-2 border-black pb-2 mb-3 text-center">
            {companyHeader.companyName && (
              <h1 className="text-lg font-bold tracking-wider uppercase">{companyHeader.companyName}</h1>
            )}
            <p className="text-[11px] text-gray-700">Standard Operasional Pengeringan Gula Semut</p>
            <div className="mt-2 inline-block border border-black px-4 py-1 font-bold text-sm bg-gray-100">
              LAPORAN HARIAN PRODUKSI OVEN (LHO)
            </div>
            <div className="text-right text-[10px] mt-1 font-sans">No. Dokumen: LHO-PRO-001 / Rev 01</div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-3 text-[11px]">
            <div>
              <div><strong>Nomor LHO:</strong> {printLog.logNo}</div>
              <div><strong>Tanggal:</strong> {printLog.date} ({printLog.shift})</div>
              <div><strong>Mesin Oven:</strong> {printLog.ovenNumber}</div>
            </div>
            <div className="text-right">
              <div><strong>Operator Oven:</strong> {printLog.operatorName}</div>
              <div><strong>Kode Barang:</strong> {printLog.productCode || printLog.orderNumber || "-"}</div>
              <div><strong>Target Kadar Air:</strong> &lt; 2.0% (Standar SNI & Organik)</div>
            </div>
          </div>

          <div className="erp-table-scroll">
          <table className="w-full border-collapse border border-black text-[10px] mb-4">
            <thead>
              <tr className="bg-gray-200 text-center">
                <th className="border border-black p-1.5 w-7" rowSpan={2}>Siklus</th>
                <th className="border border-black p-1 w-14" colSpan={2}>Waktu (WIB)</th>
                <th className="border border-black p-1.5 w-12" rowSpan={2}>Suhu Awal (°C)</th>
                <th className="border border-black p-1.5 w-12" rowSpan={2}>Suhu Akhir (°C)</th>
                <th className="border border-black p-1 w-20" colSpan={2}>Tare (KG)</th>
                <th className="border border-black p-1 w-24" colSpan={2}>Sebelum Oven</th>
                <th className="border border-black p-1 w-24" colSpan={2}>Setelah Oven</th>
                <th className="border border-black p-1.5 w-14" rowSpan={2}>Susut (%)</th>
                <th className="border border-black p-1.5 w-12" rowSpan={2}>KA Akhir (%)</th>
              </tr>
              <tr className="bg-gray-100 text-center text-[9px]">
                <th className="border border-black p-1 w-10">Masuk</th>
                <th className="border border-black p-1 w-10">Keluar</th>
                <th className="border border-black p-1 w-10">Loyang</th>
                <th className="border border-black p-1 w-10">Kertas</th>
                <th className="border border-black p-1 w-12">Kotor</th>
                <th className="border border-black p-1 w-12 font-bold">Netto</th>
                <th className="border border-black p-1 w-12">Kotor</th>
                <th className="border border-black p-1 w-12 font-bold">Netto</th>
              </tr>
            </thead>
            <tbody>
              {printLog.cycles?.map((c, i) => (
                <tr key={i} className="text-center">
                  <td className="border border-black p-1 font-bold">#{c.cycleNumber}</td>
                  <td className="border border-black p-1">{c.timeIn}</td>
                  <td className="border border-black p-1">{c.timeOut}</td>
                  <td className="border border-black p-1">{c.temperature}°C</td>
                  <td className="border border-black p-1">{c.finalTemperature ? `${c.finalTemperature}°C` : "-"}</td>
                  <td className="border border-black p-1">{c.trayWeight.toFixed(2)}</td>
                  <td className="border border-black p-1">{c.paperWeight.toFixed(2)}</td>
                  <td className="border border-black p-1">{c.grossInWeight ? c.grossInWeight.toFixed(2) : "-"}</td>
                  <td className="border border-black p-1 font-bold">{c.netWetWeight.toFixed(2)}</td>
                  <td className="border border-black p-1">{c.grossOutWeight.toFixed(2)}</td>
                  <td className="border border-black p-1 font-bold bg-gray-50">{c.netDryWeight.toFixed(2)}</td>
                  <td className="border border-black p-1 font-bold text-amber-900">{c.moistureLossPercent.toFixed(2)}%</td>
                  <td className="border border-black p-1 font-mono">{c.moistureContent ? `${c.moistureContent}%` : "-"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-gray-200 font-bold text-center">
                <td className="border border-black p-1" colSpan={8}>TOTAL AKUMULASI HARIAN</td>
                <td className="border border-black p-1">{printLog.totalWetWeight.toFixed(2)} KG</td>
                <td className="border border-black p-1"></td>
                <td className="border border-black p-1 bg-yellow-100">{printLog.totalDryWeight.toFixed(2)} KG</td>
                <td className="border border-black p-1 text-amber-900">
                  {printLog.avgMoistureLoss.toFixed(2)}%
                  <br />
                  {(printLog.totalWetWeight - printLog.totalDryWeight).toFixed(2)} KG
                </td>
                <td className="border border-black p-1">Lolos</td>
              </tr>
            </tfoot>
          </table>
          </div>

          {printLog.cycles?.filter((c) => c.trays?.length).map((c) => (
            <div key={c.cycleNumber} className="mb-3">
              <p className="font-bold text-[10px] mb-1">Rincian Per Loyang — Siklus #{c.cycleNumber}</p>
              <div className="grid grid-cols-2 gap-3 items-start">
                {[0, 1].map((col) => {
                  const half = Math.ceil((c.trays?.length ?? 0) / 2);
                  return (
                    <table key={col} className="w-full border-collapse border border-black text-[9px] text-center">
                      <thead>
                        <tr className="bg-gray-200">
                          <th className="border border-black px-1 w-7">No</th>
                          <th className="border border-black px-1">Berat Kotor (KG)</th>
                          <th className="border border-black px-1">Berat Loyang (KG)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {c.trays?.slice(col * half, (col + 1) * half).map((t, i) => (
                          <tr key={i}>
                            <td className="border border-black px-1">{col * half + i + 1}</td>
                            <td className="border border-black px-1">{t.grossOutWeight?.toFixed(2)}</td>
                            <td className="border border-black px-1">{t.trayWeight?.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="grid grid-cols-2 mt-8 pt-4 text-center text-xs">
            <div>
              <p>Operator Mesin Oven:</p>
              <div className="h-16 flex items-end justify-center font-bold underline">
                ( {printLog.operatorName} )
              </div>
              <p className="text-[10px] text-gray-600">Teknisi Pengeringan</p>
            </div>
            <div>
              <p>Verifikasi Mutu & Produksi:</p>
              <div className="h-16 flex items-end justify-center font-bold underline">
                ( Spv Produksi / QC )
              </div>
              <p className="text-[10px] text-gray-600">QC & Supervisor Produksi</p>
            </div>
          </div>
        </div>
      )}

      {/* New Oven Log Dialog */}
      <GlobalModal
        open={isOpen}
        onOpenChange={setIsOpen}
        size="4xl"
        title={<span className="flex items-center gap-2 text-base"><Flame className="w-5 h-5 text-amber-600" />
              {editTarget
                ? `Edit Laporan Oven (LHO) — ${editTarget.logNo}`
                : "Catat Siklus Pengeringan Oven (LHO)"}</span>}
      >

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
                {formError}
              </div>
            )}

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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Tanggal</label>
                <Input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="mt-1 h-9 text-xs"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Mesin Oven</label>
                <select
                  value={formData.ovenNumber}
                  onChange={(e) => setFormData({ ...formData, ovenNumber: e.target.value })}
                  className={`mt-1 ${selectCls}`}
                >
                  <option value="Oven 01">Oven 01</option>
                  <option value="Oven 02">Oven 02</option>
                  <option value="Oven 03">Oven 03</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Shift Kerja</label>
                <select
                  value={formData.shift}
                  onChange={(e) => setFormData({ ...formData, shift: e.target.value })}
                  className={`mt-1 ${selectCls}`}
                >
                  <option value="Shift 1 (Pagi)">Shift 1 (Pagi 07:00 - 15:00)</option>
                  <option value="Shift 2 (Siang)">Shift 2 (Siang 15:00 - 23:00)</option>
                  <option value="Shift Lembur">Shift Lembur</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Nama Operator</label>
                <div className="mt-1">
                  <EmployeeSelect
                    value={formData.operatorName || ""}
                    onChange={(v) => setFormData({ ...formData, operatorName: v })}
                    placeholder="-- Pilih Operator --"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Kode Barang</label>
                <div className="mt-1">
                  <BatchSelect
                    value={formData.productCode || formData.orderNumber || ""}
                    onChange={(v) => setFormData({ ...formData, productCode: v })}
                    placeholder="-- Pilih Kode Barang / Batch --"
                  />
                </div>
              </div>
            </div>

            {/* Cycles Form Builder */}
            <div className="border border-border rounded-lg p-3 bg-muted/20 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  Daftar Siklus Oven (Tray, Jam, Suhu, Berat Kotor & Bersih)
                </span>
                <Button type="button" variant="outline" size="sm" onClick={addCycle} className="h-7 text-xs gap-1">
                  <Plus className="w-3.5 h-3.5" /> Tambah Siklus
                </Button>
              </div>

              <div className="space-y-3">
                {formData.cycles?.map((c, idx) => {
                  const sum = summarizeCycle(c);
                  const legacy = filledTrays(c.trays).length === 0 && c.grossOutWeight > 0;
                  return (
                  <div key={idx} className="p-3 rounded-lg border border-border bg-card space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b border-border pb-1.5">
                      <span className="font-bold text-foreground">Siklus #{c.cycleNumber}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeCycle(idx)}
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 items-end">
                      <div className="space-y-1">
                        <label className="text-[10px] text-muted-foreground block">Jam Masuk</label>
                        <Input
                          type="time"
                          value={c.timeIn}
                          onChange={(e) => updateCycle(idx, { timeIn: e.target.value })}
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] text-muted-foreground block">Jam Keluar</label>
                        <Input
                          type="time"
                          value={c.timeOut}
                          onChange={(e) => updateCycle(idx, { timeOut: e.target.value })}
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] text-muted-foreground block">Suhu Awal (°C)</label>
                        <Input
                          type="number"
                          value={c.temperature}
                          onChange={(e) => updateCycle(idx, { temperature: Number(e.target.value) })}
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] text-muted-foreground block">Suhu Akhir (°C)</label>
                        <Input
                          type="number"
                          value={c.finalTemperature ?? ""}
                          onChange={(e) => updateCycle(idx, { finalTemperature: Number(e.target.value) })}
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] text-blue-700 font-bold block">Berat Awal Sebelum Oven (kg)</label>
                        <Input
                          type="number"
                          step="0.001"
                          min="0.001"
                          required
                          value={c.netWetWeight || ""}
                          onChange={(e) => updateCycle(idx, { netWetWeight: Number(e.target.value) })}
                          className="h-8 text-xs font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] text-muted-foreground block">Kadar Air Akhir (%)</label>
                        <Input
                          type="number"
                          step="0.01"
                          max="2"
                          value={c.moistureContent ?? ""}
                          onChange={(e) => updateCycle(idx, { moistureContent: e.target.value === "" ? undefined : Number(e.target.value) })}
                          className="h-8 text-xs font-mono"
                        />
                      </div>
                    </div>

                    {legacy && (
                      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">
                        Siklus ini belum punya rincian per loyang. Angka total yang tersimpan tetap dipakai sampai grid di bawah diisi.
                      </p>
                    )}
                    <div className="pt-2 border-t border-border">
                      <TrayGrid trays={c.trays ?? []} onChange={(trays) => updateCycle(idx, { trays })} />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 pt-2 border-t border-border">
                      <div className="space-y-1">
                        <span className="text-[10px] text-muted-foreground block">Jumlah Loyang</span>
                        <div className="h-8 px-2 flex items-center font-bold font-mono text-xs border rounded bg-slate-50 border-border">{sum.trayCount}</div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] text-muted-foreground block">Total Berat Kotor (kg)</span>
                        <div className="h-8 px-2 flex items-center font-bold font-mono text-xs border rounded bg-slate-50 border-border">{sum.grossOutWeight.toFixed(2)}</div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] text-muted-foreground block">Total Berat Loyang (kg)</span>
                        <div className="h-8 px-2 flex items-center font-bold font-mono text-xs border rounded bg-slate-50 border-border">{sum.trayWeight.toFixed(2)}</div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] text-muted-foreground block">Berat Kertas (kg)</span>
                        <div className="h-8 px-2 flex items-center font-bold font-mono text-xs border rounded bg-slate-50 border-border">{sum.paperWeight.toFixed(2)}</div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] text-muted-foreground block">Berat Bersih Sesudah Oven (kg)</span>
                        <div className="h-8 px-2 flex items-center font-bold font-mono text-xs border rounded bg-emerald-50 border-emerald-200">{sum.netDryWeight.toFixed(2)}</div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] text-muted-foreground block">Susut (kg / %)</span>
                        <div className="h-8 px-2 flex items-center font-bold font-mono text-xs border rounded bg-amber-50 border-amber-200 text-amber-900">{`${sum.lossKg.toFixed(2)} / ${sum.moistureLossPercent.toFixed(2)}%`}</div>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Catatan Oven</label>
              <Input
                placeholder="Catatan..."
                value={formData.notes || ""}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="mt-1 h-9 text-xs"
              />
            </div>

            <GlobalModalFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)} disabled={isSubmitting}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                {isSubmitting
                  ? "Menyimpan..."
                  : editTarget
                    ? "Simpan Perubahan LHO"
                    : "Simpan Laporan Oven (LHO)"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
