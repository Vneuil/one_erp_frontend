"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, CheckCircle2, FileText, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  GlobalModal,
  GlobalModalTitle,
  GlobalModalDescription,
} from "@/components/shared/global-modal";
import { hrisApi, type OnboardingStatus } from "@/lib/api/hris";
import { useAppStore } from "@/stores/app-store";

export function FirstLoginJobdescGate() {
  const router = useRouter();
  const { isAuthenticated, logout } = useAppStore();
  const [status, setStatus] = React.useState<OnboardingStatus | null>(null);
  const [checked, setChecked] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    hrisApi
      .getOnboardingStatus()
      .then((res) => {
        if (active && res.success) {
          setStatus(res.data);
        }
      })
      .catch(() => {
        // Non-blocking if endpoint unavailable
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  if (!status?.requiresJobdescAck) {
    return null;
  }

  const handleAcknowledge = async () => {
    if (!checked || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await hrisApi.acknowledgeJobdesc();
      if (res.success) {
        setStatus(res.data);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan persetujuan Job Description.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModal
      open={Boolean(status?.requiresJobdescAck)}
      dismissible={false}
      size="2xl"
      overlayClassName="bg-slate-950/80 backdrop-blur-sm"
      contentClassName="p-0 sm:p-0 gap-0 overflow-hidden"
      header={
        <div className="bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <GlobalModalTitle id="jobdesc-gate-title" className="text-lg font-bold text-white">
                Persetujuan Job Description (Wajib Login Pertama)
              </GlobalModalTitle>
              <GlobalModalDescription className="text-xs text-white/85 mt-0.5">
                Untuk keperluan jejak audit onboarding, Anda wajib membaca dan menyetujui uraian tugas Anda sebelum mengakses menu sistem.
              </GlobalModalDescription>
            </div>
          </div>
        </div>
      }
    >
      <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-border bg-slate-50/70 p-3.5 text-sm">
            <div>
              <div className="text-xs text-muted-foreground">Nama Karyawan</div>
              <div className="font-semibold text-foreground">{status.employeeName}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">NIP / Jabatan</div>
              <div className="font-semibold text-foreground">
                {status.nip ? `${status.nip} · ` : ""}
                {status.position || "-"}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Divisi / Versi</div>
              <div className="font-semibold text-foreground">
                {status.department || "-"} (v{status.jobdescVersion || 1})
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Uraian Tugas & Tanggung Jawab (Job Description)
            </div>
            <div className="rounded-xl border border-border bg-slate-50 p-4 max-h-64 overflow-y-auto text-sm text-foreground whitespace-pre-wrap leading-relaxed">
              {status.jobDescription}
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-violet-200 bg-violet-50/60 p-3.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-violet-300 text-violet-600 focus:ring-violet-500"
            />
            <span className="text-sm font-medium text-slate-800">
              Saya telah membaca, memahami, dan menyetujui seluruh tugas dan tanggung jawab dalam Job Description ini.
            </span>
          </label>

          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 text-muted-foreground"
              onClick={() => {
                logout();
                router.replace("/login");
              }}
            >
              <LogOut className="h-4 w-4" />
              Keluar
            </Button>
            <Button
              type="button"
              variant="gradient"
              disabled={!checked || submitting}
              className="gap-2 font-semibold"
              onClick={handleAcknowledge}
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting
                ? "Menyimpan Persetujuan..."
                : "Saya telah membaca dan memahami Job Description ini"}
            </Button>
          </div>
        </div>
    </GlobalModal>
  );
}
