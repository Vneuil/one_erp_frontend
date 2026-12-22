"use client";

import * as React from "react";
import Link from "next/link";
import {
  Download,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Magnet,
  Nut,
  Grid,
  Trash2,
  Send,
  Eye,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { Button } from "@/components/ui/button";
import { printQcRecord } from "@/lib/utils/print-qc-record";
import { MachineSelect, EmployeeSelect, BatchSelect, ProductSelect } from "@/components/qc/master-pickers";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  qcApi,
  SievingMonitoringItem,
  CreateSievingInput,
  MagnetTrapItem,
  CreateMagnetTrapInput,
  MagnetTrapMonthlyVerification,
  MagnetTrapMonthlyPreview,
  MeshBoltMonitoringItem,
  CreateMeshBoltInput,
} from "@/lib/api/qc";
import { exportMNAExcel, exportCMTExcel, exportCMTMonthlyRecapExcel, exportMNMExcel, exportAllQC011MasterSuite } from "@/lib/utils/export-qc-excel";
import { formatActionError } from "@/lib/utils/error-message";
import { useAppStore } from "@/stores/app-store";
import { useNavigationAccess } from "@/providers/navigation-access";
import { CMTDailyReviewDialog } from "./_components/cmt-daily-review-dialog";
import { CMTMonthlySection } from "./_components/cmt-monthly-section";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";

function getItemGaussPoints(item: MagnetTrapItem): number[] {
  if (Array.isArray(item.gaussPoints) && item.gaussPoints.length > 0) {
    return item.gaussPoints;
  }
  return [item.gaussPoint1, item.gaussPoint2, item.gaussPoint3];
}

