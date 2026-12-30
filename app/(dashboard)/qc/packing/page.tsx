"use client";

import * as React from "react";
import { MachineSelect, ListSelect, EmployeeSelect } from "@/components/qc/master-pickers";

const SCISSOR_LOCATIONS = [
  "Ruang Packing",
  "Meja Jahit Karung Line 1",
  "Meja Jahit Karung Line 2",
  "Ruang Pengayakan",
  "Ruang Oven",
  "Gudang Barang Jadi",
  "Ruang VCO",
  "Ruang Gula Cair",
] as const;
import {
  Scissors,
  Plus,
  Download,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Layers,
  Wrench,
  Clock,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { Button } from "@/components/ui/button";
import { printQcRecord } from "@/lib/utils/print-qc-record";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  qcApi,
  NeedleMonitoringItem,
  CreateNeedleInput,
  ScissorMonitoringItem,
  CreateScissorInput,
} from "@/lib/api/qc";
import { exportNeedleToExcel, exportScissorToExcel } from "@/lib/utils/export-qc-excel";
import { formatActionError } from "@/lib/utils/error-message";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { useAppStore } from "@/stores/app-store";

export default function QCPackingPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const currentUser = useAppStore((s) => s.currentUser);
  const defaultUserName = (currentUser?.name || currentUser?.email || "").trim();
  const [activeTab, setActiveTab] = React.useState<"mnj" | "mng">("mnj");
  const [month, setMonth] = React.useState<string>(new Date().toISOString().slice(0, 7));
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [isLoading, setIsLoading] = React.useState<boolean>(false);

  // Data states
  const [needleLogs, setNeedleLogs] = React.useState<NeedleMonitoringItem[]>([]);
  const [scissorLogs, setScissorLogs] = React.useState<ScissorMonitoringItem[]>([]);

  // Dialog states
  const [isNeedleOpen, setIsNeedleOpen] = React.useState<boolean>(false);
  const [isScissorOpen, setIsScissorOpen] = React.useState<boolean>(false);
  const [editNeedle, setEditNeedle] = React.useState<NeedleMonitoringItem | null>(null);
  const [editScissor, setEditScissor] = React.useState<ScissorMonitoringItem | null>(null);
  const [postingId, setPostingId] = React.useState<string | null>(null);

  // Form states
  const [needleForm, setNeedleForm] = React.useState<CreateNeedleInput>({
    checkDate: new Date().toISOString().slice(0, 10),
    sewingMachineNo: "",
    picResponsible: "",
    initialIsPresent: true,
    initialCondition: "Baik",
    initialAnalysis: "",
    initialAction: "",
    finalIsPresent: true,
    finalCondition: "Baik",
    finalAnalysis: "",
    finalAction: "",
    needleStockInRoom: 12,
    picName: "",
    qcVerifierName: "",
    notes: "",
  });

  const [scissorForm, setScissorForm] = React.useState<CreateScissorInput>({
    checkDate: new Date().toISOString().slice(0, 10),
    location: "Ruang Packing",
    picResponsible: "",
    initialCount: 2,
    initialCondition: "Baik",
    initialAnalysis: "",
    initialAction: "",
    finalCount: 2,
    finalCondition: "Baik",
    finalAnalysis: "",
    finalAction: "",
    picName: "",
    qcVerifierName: "",
    notes: "",
  });

  // Fetch data
  const fetchData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      if (activeTab === "mnj") {
        const res = await qcApi.listNeedleLogs({ month });
        setNeedleLogs(res.data || []);
      } else {
        const res = await qcApi.listScissorLogs({ month });
        setScissorLogs(res.data || []);
      }
    } catch (err) {
      console.error("Error loading packing QC logs:", err);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, month]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Open create/edit & Submit handlers
  const handleOpenCreateNeedle = () => {
    setEditNeedle(null);
    setNeedleForm({
      checkDate: new Date().toISOString().slice(0, 10),
      sewingMachineNo: "",
      picResponsible: defaultUserName,
      initialIsPresent: true,
      initialCondition: "Baik",
      initialAnalysis: "",
      initialAction: "",
      finalIsPresent: true,
      finalCondition: "Baik",
      finalAnalysis: "",
      finalAction: "",
      needleStockInRoom: 12,
      picName: defaultUserName,
      qcVerifierName: "",
      notes: "",
    });
    setIsNeedleOpen(true);
  };

  const handleOpenEditNeedle = (item: NeedleMonitoringItem) => {
    setEditNeedle(item);
    setNeedleForm({
      checkDate: item.checkDate,
      sewingMachineNo: item.sewingMachineNo,
      picResponsible: item.picResponsible,
      initialIsPresent: item.initialIsPresent,
      initialCondition: item.initialCondition,
      initialAnalysis: item.initialAnalysis || "",
      initialAction: item.initialAction || "",
      finalIsPresent: item.finalIsPresent,
      finalCondition: item.finalCondition,
      finalAnalysis: item.finalAnalysis || "",
      finalAction: item.finalAction || "",
      needleStockInRoom: item.needleStockInRoom,
      picName: item.picName,
      qcVerifierName: item.qcVerifierName || "",
      notes: item.notes || "",
    });
    setIsNeedleOpen(true);
  };

  const handleSaveNeedle = async () => {
    try {
      const picName = (needleForm.picName || needleForm.picResponsible || "").trim();
      const picResponsible = (needleForm.picResponsible || needleForm.picName || "").trim();
      const payload = { ...needleForm, picName, picResponsible };
      if (editNeedle) {
        await qcApi.updateNeedleLog(editNeedle.id, payload);
      } else {
        await qcApi.createNeedleLog(payload);
      }
      setIsNeedleOpen(false);
      setEditNeedle(null);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan data monitoring jarum", err));
    }
  };

  const handlePostNeedle = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postNeedleLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal memposting data monitoring jarum", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDeleteNeedle = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Monitoring Jarum",
      message: "Hapus catatan monitoring jarum (MNJ) ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteNeedleLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus data monitoring jarum", err));
    }
  };

  const handleOpenCreateScissor = () => {
    setEditScissor(null);
    setScissorForm({
      checkDate: new Date().toISOString().slice(0, 10),
      location: "Ruang Packing",
      picResponsible: defaultUserName,
      initialCount: 2,
      initialCondition: "Baik",
      initialAnalysis: "",
      initialAction: "",
      finalCount: 2,
      finalCondition: "Baik",
      finalAnalysis: "",
      finalAction: "",
      picName: defaultUserName,
      qcVerifierName: "",
      notes: "",
    });
    setIsScissorOpen(true);
  };

  const handleOpenEditScissor = (item: ScissorMonitoringItem) => {
    setEditScissor(item);
    setScissorForm({
      checkDate: item.checkDate,
      location: item.location || "Ruang Packing",
      picResponsible: item.picResponsible,
      initialCount: item.initialCount,
      initialCondition: item.initialCondition,
      initialAnalysis: item.initialAnalysis || "",
      initialAction: item.initialAction || "",
      finalCount: item.finalCount,
      finalCondition: item.finalCondition,
      finalAnalysis: item.finalAnalysis || "",
      finalAction: item.finalAction || "",
      picName: item.picName,
      qcVerifierName: item.qcVerifierName || "",
      notes: item.notes || "",
    });
    setIsScissorOpen(true);
  };

  const handleSaveScissor = async () => {
    try {
      const picName = (scissorForm.picName || scissorForm.picResponsible || "").trim();
      const picResponsible = (scissorForm.picResponsible || scissorForm.picName || "").trim();
      const payload = { ...scissorForm, picName, picResponsible };
      if (editScissor) {
        await qcApi.updateScissorLog(editScissor.id, payload);
      } else {
        await qcApi.createScissorLog(payload);
      }
      setIsScissorOpen(false);
      setEditScissor(null);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan data monitoring gunting", err));
    }
  };

  const handlePostScissor = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postScissorLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal memposting data monitoring gunting", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDeleteScissor = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Monitoring Gunting",
      message: "Hapus catatan monitoring gunting (MNG) ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteScissorLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus data monitoring gunting", err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kontrol Benda Tajam Ruang Packing"
        description="Monitoring kondisi jarum mesin jahit (QC-011-MNJ) dan gunting (QC-039-MNG Rev. 00) untuk mencegah kontaminasi fisik pada kemasan"
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (activeTab === "mnj") exportNeedleToExcel(needleLogs);
              else exportScissorToExcel(scissorLogs);
            }}
            className="flex items-center gap-1.5"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            Export Excel
          </Button>
          <Button
            size="sm"
            onClick={() => {
              if (activeTab === "mnj") handleOpenCreateNeedle();
              else handleOpenCreateScissor();
            }}
            className="flex items-center gap-1.5 bg-primary"
          >
            <Plus className="h-4 w-4" />
            Catat {activeTab === "mnj" ? "Jarum" : "Gunting"} Baru
          </Button>
        </div>
      </PageHeader>

      {/* Tabs & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("mnj")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "mnj"
                ? "bg-primary text-white shadow-sm"
                : "bg-muted/50 hover:bg-muted text-muted-foreground"
            }`}
          >
            <Layers className="h-4 w-4" />
            MNJ: Kondisi Jarum (QC-011)
          </button>
          <button
            onClick={() => setActiveTab("mng")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "mng"
                ? "bg-primary text-white shadow-sm"
                : "bg-muted/50 hover:bg-muted text-muted-foreground"
            }`}
          >
            <Scissors className="h-4 w-4" />
            MNG: Kondisi Gunting (QC-011 Sheet MNG)
          </button>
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
              placeholder="Cari data..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 text-xs h-9 w-[180px]"
            />
          </div>
        </div>
      </div>

      {/* Content: MNJ (Needle) */}
      {activeTab === "mnj" && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
                  <tr>
                    <th className="py-2.5 px-3">No. Dokumen</th>
                    <th className="py-2.5 px-3">Tanggal</th>
                    <th className="py-2.5 px-3">Mesin Jahit</th>
                    <th className="py-2.5 px-3">Cek Awal (Ada / Kondisi)</th>
                    <th className="py-2.5 px-3">Cek Akhir (Ada / Kondisi)</th>
                    <th className="py-2.5 px-3 text-center">Stok Jarum</th>
                    <th className="py-2.5 px-3">PIC / QC</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3">Status Dok</th>
                    <th className="py-2.5 px-3">Audit Trail</th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLoading ? (
                    <tr>
                      <td colSpan={11} className="text-center py-8 text-muted-foreground">
                        Memuat data monitoring jarum...
                      </td>
                    </tr>
                  ) : needleLogs.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="text-center py-8 text-muted-foreground">
                        Belum ada catatan monitoring jarum untuk periode ini.
                      </td>
                    </tr>
                  ) : (
                    needleLogs.map((log) => {
                      const isAlert = log.overallStatus === "hazard_alert";
                      return (
                        <tr key={log.id} className={`hover:bg-muted/30 ${isAlert ? "bg-red-50/50 dark:bg-red-950/20" : ""}`}>
                          <td className="py-2.5 px-3 font-mono font-medium">{log.documentNo}</td>
                          <td className="py-2.5 px-3">{log.checkDate}</td>
                          <td className="py-2.5 px-3 font-medium">{log.sewingMachineNo}</td>
                          <td className="py-2.5 px-3">
                            <span className="font-medium">{log.initialIsPresent ? "Ada" : "Tidak"}</span> -{" "}
                            <span className={log.initialCondition === "Patah" ? "text-red-600 font-bold" : ""}>
                              {log.initialCondition}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-medium">{log.finalIsPresent ? "Ada" : "Tidak"}</span> -{" "}
                            <span className={log.finalCondition === "Patah" ? "text-red-600 font-bold" : ""}>
                              {log.finalCondition}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold">{log.needleStockInRoom} pcs</td>
                          <td className="py-2.5 px-3">
                            {log.picName} / {log.qcVerifierName || "QC"}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {isAlert ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400">
                                <ShieldAlert className="h-3 w-3" />
                                Hazard Alert
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">
                                <CheckCircle2 className="h-3 w-3" />
                                Passed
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
                            <DocumentRowActions
                              status={log.documentStatus}
                              posting={postingId === log.id}
                              onPost={() => handlePostNeedle(log.id)}
                              onEdit={() => handleOpenEditNeedle(log)}
                          onCopy={() => { handleOpenEditNeedle(log); setEditNeedle(null); setNeedleForm((f) => ({ ...f, checkDate: new Date().toISOString().slice(0, 10) })); }}
                          onPrint={() => printQcRecord({ title: "Monitoring Jarum Mesin Jahit (MNJ)", docCode: "QC-011-MNJ", revision: log.revisionCode || "01", record: log })}
                              onDelete={() => handleDeleteNeedle(log.id)}
                            />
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

      {/* Content: MNG (Scissor) */}
      {activeTab === "mng" && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
                  <tr>
                    <th className="py-2.5 px-3">No. Dokumen</th>
                    <th className="py-2.5 px-3">Tanggal</th>
                    <th className="py-2.5 px-3">Lokasi</th>
                    <th className="py-2.5 px-3">Cek Awal (Jumlah / Kondisi)</th>
                    <th className="py-2.5 px-3">Cek Akhir (Jumlah / Kondisi)</th>
                    <th className="py-2.5 px-3 text-center">Kesesuaian Jumlah</th>
                    <th className="py-2.5 px-3">PIC / QC</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3">Status Dok</th>
                    <th className="py-2.5 px-3">Audit Trail</th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLoading ? (
                    <tr>
                      <td colSpan={11} className="text-center py-8 text-muted-foreground">
                        Memuat data monitoring gunting...
                      </td>
                    </tr>
                  ) : scissorLogs.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="text-center py-8 text-muted-foreground">
                        Belum ada catatan monitoring gunting untuk periode ini.
                      </td>
                    </tr>
                  ) : (
                    scissorLogs.map((log) => {
                      const isAlert = log.overallStatus === "hazard_alert";
                      return (
                        <tr key={log.id} className={`hover:bg-muted/30 ${isAlert ? "bg-red-50/50 dark:bg-red-950/20" : ""}`}>
                          <td className="py-2.5 px-3 font-mono font-medium">{log.documentNo}</td>
                          <td className="py-2.5 px-3">{log.checkDate}</td>
                          <td className="py-2.5 px-3 font-medium">{log.location}</td>
                          <td className="py-2.5 px-3">
                            <span className="font-bold">{log.initialCount} pcs</span> - {log.initialCondition}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-bold">{log.finalCount} pcs</span> - {log.finalCondition}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {log.isCountMatched ? (
                              <span className="text-emerald-600 font-semibold">Sesuai ({log.finalCount})</span>
                            ) : (
                              <span className="text-red-600 font-bold">Hilang ({log.initialCount - log.finalCount})</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            {log.picName} / {log.qcVerifierName || "QC"}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {isAlert ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400">
                                <AlertTriangle className="h-3 w-3" />
                                Hazard Alert
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">
                                <CheckCircle2 className="h-3 w-3" />
                                Passed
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
                            <DocumentRowActions
                              status={log.documentStatus}
                              posting={postingId === log.id}
                              onPost={() => handlePostScissor(log.id)}
                              onEdit={() => handleOpenEditScissor(log)}
                          onCopy={() => { handleOpenEditScissor(log); setEditScissor(null); setScissorForm((f) => ({ ...f, checkDate: new Date().toISOString().slice(0, 10) })); }}
                          onPrint={() => printQcRecord({ title: "Pemeriksaan Gunting (MNG)", docCode: "QC-039-MNG", revision: log.revisionCode || "00", record: log })}
                              onDelete={() => handleDeleteScissor(log.id)}
                            />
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

      {/* Modal Dialog: MNJ (Needle) */}
      <GlobalModal
        open={isNeedleOpen}
        onOpenChange={setIsNeedleOpen}
        size="lg"
        bodyClassName="space-y-4"
        title={<span className="flex items-center gap-2 text-base"><Layers className="h-5 w-5 text-primary" />
              {editNeedle ? `Edit Monitoring Jarum (${editNeedle.documentNo})` : "Catat Monitoring Jarum Mesin Jahit (Form QC-011-MNJ)"}</span>}
      >

          <div className="grid grid-cols-2 gap-3 text-xs py-2">
            <div>
              <label className="font-semibold block mb-1">Tanggal Periksa</label>
              <Input
                type="date"
                value={needleForm.checkDate}
                onChange={(e) => setNeedleForm({ ...needleForm, checkDate: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">No Mesin Jahit</label>
              <MachineSelect
                nameFilter={/jahit|sewing/i}
                value={needleForm.sewingMachineNo}
                onChange={(v) => setNeedleForm({ ...needleForm, sewingMachineNo: v })}
              />
            </div>

            <div className="col-span-2 border-t pt-2 mt-1">
              <span className="font-bold text-muted-foreground uppercase text-[10px]">Pemeriksaan Awal Operasional</span>
            </div>
            <div>
              <label className="font-semibold block mb-1">Kondisi Jarum Awal</label>
              <select
                value={needleForm.initialCondition}
                onChange={(e) => setNeedleForm({ ...needleForm, initialCondition: e.target.value })}
                className="w-full text-xs h-8 border rounded-md px-2 bg-background"
              >
                <option value="Baik">Baik & Lengkap</option>
                <option value="Rusak">Rusak / Bengkok</option>
                <option value="Patah">Patah</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Hasil Analisa Awal</label>
              <Input
                value={needleForm.initialAnalysis || ""}
                onChange={(e) => setNeedleForm({ ...needleForm, initialAnalysis: e.target.value })}
                placeholder="Siap operasional"
                className="text-xs h-8"
              />
            </div>

            <div className="col-span-2 border-t pt-2 mt-1">
              <span className="font-bold text-muted-foreground uppercase text-[10px]">Pemeriksaan Akhir Operasional</span>
            </div>
            <div>
              <label className="font-semibold block mb-1">Kondisi Jarum Akhir</label>
              <select
                value={needleForm.finalCondition}
                onChange={(e) => setNeedleForm({ ...needleForm, finalCondition: e.target.value })}
                className="w-full text-xs h-8 border rounded-md px-2 bg-background"
              >
                <option value="Baik">Baik & Lengkap</option>
                <option value="Rusak">Rusak / Bengkok</option>
                <option value="Patah">Patah (Hazard Alert!)</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Tindakan Perbaikan</label>
              <Input
                value={needleForm.finalAction || ""}
                onChange={(e) => setNeedleForm({ ...needleForm, finalAction: e.target.value })}
                placeholder="Pecahan ditemukan & diamankan"
                className="text-xs h-8"
              />
            </div>

            <div className="col-span-2 border-t pt-2 mt-1">
              <span className="font-bold text-muted-foreground uppercase text-[10px]">Stok & PIC</span>
            </div>
            <div className="col-span-2">
              <label className="font-semibold block mb-1">Jumlah Jarum di R. Packing (Pcs)</label>
              <Input
                type="number"
                value={needleForm.needleStockInRoom}
                onChange={(e) => setNeedleForm({ ...needleForm, needleStockInRoom: parseInt(e.target.value) || 0 })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Nama PIC Pemeriksa</label>
              <EmployeeSelect
                value={needleForm.picName}
                onChange={(v) => setNeedleForm({ ...needleForm, picName: v })}
                placeholder="-- Pilih PIC Pemeriksa --"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Penanggung Jawab</label>
              <EmployeeSelect
                value={needleForm.picResponsible}
                onChange={(v) => setNeedleForm({ ...needleForm, picResponsible: v })}
                placeholder="-- Pilih Penanggung Jawab --"
              />
            </div>
          </div>

          {editNeedle && (
            <AuditTrailPanel
              createdAt={editNeedle.createdAt}
              createdBy={editNeedle.createdBy}
              updatedAt={editNeedle.updatedAt}
              updatedBy={editNeedle.updatedBy}
              documentStatus={editNeedle.documentStatus}
              postedAt={editNeedle.postedAt}
              postedBy={editNeedle.postedBy}
              isOverrideMode={isDocumentFinal(editNeedle.documentStatus)}
            />
          )}

          <GlobalModalFooter>
            <Button variant="outline" size="sm" onClick={() => setIsNeedleOpen(false)}>
              Batal
            </Button>
            <Button size="sm" onClick={handleSaveNeedle} className="bg-primary">
              {editNeedle ? "Simpan Perubahan" : "Simpan Draft MNJ"}
            </Button>
          </GlobalModalFooter>
        </GlobalModal>

      {/* Modal Dialog: MNG (Scissor) */}
      <GlobalModal
        open={isScissorOpen}
        onOpenChange={setIsScissorOpen}
        size="lg"
        bodyClassName="space-y-4"
        title={<span className="flex items-center gap-2 text-base"><Scissors className="h-5 w-5 text-primary" />
              {editScissor ? `Edit Monitoring Gunting (${editScissor.documentNo})` : "Catat Monitoring Gunting Ruang Packing (QC-039-MNG)"}</span>}
      >

          <div className="grid grid-cols-2 gap-3 text-xs py-2">
            <div>
              <label className="font-semibold block mb-1">Tanggal Periksa</label>
              <Input
                type="date"
                value={scissorForm.checkDate}
                onChange={(e) => setScissorForm({ ...scissorForm, checkDate: e.target.value })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Lokasi</label>
              <ListSelect
                values={SCISSOR_LOCATIONS}
                value={scissorForm.location || ""}
                onChange={(v) => setScissorForm({ ...scissorForm, location: v })}
                placeholder="-- Pilih Lokasi --"
              />
            </div>

            <div className="col-span-2 border-t pt-2 mt-1">
              <span className="font-bold text-muted-foreground uppercase text-[10px]">Pengecekan Awal</span>
            </div>
            <div>
              <label className="font-semibold block mb-1">Jumlah Gunting Awal (Pcs)</label>
              <Input
                type="number"
                value={scissorForm.initialCount}
                onChange={(e) => setScissorForm({ ...scissorForm, initialCount: parseInt(e.target.value) || 0 })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Kondisi Awal</label>
              <select
                value={scissorForm.initialCondition}
                onChange={(e) => setScissorForm({ ...scissorForm, initialCondition: e.target.value })}
                className="w-full text-xs h-8 border rounded-md px-2 bg-background"
              >
                <option value="Baik">Baik & Utuh</option>
                <option value="Rusak">Rusak</option>
                <option value="Patah">Patah</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Hasil Analisa (Awal)</label>
              <Input
                value={scissorForm.initialAnalysis || ""}
                onChange={(e) => setScissorForm({ ...scissorForm, initialAnalysis: e.target.value })}
                placeholder="Bila rusak/patah"
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Tindakan Perbaikan (Awal)</label>
              <Input
                value={scissorForm.initialAction || ""}
                onChange={(e) => setScissorForm({ ...scissorForm, initialAction: e.target.value })}
                placeholder="Misal: Ganti gunting baru"
                className="text-xs h-8"
              />
            </div>

            <div className="col-span-2 border-t pt-2 mt-1">
              <span className="font-bold text-muted-foreground uppercase text-[10px]">Pengecekan Akhir</span>
            </div>
            <div>
              <label className="font-semibold block mb-1">Jumlah Gunting Akhir (Pcs)</label>
              <Input
                type="number"
                value={scissorForm.finalCount}
                onChange={(e) => setScissorForm({ ...scissorForm, finalCount: parseInt(e.target.value) || 0 })}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Kondisi Akhir</label>
              <select
                value={scissorForm.finalCondition}
                onChange={(e) => setScissorForm({ ...scissorForm, finalCondition: e.target.value })}
                className="w-full text-xs h-8 border rounded-md px-2 bg-background"
              >
                <option value="Baik">Baik & Utuh</option>
                <option value="Rusak">Rusak</option>
                <option value="Patah">Patah (Hazard Alert!)</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Hasil Analisa (Akhir)</label>
              <Input
                value={scissorForm.finalAnalysis || ""}
                onChange={(e) => setScissorForm({ ...scissorForm, finalAnalysis: e.target.value })}
                placeholder="Bila rusak/patah"
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Tindakan Perbaikan (Akhir)</label>
              <Input
                value={scissorForm.finalAction || ""}
                onChange={(e) => setScissorForm({ ...scissorForm, finalAction: e.target.value })}
                placeholder="Isolasi & temukan pecahan"
                className="text-xs h-8"
              />
            </div>

            <div className="col-span-2 border-t pt-2 mt-1">
              <span className="font-bold text-muted-foreground uppercase text-[10px]">PIC & Catatan</span>
            </div>
            <div>
              <label className="font-semibold block mb-1">Nama PIC</label>
              <EmployeeSelect
                value={scissorForm.picName}
                onChange={(v) => setScissorForm({ ...scissorForm, picName: v })}
                placeholder="-- Pilih PIC --"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Penanggung Jawab</label>
              <EmployeeSelect
                value={scissorForm.picResponsible}
                onChange={(v) => setScissorForm({ ...scissorForm, picResponsible: v })}
                placeholder="-- Pilih Penanggung Jawab --"
              />
            </div>
          </div>

          {editScissor && (
            <AuditTrailPanel
              createdAt={editScissor.createdAt}
              createdBy={editScissor.createdBy}
              updatedAt={editScissor.updatedAt}
              updatedBy={editScissor.updatedBy}
              documentStatus={editScissor.documentStatus}
              postedAt={editScissor.postedAt}
              postedBy={editScissor.postedBy}
              isOverrideMode={isDocumentFinal(editScissor.documentStatus)}
            />
          )}

          <GlobalModalFooter>
            <Button variant="outline" size="sm" onClick={() => setIsScissorOpen(false)}>
              Batal
            </Button>
            <Button size="sm" onClick={handleSaveScissor} className="bg-primary">
              {editScissor ? "Simpan Perubahan" : "Simpan Draft MNG"}
            </Button>
          </GlobalModalFooter>
        </GlobalModal>
    </div>
  );
}
