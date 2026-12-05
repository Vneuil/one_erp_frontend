"use client";

import * as React from "react";
import Link from "next/link";
import { ClipboardCheck, Check, X, Clock, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MoneyDisplay } from "@/components/shared/money-display";
import { approvalApi, ApprovalRequest, DocumentTypeDescriptor } from "@/lib/api/approval";
import { useConfirm, useAlert, usePrompt } from "@/components/shared/confirm-modal";
import { getDocumentTypeBadgeClass, resolveDocumentDetailHref } from "@/lib/approval-document-types";

export default function ApprovalCenterPage() {
  const confirm = useConfirm();
  const alert = useAlert();
  const prompt = usePrompt();
  const [requests, setRequests] = React.useState<ApprovalRequest[]>([]);
  const [docTypes, setDocTypes] = React.useState<DocumentTypeDescriptor[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [actingId, setActingId] = React.useState<string | null>(null);

  const docTypeMap = React.useMemo(() => {
    const map: Record<string, DocumentTypeDescriptor> = {};
    for (const d of docTypes) {
      map[d.code] = d;
    }
    return map;
  }, [docTypes]);

  const loadRequests = React.useCallback(() => {
    Promise.all([
      approvalApi.listMyPendingApprovals(),
      approvalApi.listDocumentTypes().catch(() => ({ data: [] as DocumentTypeDescriptor[] })),
    ])
      .then(([reqRes, dtRes]) => {
        setRequests(reqRes.data || []);
        setDocTypes(dtRes.data || []);
      })
      .catch((err) => {
        console.error("Failed to load pending approvals", err);
        setLoadError("Gagal memuat daftar approval dari server.");
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleApprove = async (req: ApprovalRequest) => {
    const docLabel = docTypeMap[req.documentType]?.label || req.documentType;
    const ok = await confirm({
      title: "Setujui Dokumen",
      message: `Setujui ${docLabel} "${req.documentNumber}"?`,
      confirmText: "Setujui",
      variant: "default",
    });
    if (!ok) return;

    setActingId(req.id);
    try {
      await approvalApi.approveStep(req.id);
      loadRequests();
    } catch (err) {
      await alert({
        title: "Gagal Menyetujui Dokumen",
        message: err instanceof Error ? err.message : "Gagal menyetujui dokumen.",
        variant: "destructive",
      });
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (req: ApprovalRequest) => {
    const docLabel = docTypeMap[req.documentType]?.label || req.documentType;
    const comments = await prompt({
      title: "Tolak Dokumen",
      message: `Masukkan alasan penolakan ${docLabel} "${req.documentNumber}":`,
      placeholder: "Tuliskan alasan penolakan (opsional)...",
      confirmText: "Tolak",
      cancelText: "Batal",
      variant: "destructive",
      inputType: "textarea",
    });
    if (comments === null) return;

    setActingId(req.id);
    try {
      await approvalApi.rejectStep(req.id, comments.trim());
      loadRequests();
    } catch (err) {
      await alert({
        title: "Gagal Menolak Dokumen",
        message: err instanceof Error ? err.message : "Gagal menolak dokumen.",
        variant: "destructive",
      });
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
          <ClipboardCheck className="h-6 w-6 text-brand-primary" />
          <span>Pusat Persetujuan (Approval Center)</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Dokumen yang menunggu persetujuan Anda saat ini.
        </p>
      </div>

      {loadError && (
        <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      {isLoading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : requests.length === 0 ? (
        <div className="py-16 text-center text-xs text-muted-foreground space-y-2">
          <Clock className="h-8 w-8 text-muted-foreground/40 mx-auto" />
          <p>Tidak ada dokumen yang menunggu persetujuan Anda.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => {
            const currentStep = req.steps.find((s) => s.levelOrder === req.currentLevel);
            const dtMeta = docTypeMap[req.documentType];
            const isMonetary = dtMeta ? dtMeta.requiresAmountRange : req.amount > 0;
            const detailHref = resolveDocumentDetailHref(dtMeta, req.documentId);
            return (
              <Card key={req.id} className="border-border shadow-2xs">
                <CardContent className="p-4 flex items-center justify-between gap-4 flex-wrap">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-brand-primary">{req.documentNumber}</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${getDocumentTypeBadgeClass(dtMeta?.badgeTone)}`}>
                        {dtMeta?.label || req.documentType}
                      </span>
                      {detailHref && (
                        <Link
                          href={detailHref}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-primary hover:underline"
                        >
                          <span>Lihat Detail</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Diajukan oleh {req.requesterName || "-"} · Level {req.currentLevel} dari {req.steps.length} ({currentStep?.approverRole}
                      {currentStep?.stepName ? ` — ${currentStep.stepName}` : ""})
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    {isMonetary ? (
                      <MoneyDisplay amount={req.amount} className="text-sm font-black text-brand-dark" />
                    ) : (
                      <span className="text-xs font-medium text-foreground bg-slate-100 px-2.5 py-1 rounded-md">
                        {req.summary || "-"}
                      </span>
                    )}
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={actingId === req.id}
                        onClick={() => handleReject(req)}
                        className="h-8 gap-1 text-xs font-bold border-rose-300 text-rose-700 hover:bg-rose-50"
                      >
                        <X className="h-3.5 w-3.5" /> Tolak
                      </Button>
                      <Button
                        size="sm"
                        variant="gradient"
                        disabled={actingId === req.id}
                        onClick={() => handleApprove(req)}
                        className="h-8 gap-1 text-xs font-bold"
                      >
                        <Check className="h-3.5 w-3.5" /> Setujui
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
