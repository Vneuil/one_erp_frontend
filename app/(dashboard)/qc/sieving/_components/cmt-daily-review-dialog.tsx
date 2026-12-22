"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApprovalTimeline, canUserApprove } from "@/components/shared/approval-timeline";
import { useAlert, usePrompt, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import type { ApprovalRequest } from "@/lib/api/approval";
import type { MagnetTrapItem } from "@/lib/api/qc";
import { qcApi } from "@/lib/api/qc";
import { formatActionError } from "@/lib/utils/error-message";

export interface CMTDailyReviewDialogProps {
  item: MagnetTrapItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fallbackThreshold: number | null;
  unit: string;
  currentUserRole: string;
  currentUserEmail: string;
  roleName: string | null;
  roleNames?: string[];
  roleId?: string | null;
  roleIds?: string[];
  mayApproveModule: boolean;
  onUpdated: () => void;
}

function getPoints(item: MagnetTrapItem): number[] {
  if (Array.isArray(item.gaussPoints) && item.gaussPoints.length > 0) {
    return item.gaussPoints;
  }
  return [item.gaussPoint1, item.gaussPoint2, item.gaussPoint3];
}

export function CMTDailyReviewDialog({
  item,
  open,
  onOpenChange,
  fallbackThreshold,
  unit,
  currentUserRole,
  currentUserEmail,
  roleName,
  roleNames,
  roleId,
  roleIds,
  mayApproveModule,
  onUpdated,
}: CMTDailyReviewDialogProps) {
  const alert = useAlert();
  const prompt = usePrompt();
  const [approvalReq, setApprovalReq] = React.useState<ApprovalRequest | null>(null);
  const [qcPassed, setQcPassed] = React.useState(true);
  const [issues, setIssues] = React.useState("");
  const [actionTaken, setActionTaken] = React.useState("");
  const [comments, setComments] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (item) {
      setQcPassed(item.qcPassed);
      setIssues(item.issues || "");
      setActionTaken(item.actionTaken || "");
      setComments("");
      setApprovalReq(null);
    }
  }, [item]);

  if (!item) return null;

  const threshold =
    item.minGaussThreshold && item.minGaussThreshold > 0
      ? item.minGaussThreshold
      : fallbackThreshold;

  const canAct = canUserApprove(
    currentUserRole,
    currentUserEmail,
    item.submittedByEmail,
    approvalReq,
    item.approvalStatus || "draft",
    { roleName, roleNames, roleId, roleIds, mayApproveModule }
  );

  const handleApprove = async () => {
    setSubmitting(true);
    try {
      await qcApi.approveMagnetTrapLog(item.id, {
        qcPassed,
        issues: issues.trim() || undefined,
        actionTaken: actionTaken.trim() || undefined,
        comments: comments.trim() || undefined,
      });
      onOpenChange(false);
      onUpdated();
    } catch (err) {
      await alert(formatActionError("Gagal menyetujui monitoring CMT", err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    const reason = await prompt({
      title: "Tolak Dokumen CMT",
      message: "Masukkan alasan penolakan / catatan perbaikan untuk Operator:",
      defaultValue: comments,
      placeholder: "Tuliskan alasan penolakan...",
      variant: "destructive",
      confirmText: "Tolak",
    });
    if (reason === null) return;
    setSubmitting(true);
    try {
      await qcApi.rejectMagnetTrapLog(item.id, reason.trim());
      onOpenChange(false);
      onUpdated();
    } catch (err) {
      await alert(formatActionError("Gagal menolak dokumen CMT", err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModal
      open={open}
      onOpenChange={onOpenChange}
      size="2xl"
      bodyClassName="space-y-4"
      title={<span className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5 text-brand-primary" />
            <span>Detail & Monitoring CMT ({item.documentNo})</span></span>}
    >

        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 border border-border">
            <div>
              <span className="text-muted-foreground block">Tanggal</span>
              <span className="font-semibold">{item.checkDate}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">Ruangan & Mesin</span>
              <span className="font-semibold">
                {item.room} • {item.machineNo}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">Operator / PIC</span>
              <span className="font-semibold">{item.picName}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">Kondisi Fisik</span>
              <span className={item.isClean ? "font-semibold text-emerald-700" : "font-semibold text-rose-700"}>
                {item.isClean ? "√ Bersih" : "x Kotor"}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">Rata-rata Gauss</span>
              <span className="font-mono font-bold">
                {item.gaussAverage} {unit}
                {threshold ? ` (Min: ${threshold} ${unit})` : ""}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">Evaluasi Standar</span>
              <span className={item.isPowerSufficient ? "font-semibold text-emerald-700" : "font-semibold text-rose-700"}>
                {item.isPowerSufficient ? "Memenuhi Standar" : "Di Bawah Standar"}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <span className="text-muted-foreground block">Titik Pengukuran ({unit})</span>
              <span className="font-mono">
                {getPoints(item)
                  .map((p, idx) => `Titik ${idx + 1}: ${p} ${unit}`)
                  .join(" | ")}
              </span>
            </div>
            {item.foreignMatterFound && (
              <div className="col-span-2 sm:col-span-3">
                <span className="text-muted-foreground block">Benda Asing Ditemukan</span>
                <span className="font-medium text-rose-700">{item.foreignMatterFound}</span>
              </div>
            )}
            {item.qcName && (
              <div>
                <span className="text-muted-foreground block">Dimonitor Oleh</span>
                <span className="font-semibold text-emerald-700">{item.qcName}</span>
              </div>
            )}
            {item.qaVerifiedBy && (
              <div className="col-span-2">
                <span className="text-muted-foreground block">Verifikasi Bulanan</span>
                <span className="font-semibold text-indigo-700">
                  {item.qaVerifiedBy}
                  {item.qaVerifiedAt ? ` (${item.qaVerifiedAt.slice(0, 10)})` : ""}
                </span>
              </div>
            )}
          </div>

          <ApprovalTimeline
            documentType="qc_magnet_trap_log"
            documentId={item.id}
            creatorName={item.submittedBy || item.picName}
            creatorEmail={item.submittedByEmail}
            createdAt={item.submittedAt?.slice(0, 10) || item.createdAt?.slice(0, 10)}
            currentStatus={item.approvalStatus || "draft"}
            rejectionReason={item.rejectionReason}
            onRequestLoaded={setApprovalReq}
          />

          {item.approvalStatus === "pending_approval" && canAct && (
            <div className="p-3 rounded-lg border border-teal-200 bg-teal-50/40 space-y-3">
              <div className="font-semibold text-teal-900">Panel Monitoring / Persetujuan</div>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={qcPassed}
                  onChange={(e) => setQcPassed(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <span className="font-medium">Hasil monitoring dinyatakan lulus (QC Passed)</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-medium block mb-1">Temuan / Permasalahan (opsional)</label>
                  <Input
                    value={issues}
                    onChange={(e) => setIssues(e.target.value)}
                    placeholder="Catat bila ada temuan..."
                    className="bg-white h-8 text-xs"
                  />
                </div>
                <div>
                  <label className="font-medium block mb-1">Tindakan Perbaikan (opsional)</label>
                  <Input
                    value={actionTaken}
                    onChange={(e) => setActionTaken(e.target.value)}
                    placeholder="Catat tindakan..."
                    className="bg-white h-8 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="font-medium block mb-1">Catatan Monitoring</label>
                <Input
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Catatan tambahan dari pemeriksa..."
                  className="bg-white h-8 text-xs"
                />
              </div>
            </div>
          )}

          {item.approvalStatus === "pending_approval" && !canAct && (
            <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Dokumen sedang menunggu tindakan dari role penyetuju aktif pada Hierarki Approval (dan bukan pembuat dokumen).
              </span>
            </div>
          )}
        </div>

        <GlobalModalFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
          {mayApproveModule && (item.approvalStatus === "approved" || item.approvalStatus === "qc_monitored") && !item.qaVerifiedBy && (
            <Button
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                try {
                  await qcApi.verifyQADocument("cmt", item.id);
                  onOpenChange(false);
                  onUpdated();
                } catch (err) {
                  await alert(formatActionError("Gagal verifikasi QA pada CMT", err));
                } finally {
                  setSubmitting(false);
                }
              }}
              className="border-indigo-300 text-indigo-700 hover:bg-indigo-50 gap-1"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Verifikasi QA Akhir
            </Button>
          )}
          {item.approvalStatus === "pending_approval" && canAct && (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={handleReject}
                className="border-rose-300 text-rose-700 hover:bg-rose-50 gap-1"
              >
                <X className="h-3.5 w-3.5" /> Tolak
              </Button>
              <Button
                variant="gradient"
                size="sm"
                disabled={submitting}
                onClick={handleApprove}
                className="gap-1"
              >
                <Check className="h-3.5 w-3.5" /> {submitting ? "Memproses..." : "Setujui Monitoring"}
              </Button>
            </>
          )}
        </GlobalModalFooter>
      </GlobalModal>
  );
}
