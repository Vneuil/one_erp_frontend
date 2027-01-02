"use client";

import * as React from "react";
import {
  Thermometer,
  Filter,
  Nut,
  Plus,
  Download,
  CheckCircle2,
  AlertTriangle,
  Pencil,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { EmployeeSelect, ProductSelect, MeshSelect, MachineSelect, BatchSelect } from "@/components/qc/master-pickers";
import { printQcRecord } from "@/lib/utils/print-qc-record";
import {
  qcApi,
  LiquidSugarFlowStatusItem,
  SterilizationTempItem,
  CreateSterilizationTempInput,
  FilterMeshMonitoringItem,
  CreateFilterMeshInput,
  MeshBoltMonitoringItem,
  CreateMeshBoltInput,
} from "@/lib/api/qc";
import { exportMNPExcel, exportMNBExcel, exportMasterQC011Excel } from "@/lib/utils/export-qc-excel";
import { formatActionError } from "@/lib/utils/error-message";
import { exportMSSExcel } from "@/lib/utils/export-liquid-sugar-excel";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";

interface Stage2PreProcessFormsProps {
  month: string;
  batchNo: string;
  flowStatus: LiquidSugarFlowStatusItem | null;
  onDataChanged: () => void;
}

type Stage2Tab = "mss2" | "mnp" | "mnb";

export function Stage2PreProcessForms({ month, batchNo, flowStatus, onDataChanged }: Stage2PreProcessFormsProps) {
  const alert = useAlert();
  const confirm = useConfirm();
  const [subTab, setSubTab] = React.useState<Stage2Tab>("mss2");
  const [mssList, setMssList] = React.useState<SterilizationTempItem[]>([]);
  const [mnpList, setMnpList] = React.useState<FilterMeshMonitoringItem[]>([]);
  const [mnbList, setMnbList] = React.useState<MeshBoltMonitoringItem[]>([]);
  const [mssMinTempParam, setMssMinTempParam] = React.useState<number | undefined>(undefined);
  const [mssMinDurationParam, setMssMinDurationParam] = React.useState<number | undefined>(undefined);

  // Dialogs
  const [isMssOpen, setIsMssOpen] = React.useState(false);
  const [editingMssId, setEditingMssId] = React.useState<string | null>(null);
  const [editingMssItem, setEditingMssItem] = React.useState<SterilizationTempItem | null>(null);
  const [mssForm, setMssForm] = React.useState<CreateSterilizationTempInput>({
    stage: "tahap_2",
    checkDate: new Date().toISOString().slice(0, 10),
    batchNo: batchNo || "",
    packagingType: "Jerigen 25 Kg",
    initialTime: "08:30",
    initialTemp: 30,
    heatingTime: "08:45",
    heatingTemp: 72,
    finalTime: "09:35",
    finalTemp: 74,
    issues: "",
    actionTaken: "",
    qcName: "",
    qaVerifiedBy: "",
    notes: "",
  });

  const [isMnpOpen, setIsMnpOpen] = React.useState(false);
  const [editingMnpItem, setEditingMnpItem] = React.useState<FilterMeshMonitoringItem | null>(null);
  const [mnpForm, setMnpForm] = React.useState<CreateFilterMeshInput>({
    documentCode: "QC-045-MNP",
    category: "gula_cair",
    location: "Ruang Gula Cair",
    checkDate: new Date().toISOString().slice(0, 10),
    productName: "Gula Cair Kelapa Organik",
    productCode: "GC-ORG-01",
    batchNo: batchNo || "",
    meshSize: "Mesh 150",
    picResponsible: "",
    initialCondition: "Baik",
    initialFindings: "",
    initialAction: "",
    initialPicName: "",
    initialQcName: "",
    finalCondition: "Baik",
    finalFindings: "",
    finalAction: "",
    finalPicName: "",
    finalQcName: "",
    notes: "",
  });

  const [isMnbOpen, setIsMnbOpen] = React.useState(false);
  const [editingMnbItem, setEditingMnbItem] = React.useState<MeshBoltMonitoringItem | null>(null);
  const [postingId, setPostingId] = React.useState<string | null>(null);
  const [mnbForm, setMnbForm] = React.useState<CreateMeshBoltInput>({
    documentCode: "QC-044-MNB",
    formType: "MNB",
    stageCategory: "gula_cair",
    room: "Tangki Gula Cair",
    machineNo: "Tangki Masak 01",
    boltLocationNotes: "",
    checkDate: new Date().toISOString().slice(0, 10),
    batchNo: batchNo || "",
    picResponsible: "",
    initialBoltCount: 8,
    initialIsComplete: true,
    initialIsTight: true,
    initialCondition: "Lengkap & Kencang",
    initialFindings: "",
    initialAction: "",
    initialPicName: "",
    initialQcName: "",
    finalBoltCount: 8,
    finalIsComplete: true,
    finalIsTight: true,
    finalFindings: "",
    finalAction: "",
    finalPicName: "",
    finalQcName: "",
    qaVerifiedBy: "",
    notes: "",
  });

  React.useEffect(() => {
    if (batchNo) {
      setMssForm((f) => ({ ...f, batchNo }));
      setMnpForm((f) => ({ ...f, batchNo }));
      setMnbForm((f) => ({ ...f, batchNo }));
    }
  }, [batchNo]);

  const fetchTabData = React.useCallback(async () => {
    const [mssRes, mnpRes, mnbRes, paramsRes] = await Promise.allSettled([
      qcApi.listSterilizationTempLogs({ month, stage: "tahap_2", batchNo: batchNo || undefined }),
      qcApi.listFilterMeshLogs({ month, category: "gula_cair" }),
      qcApi.listMeshBoltLogs({ month, formType: "MNB" }),
      qcApi.listParameters(),
    ]);
    if (paramsRes.status === "fulfilled" && Array.isArray(paramsRes.value.data)) {
      const params = paramsRes.value.data;
      const tempParam = params.find((p) => p.processCode === "MSS_TEMP");
      const durParam = params.find((p) => p.processCode === "MSS_DURATION");
      setMssMinTempParam(tempParam ? (tempParam.minValue ?? tempParam.targetValue) : undefined);
      setMssMinDurationParam(durParam ? (durParam.minValue ?? durParam.targetValue) : undefined);
    }
    if (mssRes.status === "fulfilled") setMssList(mssRes.value.data || []);
    if (mnpRes.status === "fulfilled") {
      const list = mnpRes.value.data || [];
      setMnpList(batchNo ? list.filter((it) => (it.batchNo || "").toLowerCase() === batchNo.toLowerCase()) : list);
    }
    if (mnbRes.status === "fulfilled") {
      const list = mnbRes.value.data || [];
      setMnbList(batchNo ? list.filter((it) => (it.batchNo || "").toLowerCase() === batchNo.toLowerCase()) : list);
    }
  }, [month, batchNo]);

  React.useEffect(() => {
    fetchTabData();
  }, [fetchTabData]);

  const handleSaveMss = async () => {
    try {
      const payload: CreateSterilizationTempInput = {
        ...mssForm,
        stage: "tahap_2",
        minTempThreshold: mssForm.minTempThreshold ?? mssMinTempParam,
        minDurationThreshold: mssForm.minDurationThreshold ?? mssMinDurationParam,
      };
      if (editingMssId) {
        await qcApi.updateSterilizationTempLog(editingMssId, payload);
      } else {
        await qcApi.createSterilizationTempLog(payload);
      }
      setIsMssOpen(false);
      setEditingMssId(null);
      setEditingMssItem(null);
      await fetchTabData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan MSS Tahap 2", err));
    }
  };

  const handlePostMss = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postSterilizationTempLog(id);
      await fetchTabData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal memposting MSS Tahap 2", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDeleteMss = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Catatan MSS Tahap 2",
      message: "Hapus catatan MSS Tahap 2 ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteSterilizationTempLog(id);
      await fetchTabData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus MSS Tahap 2", err));
    }
  };

  const openEditMnp = (it: FilterMeshMonitoringItem) => {
    setEditingMnpItem(it);
    setMnpForm({
      documentCode: it.documentCode || "QC-045-MNP",
      category: it.category || "gula_cair",
      location: it.location || "Ruang Gula Cair",
      checkDate: it.checkDate,
      productName: it.productName || "Gula Cair Kelapa Organik",
      productCode: it.productCode || "",
      batchNo: it.batchNo || "",
      meshSize: it.meshSize,
      picResponsible: it.picResponsible,
      initialCondition: it.initialCondition,
      initialFindings: it.initialFindings || "",
      initialAction: it.initialAction || "",
      initialPicName: it.initialPicName,
      initialQcName: it.initialQcName || "",
      finalCondition: it.finalCondition,
      finalFindings: it.finalFindings || "",
      finalAction: it.finalAction || "",
      finalPicName: it.finalPicName,
      finalQcName: it.finalQcName || "",
      notes: it.notes || "",
    });
    setIsMnpOpen(true);
  };

  const handleSaveMnp = async () => {
    try {
      if (editingMnpItem) {
        await qcApi.updateFilterMeshLog(editingMnpItem.id, { ...mnpForm, category: "gula_cair", location: "Ruang Gula Cair" });
      } else {
        await qcApi.createFilterMeshLog({ ...mnpForm, category: "gula_cair", location: "Ruang Gula Cair" });
      }
      setIsMnpOpen(false);
      setEditingMnpItem(null);
      await fetchTabData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan form MNP", err));
    }
  };

  const handlePostMnp = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postFilterMeshLog(id);
      await fetchTabData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal memposting form MNP", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDeleteMnp = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Catatan MNP",
      message: "Hapus catatan MNP ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteFilterMeshLog(id);
      await fetchTabData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus form MNP", err));
    }
  };

  const openEditMnb = (it: MeshBoltMonitoringItem) => {
    setEditingMnbItem(it);
    setMnbForm({
      documentCode: it.documentCode || "QC-044-MNB",
      formType: it.formType || "MNB",
      stageCategory: it.stageCategory || "gula_cair",
      room: it.room || "Tangki Gula Cair",
      machineNo: it.machineNo,
      boltLocationNotes: it.boltLocationNotes || "",
      checkDate: it.checkDate,
      batchNo: it.batchNo || "",
      picResponsible: it.picResponsible,
      initialBoltCount: it.initialBoltCount,
      initialIsComplete: it.initialIsComplete,
      initialIsTight: it.initialIsTight,
      initialCondition: it.initialCondition,
      initialFindings: it.initialFindings || "",
      initialAction: it.initialAction || "",
      initialPicName: it.initialPicName,
      initialQcName: it.initialQcName || "",
      finalBoltCount: it.finalBoltCount,
      finalIsComplete: it.finalIsComplete,
      finalIsTight: it.finalIsTight,
      finalFindings: it.finalFindings || "",
      finalAction: it.finalAction || "",
      finalPicName: it.finalPicName,
      finalQcName: it.finalQcName || "",
      qaVerifiedBy: it.qaVerifiedBy || "",
      notes: it.notes || "",
    });
    setIsMnbOpen(true);
  };

  const handleSaveMnb = async () => {
    try {
      if (editingMnbItem) {
        await qcApi.updateMeshBoltLog(editingMnbItem.id, { ...mnbForm, formType: "MNB", stageCategory: "gula_cair" });
      } else {
        await qcApi.createMeshBoltLog({ ...mnbForm, formType: "MNB", stageCategory: "gula_cair" });
      }
      setIsMnbOpen(false);
      setEditingMnbItem(null);
      await fetchTabData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan form MNB", err));
    }
  };

  const handlePostMnb = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postMeshBoltLog(id);
      await fetchTabData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal memposting form MNB", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDeleteMnb = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Catatan MNB",
      message: "Hapus catatan MNB ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteMeshBoltLog(id);
      await fetchTabData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus form MNB", err));
    }
  };

  const mssCount = flowStatus?.mssStage2Count ?? mssList.length;
  const mnpCount = flowStatus?.mnpCount ?? mnpList.length;
  const mnbCount = flowStatus?.mnbCount ?? mnbList.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab("mss2")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
              subTab === "mss2"
                ? "bg-amber-600 text-white border-amber-600"
                : mssCount > 0
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-muted/50 text-muted-foreground border-border"
            }`}
          >
            <Thermometer className="h-3.5 w-3.5" />
            1. Monitoring Suhu Sterilisasi (Tahap 2)
            <Badge variant="outline" className={`text-[10px] font-mono ${subTab === "mss2" ? "border-white/40 text-white" : ""}`}>{mssCount}</Badge>
          </button>

          <button
            type="button"
            onClick={() => setSubTab("mnp")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
              subTab === "mnp"
                ? "bg-amber-600 text-white border-amber-600"
                : mnpCount > 0
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-muted/50 text-muted-foreground border-border"
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            2a. QC-045-MNP: Saringan Mesh
            <Badge variant="outline" className={`text-[10px] font-mono ${subTab === "mnp" ? "border-white/40 text-white" : ""}`}>{mnpCount}</Badge>
          </button>

          <button
            type="button"
            onClick={() => setSubTab("mnb")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
              subTab === "mnb"
                ? "bg-amber-600 text-white border-amber-600"
                : mnbCount > 0
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-muted/50 text-muted-foreground border-border"
            }`}
          >
            <Nut className="h-3.5 w-3.5" />
            2b. QC-044-MNB: Mur Baut & Ring Tangki
            <Badge variant="outline" className={`text-[10px] font-mono ${subTab === "mnb" ? "border-white/40 text-white" : ""}`}>{mnbCount}</Badge>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="text-xs gap-1.5 text-emerald-700 border-emerald-300"
            onClick={() => {
              if (subTab === "mss2") exportMSSExcel(mssList, "tahap_2", month);
              else if (subTab === "mnp") exportMNPExcel(mnpList, month);
              else exportMNBExcel(mnbList, month);
            }}
          >
            <Download className="h-3.5 w-3.5" />
            Export {subTab.toUpperCase()}
          </Button>
          {subTab !== "mss2" && (
            <Button
              variant="outline"
              size="sm"
              className="text-xs gap-1.5 text-emerald-700 border-emerald-500"
              onClick={() => exportMasterQC011Excel({ mnp: mnpList, mnb: mnbList, filterMonth: month })}
            >
              <Download className="h-3.5 w-3.5" />
              Export Master QC-011
            </Button>
          )}
          <Button
            size="sm"
            className="text-xs gap-1.5 bg-amber-600 hover:bg-amber-700 text-white"
            onClick={() => {
              if (subTab === "mss2") { setEditingMssId(null); setEditingMssItem(null); setIsMssOpen(true); }
              else if (subTab === "mnp") { setEditingMnpItem(null); setIsMnpOpen(true); }
              else { setEditingMnbItem(null); setIsMnbOpen(true); }
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Catat {subTab.toUpperCase()} Baru
          </Button>
        </div>
      </div>

      {/* MSS Tahap 2 Table */}
      {subTab === "mss2" && (
        <Card className="border shadow-xs">
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/60 text-muted-foreground font-semibold border-b">
                <tr>
                  <th className="p-2.5">No. Dokumen</th>
                  <th className="p-2.5">Tanggal & Kode Barang</th>
                  <th className="p-2.5">Kemasan</th>
                  <th className="p-2.5">Awal</th>
                  <th className="p-2.5">
                    Heating{mssMinTempParam !== undefined ? ` (≥${mssMinTempParam}°C)` : ""}
                  </th>
                  <th className="p-2.5">
                    Akhir{mssMinDurationParam !== undefined ? ` (≥${mssMinDurationParam} mnt)` : ""}
                  </th>
                  <th className="p-2.5">Durasi</th>
                  <th className="p-2.5 text-center">Status</th>
                  <th className="p-2.5">Status Dok</th>
                  <th className="p-2.5">Audit Trail</th>
                  <th className="p-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {mssList.length === 0 ? (
                  <tr><td colSpan={11} className="p-8 text-center text-muted-foreground">Belum ada catatan Monitoring Suhu Sterilisasi (Tahap 2).</td></tr>
                ) : mssList.map((it) => (
                  <tr key={it.id} className="hover:bg-muted/30">
                    <td className="p-2.5 font-mono font-semibold text-primary">{it.documentNo}</td>
                    <td className="p-2.5">
                      <div>{it.checkDate}</div>
                      {it.batchNo && <div className="text-[11px] font-mono text-muted-foreground">{it.batchNo}</div>}
                    </td>
                    <td className="p-2.5">{it.packagingType}</td>
                    <td className="p-2.5 font-mono">{it.initialTime} / {it.initialTemp}°C</td>
                    <td className="p-2.5 font-mono">{it.heatingTime} / <strong>{it.heatingTemp}°C</strong></td>
                    <td className="p-2.5 font-mono">{it.finalTime} / {it.finalTemp}°C</td>
                    <td className="p-2.5 font-mono">{it.durationMinutes} mnt</td>
                    <td className="p-2.5 text-center">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${it.overallStatus === "passed" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                        {it.overallStatus === "passed" ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                        {it.overallStatus === "passed" ? "SESUAI" : "TINDAKAN"}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <DocumentLockBadge status={it.documentStatus} postedBy={it.postedBy} postedAt={it.postedAt} />
                    </td>
                    <td className="p-2.5">
                      <AuditTrailCell createdAt={it.createdAt} createdBy={it.createdBy} updatedAt={it.updatedAt} updatedBy={it.updatedBy} />
                    </td>
                    <td className="p-2.5 text-center whitespace-nowrap">
                      <DocumentRowActions
                        status={it.documentStatus}
                        posting={postingId === it.id}
                        onPost={() => handlePostMss(it.id)}
                        onEdit={() => {
                          setEditingMssId(it.id);
                          setEditingMssItem(it);
                          setMssForm({
                            stage: "tahap_2", checkDate: it.checkDate, batchNo: it.batchNo || "",
                            packagingType: it.packagingType, initialTime: it.initialTime, initialTemp: it.initialTemp,
                            heatingTime: it.heatingTime, heatingTemp: it.heatingTemp, finalTime: it.finalTime, finalTemp: it.finalTemp,
                            issues: it.issues || "", actionTaken: it.actionTaken || "", qcName: it.qcName || "", qaVerifiedBy: it.qaVerifiedBy || "", notes: it.notes || "",
                          });
                          setIsMssOpen(true);
                        }}
                        onPrint={() => printQcRecord({ title: "Monitoring Suhu Sterilisasi Tahap 2 (QC-057-MSS)", docCode: "QC-057-MSS", revision: "00", record: it })}
                        onDelete={() => handleDeleteMss(it.id)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* MNP Table */}
      {subTab === "mnp" && (
        <Card className="border shadow-xs">
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/60 text-muted-foreground font-semibold border-b">
                <tr>
                  <th className="p-2.5">No. Dokumen</th>
                  <th className="p-2.5">Tanggal & Kode Barang</th>
                  <th className="p-2.5">Produk & Kode</th>
                  <th className="p-2.5">Mesh</th>
                  <th className="p-2.5">Awal</th>
                  <th className="p-2.5">Akhir</th>
                  <th className="p-2.5">PIC / QC</th>
                  <th className="p-2.5 text-center">Status</th>
                  <th className="p-2.5">Status Dok</th>
                  <th className="p-2.5">Audit Trail</th>
                  <th className="p-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {mnpList.length === 0 ? (
                  <tr><td colSpan={11} className="p-8 text-center text-muted-foreground">Belum ada data Monitoring Proses Penyaringan (QC-045-MNP).</td></tr>
                ) : mnpList.map((it) => (
                  <tr key={it.id} className="hover:bg-muted/30">
                    <td className="p-2.5 font-mono font-semibold text-primary">{it.documentNo}</td>
                    <td className="p-2.5">
                      <div>{it.checkDate}</div>
                      {it.batchNo && <div className="text-[11px] font-mono text-muted-foreground">{it.batchNo}</div>}
                    </td>
                    <td className="p-2.5">
                      <div className="font-medium">{it.productName}</div>
                      <div className="text-[11px] font-mono text-muted-foreground">{it.productCode || "-"}</div>
                    </td>
                    <td className="p-2.5 font-semibold text-amber-700">{it.meshSize}</td>
                    <td className="p-2.5">{it.initialCondition}</td>
                    <td className="p-2.5">{it.finalCondition}</td>
                    <td className="p-2.5">{it.picResponsible} / {it.finalQcName || "-"}</td>
                    <td className="p-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${it.overallStatus === "passed" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                        {it.overallStatus === "passed" ? "LULUS" : "TINDAKAN"}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <DocumentLockBadge status={it.documentStatus} postedBy={it.postedBy} postedAt={it.postedAt} />
                    </td>
                    <td className="p-2.5">
                      <AuditTrailCell createdAt={it.createdAt} createdBy={it.createdBy} updatedAt={it.updatedAt} updatedBy={it.updatedBy} />
                    </td>
                    <td className="p-2.5 text-center whitespace-nowrap">
                      <DocumentRowActions
                        status={it.documentStatus}
                        posting={postingId === it.id}
                        onPost={() => handlePostMnp(it.id)}
                        onEdit={() => openEditMnp(it)}
                        onPrint={() => printQcRecord({ title: "Monitoring Filter Mesh Gula Cair (QC-045-MNP)", docCode: "QC-045-MNP", revision: "00", record: it })}
                        onDelete={() => handleDeleteMnp(it.id)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* MNB Table */}
      {subTab === "mnb" && (
        <Card className="border shadow-xs">
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/60 text-muted-foreground font-semibold border-b">
                <tr>
                  <th className="p-2.5">No. Dokumen</th>
                  <th className="p-2.5">Tanggal & Kode Barang</th>
                  <th className="p-2.5">Tangki</th>
                  <th className="p-2.5">Baut Awal</th>
                  <th className="p-2.5">Baut Akhir</th>
                  <th className="p-2.5">Temuan</th>
                  <th className="p-2.5">PIC / QC</th>
                  <th className="p-2.5 text-center">Status</th>
                  <th className="p-2.5">Status Dok</th>
                  <th className="p-2.5">Audit Trail</th>
                  <th className="p-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {mnbList.length === 0 ? (
                  <tr><td colSpan={11} className="p-8 text-center text-muted-foreground">Belum ada data Monitoring Mur Baut & Ring Tangki (QC-044-MNB).</td></tr>
                ) : mnbList.map((it) => (
                  <tr key={it.id} className="hover:bg-muted/30">
                    <td className="p-2.5 font-mono font-semibold text-primary">{it.documentNo}</td>
                    <td className="p-2.5">
                      <div>{it.checkDate}</div>
                      {it.batchNo && <div className="text-[11px] font-mono text-muted-foreground">{it.batchNo}</div>}
                    </td>
                    <td className="p-2.5 font-medium">{it.machineNo || it.room}</td>
                    <td className="p-2.5">{it.initialBoltCount} Baut</td>
                    <td className="p-2.5">{it.finalBoltCount} Baut</td>
                    <td className="p-2.5">{it.finalFindings || "-"}</td>
                    <td className="p-2.5">{it.picResponsible} / {it.finalQcName || "-"}</td>
                    <td className="p-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${it.overallStatus === "passed" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                        {it.overallStatus === "passed" ? "LULUS" : "BAHAYA FISIK"}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <DocumentLockBadge status={it.documentStatus} postedBy={it.postedBy} postedAt={it.postedAt} />
                    </td>
                    <td className="p-2.5">
                      <AuditTrailCell createdAt={it.createdAt} createdBy={it.createdBy} updatedAt={it.updatedAt} updatedBy={it.updatedBy} />
                    </td>
                    <td className="p-2.5 text-center whitespace-nowrap">
                      <DocumentRowActions
                        status={it.documentStatus}
                        posting={postingId === it.id}
                        onPost={() => handlePostMnb(it.id)}
                        onEdit={() => openEditMnb(it)}
                        onPrint={() => printQcRecord({ title: "Monitoring Mur & Baut Tangki Gula Cair (QC-044-MNB)", docCode: "QC-044-MNB", revision: "00", record: it })}
                        onDelete={() => handleDeleteMnb(it.id)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* DIALOG MSS Tahap 2 */}
      <GlobalModal
        open={isMssOpen}
        onOpenChange={setIsMssOpen}
        size="xl"
        bodyClassName="space-y-4"
        title={<span className="text-base">{editingMssItem ? `Edit Form QC-057-MSS Tahap 2 (${editingMssItem.documentNo})` : "Form QC-057-MSS: Monitoring Suhu Sterilisasi (Tahap 2)"}</span>}
      >
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div><label className="font-semibold">Tanggal *</label><Input type="date" value={mssForm.checkDate} onChange={(e) => setMssForm({ ...mssForm, checkDate: e.target.value })} className="mt-1" /></div>
            <div><label className="font-semibold">Kode Barang / Produk</label><BatchSelect value={mssForm.batchNo || ""} onChange={(v) => setMssForm({ ...mssForm, batchNo: v })} /></div>
            <div className="col-span-2"><label className="font-semibold">Kemasan *</label><ProductSelect categoryFilter={/packag|kemas/i} value={mssForm.packagingType || ""} onChange={(v) => setMssForm({ ...mssForm, packagingType: v })} /></div>
            <div><label className="font-medium">Awal Waktu</label><Input type="time" value={mssForm.initialTime} onChange={(e) => setMssForm({ ...mssForm, initialTime: e.target.value })} className="mt-1" /></div>
            <div><label className="font-medium">Awal Suhu (°C)</label><Input type="number" step="0.1" value={mssForm.initialTemp} onChange={(e) => setMssForm({ ...mssForm, initialTemp: parseFloat(e.target.value) || 0 })} className="mt-1" /></div>
            <div><label className="font-medium">Heating Waktu</label><Input type="time" value={mssForm.heatingTime} onChange={(e) => setMssForm({ ...mssForm, heatingTime: e.target.value })} className="mt-1" /></div>
            <div><label className="font-medium">Heating Suhu (°C)</label><Input type="number" step="0.1" value={mssForm.heatingTemp} onChange={(e) => setMssForm({ ...mssForm, heatingTemp: parseFloat(e.target.value) || 0 })} className="mt-1" /></div>
            <div><label className="font-medium">Akhir Waktu</label><Input type="time" value={mssForm.finalTime} onChange={(e) => setMssForm({ ...mssForm, finalTime: e.target.value })} className="mt-1" /></div>
            <div><label className="font-medium">Akhir Suhu (°C)</label><Input type="number" step="0.1" value={mssForm.finalTemp} onChange={(e) => setMssForm({ ...mssForm, finalTemp: parseFloat(e.target.value) || 0 })} className="mt-1" /></div>
            <div><label className="font-medium">Paraf QC</label><div className="mt-1"><EmployeeSelect value={mssForm.qcName || ""} onChange={(v) => setMssForm({ ...mssForm, qcName: v })} placeholder="-- Pilih Petugas QC --" /></div></div>
            <div><label className="font-medium">Verifikasi QA</label><div className="mt-1"><EmployeeSelect value={mssForm.qaVerifiedBy || ""} onChange={(v) => setMssForm({ ...mssForm, qaVerifiedBy: v })} placeholder="-- Pilih Verifikator QA --" /></div></div>
          </div>
          {editingMssItem && (
            <AuditTrailPanel
              createdAt={editingMssItem.createdAt}
              createdBy={editingMssItem.createdBy}
              updatedAt={editingMssItem.updatedAt}
              updatedBy={editingMssItem.updatedBy}
              documentStatus={editingMssItem.documentStatus}
              postedAt={editingMssItem.postedAt}
              postedBy={editingMssItem.postedBy}
              isOverrideMode={isDocumentFinal(editingMssItem.documentStatus)}
            />
          )}
          <GlobalModalFooter>
            <Button variant="outline" onClick={() => setIsMssOpen(false)}>Batal</Button>
            <Button onClick={handleSaveMss} className="bg-amber-600 hover:bg-amber-700 text-white">
              {editingMssItem ? "Simpan Perubahan" : "Simpan Draft MSS Tahap 2"}
            </Button>
          </GlobalModalFooter>
        </GlobalModal>

      {/* DIALOG MNP */}
      <GlobalModal
        open={isMnpOpen}
        onOpenChange={setIsMnpOpen}
        size="xl"
        bodyClassName="space-y-4"
        title={<span className="text-base">{editingMnpItem ? `Edit Form QC-045-MNP (${editingMnpItem.documentNo})` : "Form QC-045-MNP: Monitoring Proses Penyaringan Gula Cair"}</span>}
      >
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div><label className="font-semibold">Tanggal *</label><Input type="date" value={mnpForm.checkDate} onChange={(e) => setMnpForm({ ...mnpForm, checkDate: e.target.value })} className="mt-1" /></div>
            <div><label className="font-semibold">Kode Barang / Produk</label><BatchSelect value={mnpForm.batchNo || ""} onChange={(v) => setMnpForm({ ...mnpForm, batchNo: v })} /></div>
            <div><label className="font-semibold">Nama Produk *</label><div className="mt-1"><ProductSelect value={mnpForm.productName || ""} onChange={(name, prod) => setMnpForm((f) => ({ ...f, productName: name, productCode: prod?.sku || f.productCode }))} required /></div></div>
            <div><label className="font-semibold">Kode Produk</label><div className="mt-1"><Input value={mnpForm.productCode || ""} onChange={(e) => setMnpForm((f) => ({ ...f, productCode: e.target.value }))} placeholder="Otomatis dari produk" className="h-9 text-xs font-mono bg-slate-50" /></div></div>
            <div><label className="font-semibold">Ukuran Mesh *</label><div className="mt-1"><MeshSelect value={mnpForm.meshSize} onChange={(v) => setMnpForm((f) => ({ ...f, meshSize: v }))} required /></div></div>
            <div><label className="font-semibold">PIC (Operator) *</label><div className="mt-1"><EmployeeSelect value={mnpForm.picResponsible || ""} onChange={(v) => setMnpForm((f) => ({ ...f, picResponsible: v, initialPicName: v, finalPicName: v }))} placeholder="-- Pilih PIC Operator --" required /></div></div>
            <div><label className="font-medium">Kondisi Awal</label><Input value={mnpForm.initialCondition} onChange={(e) => setMnpForm({ ...mnpForm, initialCondition: e.target.value })} className="mt-1" /></div>
            <div><label className="font-medium">Kondisi Akhir</label><Input value={mnpForm.finalCondition} onChange={(e) => setMnpForm({ ...mnpForm, finalCondition: e.target.value })} className="mt-1" /></div>
            <div className="col-span-2"><label className="font-medium">Temuan Akhir</label><Input value={mnpForm.finalFindings} onChange={(e) => setMnpForm({ ...mnpForm, finalFindings: e.target.value })} className="mt-1" /></div>
            <div className="col-span-2"><label className="font-medium">Tindakan Perbaikan</label><Input value={mnpForm.finalAction} onChange={(e) => setMnpForm({ ...mnpForm, finalAction: e.target.value })} className="mt-1" /></div>
          </div>
          {editingMnpItem && (
            <AuditTrailPanel
              createdAt={editingMnpItem.createdAt}
              createdBy={editingMnpItem.createdBy}
              updatedAt={editingMnpItem.updatedAt}
              updatedBy={editingMnpItem.updatedBy}
              documentStatus={editingMnpItem.documentStatus}
              postedAt={editingMnpItem.postedAt}
              postedBy={editingMnpItem.postedBy}
              isOverrideMode={isDocumentFinal(editingMnpItem.documentStatus)}
            />
          )}
          <GlobalModalFooter>
            <Button variant="outline" onClick={() => setIsMnpOpen(false)}>Batal</Button>
            <Button onClick={handleSaveMnp} className="bg-amber-600 hover:bg-amber-700 text-white">
              {editingMnpItem ? "Simpan Perubahan" : "Simpan Draft MNP"}
            </Button>
          </GlobalModalFooter>
        </GlobalModal>

      {/* DIALOG MNB */}
      <GlobalModal
        open={isMnbOpen}
        onOpenChange={setIsMnbOpen}
        size="xl"
        bodyClassName="space-y-4"
        title={<span className="text-base">{editingMnbItem ? `Edit Form QC-044-MNB (${editingMnbItem.documentNo})` : "Form QC-044-MNB: Monitoring Mur Baut & Ring Tangki Gula Cair"}</span>}
      >
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div><label className="font-semibold">Tanggal *</label><Input type="date" value={mnbForm.checkDate} onChange={(e) => setMnbForm({ ...mnbForm, checkDate: e.target.value })} className="mt-1" /></div>
            <div><label className="font-semibold">Kode Barang / Produk</label><Input value={mnbForm.batchNo} onChange={(e) => setMnbForm({ ...mnbForm, batchNo: e.target.value })} className="mt-1" /></div>
            <div><label className="font-semibold">Tangki Gula Cair *</label><div className="mt-1"><MachineSelect value={mnbForm.machineNo || ""} onChange={(v) => setMnbForm((f) => ({ ...f, machineNo: v }))} placeholder="-- Pilih Tangki / Mesin --" required /></div></div>
            <div><label className="font-semibold">PIC *</label><div className="mt-1"><EmployeeSelect value={mnbForm.picResponsible || ""} onChange={(v) => setMnbForm((f) => ({ ...f, picResponsible: v, initialPicName: v, finalPicName: v }))} placeholder="-- Pilih PIC --" required /></div></div>
            <div className="col-span-2"><label className="font-medium">Keterangan Lokasi Baut</label><Input placeholder="Contoh: Tutup manhole atas, sambungan pipa keluar, flange pompa..." value={mnbForm.boltLocationNotes || ""} onChange={(e) => setMnbForm({ ...mnbForm, boltLocationNotes: e.target.value })} className="mt-1" /></div>
            <div><label className="font-medium">Jumlah Baut Awal</label><Input type="number" value={mnbForm.initialBoltCount} onChange={(e) => setMnbForm({ ...mnbForm, initialBoltCount: parseInt(e.target.value) || 0 })} className="mt-1" /></div>
            <div><label className="font-medium">Jumlah Baut Akhir</label><Input type="number" value={mnbForm.finalBoltCount} onChange={(e) => setMnbForm({ ...mnbForm, finalBoltCount: parseInt(e.target.value) || 0 })} className="mt-1" /></div>
            <div className="col-span-2"><label className="font-medium">Temuan / Catatan</label><Input value={mnbForm.finalFindings} onChange={(e) => setMnbForm({ ...mnbForm, finalFindings: e.target.value })} className="mt-1" /></div>
          </div>
          {editingMnbItem && (
            <AuditTrailPanel
              createdAt={editingMnbItem.createdAt}
              createdBy={editingMnbItem.createdBy}
              updatedAt={editingMnbItem.updatedAt}
              updatedBy={editingMnbItem.updatedBy}
              documentStatus={editingMnbItem.documentStatus}
              postedAt={editingMnbItem.postedAt}
              postedBy={editingMnbItem.postedBy}
              isOverrideMode={isDocumentFinal(editingMnbItem.documentStatus)}
            />
          )}
          <GlobalModalFooter>
            <Button variant="outline" onClick={() => setIsMnbOpen(false)}>Batal</Button>
            <Button onClick={handleSaveMnb} className="bg-amber-600 hover:bg-amber-700 text-white">
              {editingMnbItem ? "Simpan Perubahan" : "Simpan Draft MNB"}
            </Button>
          </GlobalModalFooter>
        </GlobalModal>
    </div>
  );
}
