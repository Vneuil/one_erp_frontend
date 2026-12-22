"use client";

import * as React from "react";
import {
  AlertTriangle,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Download,
  Eye,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApprovalTimeline, canUserApprove } from "@/components/shared/approval-timeline";
import { useAlert, useConfirm, usePrompt, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import type { ApprovalRequest } from "@/lib/api/approval";
import type {
  MagnetTrapMonthlyDetail,
  MagnetTrapMonthlyPreview,
  MagnetTrapMonthlyVerification,
  UnmonitoredLogSummary,
} from "@/lib/api/qc";
import { qcApi } from "@/lib/api/qc";
import { exportCMTMonthlyRecapExcel } from "@/lib/utils/export-qc-excel";
import { formatActionError } from "@/lib/utils/error-message";

export interface CMTMonthlySectionProps {
  month: string;
  activeRoom: string;
  unit: string;
  verifications: MagnetTrapMonthlyVerification[];
  preview: MagnetTrapMonthlyPreview | null;
  scopeRoom: string;
  onScopeRoomChange: (room: string) => void;
  canCreate: boolean;
  canSubmit: boolean;
  canDelete: boolean;
  currentUserRole: string;
  currentUserEmail: string;
  roleName: string | null;
  roleNames?: string[];
  roleId?: string | null;
  roleIds?: string[];
  mayApproveModule: boolean;
  onRefresh: () => void;
  initialOpenMonthlyId?: string | null;
  onClearInitialOpenMonthlyId?: () => void;
}

function statusBadge(status?: string) {
  switch ((status || "draft").toLowerCase()) {
    case "approved":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
          <CheckCircle2 className="h-3 w-3" /> Terverifikasi
        </span>
      );
    case "pending_approval":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
          Menunggu Verifikasi
        </span>
      );
    case "revised":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
          Revised
        </span>
      );
    case "rejected":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-800">
          Ditolak
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
          Draft
        </span>
      );
  }
}