export default function QCSievingPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const { currentUser } = useAppStore();
  const { canCreate, canEdit, canDelete, canSubmit, canApprove, roleName, roleNames, roleIds } = useNavigationAccess();
  const actorDisplayName = currentUser?.name || currentUser?.email || "";
  const canCreateQC = canCreate("qc");
  const canEditQC = canEdit("qc");
  const canDeleteQC = canDelete("qc");
  const canSubmitQC = canSubmit("qc");
  const canApproveQC = canApprove("qc") || canApprove("qa");
  const canVerifyQA = canApprove("qa");

  const [activeTab, setActiveTab] = React.useState<"mna" | "cmt" | "mnm">("mna");
  const [stage, setStage] = React.useState<"mentah" | "matang">("mentah");
  const [month, setMonth] = React.useState<string>(new Date().toISOString().slice(0, 7));
  const [machineNo, setMachineNo] = React.useState<string>("");
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [, setIsLoading] = React.useState<boolean>(false);

  // Dynamic CMT parameter from /qc/parameters
  const [cmtMinThreshold, setCmtMinThreshold] = React.useState<number | null>(null);
  const [cmtUnit, setCmtUnit] = React.useState<string>("mT");

  // Data states
  const [mnaList, setMnaList] = React.useState<SievingMonitoringItem[]>([]);
  const [cmtList, setCmtList] = React.useState<MagnetTrapItem[]>([]);
  const [mnmList, setMnmList] = React.useState<MeshBoltMonitoringItem[]>([]);
  const [cmtMonthlyList, setCmtMonthlyList] = React.useState<MagnetTrapMonthlyVerification[]>([]);
  const [cmtMonthlyPreview, setCmtMonthlyPreview] = React.useState<MagnetTrapMonthlyPreview | null>(null);
  const [monthlyScopeRoom, setMonthlyScopeRoom] = React.useState<string>("Ayak Mentah");

  // Deep link & Review modal states
  const [reviewCmtItem, setReviewCmtItem] = React.useState<MagnetTrapItem | null>(null);
  const [isReviewCmtOpen, setIsReviewCmtOpen] = React.useState<boolean>(false);
  const [deepLinkCmtId, setDeepLinkCmtId] = React.useState<string | null>(null);
  const [deepLinkMonthlyId, setDeepLinkMonthlyId] = React.useState<string | null>(null);
  const [submittingCmtId, setSubmittingCmtId] = React.useState<string | null>(null);

  // Dialog states
  const [isMnaOpen, setIsMnaOpen] = React.useState<boolean>(false);
  const [isCmtOpen, setIsCmtOpen] = React.useState<boolean>(false);
  const [isMnmOpen, setIsMnmOpen] = React.useState<boolean>(false);
  const [editMna, setEditMna] = React.useState<SievingMonitoringItem | null>(null);
  const [editCmt, setEditCmt] = React.useState<MagnetTrapItem | null>(null);
  const [editMnm, setEditMnm] = React.useState<MeshBoltMonitoringItem | null>(null);
  const [postingId, setPostingId] = React.useState<string | null>(null);

  // Form states
  const [mnaForm, setMnaForm] = React.useState<CreateSievingInput>({
    machineNo: "",
    checkDate: new Date().toISOString().slice(0, 10),
    category: "Mentah",
    productName: "",
    batchNo: "",
    meshSize: "Mesh 18",
    initialCondition: "Baik & Bersih",
    initialFindings: "",
    initialAction: "",
    initialPicName: "",
    initialQcName: "",
    initialQcPassed: true,
    finalCondition: "Baik & Bersih",
    finalFindings: "",
    finalAction: "",
    finalPicName: "",
    finalQcName: "",
    finalQcPassed: true,
    notes: "",
  });

  const [cmtForm, setCmtForm] = React.useState<CreateMagnetTrapInput>({
    machineNo: "",
    checkDate: new Date().toISOString().slice(0, 10),
    room: "Ayak Mentah",
    picResponsible: "",
    isClean: true,
    gaussPoints: [0],
    foreignMatterFound: "",
    issues: "",
    actionTaken: "",
    picName: "",
    qcName: "",
    qcPassed: true,
    qaVerifiedBy: "",
    notes: "",
  });

  const [mnmForm, setMnmForm] = React.useState<CreateMeshBoltInput>({
    documentCode: "QC-049-MNM",
    revisionCode: "01",
    fairtradeStatus: "FAIRTRADE / NON FAIRTRADE",
    formType: "MNM",
    stageCategory: "mentah",
    machineNo: "",
    checkDate: new Date().toISOString().slice(0, 10),
    room: "Ayak Mentah",
    meshSize: "Mesh 18",
    boltLocationNotes: "",
    picResponsible: "",
    initialBoltCount: 16,
    initialIsComplete: true,
    initialIsTight: true,
    initialCondition: "SS304 Utuh & Bebas Karat",
    initialFindings: "",
    initialAction: "",
    initialPicName: "",
    initialQcName: "",
    finalBoltCount: 16,
    finalIsComplete: true,
    finalIsTight: true,
    finalFindings: "",
    finalAction: "",
    finalPicName: "",
    finalQcName: "",
    qaVerifiedBy: "",
    notes: "",
  });

  // Load dynamic CMT parameter threshold (ProcessCode: CMT)
  React.useEffect(() => {
    qcApi
      .listParameters({ processCode: "CMT" })
      .then((res) => {
        const params = res.data || [];
        const match = params.find((p) => p.paramType === "numeric" && p.minValue !== undefined && p.minValue !== null);
        if (match && typeof match.minValue === "number") {
          setCmtMinThreshold(match.minValue);
          setCmtUnit(match.unitOfMeasure || "mT");
        } else {
          setCmtMinThreshold(null);
        }
      })
      .catch(() => {
        setCmtMinThreshold(null);
      });
  }, []);

  // Read deep link params (?tab=cmt&id=... or &monthlyId=...)
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    const id = params.get("id");
    const monthlyId = params.get("monthlyId");
    if (tab === "cmt" || tab === "mna" || tab === "mnm" || id || monthlyId) {
      void Promise.resolve().then(() => {
        if (tab === "cmt" || tab === "mna" || tab === "mnm") {
          setActiveTab(tab);
        }
        if (id) {
          setActiveTab("cmt");
          setDeepLinkCmtId(id);
        }
        if (monthlyId) {
          setActiveTab("cmt");
          setDeepLinkMonthlyId(monthlyId);
        }
      });
    }
  }, []);

  // Fetch data
  const fetchData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      if (activeTab === "mna") {
        const res = await qcApi.listSievingLogs({
          month,
          machineNo: machineNo || undefined,
          category: stage === "matang" ? "Matang" : "Mentah",
        });
        setMnaList(res.data || []);
      } else if (activeTab === "cmt") {
        const currentRoom = stage === "matang" ? "Ayak Matang" : "Ayak Mentah";
        const [logsRes, monthlyRes, previewRes] = await Promise.all([
          qcApi.listMagnetTrapLogs({
            month,
            machineNo: machineNo || undefined,
            room: currentRoom,
          }),
          qcApi.listMagnetTrapMonthly({ month }).catch(() => ({ data: [] as MagnetTrapMonthlyVerification[] })),
          qcApi
            .previewMagnetTrapMonthly({
              month,
              room: monthlyScopeRoom || undefined,
              machineNo: machineNo || undefined,
            })
            .catch(() => ({ data: null as MagnetTrapMonthlyPreview | null })),
        ]);
        setCmtList(logsRes.data || []);
        setCmtMonthlyList(monthlyRes.data || []);
        setCmtMonthlyPreview(previewRes.data || null);
      } else if (activeTab === "mnm") {
        const res = await qcApi.listMeshBoltLogs({
          month,
          machineNo: machineNo || undefined,
          formType: "MNM",
          stageCategory: stage,
        });
        setMnmList(res.data || []);
      }
    } catch (err) {
      console.error("Error fetching QC logs:", err);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, month, machineNo, stage, monthlyScopeRoom]);

  React.useEffect(() => {
    void Promise.resolve().then(() => fetchData());
  }, [fetchData]);

  React.useEffect(() => {
    if (!deepLinkCmtId) return;
    const found = cmtList.find((x) => x.id === deepLinkCmtId);
    if (found) {
      void Promise.resolve().then(() => {
        setReviewCmtItem(found);
        setIsReviewCmtOpen(true);
        setDeepLinkCmtId(null);
      });
    } else {
      qcApi
        .getMagnetTrapLog(deepLinkCmtId)
        .then((res) => {
          if (res.data) {
            setReviewCmtItem(res.data);
            setIsReviewCmtOpen(true);
          }
        })
        .catch(() => undefined)
        .finally(() => setDeepLinkCmtId(null));
    }
  }, [deepLinkCmtId, cmtList]);

  // Open create/edit & Submit handlers
  const handleOpenCreateMna = () => {
    setEditMna(null);
    setMnaForm({
      machineNo: "",
      checkDate: new Date().toISOString().slice(0, 10),
      category: stage === "matang" ? "Matang" : "Mentah",
      productName: "",
      batchNo: "",
      meshSize: "Mesh 18",
      initialCondition: "Baik & Bersih",
      initialFindings: "",
      initialAction: "",
      initialPicName: "",
      initialQcName: "",
      initialQcPassed: true,
      finalCondition: "Baik & Bersih",
      finalFindings: "",
      finalAction: "",
      finalPicName: "",
      finalQcName: "",
      finalQcPassed: true,
      notes: "",
    });
    setIsMnaOpen(true);
  };

  const handleOpenEditMna = (item: SievingMonitoringItem) => {
    setEditMna(item);
    setMnaForm({
      machineNo: item.machineNo,
      checkDate: item.checkDate,
      category: item.category,
      productName: item.productName,
      batchNo: item.batchNo,
      meshSize: item.meshSize,
      initialCondition: item.initialCondition,
      initialFindings: item.initialFindings || "",
      initialAction: item.initialAction || "",
      initialPicName: item.initialPicName,
      initialQcName: item.initialQcName || "",
      initialQcPassed: item.initialQcPassed,
      finalCondition: item.finalCondition || "Baik & Bersih",
      finalFindings: item.finalFindings || "",
      finalAction: item.finalAction || "",
      finalPicName: item.finalPicName || item.initialPicName,
      finalQcName: item.finalQcName || "",
      finalQcPassed: item.finalQcPassed,
      notes: item.notes || "",
    });
    setIsMnaOpen(true);
  };

  const handleSaveMna = async () => {
    try {
      if (editMna) {
        await qcApi.updateSievingLog(editMna.id, mnaForm);
      } else {
        await qcApi.createSievingLog(mnaForm);
      }
      setIsMnaOpen(false);
      setEditMna(null);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan form MNA", err));
    }
  };

  const handlePostMna = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postSievingLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal memposting form MNA", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDeleteMna = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Catatan MNA",
      message: "Hapus catatan monitoring proses ayak (MNA) ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteSievingLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus form MNA", err));
    }
  };

  const handleOpenCreateCmt = () => {
    setEditCmt(null);
    const initialPoint = cmtMinThreshold ?? 0;
    setCmtForm({
      machineNo: "",
      checkDate: new Date().toISOString().slice(0, 10),
      room: stage === "matang" ? "Ayak Matang" : "Ayak Mentah",
      picResponsible: actorDisplayName,
      isClean: true,
      gaussPoints: [initialPoint],
      foreignMatterFound: "",
      issues: "",
      actionTaken: "",
      picName: actorDisplayName,
      qcName: "",
      qcPassed: true,
      qaVerifiedBy: "",
      notes: "",
    });
    setIsCmtOpen(true);
  };

  const handleOpenEditCmt = (item: MagnetTrapItem) => {
    setEditCmt(item);
    setCmtForm({
      machineNo: item.machineNo,
      checkDate: item.checkDate,
      room: item.room,
      picResponsible: item.picResponsible,
      isClean: item.isClean,
      gaussPoints: getItemGaussPoints(item),
      foreignMatterFound: item.foreignMatterFound || "",
      issues: item.issues || "",
      actionTaken: item.actionTaken || "",
      picName: item.picName,
      qcName: item.qcName || "",
      qcPassed: item.qcPassed,
      qaVerifiedBy: item.qaVerifiedBy || "",
      notes: item.notes || "",
    });
    setIsCmtOpen(true);
  };

  const handleSaveCmt = async () => {
    try {
      const payload = {
        ...cmtForm,
        gaussPoints: cmtGaussPoints,
        gaussPoint1: cmtGaussPoints[0] ?? 0,
        gaussPoint2: cmtGaussPoints[1] ?? 0,
        gaussPoint3: cmtGaussPoints[2] ?? 0,
      };
      if (editCmt) {
        await qcApi.updateMagnetTrapLog(editCmt.id, payload);
      } else {
        await qcApi.createMagnetTrapLog(payload);
      }
      setIsCmtOpen(false);
      setEditCmt(null);
      setCmtForm((prev) => ({
        ...prev,
        gaussPoints: [cmtMinThreshold ?? 0],
        foreignMatterFound: "",
      }));
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan form CMT", err));
    }
  };

  const handleSubmitCmt = async (item: MagnetTrapItem) => {
    const ok = await confirm({
      title: "Ajukan Pengukuran Magnet Trap",
      message: `Ajukan pengukuran magnet ${item.documentNo} ke Hierarki Approval?`,
      confirmText: "Ajukan",
    });
    if (!ok) return;
    setSubmittingCmtId(item.id);
    try {
      await qcApi.submitMagnetTrapLog(item.id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal mengajukan pengukuran CMT", err));
    } finally {
      setSubmittingCmtId(null);
    }
  };

  const handleOpenReviewCmt = (item: MagnetTrapItem) => {
    setReviewCmtItem(item);
    setIsReviewCmtOpen(true);
  };

  const handleDeleteCmt = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Catatan CMT",
      message: "Hapus catatan magnet trap (CMT) ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteMagnetTrapLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus form CMT", err));
    }
  };

  const handleAddGaussPoint = () => {
    const defaultPoint = cmtMinThreshold ?? 0;
    setCmtForm((prev) => ({
      ...prev,
      gaussPoints: [
        ...(prev.gaussPoints && prev.gaussPoints.length > 0 ? prev.gaussPoints : [defaultPoint]),
        defaultPoint,
      ],
    }));
  };

  const handleUpdateGaussPoint = (index: number, value: number) => {
    setCmtForm((prev) => {
      const current = [...(prev.gaussPoints && prev.gaussPoints.length > 0 ? prev.gaussPoints : [0])];
      current[index] = Number.isFinite(value) ? value : 0;
      return { ...prev, gaussPoints: current };
    });
  };

  const handleRemoveGaussPoint = (index: number) => {
    setCmtForm((prev) => {
      const current = prev.gaussPoints ?? [];
      if (current.length <= 1) return prev;
      return { ...prev, gaussPoints: current.filter((_, i) => i !== index) };
    });
  };

  const handleOpenCreateMnm = () => {
    setEditMnm(null);
    setMnmForm({
      documentCode: "QC-049-MNM",
      revisionCode: "01",
      fairtradeStatus: "FAIRTRADE / NON FAIRTRADE",
      formType: "MNM",
      stageCategory: stage,
      machineNo: "",
      checkDate: new Date().toISOString().slice(0, 10),
      room: stage === "matang" ? "Ayak Matang" : "Ayak Mentah",
      meshSize: "Mesh 18",
      boltLocationNotes: "",
      picResponsible: "",
      initialBoltCount: 16,
      initialIsComplete: true,
      initialIsTight: true,
      initialCondition: "SS304 Utuh & Bebas Karat",
      initialFindings: "",
      initialAction: "",
      initialPicName: "",
      initialQcName: "",
      finalBoltCount: 16,
      finalIsComplete: true,
      finalIsTight: true,
      finalFindings: "",
      finalAction: "",
      finalPicName: "",
      finalQcName: "",
      qaVerifiedBy: "",
      notes: "",
    });
    setIsMnmOpen(true);
  };

  const handleOpenEditMnm = (item: MeshBoltMonitoringItem) => {
    setEditMnm(item);
    setMnmForm({
      documentCode: item.documentCode || "QC-049-MNM",
      revisionCode: item.revisionCode || "01",
      fairtradeStatus: item.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE",
      formType: item.formType || "MNM",
      stageCategory: item.stageCategory || stage,
      machineNo: item.machineNo,
      checkDate: item.checkDate,
      room: item.room,
      meshSize: item.meshSize,
      boltLocationNotes: item.boltLocationNotes || "",
      picResponsible: item.picResponsible,
      initialBoltCount: item.initialBoltCount,
      initialIsComplete: item.initialIsComplete,
      initialIsTight: item.initialIsTight,
      initialCondition: item.initialCondition,
      initialFindings: item.initialFindings || "",
      initialAction: item.initialAction || "",
      initialPicName: item.initialPicName,
      initialQcName: item.initialQcName || "",
      finalBoltCount: item.finalBoltCount,
      finalIsComplete: item.finalIsComplete,
      finalIsTight: item.finalIsTight,
      finalFindings: item.finalFindings || "",
      finalAction: item.finalAction || "",
      finalPicName: item.finalPicName,
      finalQcName: item.finalQcName || "",
      qaVerifiedBy: item.qaVerifiedBy || "",
      notes: item.notes || "",
    });
    setIsMnmOpen(true);
  };

  const handleSaveMnm = async () => {
    try {
      if (editMnm) {
        await qcApi.updateMeshBoltLog(editMnm.id, mnmForm);
      } else {
        await qcApi.createMeshBoltLog(mnmForm);
      }
      setIsMnmOpen(false);
      setEditMnm(null);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan form MNM", err));
    }
  };

  const handlePostMnm = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postMeshBoltLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal memposting form MNM", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDeleteMnm = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Catatan MNM",
      message: "Hapus catatan monitoring mur & baut (MNM) ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteMeshBoltLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus form MNM", err));
    }
  };

  // Gauss meter real-time calculation against dynamic parameter threshold
  const cmtGaussPoints =
    cmtForm.gaussPoints && cmtForm.gaussPoints.length > 0 ? cmtForm.gaussPoints : [0];
  const cmtSum = cmtGaussPoints.reduce((acc, val) => acc + (Number.isFinite(val) ? val : 0), 0);
  const cmtAvg = Math.round((cmtSum / cmtGaussPoints.length) * 100) / 100;
  const isCmtPowerLow =
    cmtMinThreshold !== null && cmtGaussPoints.some((p) => p < cmtMinThreshold);

  const dynamicMachineOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const m of mnaList) if (m.machineNo) set.add(m.machineNo);
    for (const c of cmtList) if (c.machineNo) set.add(c.machineNo);
    for (const b of mnmList) if (b.machineNo) set.add(b.machineNo);
    return Array.from(set).sort();
  }, [mnaList, cmtList, mnmList]);

  // Bolt count mismatch check
  const isBoltMismatch = (mnmForm.initialBoltCount || 16) !== (mnmForm.finalBoltCount || 16);

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title={stage === "matang" ? "Monitoring Pengayakan Matang (MNA/CMT/MNM)" : "Monitoring Pengayakan Mentah (MNA/CMT/MNM)"}
        description="Pencatatan resmi proses ayak (QC-009-MNA.01), pemakaian magnet trap (QC-038-CMT), serta integritas mur & baut mesh (QC-049-MNM.01)"
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (activeTab === "mna") exportMNAExcel(mnaList);
              else if (activeTab === "cmt") exportCMTExcel(cmtList);
              else if (activeTab === "mnm") exportMNMExcel(mnmList, stage);
            }}
            className="flex items-center gap-1.5"
            title={`Export log harian ${activeTab.toUpperCase()} sesuai filter aktif`}
          >
            <Download className="h-4 w-4 text-emerald-600" />
            Export Log {activeTab.toUpperCase()}
          </Button>
          {activeTab === "cmt" && (
            <Button
              variant="outline"
              size="sm"
              disabled={cmtMonthlyList.length === 0}
              onClick={() => exportCMTMonthlyRecapExcel(month, cmtMonthlyList, cmtList, cmtUnit)}
              className="flex items-center gap-1.5 border-indigo-400 text-indigo-700 hover:bg-indigo-50"
              title="Export Rekap Bulanan CMT (terpisah dari Export Log Harian & Master QC-011)"
            >
              <Download className="h-4 w-4" />
              Export Rekap Bulanan CMT
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportAllQC011MasterSuite(month)}
            className="flex items-center gap-1.5 border-emerald-500 text-emerald-700 hover:bg-emerald-50"
            title="Download Master Workbook 9 Sheet (MNJ, MNG, MNP, MNB, MNM Mentah/Matang, MMV, MBB, MPB) — tidak termasuk rekap bulanan CMT"
          >
            <Download className="h-4 w-4" />
            Export Master QC-011 (9 Sheet)
          </Button>
          {canCreateQC && (
          <Button
            size="sm"
            onClick={() => {
              if (activeTab === "mna") handleOpenCreateMna();
              else if (activeTab === "cmt") handleOpenCreateCmt();
              else if (activeTab === "mnm") handleOpenCreateMnm();
            }}
            className="flex items-center gap-1.5 bg-primary"
          >
            <Plus className="h-4 w-4" />
            Catat {activeTab.toUpperCase()} Baru
          </Button>
          )}
        </div>
      </PageHeader>

      {/* Filter and Tab Selection Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Stage Selector: Ayak Mentah vs Ayak Matang */}
          <div className="flex items-center gap-1 bg-muted p-1 rounded-lg border border-border">
            <button
              onClick={() => {
                setStage("mentah");
                setMonthlyScopeRoom((prev) => (prev === "" ? "" : "Ayak Mentah"));
                setMnaForm((prev) => ({ ...prev, category: "Mentah" }));
                setCmtForm((prev) => ({ ...prev, room: "Ayak Mentah" }));
                setMnmForm((prev) => ({
                  ...prev,
                  room: "Ayak Mentah",
                  stageCategory: "mentah",
                }));
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                stage === "mentah"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              🌱 Ayak Mentah
            </button>
            <button
              onClick={() => {
                setStage("matang");
                setMonthlyScopeRoom((prev) => (prev === "" ? "" : "Ayak Matang"));
                setMnaForm((prev) => ({ ...prev, category: "Matang" }));
                setCmtForm((prev) => ({ ...prev, room: "Ayak Matang" }));
                setMnmForm((prev) => ({
                  ...prev,
                  room: "Ayak Matang",
                  stageCategory: "matang",
                }));
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                stage === "matang"
                  ? "bg-amber-600 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              🔥 Ayak Matang
            </button>
          </div>

          <div className="h-6 w-px bg-border hidden md:block" />

          {/* Form Tabs */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("mna")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === "mna"
                  ? "bg-primary text-white shadow-sm"
                  : "bg-muted/50 hover:bg-muted text-muted-foreground"
              }`}
            >
              <Grid className="h-4 w-4" />
              MNA: Proses Ayak
            </button>
            <button
              onClick={() => setActiveTab("cmt")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === "cmt"
                  ? "bg-primary text-white shadow-sm"
                  : "bg-muted/50 hover:bg-muted text-muted-foreground"
              }`}
            >
              <Magnet className="h-4 w-4" />
              CMT: Magnet Trap
            </button>
            <button
              onClick={() => setActiveTab("mnm")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === "mnm"
                  ? "bg-primary text-white shadow-sm"
                  : "bg-muted/50 hover:bg-muted text-muted-foreground"
              }`}
            >
              <Nut className="h-4 w-4" />
              MNM: Mur & Baut
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>Bulan:</span>
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-8 w-36 text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>Mesin:</span>
            <select
              value={machineNo}
              onChange={(e) => setMachineNo(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="">Semua Mesin</option>
              {dynamicMachineOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Cari Kode Barang / Produk..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 text-xs w-48"
            />
          </div>
        </div>
      </div>

      {/* TAB CONTENT 1: MNA */}
      {activeTab === "mna" && (
        <Card className="shadow-sm border">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-muted/60 border-b text-muted-foreground font-semibold">
                    <th className="p-3">No. Dokumen</th>
                    <th className="p-3">Tgl</th>
                    <th className="p-3">Mesin</th>
                    <th className="p-3">Produk & Kode Barang</th>
                    <th className="p-3">Mesh</th>
                    <th className="p-3">Pemeriksaan Awal (Mesh)</th>
                    <th className="p-3">Pemeriksaan Akhir (Mesh)</th>
                    <th className="p-3">PIC / QC</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3">Status Dok</th>
                    <th className="p-3">Audit Trail</th>
                    <th className="p-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {mnaList.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="p-8 text-center text-muted-foreground">
                        Belum ada data monitoring proses ayak (MNA) untuk periode ini.
                      </td>
                    </tr>
                  ) : (
                    mnaList.map((item) => (
                      <tr key={item.id} className="hover:bg-muted/30">
                        <td className="p-3 font-mono font-medium text-primary">{item.documentNo}</td>
                        <td className="p-3 whitespace-nowrap">{item.checkDate}</td>
                        <td className="p-3 font-medium">{item.machineNo}</td>
                        <td className="p-3">
                          <div className="font-medium text-foreground">{item.productName}</div>
                          <div className="font-mono text-muted-foreground text-[11px]">{item.batchNo}</div>
                        </td>
                        <td className="p-3 font-semibold text-sky-700">{item.meshSize}</td>
                        <td className="p-3">
                          <div className="text-foreground">{item.initialCondition}</div>
                          {item.initialFindings && (
                            <div className="text-muted-foreground text-[11px]">Temuan: {item.initialFindings}</div>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="text-foreground">{item.finalCondition}</div>
                          {item.finalFindings && (
                            <div className="text-muted-foreground text-[11px]">Temuan: {item.finalFindings}</div>
                          )}
                        </td>
                        <td className="p-3">
                          <div>PIC: {item.finalPicName || item.initialPicName}</div>
                          <div className="text-muted-foreground text-[11px]">QC: {item.qcMonitoredBy || item.finalQcName || "-"}</div>
                          <div className="text-indigo-700 text-[10px]">QA: {item.qaVerifiedBy || "-"}</div>
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              item.overallStatus === "passed"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {item.overallStatus === "passed" ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <AlertTriangle className="h-3 w-3" />
                            )}
                            {item.overallStatus === "passed" ? "LULUS" : "TINDAKAN"}
                          </span>
                        </td>
                        <td className="p-3">
                          <DocumentLockBadge status={item.documentStatus} postedBy={item.postedBy} postedAt={item.postedAt} />
                        </td>
                        <td className="p-3">
                          <AuditTrailCell
                            createdAt={item.createdAt}
                            createdBy={item.createdBy}
                            updatedAt={item.updatedAt}
                            updatedBy={item.updatedBy}
                          />
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1 flex-wrap justify-end">
                            {(item.approvalStatus === "draft" || item.approvalStatus === "rejected" || !item.approvalStatus) && item.documentStatus !== "posted" && canSubmitQC && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-[11px] font-semibold text-teal-700 border-teal-300"
                                onClick={async () => {
                                  try { await qcApi.submitSievingLog(item.id); fetchData(); } catch (err) { await alert(formatActionError("Gagal submit MNA", err)); }
                                }}
                              >
                                <Send className="h-3 w-3 mr-1" /> Submit
                              </Button>
                            )}
                            {(item.approvalStatus === "pending_qc" || item.approvalStatus === "pending_approval") && canApproveQC && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-[11px] font-semibold text-amber-700 border-amber-300"
                                onClick={async () => {
                                  try { await qcApi.approveSievingLog(item.id, "Monitoring QC selesai"); fetchData(); } catch (err) { await alert(formatActionError("Gagal monitoring QC MNA", err)); }
                                }}
                              >
                                Monitor QC
                              </Button>
                            )}
                            {item.approvalStatus === "qc_monitored" && (canVerifyQA || canApproveQC) && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-[11px] font-semibold text-indigo-700 border-indigo-300"
                                onClick={async () => {
                                  try { await qcApi.approveSievingLog(item.id, "Verifikasi QA akhir"); fetchData(); } catch (err) { await alert(formatActionError("Gagal verifikasi QA MNA", err)); }
                                }}
                              >
                                Verifikasi QA
                              </Button>
                            )}
                            <DocumentRowActions
                              status={item.documentStatus}
                              posting={postingId === item.id}
                              hidePost
                              onEdit={canEditQC ? () => handleOpenEditMna(item) : undefined}
                              onCopy={canCreateQC ? () => { handleOpenEditMna(item); setEditMna(null); setMnaForm((f) => ({ ...f, checkDate: new Date().toISOString().slice(0, 10) })); } : undefined}
                              onPrint={() => printQcRecord({ title: "Monitoring Mesin Ayak (MNA)", docCode: "QC-009-MNA", revision: item.revisionCode || "01", record: item })}
                              onDelete={canDeleteQC ? () => handleDeleteMna(item.id) : undefined}
                            />
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB CONTENT 2: CMT */}
      {activeTab === "cmt" && (
        <div className="space-y-4">
          {cmtMinThreshold === null && (
            <div className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  Parameter standar kekuatan magnet (<strong>ProcessCode: CMT</strong>) belum dikonfigurasi pada Master Parameter Mutu QC.
                </span>
              </div>
              <Link href="/qc/parameters" className="text-xs font-bold text-brand-primary underline">
                Atur Parameter Mutu →
              </Link>
            </div>
          )}

          <CMTMonthlySection
            month={month}
            activeRoom={stage === "matang" ? "Ayak Matang" : "Ayak Mentah"}
            unit={cmtUnit}
            verifications={cmtMonthlyList}
            preview={cmtMonthlyPreview}
            scopeRoom={monthlyScopeRoom}
            onScopeRoomChange={setMonthlyScopeRoom}
            canCreate={canCreateQC}
            canSubmit={canSubmitQC}
            canDelete={canDeleteQC}
            currentUserRole={currentUser?.role || ""}
            currentUserEmail={currentUser?.email || ""}
            roleName={roleName}
            roleNames={roleNames}
            roleId={currentUser?.roleId}
            roleIds={roleIds}
            mayApproveModule={canApproveQC}
            onRefresh={fetchData}
            initialOpenMonthlyId={deepLinkMonthlyId}
            onClearInitialOpenMonthlyId={() => setDeepLinkMonthlyId(null)}
          />

          <Card className="shadow-sm border">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-muted/60 border-b text-muted-foreground font-semibold">
                      <th className="p-3">No. Dokumen</th>
                      <th className="p-3">Tgl</th>
                      <th className="p-3">Mesin & Ruangan</th>
                      <th className="p-3">Kondisi Fisik</th>
                      <th className="p-3">Gauss Meter ({cmtUnit})</th>
                      <th className="p-3">Rata-rata</th>
                      <th className="p-3">Benda Asing Terjaring</th>
                      <th className="p-3">PIC, Monitoring & Verifikasi</th>
                      <th className="p-3 text-center">Evaluasi Magnet</th>
                      <th className="p-3">Status Approval</th>
                      <th className="p-3">Audit Trail</th>
                      <th className="p-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {cmtList.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="p-8 text-center text-muted-foreground">
                          Belum ada data catatan pemakaian magnet trap (CMT) untuk periode ini.
                        </td>
                      </tr>
                    ) : (
                      cmtList.map((item) => {
                        const rowThreshold =
                          item.minGaussThreshold && item.minGaussThreshold > 0
                            ? item.minGaussThreshold
                            : cmtMinThreshold;
                        const approvalStat = (item.approvalStatus || "draft").toLowerCase();
                        const canSubmitRow = (approvalStat === "draft" || approvalStat === "revised") && canSubmitQC;
                        const isEditableRow =
                          !isDocumentFinal(item.documentStatus) &&
                          approvalStat !== "pending_approval" &&
                          canEditQC;
                        const isDeletableRow =
                          !isDocumentFinal(item.documentStatus) &&
                          approvalStat !== "pending_approval" &&
                          !item.monthlyVerificationId &&
                          canDeleteQC;

                        return (
                          <tr key={item.id} className="hover:bg-muted/30">
                            <td className="p-3 font-mono font-medium text-primary">{item.documentNo}</td>
                            <td className="p-3 whitespace-nowrap">{item.checkDate}</td>
                            <td className="p-3">
                              <div className="font-medium text-foreground">{item.machineNo}</div>
                              <div className="text-muted-foreground text-[11px]">{item.room}</div>
                            </td>
                            <td className="p-3">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                                  item.isClean ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                {item.isClean ? "√ Bersih" : "x Kotor"}
                              </span>
                            </td>
                            <td className="p-3 font-mono">
                              {getItemGaussPoints(item)
                                .map((p, idx) => `P${idx + 1}: ${p}`)
                                .join(" | ")}
                            </td>
                            <td className="p-3 font-mono font-bold">
                              {item.gaussAverage} {cmtUnit}
                            </td>
                            <td className="p-3">
                              {item.foreignMatterFound ? (
                                <span className="text-rose-600 font-medium">{item.foreignMatterFound}</span>
                              ) : (
                                <span className="text-muted-foreground">Nihil</span>
                              )}
                            </td>
                            <td className="p-3 space-y-0.5">
                              <div>PIC: {item.picName}</div>
                              <div className="text-muted-foreground text-[11px]">
                                QC: {item.qcName ? `${item.qcName}${item.qcMonitoredAt ? ` (${item.qcMonitoredAt.slice(0, 10)})` : ""}` : "-"}
                              </div>
                              <div className="text-muted-foreground text-[11px]">
                                Verifikasi: {item.qaVerifiedBy ? `${item.qaVerifiedBy}${item.qaVerifiedAt ? ` (${item.qaVerifiedAt.slice(0, 10)})` : ""}` : "-"}
                              </div>
                            </td>
                            <td className="p-3 text-center">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                  item.isPowerSufficient
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-rose-100 text-rose-800"
                                }`}
                              >
                                {item.isPowerSufficient
                                  ? `Normal${rowThreshold !== null ? ` (≥${rowThreshold} ${cmtUnit})` : ""}`
                                  : `ALERT${rowThreshold !== null ? ` (<${rowThreshold} ${cmtUnit})` : ""}`}
                              </span>
                            </td>
                            <td className="p-3 space-y-1">
                              <div>
                                {approvalStat === "approved" ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                                    <CheckCircle2 className="h-3 w-3" /> Termonitor
                                  </span>
                                ) : approvalStat === "pending_approval" ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                                    Menunggu Monitoring
                                  </span>
                                ) : approvalStat === "revised" ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    Revised
                                  </span>
                                ) : approvalStat === "rejected" ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-800">
                                    Ditolak
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                                    Draft
                                  </span>
                                )}
                              </div>
                              <DocumentLockBadge status={item.documentStatus} postedBy={item.postedBy} postedAt={item.postedAt} />
                            </td>
                            <td className="p-3">
                              <AuditTrailCell
                                createdAt={item.createdAt}
                                createdBy={item.createdBy}
                                updatedAt={item.updatedAt}
                                updatedBy={item.updatedBy}
                              />
                            </td>
                            <td className="p-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                {canSubmitRow && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={submittingCmtId === item.id}
                                    onClick={() => handleSubmitCmt(item)}
                                    className="h-7 px-2 text-[11px] font-semibold text-teal-700 border-teal-300 hover:bg-teal-50 gap-1"
                                  >
                                    <Send className="h-3 w-3" />
                                    {submittingCmtId === item.id ? "Mengajukan..." : "Submit"}
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleOpenReviewCmt(item)}
                                  className="h-7 px-2 text-[11px] font-semibold gap-1"
                                >
                                  <Eye className="h-3 w-3" />
                                  {approvalStat === "pending_approval" ? "Monitoring" : "Detail"}
                                </Button>
                                <DocumentRowActions
                                  status={item.documentStatus}
                                  posting={postingId === item.id}
                                  hidePost
                                  onEdit={isEditableRow ? () => handleOpenEditCmt(item) : undefined}
                                  onCopy={() => { handleOpenEditCmt(item); setEditCmt(null); setCmtForm((f) => ({ ...f, checkDate: new Date().toISOString().slice(0, 10) })); }}
                                  onPrint={() => printQcRecord({ title: "Tes Magnet Trap (CMT)", docCode: "QC-038-CMT", revision: item.revisionCode || "00", record: item })}
                                  onDelete={isDeletableRow ? () => handleDeleteCmt(item.id) : undefined}
                                />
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

          <CMTDailyReviewDialog
            item={reviewCmtItem}
            open={isReviewCmtOpen}
            onOpenChange={setIsReviewCmtOpen}
            fallbackThreshold={cmtMinThreshold}
            unit={cmtUnit}
            currentUserRole={currentUser?.role || ""}
            currentUserEmail={currentUser?.email || ""}
            roleName={roleName}
            roleNames={roleNames}
            roleId={currentUser?.roleId}
            roleIds={roleIds}
            mayApproveModule={canApproveQC}
            onUpdated={fetchData}
          />
        </div>
      )}

      {/* TAB CONTENT 3: MNM */}
      {activeTab === "mnm" && (
        <Card className="shadow-sm border">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-muted/60 border-b text-muted-foreground font-semibold">
                    <th className="p-3">No. Dokumen</th>
                    <th className="p-3">Tgl</th>
                    <th className="p-3">Mesin & Mesh</th>
                    <th className="p-3">Pemeriksaan Awal</th>
                    <th className="p-3">Pemeriksaan Akhir</th>
                    <th className="p-3">Integritas Baut</th>
                    <th className="p-3">Temuan & Tindakan</th>
                    <th className="p-3">PIC & QA</th>
                    <th className="p-3 text-center">Status Food Safety</th>
                    <th className="p-3">Status Dok</th>
                    <th className="p-3">Audit Trail</th>
                    <th className="p-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {mnmList.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="p-8 text-center text-muted-foreground">
                        Belum ada data monitoring mur & baut mesh (MNM) untuk periode ini.
                      </td>
                    </tr>
                  ) : (
                    mnmList.map((item) => (
                      <tr key={item.id} className="hover:bg-muted/30">
                        <td className="p-3 font-mono font-medium text-primary">{item.documentNo}</td>
                        <td className="p-3 whitespace-nowrap">{item.checkDate}</td>
                        <td className="p-3">
                          <div className="font-medium text-foreground">{item.machineNo}</div>
                          <div className="text-sky-700 font-semibold text-[11px]">{item.meshSize}</div>
                        </td>
                        <td className="p-3">
                          <div>{item.initialBoltCount} Baut ({item.initialIsTight ? "Kencang" : "Kendor"})</div>
                          <div className="text-muted-foreground text-[11px]">{item.initialCondition}</div>
                        </td>
                        <td className="p-3">
                          <div>{item.finalBoltCount} Baut ({item.finalIsTight ? "Kencang" : "Kendor"})</div>
                        </td>
                        <td className="p-3 font-medium">
                          {item.isCountMatched ? (
                            <span className="text-emerald-700 font-bold">100% Utuh ({item.finalBoltCount}/{item.initialBoltCount})</span>
                          ) : (
                            <span className="text-rose-700 font-bold flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" />
                              BAUT HILANG ({item.finalBoltCount - item.initialBoltCount})
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          {item.finalFindings || item.initialFindings || "-"}
                        </td>
                        <td className="p-3">
                          <div>PIC: {item.finalPicName || item.initialPicName}</div>
                          <div className="text-muted-foreground text-[11px]">QC: {item.qcMonitoredBy || item.finalQcName || "-"}</div>
                          <div className="text-indigo-700 text-[10px]">QA: {item.qaVerifiedBy || "-"}</div>
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              item.overallStatus === "passed"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {item.overallStatus === "passed" ? "LULUS" : "BAHAYA FISIK"}
                          </span>
                        </td>
                        <td className="p-3">
                          <DocumentLockBadge status={item.documentStatus} postedBy={item.postedBy} postedAt={item.postedAt} />
                        </td>
                        <td className="p-3">
                          <AuditTrailCell
                            createdAt={item.createdAt}
                            createdBy={item.createdBy}
                            updatedAt={item.updatedAt}
                            updatedBy={item.updatedBy}
                          />
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1 flex-wrap justify-end">
                            {(item.approvalStatus === "draft" || item.approvalStatus === "rejected" || !item.approvalStatus) && item.documentStatus !== "posted" && canSubmitQC && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-[11px] font-semibold text-teal-700 border-teal-300"
                                onClick={async () => {
                                  try { await qcApi.submitMeshBoltLog(item.id); fetchData(); } catch (err) { await alert(formatActionError("Gagal submit MNM", err)); }
                                }}
                              >
                                <Send className="h-3 w-3 mr-1" /> Submit
                              </Button>
                            )}
                            {(item.approvalStatus === "pending_qc" || item.approvalStatus === "pending_approval") && canApproveQC && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-[11px] font-semibold text-amber-700 border-amber-300"
                                onClick={async () => {
                                  try { await qcApi.approveMeshBoltLog(item.id, "Monitoring QC selesai"); fetchData(); } catch (err) { await alert(formatActionError("Gagal monitoring QC MNM", err)); }
                                }}
                              >
                                Monitor QC
                              </Button>
                            )}
                            {item.approvalStatus === "qc_monitored" && (canVerifyQA || canApproveQC) && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-[11px] font-semibold text-indigo-700 border-indigo-300"
                                onClick={async () => {
                                  try { await qcApi.approveMeshBoltLog(item.id, "Verifikasi QA akhir"); fetchData(); } catch (err) { await alert(formatActionError("Gagal verifikasi QA MNM", err)); }
                                }}
                              >
                                Verifikasi QA
                              </Button>
                            )}
                            <DocumentRowActions
                              status={item.documentStatus}
                              posting={postingId === item.id}
                              hidePost
                              onEdit={canEditQC ? () => handleOpenEditMnm(item) : undefined}
                              onCopy={canCreateQC ? () => { handleOpenEditMnm(item); setEditMnm(null); setMnmForm((f) => ({ ...f, checkDate: new Date().toISOString().slice(0, 10) })); } : undefined}
                              onPrint={() => printQcRecord({ title: "Monitoring Mesh & Baut (MNM)", docCode: item.documentCode || "QC-049-MNM", revision: item.revisionCode || "01", record: item })}
                              onDelete={canDeleteQC ? () => handleDeleteMnm(item.id) : undefined}
                            />
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* DIALOG 1: Catat MNA */}
      <GlobalModal
        open={isMnaOpen}
        onOpenChange={setIsMnaOpen}
        size="2xl"
        bodyClassName="space-y-4"
        title={editMna ? `Edit Form QC-009-MNA.01 (${editMna.documentNo})` : "Form QC-009-MNA.01: Monitoring Proses Ayak"}
      >
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-semibold">Tanggal Operasional</label>
              <Input
                type="date"
                value={mnaForm.checkDate}
                onChange={(e) => setMnaForm({ ...mnaForm, checkDate: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-semibold">Nomor Mesin</label>
              <div className="mt-1">
                <MachineSelect
                  nameFilter={/ayak|sieve|sifter/i}
                  value={mnaForm.machineNo}
                  onChange={(v) => setMnaForm({ ...mnaForm, machineNo: v })}
                />
              </div>
            </div>
            <div>
              <label className="font-semibold">Nama Produk</label>
              <div className="mt-1">
                <ProductSelect
                  value={mnaForm.productName}
                  onChange={(v) => setMnaForm({ ...mnaForm, productName: v })}
                  required
                />
              </div>
            </div>
            <div>
              <label className="font-semibold">Nomor Kode Barang / Produk</label>
              <div className="mt-1">
                <BatchSelect
                  value={mnaForm.batchNo}
                  onChange={(v, info) =>
                    setMnaForm({ ...mnaForm, batchNo: v, productName: info?.productName || mnaForm.productName })
                  }
                />
              </div>
            </div>
            <div>
              <label className="font-semibold">Ukuran Mesh</label>
              <Input
                value={mnaForm.meshSize}
                onChange={(e) => setMnaForm({ ...mnaForm, meshSize: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-semibold">Lini Ayak</label>
              <select
                value={mnaForm.category}
                onChange={(e) => setMnaForm({ ...mnaForm, category: e.target.value })}
                className="w-full mt-1 h-9 rounded-md border border-input bg-background px-3 text-xs"
              >
                <option value="Mentah">Ayak Mentah</option>
                <option value="Oven">Ayak Matang / Oven</option>
              </select>
            </div>

            <div className="col-span-2 border-t pt-3 font-semibold text-primary">
              Pemeriksaan AWAL (Sebelum Pengayakan / Pergantian Kode Barang)
            </div>
            <div>
              <label className="font-medium">Kondisi Mesh Awal</label>
              <Input
                value={mnaForm.initialCondition}
                onChange={(e) => setMnaForm({ ...mnaForm, initialCondition: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-medium">Nama PIC Awal (Operator)</label>
              <div className="mt-1">
                <EmployeeSelect
                  value={mnaForm.initialPicName}
                  onChange={(v) => setMnaForm({ ...mnaForm, initialPicName: v })}
                />
              </div>
            </div>
            <div className="col-span-2">
              <label className="font-medium">Temuan & Tindakan Awal</label>
              <Input
                placeholder="Tulis jika ada kotoran/kerusakan mesh..."
                value={mnaForm.initialFindings}
                onChange={(e) => setMnaForm({ ...mnaForm, initialFindings: e.target.value })}
                className="mt-1"
              />
            </div>

            <div className="col-span-2 border-t pt-3 font-semibold text-primary">
              Pemeriksaan AKHIR (Setelah Pengayakan Selesai)
            </div>
            <div>
              <label className="font-medium">Kondisi Mesh Akhir</label>
              <Input
                value={mnaForm.finalCondition}
                onChange={(e) => setMnaForm({ ...mnaForm, finalCondition: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-medium">Nama PIC Akhir (Operator)</label>
              <div className="mt-1">
                <EmployeeSelect
                  value={mnaForm.finalPicName}
                  onChange={(v) => setMnaForm({ ...mnaForm, finalPicName: v })}
                />
              </div>
            </div>
            <div className="col-span-2">
              <label className="font-medium">Temuan & Tindakan Akhir</label>
              <Input
                placeholder="Tulis jika ditemukan kawat aus/sobek..."
                value={mnaForm.finalFindings}
                onChange={(e) => setMnaForm({ ...mnaForm, finalFindings: e.target.value })}
                className="mt-1"
              />
            </div>
          </div>
          {editMna && (
            <div className="mt-3">
              <AuditTrailPanel
                createdAt={editMna.createdAt}
                createdBy={editMna.createdBy}
                updatedAt={editMna.updatedAt}
                updatedBy={editMna.updatedBy}
                documentStatus={editMna.documentStatus}
                postedAt={editMna.postedAt}
                postedBy={editMna.postedBy}
                isOverrideMode={isDocumentFinal(editMna.documentStatus)}
              />
            </div>
          )}
          <GlobalModalFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsMnaOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleSaveMna}>{editMna ? "Simpan Perubahan" : "Simpan Draft MNA"}</Button>
          </GlobalModalFooter>
        </GlobalModal>

      {/* DIALOG 2: Catat CMT */}
      <GlobalModal
        open={isCmtOpen}
        onOpenChange={setIsCmtOpen}
        size="xl"
        bodyClassName="space-y-4"
        title={editCmt ? `Edit Form QC-038-CMT (${editCmt.documentNo})` : "Form QC-038-CMT: Catatan Pemakaian Magnet Trap"}
      >
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-semibold">Tanggal Pemeriksaan</label>
              <Input
                type="date"
                value={cmtForm.checkDate}
                onChange={(e) => setCmtForm({ ...cmtForm, checkDate: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-semibold">Nomor Mesin</label>
              <div className="mt-1">
                <MachineSelect
                  nameFilter={/ayak|sieve|sifter/i}
                  value={cmtForm.machineNo}
                  onChange={(v) => setCmtForm({ ...cmtForm, machineNo: v })}
                />
              </div>
            </div>
            <div>
              <label className="font-semibold">Ruangan</label>
              <Input
                value={cmtForm.room}
                onChange={(e) => setCmtForm({ ...cmtForm, room: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-semibold">Penanggung Jawab</label>
              <Input
                value={cmtForm.picResponsible}
                onChange={(e) => setCmtForm({ ...cmtForm, picResponsible: e.target.value })}
                className="mt-1"
              />
            </div>

            <div className="col-span-2 border-t pt-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-primary">Pengukuran Kekuatan Gauss Meter ({cmtUnit})</div>
                <div className="text-[11px] font-normal text-muted-foreground">
                  {cmtMinThreshold !== null
                    ? `Standar: ≥ ${cmtMinThreshold} ${cmtUnit} (${Math.round(cmtMinThreshold * 10)} Gauss) • ${cmtGaussPoints.length} Titik`
                    : `Standar parameter CMT belum dikonfigurasi • ${cmtGaussPoints.length} Titik`}
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddGaussPoint}
                className="h-7 px-2.5 text-xs flex items-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Titik
              </Button>
            </div>

            <div className="col-span-2 grid grid-cols-2 gap-3">
              {cmtGaussPoints.map((point, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-medium">Titik {idx + 1} ({cmtUnit})</label>
                    {cmtGaussPoints.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveGaussPoint(idx)}
                        className="text-muted-foreground hover:text-rose-600 p-0.5 rounded transition-colors"
                        title={`Hapus Titik ${idx + 1}`}
                        aria-label={`Hapus Titik ${idx + 1}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <Input
                    type="number"
                    value={point}
                    onChange={(e) => handleUpdateGaussPoint(idx, parseFloat(e.target.value) || 0)}
                  />
                </div>
              ))}
            </div>

            <div className="col-span-2">
              <label className="font-medium">Rata-rata Terkalkulasi ({cmtGaussPoints.length} Titik)</label>
              <div className="mt-1 h-9 px-3 flex items-center bg-muted/40 rounded-md font-mono font-bold text-sm">
                {cmtAvg} {cmtUnit} ({Math.round(cmtAvg * 10)} Gauss)
              </div>
            </div>

            {isCmtPowerLow && cmtMinThreshold !== null && (
              <div className="col-span-2 p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>
                  <strong>Peringatan Ambang Batas:</strong> Terdapat titik dengan kekuatan &lt; {cmtMinThreshold} {cmtUnit}. Segera laporkan
                  ke QC untuk pergantian magnet!
                </span>
              </div>
            )}

            <div className="col-span-2">
              <label className="font-medium">Benda Asing yang Menempel</label>
              <Input
                placeholder="Deskripsi temuan gram besi/serpihan..."
                value={cmtForm.foreignMatterFound}
                onChange={(e) => setCmtForm({ ...cmtForm, foreignMatterFound: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-medium">Nama Pelaksana / Operator</label>
              <div className="mt-1">
                <EmployeeSelect
                  value={cmtForm.picName}
                  onChange={(v) => setCmtForm({ ...cmtForm, picName: v })}
                />
              </div>
            </div>
            <div className="flex items-end">
              <div className="w-full px-3 py-2 rounded-md bg-slate-50 border border-border text-[11px] text-muted-foreground">
                Monitoring QC & Verifikasi Bulanan diisi otomatis melalui <strong>Hierarki Approval</strong>.
              </div>
            </div>
          </div>
          {editCmt && (
            <div className="mt-3">
              <AuditTrailPanel
                createdAt={editCmt.createdAt}
                createdBy={editCmt.createdBy}
                updatedAt={editCmt.updatedAt}
                updatedBy={editCmt.updatedBy}
                documentStatus={editCmt.documentStatus}
                postedAt={editCmt.postedAt}
                postedBy={editCmt.postedBy}
                isOverrideMode={isDocumentFinal(editCmt.documentStatus)}
              />
            </div>
          )}
          <GlobalModalFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsCmtOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleSaveCmt}>{editCmt ? "Simpan Perubahan" : "Simpan Draft CMT"}</Button>
          </GlobalModalFooter>
        </GlobalModal>

      {/* DIALOG 3: Catat MNM */}
      <GlobalModal
        open={isMnmOpen}
        onOpenChange={setIsMnmOpen}
        size="xl"
        bodyClassName="space-y-4"
        title={editMnm ? `Edit Form QC-049-MNM (${editMnm.documentNo})` : `Form QC-049-MNM: Monitoring Mur & Baut Mesh Ayakan (${stage === "matang" ? "Matang" : "Mentah"})`}
      >
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-semibold">Tanggal Pemeriksaan</label>
              <Input
                type="date"
                value={mnmForm.checkDate}
                onChange={(e) => setMnmForm({ ...mnmForm, checkDate: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-semibold">Nomor Mesin</label>
              <div className="mt-1">
                <MachineSelect
                  nameFilter={/ayak|sieve|sifter/i}
                  value={mnmForm.machineNo ?? ""}
                  onChange={(v) => setMnmForm({ ...mnmForm, machineNo: v })}
                />
              </div>
            </div>
            <div>
              <label className="font-semibold">Ukuran Mesh</label>
              <Input
                value={mnmForm.meshSize}
                onChange={(e) => setMnmForm({ ...mnmForm, meshSize: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-semibold">Penanggung Jawab</label>
              <Input
                value={mnmForm.picResponsible}
                onChange={(e) => setMnmForm({ ...mnmForm, picResponsible: e.target.value })}
                className="mt-1"
              />
            </div>

            <div className="col-span-2 border-t pt-3 font-semibold text-primary">
              Integritas Mur & Baut (Awal vs Akhir)
            </div>
            <div>
              <label className="font-medium">Jumlah Baut Terpasang Awal</label>
              <Input
                type="number"
                value={mnmForm.initialBoltCount}
                onChange={(e) => setMnmForm({ ...mnmForm, initialBoltCount: parseInt(e.target.value) || 0 })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-medium">Jumlah Baut Terpasang Akhir</label>
              <Input
                type="number"
                value={mnmForm.finalBoltCount}
                onChange={(e) => setMnmForm({ ...mnmForm, finalBoltCount: parseInt(e.target.value) || 0 })}
                className="mt-1"
              />
            </div>

            {isBoltMismatch && (
              <div className="col-span-2 p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>
                  <strong>BAHAYA KONTAMINASI FISIK:</strong> Terdapat selisih jumlah baut awal dan akhir! Hentikan lini
                  dan lakukan pemeriksaan Metal Detector menyeluruh pada produk gula yang telah diayak.
                </span>
              </div>
            )}

            <div>
              <label className="font-medium">Nama PIC (Operator)</label>
              <div className="mt-1">
                <EmployeeSelect
                  value={mnmForm.finalPicName}
                  onChange={(v) => setMnmForm({ ...mnmForm, finalPicName: v, initialPicName: v })}
                />
              </div>
            </div>
            <div>
              <label className="font-medium">Verifikasi QA (otomatis lewat tombol Verifikasi QA)</label>
              <Input
                value={mnmForm.qaVerifiedBy || "Belum diverifikasi QA"}
                readOnly
                disabled
                className="mt-1 bg-slate-50"
              />
            </div>
            <div className="col-span-2">
              <label className="font-medium">Keterangan Lokasi Baut</label>
              <Input
                placeholder="Lokasi pemasangan baut pada mesh ayakan..."
                value={mnmForm.boltLocationNotes || ""}
                onChange={(e) => setMnmForm({ ...mnmForm, boltLocationNotes: e.target.value })}
                className="mt-1"
              />
            </div>
            <div className="col-span-2">
              <label className="font-medium">Temuan / Catatan Khusus</label>
              <Input
                placeholder="Catatan baut kencang/kendor..."
                value={mnmForm.finalFindings}
                onChange={(e) => setMnmForm({ ...mnmForm, finalFindings: e.target.value })}
                className="mt-1"
              />
            </div>
          </div>
          {editMnm && (
            <div className="mt-3">
              <AuditTrailPanel
                createdAt={editMnm.createdAt}
                createdBy={editMnm.createdBy}
                updatedAt={editMnm.updatedAt}
                updatedBy={editMnm.updatedBy}
                documentStatus={editMnm.documentStatus}
                postedAt={editMnm.postedAt}
                postedBy={editMnm.postedBy}
                isOverrideMode={isDocumentFinal(editMnm.documentStatus)}
              />
            </div>
          )}
          <GlobalModalFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsMnmOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleSaveMnm}>{editMnm ? "Simpan Perubahan" : "Simpan Draft MNM"}</Button>
          </GlobalModalFooter>
        </GlobalModal>
    </div>
  );
}
