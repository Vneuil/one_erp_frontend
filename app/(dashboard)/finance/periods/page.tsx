"use client";

import * as React from "react";
import { Lock, Unlock, AlertTriangle, CheckCircle2, History, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { usePrompt } from "@/components/shared/confirm-modal";
import {
  financeApi,
  AccountingPeriodItem,
  AccountingPeriodLogItem,
  PeriodChecklistReport,
} from "@/lib/api/finance";

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export default function AccountingPeriodsPage() {
  const prompt = usePrompt();
  const [year, setYear] = React.useState(2026);
  const [periods, setPeriods] = React.useState<AccountingPeriodItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  // Checklist & Close dialog
  const [closeTarget, setCloseTarget] = React.useState<string | null>(null);
  const [checklist, setChecklist] = React.useState<PeriodChecklistReport | null>(null);
  const [checklistLoading, setChecklistLoading] = React.useState(false);
  const [closeFiscalYear, setCloseFiscalYear] = React.useState(true);

  // Logs dialog
  const [logsPeriod, setLogsPeriod] = React.useState<string | null>(null);
  const [logs, setLogs] = React.useState<AccountingPeriodLogItem[]>([]);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeApi.listPeriods(year);
      setPeriods(res.data || []);
      setError(null);
    } catch (e) {
      setError(errText(e, "Gagal memuat periode akuntansi."));
    } finally {
      setLoading(false);
    }
  }, [year]);

  React.useEffect(() => {
    load();
  }, [load]);

  const activeCutoff = periods.find((p) => p.isCutoffStart);

  const handleActivateCutoff = async () => {
    setBusy(true);
    setError(null);
    try {
      await financeApi.activateCutoff("2026-12");
      setNotice("Tanggal cut-off 1 Desember 2026 (periode 2026-12) telah diaktifkan.");
      await load();
    } catch (e) {
      setError(errText(e, "Gagal mengaktifkan cut-off 1 Desember 2026."));
    } finally {
      setBusy(false);
    }
  };

  const openCloseChecklist = async (period: string) => {
    setCloseTarget(period);
    setCloseFiscalYear(period.endsWith("-12"));
    setChecklist(null);
    setChecklistLoading(true);
    try {
      const res = await financeApi.getPeriodChecklist(period);
      setChecklist(res.data);
    } catch (e) {
      setError(errText(e, "Gagal memuat checklist tutup buku."));
      setCloseTarget(null);
    } finally {
      setChecklistLoading(false);
    }
  };

  const confirmClose = async () => {
    if (!closeTarget) return;
    setBusy(true);
    try {
      await financeApi.closePeriod(closeTarget, checklist?.isDecember ? closeFiscalYear : false);
      setNotice(
        checklist?.isDecember && closeFiscalYear
          ? `Periode ${closeTarget} berhasil Tutup Buku beserta Jurnal Penutup akhir tahun (CL ke 3200 Laba Ditahan).`
          : `Periode ${closeTarget} berhasil Tutup Buku.`
      );
      setCloseTarget(null);
      await load();
    } catch (e) {
      setError(errText(e, "Gagal melakukan tutup buku."));
    } finally {
      setBusy(false);
    }
  };

  const handleReopen = async (period: string) => {
    const reason = await prompt({
      title: `Buka Kembali Periode ${period}`,
      message: "Masukkan alasan pembukaan kembali periode (wajib dicatat di Log Audit, mis. ada invoice susulan):",
      placeholder: "Mis. Ada invoice susulan supplier bulan ini",
      confirmText: "Buka Periode",
    });
    if (!reason || !reason.trim()) return;
    setBusy(true);
    try {
      await financeApi.reopenPeriod(period, reason.trim());
      setNotice(`Periode ${period} berhasil dibuka kembali.`);
      await load();
    } catch (e) {
      setError(errText(e, "Gagal membuka kembali periode."));
    } finally {
      setBusy(false);
    }
  };

  const openLogs = async (period: string) => {
    setLogsPeriod(period);
    setLogs([]);
    try {
      const res = await financeApi.listPeriodLogs(period);
      setLogs(res.data || []);
    } catch {
      setLogs([]);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tutup Buku (Lock Accounting Period)"
        description="Kunci periode bulanan setelah rekonsiliasi & invoice susulan selesai. Hanya Owner, Admin, Accounting, dan Finance yang dapat menutup atau membuka kembali periode."
      >
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => setYear((y) => y - 1)}>
            {year - 1}
          </Button>
          <span className="px-2 text-sm font-bold">{year}</span>
          <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => setYear((y) => y + 1)}>
            {year + 1}
          </Button>
        </div>
      </PageHeader>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      {year === 2026 && (
        <Card className="border-blue-200 bg-blue-50/50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-start gap-2.5 text-xs">
              <Calendar className="mt-0.5 h-5 w-5 text-brand-primary shrink-0" />
              <div>
                <div className="font-semibold text-foreground">
                  Cut-Off Sistem: 1 Desember 2026 (Periode 2026-12)
                </div>
                <p className="mt-0.5 text-muted-foreground">
                  {activeCutoff
                    ? `Cut-off aktif sejak ${activeCutoff.period}-01. Transaksi sebelum ${activeCutoff.period} otomatis dikunci.`
                    : "Aktifkan cut-off 1 Desember 2026 agar transaksi sebelum Desember 2026 dikunci."}
                </p>
              </div>
            </div>
            {!activeCutoff && (
              <Button type="button" variant="gradient" size="sm" disabled={busy} onClick={handleActivateCutoff}>
                Aktifkan Cut-Off 1 Des 2026
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {loading ? (
        <Card>
          <CardContent className="py-10 text-center text-xs text-muted-foreground">Memuat daftar periode...</CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {periods.map((p) => {
            const monthIdx = Number(p.period.slice(5, 7)) - 1;
            const monthLabel = `${MONTH_NAMES[monthIdx] || p.period} ${p.fiscalYear}`;
            const isClosed = p.status === "closed";
            return (
              <Card key={p.period} className={isClosed ? "border-amber-200 bg-amber-50/30" : ""}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-foreground">{monthLabel}</div>
                      <div className="font-mono text-xs text-muted-foreground">{p.period}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {p.isCutoffStart && (
                        <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                          Cut-Off 1 Des
                        </span>
                      )}
                      <StatusBadge
                        status={isClosed ? "pending" : "active"}
                        label={isClosed ? "CLOSED" : "OPEN"}
                      />
                    </div>
                  </div>

                  <div className="text-[11px] text-muted-foreground space-y-0.5 min-h-[32px]">
                    {isClosed && p.closedBy && (
                      <div>Ditutup oleh: {p.closedBy}</div>
                    )}
                    {!isClosed && p.reopenReason && (
                      <div>Terakhir dibuka: {p.reopenReason}</div>
                    )}
                    {p.period.endsWith("-12") && (
                      <div className="text-brand-primary font-medium">Akhir Tahun Fiskal (CL ke 3200 Laba Ditahan)</div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t">
                    <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => openLogs(p.period)}>
                      <History className="h-3.5 w-3.5" /> Log
                    </Button>
                    {isClosed ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 text-xs"
                        disabled={busy}
                        onClick={() => handleReopen(p.period)}
                      >
                        <Unlock className="h-3.5 w-3.5" /> Buka Kembali
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="gradient"
                        size="sm"
                        className="h-7 gap-1 text-xs"
                        disabled={busy}
                        onClick={() => openCloseChecklist(p.period)}
                      >
                        <Lock className="h-3.5 w-3.5" /> Tutup Buku
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Checklist & Close Modal */}
      <Dialog open={!!closeTarget} onOpenChange={(o) => !o && setCloseTarget(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Checklist Tutup Buku — Periode {closeTarget}</DialogTitle>
          </DialogHeader>
          {checklistLoading ? (
            <div className="py-8 text-center text-xs text-muted-foreground">Memeriksa dokumen & rekonsiliasi...</div>
          ) : checklist ? (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-lg border bg-slate-50 p-3">
                <div>Draft Kas/Bank: <strong>{checklist.draftVouchers}</strong></div>
                <div>Draft Nota D/K: <strong>{checklist.draftNotes}</strong></div>
                <div>Draft Transfer: <strong>{checklist.draftTransfers}</strong></div>
                <div>Draft Jurnal Memorial: <strong>{checklist.draftMemorials}</strong></div>
                <div className="col-span-2">
                  Neraca Saldo Seimbang:{" "}
                  <strong className={checklist.isTrialBalanced ? "text-emerald-700" : "text-rose-700"}>
                    {checklist.isTrialBalanced ? "Ya (Balanced)" : "Tidak Seimbang"}
                  </strong>
                </div>
              </div>

              {checklist.warnings.length > 0 ? (
                <div className="space-y-1.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4 text-amber-700" /> Peringatan (Tidak Memblokir Tutup Buku):
                  </div>
                  <ul className="list-disc pl-5 space-y-1">
                    {checklist.warnings.map((w, idx) => (
                      <li key={idx}>{w.message}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" /> Tidak ada dokumen draft atau rekening belum direkonsiliasi.
                </div>
              )}

              {checklist.isDecember && (
                <label className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50/70 p-3 font-medium">
                  <input
                    type="checkbox"
                    checked={closeFiscalYear}
                    onChange={(e) => setCloseFiscalYear(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Buat <strong>Jurnal Penutup Akhir Tahun (CL)</strong> untuk memindahkan saldo Pendapatan (4xxx) & Beban (5xxx) ke akun <strong>3200 Laba Ditahan</strong> per 31 Desember.
                  </span>
                </label>
              )}
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setCloseTarget(null)}>
              Batal
            </Button>
            <Button type="button" variant="gradient" size="sm" disabled={busy || checklistLoading} onClick={confirmClose}>
              {busy ? "Memproses..." : `Konfirmasi Tutup Buku ${closeTarget}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Audit Logs Modal */}
      <Dialog open={!!logsPeriod} onOpenChange={(o) => !o && setLogsPeriod(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Riwayat Audit Tutup Buku — {logsPeriod}</DialogTitle>
          </DialogHeader>
          <div className="max-h-80 overflow-y-auto space-y-2 text-xs">
            {logs.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">Belum ada riwayat aksi pada periode ini.</p>
            ) : (
              logs.map((lg) => (
                <div key={lg.id} className="rounded-md border p-2.5 space-y-1">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="uppercase text-brand-primary">{lg.action}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(lg.createdAt).toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div className="text-muted-foreground">Oleh: {lg.actor || "-"}</div>
                  {lg.reason && <div>Alasan: {lg.reason}</div>}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