export function CMTMonthlySection({
  month,
  activeRoom,
  unit,
  verifications,
  preview,
  scopeRoom,
  onScopeRoomChange,
  canCreate,
  canSubmit,
  canDelete,
  currentUserRole,
  currentUserEmail,
  roleName,
  roleNames,
  roleId,
  roleIds,
  mayApproveModule,
  onRefresh,
  initialOpenMonthlyId,
  onClearInitialOpenMonthlyId,
}: CMTMonthlySectionProps) {
  const alert = useAlert();
  const prompt = usePrompt();
  const confirm = useConfirm();
  const [creating, setCreating] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [notesInput, setNotesInput] = React.useState("");

  // Hybrid Option A -> Warning -> Option B confirmation dialog state
  const [warningModal, setWarningModal] = React.useState<{
    verificationId: string;
    message: string;
    monitoredCount: number;
    unmonitoredCount: number;
    unmonitoredLogs: UnmonitoredLogSummary[];
  } | null>(null);

  // Detail & Verification dialog state
  const [detailData, setDetailData] = React.useState<MagnetTrapMonthlyDetail | null>(null);
  const [isDetailOpen, setIsDetailOpen] = React.useState(false);
  const [approvalReq, setApprovalReq] = React.useState<ApprovalRequest | null>(null);
  const [verifyComments, setVerifyComments] = React.useState("");

  const openDetail = React.useCallback(async (id: string) => {
    try {
      const res = await qcApi.getMagnetTrapMonthly(id);
      if (res.data) {
        setDetailData(res.data);
        setVerifyComments("");
        setApprovalReq(null);
        setIsDetailOpen(true);
      }
    } catch (err) {
      await alert(formatActionError("Gagal memuat detail verifikasi bulanan", err));
    }
  }, [alert]);

  React.useEffect(() => {
    if (!initialOpenMonthlyId) return;
    let cancelled = false;
    void qcApi
      .getMagnetTrapMonthly(initialOpenMonthlyId)
      .then((res) => {
        if (!cancelled && res.data) {
          setDetailData(res.data);
          setVerifyComments("");
          setApprovalReq(null);
          setIsDetailOpen(true);
        }
      })
      .catch((err) => {
        if (!cancelled) void alert(formatActionError("Gagal memuat detail verifikasi bulanan", err));
      })
      .finally(() => {
        if (!cancelled) onClearInitialOpenMonthlyId?.();
      });
    return () => {
      cancelled = true;
    };
  }, [initialOpenMonthlyId, alert, onClearInitialOpenMonthlyId]);

  const handleCreateMonthly = async () => {
    setCreating(true);
    try {
      const res = await qcApi.createMagnetTrapMonthly({
        checkMonth: month,
        room: scopeRoom,
        notes: notesInput.trim() || undefined,
      });
      setNotesInput("");
      onRefresh();
      if (res.data) {
        setDetailData(res.data);
        setIsDetailOpen(true);
      }
    } catch (err) {
      await alert(formatActionError("Gagal membuat rekap verifikasi bulanan", err));
    } finally {
      setCreating(false);
    }
  };

  const handleSubmitMonthly = async (id: string, allowIncompleteLogs = false) => {
    setBusyId(id);
    try {
      const res = await qcApi.submitMagnetTrapMonthly(id, { allowIncompleteLogs });
      const data = res.data;
      if (data?.requiresConfirmation) {
        setWarningModal({
          verificationId: id,
          message:
            data.warningMessage ||
            `Masih ada ${data.unmonitoredCount} pengukuran yang belum selesai dimonitor.`,
          monitoredCount: data.monitoredCount,
          unmonitoredCount: data.unmonitoredCount,
          unmonitoredLogs: data.unmonitoredLogs || [],
        });
        return;
      }
      setWarningModal(null);
      setIsDetailOpen(false);
      onRefresh();
    } catch (err) {
      await alert(formatActionError("Gagal mengajukan verifikasi bulanan", err));
    } finally {
      setBusyId(null);
    }
  };

  const handleReviseMonthly = async (v: MagnetTrapMonthlyVerification) => {
    const notes = await prompt({
      title: `Revisi Verifikasi Bulanan ${v.documentNo}`,
      message: "Masukkan catatan revisi (status akan berubah menjadi Revised dan siap diajukan ulang):",
      defaultValue: v.notes || "",
      confirmText: "Simpan Revisi",
      cancelText: "Batal",
    });
    if (notes === null) return;
    setBusyId(v.id);
    try {
      await qcApi.updateMagnetTrapMonthly(v.id, { notes });
      setIsDetailOpen(false);
      onRefresh();
    } catch (err) {
      await alert(formatActionError("Gagal merevisi verifikasi bulanan", err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMonthly = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Draft Verifikasi Bulanan",
      message: "Hapus draft rekap verifikasi bulanan ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    setBusyId(id);
    try {
      await qcApi.deleteMagnetTrapMonthly(id);
      onRefresh();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus rekap verifikasi bulanan", err));
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveMonthly = async () => {
    if (!detailData) return;
    setBusyId(detailData.verification.id);
    try {
      await qcApi.approveMagnetTrapMonthly(detailData.verification.id, verifyComments.trim());
      setIsDetailOpen(false);
      onRefresh();
    } catch (err) {
      await alert(formatActionError("Gagal memverifikasi rekap bulanan", err));
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectMonthly = async () => {
    if (!detailData) return;
    const reason = await prompt({
      title: "Tolak Verifikasi Bulanan",
      message: "Masukkan alasan penolakan verifikasi bulanan:",
      defaultValue: verifyComments,
      placeholder: "Tuliskan alasan penolakan...",
      variant: "destructive",
      confirmText: "Tolak",
    });
    if (reason === null) return;
    setBusyId(detailData.verification.id);
    try {
      await qcApi.rejectMagnetTrapMonthly(detailData.verification.id, reason.trim());
      setIsDetailOpen(false);
      onRefresh();
    } catch (err) {
      await alert(formatActionError("Gagal menolak verifikasi bulanan", err));
    } finally {
      setBusyId(null);
    }
  };

  const canVerifyDetail =
    detailData !== null &&
    canUserApprove(
      currentUserRole,
      currentUserEmail,
      detailData.verification.preparedByEmail,
      approvalReq,
      detailData.verification.approvalStatus,
      { roleName, roleNames, roleId, roleIds, mayApproveModule }
    );

  return (
    <Card className="border-indigo-200/80 bg-indigo-50/20 shadow-xs">
      <CardContent className="p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <CalendarCheck2 className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-foreground">
                Verifikasi Akhir Bulan ({month})
              </h3>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Rekap seluruh hasil monitoring kekuatan magnet selama sebulan untuk diverifikasi melalui Hierarki Approval.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Flexible scope selector */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-white border border-border text-[11px]">
              <button
                type="button"
                onClick={() => onScopeRoomChange(activeRoom)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  scopeRoom === activeRoom
                    ? "bg-indigo-600 text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Ruangan: {activeRoom}
              </button>
              <button
                type="button"
                onClick={() => onScopeRoomChange("")}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  scopeRoom === ""
                    ? "bg-indigo-600 text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Semua Ruangan (Gabungan)
              </button>
            </div>

            <Button
              size="sm"
              variant="outline"
              disabled={verifications.length === 0}
              onClick={async () => {
                try {
                  const logsRes = await qcApi.listMagnetTrapLogs({ month, room: scopeRoom || undefined });
                  await exportCMTMonthlyRecapExcel(month, verifications, logsRes.data || [], unit);
                } catch (err) {
                  await alert(formatActionError("Gagal export rekap bulanan CMT", err));
                }
              }}
              className="h-8 gap-1.5 text-xs font-semibold border-emerald-300 text-emerald-700 hover:bg-emerald-50"
              title="Export ringkasan Rekap Bulanan CMT (terpisah dari Export Master QC-011)"
            >
              <Download className="h-3.5 w-3.5" />
              Export Rekap Bulanan CMT
            </Button>

            {canCreate && (
              <Button
                size="sm"
                variant="outline"
                disabled={creating || !preview || preview.totalLogs === 0}
                onClick={handleCreateMonthly}
                className="h-8 gap-1.5 text-xs font-semibold border-indigo-300 text-indigo-700 hover:bg-indigo-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {creating ? "Membuat..." : "Buat Rekap Bulanan"}
              </Button>
            )}
          </div>
        </div>

        {/* Live Period Preview KPIs */}
        {preview && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
            <div className="p-2.5 rounded-lg bg-white border border-border">
              <div className="text-[10px] text-muted-foreground uppercase font-semibold">Total Catatan</div>
              <div className="text-base font-black text-foreground">{preview.totalLogs}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-border">
              <div className="text-[10px] text-emerald-700 uppercase font-semibold">Sudah Dimonitor</div>
              <div className="text-base font-black text-emerald-700">{preview.monitoredLogs}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-border">
              <div className="text-[10px] text-amber-700 uppercase font-semibold">Belum Termonitor</div>
              <div className="text-base font-black text-amber-700">
                {preview.pendingLogs + preview.rejectedLogs}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-border">
              <div className="text-[10px] text-rose-700 uppercase font-semibold">Alert &lt; Standar</div>
              <div className="text-base font-black text-rose-700">{preview.warningLogs}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-border">
              <div className="text-[10px] text-muted-foreground uppercase font-semibold">
                Min / Avg / Max ({unit})
              </div>
              <div className="text-xs font-mono font-bold text-foreground mt-1">
                {preview.minGauss} / {preview.avgGauss} / {preview.maxGauss}
              </div>
            </div>
          </div>
        )}

        {/* List of Monthly Verifications for the selected month */}
        {verifications.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-border bg-white">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b text-[11px] font-semibold text-muted-foreground">
                  <th className="p-2.5">No. Rekap</th>
                  <th className="p-2.5">Cakupan</th>
                  <th className="p-2.5">Log Termonitor</th>
                  <th className="p-2.5">Rata-rata ({unit})</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Verifikator Akhir</th>
                  <th className="p-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {verifications.map((v) => {
                  const canSubmitMonthly =
                    v.approvalStatus === "draft" || v.approvalStatus === "revised";
                  const canDeleteMonthly =
                    v.approvalStatus === "draft" || v.approvalStatus === "rejected";
                  return (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="p-2.5 font-mono font-semibold text-indigo-700">
                        {v.documentNo}
                      </td>
                      <td className="p-2.5">{v.room || "Semua Ruangan"}</td>
                      <td className="p-2.5">
                        <span className="font-semibold">
                          {v.monitoredLogs}/{v.totalLogs}
                        </span>
                        {v.submittedWithWarning && (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                            <AlertTriangle className="h-2.5 w-2.5" /> {v.unmonitoredCount} dilewati
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 font-mono">
                        {v.avgGauss} (min {v.minGauss})
                      </td>
                      <td className="p-2.5">{statusBadge(v.approvalStatus)}</td>
                      <td className="p-2.5">
                        {v.verifiedBy ? (
                          <div>
                            <div className="font-medium text-emerald-700">{v.verifiedBy}</div>
                            {v.verifiedAt && (
                              <div className="text-[10px] text-muted-foreground">
                                {v.verifiedAt.slice(0, 10)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="p-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openDetail(v.id)}
                            className="h-7 px-2 text-[11px] gap-1"
                          >
                            <Eye className="h-3 w-3" /> Detail
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              try {
                                const detail = await qcApi.getMagnetTrapMonthly(v.id);
                                await exportCMTMonthlyRecapExcel(
                                  v.checkMonth,
                                  [v],
                                  detail.data?.logs || [],
                                  unit
                                );
                              } catch (err) {
                                await alert(formatActionError("Gagal export rekap bulanan CMT", err));
                              }
                            }}
                            className="h-7 px-2 text-[11px] gap-1 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                            title="Export Rekap Bulanan CMT (.xlsx)"
                          >
                            <Download className="h-3 w-3" /> Export
                          </Button>
                          {v.approvalStatus === "rejected" && (canSubmit || canDelete) && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === v.id}
                              onClick={() => handleReviseMonthly(v)}
                              className="h-7 px-2 text-[11px] gap-1 text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                            >
                              <Pencil className="h-3 w-3" /> Revisi
                            </Button>
                          )}
                          {canSubmitMonthly && canSubmit && (
                            <Button
                              size="sm"
                              variant="gradient"
                              disabled={busyId === v.id}
                              onClick={() => handleSubmitMonthly(v.id, false)}
                              className="h-7 px-2 text-[11px] gap-1"
                            >
                              <Send className="h-3 w-3" /> Ajukan
                            </Button>
                          )}
                          {canDeleteMonthly && canDelete && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busyId === v.id}
                              onClick={() => handleDeleteMonthly(v.id)}
                              className="h-7 w-7 p-0 text-rose-600 hover:text-rose-800"
                              title="Hapus Rekap"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>

      {/* Hybrid Option A -> Warning -> Option B Confirmation Dialog */}
      <GlobalModal
        open={Boolean(warningModal)}
        onOpenChange={(open) => !open && setWarningModal(null)}
        size="lg"
        bodyClassName="space-y-4"
        title={<span className="flex items-center gap-2 text-amber-800"><AlertTriangle className="h-5 w-5 text-amber-600" />
              <span>Peringatan: Ada Catatan Belum Termonitor</span></span>}
      >
          {warningModal && (
            <div className="space-y-3 text-xs">
              <p className="text-foreground">{warningModal.message}</p>
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                Jika Anda melanjutkan, hanya <strong>{warningModal.monitoredCount}</strong> catatan yang sudah selesai dimonitor yang akan diverifikasi.{" "}
                <strong>{warningModal.unmonitoredCount}</strong> catatan di bawah ini tidak akan ikut diverifikasi dan tetap tercatat sebagai peringatan audit:
              </div>
              <div className="max-h-48 overflow-y-auto border border-border rounded-lg divide-y">
                {warningModal.unmonitoredLogs.map((u) => (
                  <div key={u.id} className="p-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-foreground">{u.documentNo}</span>
                      <span className="text-muted-foreground ml-2">
                        {u.checkDate} • {u.room} • {u.machineNo}
                      </span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold uppercase">
                      {u.approvalStatus}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <GlobalModalFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setWarningModal(null)}>
              Batal
            </Button>
            {warningModal && (
              <Button
                variant="gradient"
                size="sm"
                disabled={busyId === warningModal.verificationId || warningModal.monitoredCount === 0}
                onClick={() => handleSubmitMonthly(warningModal.verificationId, true)}
              >
                {warningModal.monitoredCount === 0
                  ? "Belum Ada Log Termonitor"
                  : "Tetap Lanjutkan"}
              </Button>
            )}
          </GlobalModalFooter>
        </GlobalModal>

      {/* Monthly Detail & Verification Dialog */}
      <GlobalModal
        open={isDetailOpen}
        onOpenChange={setIsDetailOpen}
        size="3xl"
        bodyClassName="space-y-4"
        title={<span className="flex items-center gap-2"><CalendarCheck2 className="h-5 w-5 text-indigo-600" />
              <span>
                Detail Rekap Bulanan ({detailData?.verification.documentNo})
              </span></span>}
      >
          {detailData && (
            <div className="space-y-4 text-xs">
              {detailData.verification.submittedWithWarning && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">
                      Diajukan dengan {detailData.verification.unmonitoredCount} catatan harian belum termonitor
                    </div>
                    {detailData.verification.unmonitoredDocNos &&
                      detailData.verification.unmonitoredDocNos.length > 0 && (
                        <div className="text-[11px] mt-0.5">
                          Dokumen dilewati: {detailData.verification.unmonitoredDocNos.join(", ")}
                        </div>
                      )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-lg bg-slate-50 border border-border">
                <div>
                  <span className="text-muted-foreground block">Periode</span>
                  <span className="font-bold">{detailData.verification.checkMonth}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Cakupan Ruangan</span>
                  <span className="font-bold">{detailData.verification.room || "Semua Ruangan"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Termonitor / Total</span>
                  <span className="font-bold">
                    {detailData.verification.monitoredLogs} / {detailData.verification.totalLogs}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Min / Avg / Max ({unit})</span>
                  <span className="font-mono font-bold">
                    {detailData.verification.minGauss} / {detailData.verification.avgGauss} /{" "}
                    {detailData.verification.maxGauss}
                  </span>
                </div>
              </div>

              <ApprovalTimeline
                documentType="qc_magnet_trap_monthly"
                documentId={detailData.verification.id}
                creatorName={detailData.verification.preparedBy}
                creatorEmail={detailData.verification.preparedByEmail}
                createdAt={detailData.verification.createdAt?.slice(0, 10)}
                currentStatus={detailData.verification.approvalStatus}
                rejectionReason={detailData.verification.rejectionReason}
                onRequestLoaded={setApprovalReq}
              />

              <div>
                <h4 className="font-semibold text-foreground mb-1.5">
                  Daftar Pengukuran Magnet Tercakup ({detailData.logs.length})
                </h4>
                <div className="max-h-56 overflow-y-auto border border-border rounded-lg">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b text-muted-foreground font-semibold">
                        <th className="p-2">No. Dok</th>
                        <th className="p-2">Tgl</th>
                        <th className="p-2">Ruangan & Mesin</th>
                        <th className="p-2">Avg ({unit})</th>
                        <th className="p-2">PIC</th>
                        <th className="p-2">Monitoring QC</th>
                        <th className="p-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {detailData.logs.map((l) => (
                        <tr key={l.id}>
                          <td className="p-2 font-mono font-semibold">{l.documentNo}</td>
                          <td className="p-2">{l.checkDate}</td>
                          <td className="p-2">
                            {l.room} • {l.machineNo}
                          </td>
                          <td className="p-2 font-mono font-bold">
                            {l.gaussAverage} {unit}
                          </td>
                          <td className="p-2">{l.picName}</td>
                          <td className="p-2">{l.qcName || "-"}</td>
                          <td className="p-2">{l.approvalStatus || "draft"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {detailData.verification.approvalStatus === "pending_approval" && canVerifyDetail && (
                <div>
                  <label className="font-medium block mb-1">Catatan Verifikasi Akhir Bulan (opsional)</label>
                  <Input
                    value={verifyComments}
                    onChange={(e) => setVerifyComments(e.target.value)}
                    placeholder="Tambahkan catatan verifikasi..."
                    className="h-8 text-xs"
                  />
                </div>
              )}
            </div>
          )}
          <GlobalModalFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsDetailOpen(false)}>
              Tutup
            </Button>
            {detailData && detailData.verification.approvalStatus === "rejected" && (canSubmit || canDelete) && (
              <Button
                variant="outline"
                size="sm"
                disabled={busyId === detailData.verification.id}
                onClick={() => handleReviseMonthly(detailData.verification)}
                className="gap-1 text-indigo-700 border-indigo-200 hover:bg-indigo-50"
              >
                <Pencil className="h-3.5 w-3.5" /> Revisi
              </Button>
            )}
            {detailData &&
              (detailData.verification.approvalStatus === "draft" ||
                detailData.verification.approvalStatus === "revised") &&
              canSubmit && (
                <Button
                  variant="gradient"
                  size="sm"
                  disabled={busyId === detailData.verification.id}
                  onClick={() => handleSubmitMonthly(detailData.verification.id, false)}
                  className="gap-1"
                >
                  <Send className="h-3.5 w-3.5" /> Ajukan Verifikasi
                </Button>
              )}
            {detailData &&
              detailData.verification.approvalStatus === "pending_approval" &&
              canVerifyDetail && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busyId === detailData.verification.id}
                    onClick={handleRejectMonthly}
                    className="border-rose-300 text-rose-700 hover:bg-rose-50 gap-1"
                  >
                    <X className="h-3.5 w-3.5" /> Tolak
                  </Button>
                  <Button
                    variant="gradient"
                    size="sm"
                    disabled={busyId === detailData.verification.id}
                    onClick={handleApproveMonthly}
                    className="gap-1"
                  >
                    <Check className="h-3.5 w-3.5" /> Verifikasi Bulanan
                  </Button>
                </>
              )}
          </GlobalModalFooter>
        </GlobalModal>
    </Card>
  );
}
