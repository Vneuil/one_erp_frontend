"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import {
  CloudUpload,
  HardDriveDownload,
  Clock,
  ShieldAlert,
  Trash2,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Info,
  Terminal,
  Save,
  Sparkles,
  RotateCcw,
  Upload,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { useConfirm, useAlert } from "@/components/shared/confirm-modal";
import { usePermission } from "@/lib/hooks/use-permission";
import {
  backupApi,
  BackupJobItem,
  BackupStatusResponse,
  RestoreJobItem,
} from "@/lib/api/backup";

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 10 || idx === 0 ? val.toFixed(1) : val.toFixed(2)} ${units[idx]}`;
}

function formatDateTimeWIB(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(d) + " WIB"
  );
}

function formatDuration(ms: number): string {
  if (!ms || ms <= 0) return "-";
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)} dtk`;
}

function triggerLabel(t: BackupJobItem["triggerType"]): string {
  if (t === "scheduled") return "Otomatis";
  if (t === "pre_restore") return "Pengaman Restore";
  return "Manual";
}

function StatusPill({ status }: { status: BackupJobItem["status"] }) {
  switch (status) {
    case "success":
      return (
        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50">
          Berhasil
        </Badge>
      );
    case "running":
      return (
        <Badge className="bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-50 gap-1">
          <Loader2 className="h-3 w-3 animate-spin" /> Berjalan
        </Badge>
      );
    case "failed":
      return (
        <Badge className="bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-50">
          Gagal
        </Badge>
      );
    case "pruned":
      return (
        <Badge className="bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-100">
          Dihapus
        </Badge>
      );
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

type ActiveTab = "backup" | "restore";

type PendingRestoreConfirm =
  | { kind: "r2"; job: BackupJobItem }
  | { kind: "upload"; file: File };

export default function BackupSettingsPage() {
  const { canView: isOwner } = usePermission("backup");
  const confirm = useConfirm();
  const alert = useAlert();

  const [activeTab, setActiveTab] = React.useState<ActiveTab>("backup");
  const [loading, setLoading] = React.useState(true);
  const [statusData, setStatusData] = React.useState<BackupStatusResponse | null>(null);
  const [jobs, setJobs] = React.useState<BackupJobItem[]>([]);
  const [totalJobs, setTotalJobs] = React.useState(0);
  const [restoreJobs, setRestoreJobs] = React.useState<RestoreJobItem[]>([]);
  const [totalRestoreJobs, setTotalRestoreJobs] = React.useState(0);

  const [filterScope, setFilterScope] = React.useState("");
  const [filterStatus, setFilterStatus] = React.useState("");

  const [includeCPOnManual, setIncludeCPOnManual] = React.useState(true);
  const [runningManual, setRunningManual] = React.useState(false);
  const [savingSettings, setSavingSettings] = React.useState(false);
  const [pruning, setPruning] = React.useState(false);
  const [downloadingId, setDownloadingId] = React.useState<string | null>(null);

  // Restore states
  const [selectedR2JobId, setSelectedR2JobId] = React.useState("");
  const [selectedUploadFile, setSelectedUploadFile] = React.useState<File | null>(null);
  const [pendingRestore, setPendingRestore] = React.useState<PendingRestoreConfirm | null>(null);
  const [restoreConfirmInput, setRestoreConfirmInput] = React.useState("");
  const [submittingRestore, setSubmittingRestore] = React.useState(false);

  const [settingForm, setSettingForm] = React.useState({
    enabled: true,
    scheduleTime: "02:00",
    retentionDays: 90,
    includeControlPlane: true,
  });

  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [detailJob, setDetailJob] = React.useState<BackupJobItem | null>(null);
  const [showRestoreGuide, setShowRestoreGuide] = React.useState(false);

  const loadData = React.useCallback(
    async (silent = false) => {
      if (!isOwner) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const [stRes, listRes, restoreRes] = await Promise.all([
          backupApi.getStatus(),
          backupApi.list({
            page: 1,
            perPage: 50,
            scope: filterScope || undefined,
            status: filterStatus || undefined,
          }),
          backupApi.listRestores({ page: 1, perPage: 30 }),
        ]);
        if (stRes.data) {
          setStatusData(stRes.data);
          setSettingForm({
            enabled: stRes.data.setting.enabled,
            scheduleTime: stRes.data.setting.scheduleTime || "02:00",
            retentionDays: stRes.data.setting.retentionDays || 90,
            includeControlPlane: stRes.data.setting.includeControlPlane,
          });
        }
        const loadedJobs = listRes.data?.jobs || [];
        setJobs(loadedJobs);
        setTotalJobs(listRes.data?.total || 0);
        setRestoreJobs(restoreRes.data?.jobs || []);
        setTotalRestoreJobs(restoreRes.data?.total || 0);

        const firstTenantOk = loadedJobs.find(
          (j) => j.scope === "tenant" && j.status === "success"
        );
        setSelectedR2JobId((prev) => prev || firstTenantOk?.id || "");
      } catch (err) {
        setNotice({
          kind: "err",
          text: err instanceof Error ? err.message : "Gagal memuat data backup.",
        });
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isOwner, filterScope, filterStatus]
  );

  React.useEffect(() => {
    void loadData(false);
  }, [loadData]);

  // Tenant-scoped successful R2 archives eligible for web restore
  const restorableR2Archives = React.useMemo(
    () => jobs.filter((j) => j.scope === "tenant" && j.status === "success"),
    [jobs]
  );

  // Auto-poll every 3s while any backup or restore job is running
  const hasRunningOp = React.useMemo(
    () =>
      Boolean(statusData?.isRestoring) ||
      jobs.some((j) => j.status === "running") ||
      restoreJobs.some((r) => r.status === "running") ||
      Boolean(statusData?.runningDatabases && statusData.runningDatabases.length > 0),
    [jobs, restoreJobs, statusData]
  );

  React.useEffect(() => {
    if (!isOwner || !hasRunningOp) return;
    const timer = window.setInterval(() => {
      void loadData(true);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isOwner, hasRunningOp, loadData]);

  const handleRunBackup = async () => {
    setRunningManual(true);
    setNotice(null);
    try {
      await backupApi.runNow(includeCPOnManual);
      setNotice({
        kind: "ok",
        text: "Proses backup ke Cloudflare R2 dimulai. Daftar akan diperbarui otomatis.",
      });
      await loadData(true);
    } catch (err) {
      setNotice({
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal memulai backup.",
      });
    } finally {
      setRunningManual(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (settingForm.retentionDays < 7 || settingForm.retentionDays > 365) {
      setNotice({ kind: "err", text: "Retensi harus antara 7 hingga 365 hari." });
      return;
    }
    setSavingSettings(true);
    setNotice(null);
    try {
      await backupApi.updateSettings({
        enabled: settingForm.enabled,
        scheduleTime: settingForm.scheduleTime,
        timezone: "Asia/Jakarta",
        retentionDays: Number(settingForm.retentionDays),
        includeControlPlane: settingForm.includeControlPlane,
      });
      setNotice({
        kind: "ok",
        text: "Pengaturan jadwal dan retensi backup berhasil disimpan.",
      });
      await loadData(true);
    } catch (err) {
      setNotice({
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal menyimpan pengaturan backup.",
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePrune = async () => {
    const ok = await confirm({
      title: "Bersihkan Arsip Kedaluwarsa",
      message: `Hapus arsip backup di R2 yang lebih lama dari ${settingForm.retentionDays} hari? Minimal 3 backup berhasil terbaru selalu dipertahankan.`,
      confirmText: "Bersihkan Sekarang",
    });
    if (!ok) return;
    setPruning(true);
    setNotice(null);
    try {
      const res = await backupApi.prune();
      const count = res.data?.prunedCount ?? 0;
      setNotice({
        kind: "ok",
        text:
          count > 0
            ? `${count} arsip backup kedaluwarsa berhasil dibersihkan dari R2.`
            : "Tidak ada arsip kedaluwarsa yang perlu dihapus.",
      });
      await loadData(true);
    } catch (err) {
      setNotice({
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal membersihkan arsip backup.",
      });
    } finally {
      setPruning(false);
    }
  };

  const handleDownload = async (job: BackupJobItem) => {
    setDownloadingId(job.id);
    try {
      const res = await backupApi.download(job.id);
      if ("blob" in res) {
        const url = URL.createObjectURL(res.blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = res.filename || job.fileName || "backup.sql.gz";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      await alert({
        title: "Gagal Mengunduh Arsip",
        message: err instanceof Error ? err.message : "Kesalahan saat mengunduh file backup.",
        variant: "destructive",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (job: BackupJobItem) => {
    const ok = await confirm({
      title: "Hapus Arsip Backup",
      message: `Hapus file ${job.fileName} dari Cloudflare R2? Tindakan ini tidak dapat dibatalkan.`,
      confirmText: "Hapus Arsip",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await backupApi.remove(job.id);
      setNotice({ kind: "ok", text: `Arsip ${job.fileName} telah dihapus dari R2.` });
      await loadData(true);
    } catch (err) {
      await alert({
        title: "Gagal Menghapus Arsip",
        message: err instanceof Error ? err.message : "Kesalahan server.",
        variant: "destructive",
      });
    }
  };

  const openRestoreConfirmFromR2 = (job?: BackupJobItem) => {
    const target =
      job || restorableR2Archives.find((j) => j.id === selectedR2JobId);
    if (!target) {
      setNotice({ kind: "err", text: "Pilih arsip backup R2 terlebih dahulu." });
      return;
    }
    setRestoreConfirmInput("");
    setPendingRestore({ kind: "r2", job: target });
  };

  const openRestoreConfirmFromUpload = () => {
    if (!selectedUploadFile) {
      setNotice({ kind: "err", text: "Pilih file .sql.gz atau .sql terlebih dahulu." });
      return;
    }
    const maxMB = statusData?.maxRestoreMB || 256;
    if (selectedUploadFile.size > maxMB * 1024 * 1024) {
      setNotice({
        kind: "err",
        text: `Ukuran file (${formatBytes(selectedUploadFile.size)}) melebihi batas maksimum ${maxMB} MB.`,
      });
      return;
    }
    setRestoreConfirmInput("");
    setPendingRestore({ kind: "upload", file: selectedUploadFile });
  };

  const handleConfirmRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingRestore || restoreConfirmInput.trim() !== "RESTORE") return;

    setSubmittingRestore(true);
    setNotice(null);
    try {
      if (pendingRestore.kind === "r2") {
        await backupApi.restoreFromR2(pendingRestore.job.id, "RESTORE");
      } else {
        await backupApi.restoreFromUpload(pendingRestore.file, "RESTORE");
        setSelectedUploadFile(null);
      }
      setPendingRestore(null);
      setRestoreConfirmInput("");
      setActiveTab("restore");
      setNotice({
        kind: "ok",
        text: "Proses restore dimulai: sistem membuat backup pengaman otomatis ke R2 lalu memulihkan database secara atomik.",
      });
      await loadData(true);
    } catch (err) {
      await alert({
        title: "Restore Gagal Dimulai",
        message: err instanceof Error ? err.message : "Terjadi kesalahan saat memulai restore.",
        variant: "destructive",
      });
    } finally {
      setSubmittingRestore(false);
    }
  };

  if (!isOwner) {
    return (
      <div className="erp-page">
        <PageHeader
          title="Backup & Restore Data (Cloudflare R2)"
          description="Cadangan otomatis & pemulihan database PostgreSQL perusahaan — khusus akses Owner."
        />
        <Card className="border-amber-200 bg-amber-50/70">
          <CardContent className="p-6 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-amber-900">
                Akses Terbatas — Khusus Role Owner
              </p>
              <p className="text-xs text-amber-800">
                Halaman dan API Backup &amp; Restore ke Cloudflare R2 hanya dapat diakses oleh akun
                dengan role <strong>Owner</strong> demi menjaga keamanan seluruh database
                perusahaan.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="erp-page space-y-6">
      <PageHeader
        title="Backup & Restore Data (Cloudflare R2)"
        description="Cadangan PostgreSQL (.sql.gz) streaming hemat memori ke Cloudflare R2 — khusus akses Owner."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowRestoreGuide(true)}
            className="gap-1.5 text-xs"
          >
            <Terminal className="h-3.5 w-3.5" /> Panduan CLI
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadData(false)}
            disabled={loading}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button
            type="button"
            variant="gradient"
            size="sm"
            disabled={
              runningManual ||
              hasRunningOp ||
              !statusData?.storageEnabled ||
              !statusData?.pgDumpAvailable
            }
            onClick={handleRunBackup}
            className="gap-1.5 text-xs font-semibold shadow-sm"
          >
            {runningManual || hasRunningOp ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CloudUpload className="h-3.5 w-3.5" />
            )}
            {statusData?.isRestoring
              ? "Restore Sedang Berjalan..."
              : hasRunningOp
              ? "Proses Sedang Berjalan..."
              : "Backup Sekarang ke R2"}
          </Button>
        </div>
      </PageHeader>

      {notice && (
        <div
          role={notice.kind === "err" ? "alert" : "status"}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium ${
            notice.kind === "err"
              ? "bg-rose-50 border-rose-200 text-rose-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {notice.kind === "err" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* 3 Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-border shadow-2xs">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <CloudUpload className="h-3.5 w-3.5 text-brand-primary" />
                Penyimpanan R2 &amp; Engine
              </span>
              {statusData?.storageProvider === "r2" ? (
                <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50">
                  Terhubung R2
                </Badge>
              ) : statusData?.storageEnabled ? (
                <Badge className="bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-50">
                  Lokal Fallback
                </Badge>
              ) : (
                <Badge className="bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-50">
                  Belum Dikonfigurasi
                </Badge>
              )}
            </div>
            <div className="text-sm font-bold font-mono text-foreground truncate">
              {statusData?.bucketName || "-"}
            </div>
            <div className="text-[11px] text-muted-foreground space-y-0.5">
              <div>
                Folder: <span className="font-mono">{statusData?.prefix || "backups"}/</span> (otomatis)
              </div>
              <div>
                Backup:{" "}
                {statusData?.pgDumpAvailable ? (
                  <span className="text-emerald-700 font-medium">pg_dump siap</span>
                ) : (
                  <span className="text-rose-600 font-medium">pg_dump tidak tersedia</span>
                )}
                {" · "}Restore:{" "}
                {statusData?.psqlAvailable ? (
                  <span className="text-emerald-700 font-medium">psql siap</span>
                ) : (
                  <span className="text-rose-600 font-medium">psql tidak tersedia</span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-2xs">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <HardDriveDownload className="h-3.5 w-3.5 text-brand-primary" />
                Backup Terakhir
              </span>
              {statusData?.lastTenantBackup ? (
                <StatusPill status={statusData.lastTenantBackup.status} />
              ) : (
                <Badge variant="outline">Belum Ada</Badge>
              )}
            </div>
            <div className="text-sm font-bold text-foreground">
              {statusData?.lastTenantBackup
                ? formatDateTimeWIB(statusData.lastTenantBackup.startedAt)
                : "Belum pernah backup"}
            </div>
            <div className="text-[11px] text-muted-foreground space-y-0.5">
              <div>
                Ukuran arsip terakhir:{" "}
                <span className="font-mono font-semibold text-foreground">
                  {statusData?.lastTenantBackup
                    ? formatBytes(statusData.lastTenantBackup.sizeBytes)
                    : "-"}
                </span>
              </div>
              <div>
                Total tersimpan:{" "}
                <span className="font-semibold text-foreground">
                  {statusData?.totalSuccessCount || 0} file
                </span>{" "}
                ({formatBytes(statusData?.totalSizeBytes || 0)})
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-2xs">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-brand-primary" />
                Jadwal &amp; Retensi
              </span>
              {settingForm.enabled ? (
                <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50">
                  Aktif
                </Badge>
              ) : (
                <Badge variant="outline">Nonaktif</Badge>
              )}
            </div>
            <div className="text-sm font-bold text-foreground">
              Harian pukul {settingForm.scheduleTime} WIB
            </div>
            <div className="text-[11px] text-muted-foreground space-y-0.5">
              <div>
                Retensi:{" "}
                <span className="font-semibold text-foreground">
                  {settingForm.retentionDays} hari
                </span>{" "}
                (min. 3 arsip terbaru selalu disimpan)
              </div>
              <div>
                Jadwal berikutnya:{" "}
                <span className="font-medium text-foreground">
                  {statusData?.nextScheduledRun
                    ? formatDateTimeWIB(statusData.nextScheduledRun)
                    : "Nonaktif"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Mode Tabs: Backup & Jadwal vs Restore / Import */}
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("backup")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
            activeTab === "backup"
              ? "bg-brand-primary text-white shadow-2xs"
              : "bg-white border border-border text-muted-foreground hover:text-foreground"
          }`}
        >
          <CloudUpload className="h-3.5 w-3.5" />
          Backup &amp; Jadwal ({totalJobs})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("restore")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
            activeTab === "restore"
              ? "bg-brand-primary text-white shadow-2xs"
              : "bg-white border border-border text-muted-foreground hover:text-foreground"
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restore / Import Data ({totalRestoreJobs})
        </button>
      </div>

      {activeTab === "backup" ? (
        <>
          {/* Manual Trigger + Schedule Settings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-5 border-border shadow-2xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-bold">
                  Pengaturan Jadwal &amp; Retensi
                </CardTitle>
                <CardDescription className="text-xs">
                  Default: harian pukul 02:00 WIB dengan retensi 90 hari (3 bulan), hemat di dalam
                  kuota gratis Cloudflare R2 (10 GB).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingForm.enabled}
                      onChange={(e) =>
                        setSettingForm({ ...settingForm, enabled: e.target.checked })
                      }
                    />
                    Aktifkan Backup Otomatis Harian ke R2
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1 font-semibold block">
                      Jam Eksekusi (WIB)
                      <Input
                        type="time"
                        value={settingForm.scheduleTime}
                        onChange={(e) =>
                          setSettingForm({ ...settingForm, scheduleTime: e.target.value })
                        }
                        className="h-9 text-xs"
                        required
                      />
                    </label>

                    <label className="space-y-1 font-semibold block">
                      Retensi Simpan (Hari)
                      <Input
                        type="number"
                        min={7}
                        max={365}
                        value={settingForm.retentionDays}
                        onChange={(e) =>
                          setSettingForm({
                            ...settingForm,
                            retentionDays: Number(e.target.value) || 90,
                          })
                        }
                        className="h-9 text-xs"
                        required
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "30 Hari (1 Bln)", days: 30 },
                      { label: "90 Hari (3 Bln)", days: 90 },
                      { label: "180 Hari (6 Bln)", days: 180 },
                    ].map((preset) => (
                      <button
                        key={preset.days}
                        type="button"
                        onClick={() =>
                          setSettingForm({ ...settingForm, retentionDays: preset.days })
                        }
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition ${
                          settingForm.retentionDays === preset.days
                            ? "bg-brand-primary/10 border-brand-primary text-brand-primary"
                            : "bg-white border-border text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <label className="flex items-center gap-2 font-medium cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={settingForm.includeControlPlane}
                      onChange={(e) =>
                        setSettingForm({
                          ...settingForm,
                          includeControlPlane: e.target.checked,
                        })
                      }
                    />
                    Sertakan database sistem utama (User, Role &amp; Company Registry)
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handlePrune}
                      disabled={pruning}
                      className="text-xs gap-1.5"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {pruning ? "Membersihkan..." : "Bersihkan Kadaluarsa"}
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={savingSettings}
                      className="text-xs font-semibold gap-1.5"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingSettings ? "Menyimpan..." : "Simpan Pengaturan"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card className="lg:col-span-7 border-border shadow-2xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-bold">
                  Eksekusi Backup Manual &amp; Efisiensi Memori
                </CardTitle>
                <CardDescription className="text-xs">
                  Snapshot PostgreSQL berformat <span className="font-mono">.sql.gz</span> diproses
                  dengan <strong>streaming buffer tetap 32 KB</strong> sehingga tidak memakan RAM
                  server dan tidak mengganggu pengguna yang sedang aktif.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="rounded-xl border border-border bg-slate-50/70 p-3.5 space-y-2.5">
                  <label className="flex items-center gap-2 font-semibold text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeCPOnManual}
                      onChange={(e) => setIncludeCPOnManual(e.target.checked)}
                    />
                    Backup juga Database Sistem Utama (Control-Plane) bersamaan dengan Database Perusahaan
                  </label>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-muted-foreground">
                      Arsip disimpan privat di R2 (
                      <span className="font-mono">
                        {statusData?.prefix || "backups"}/tenants/...
                      </span>
                      ) dengan checksum SHA-256.
                    </span>
                    <Button
                      type="button"
                      variant="gradient"
                      size="sm"
                      disabled={
                        runningManual ||
                        hasRunningOp ||
                        !statusData?.storageEnabled ||
                        !statusData?.pgDumpAvailable
                      }
                      onClick={handleRunBackup}
                      className="gap-1.5 text-xs font-semibold"
                    >
                      <CloudUpload className="h-3.5 w-3.5" />
                      Mulai Backup Sekarang
                    </Button>
                  </div>
                </div>

                <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 space-y-1 text-[11px] text-blue-900">
                  <div className="font-bold flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5 text-blue-700" />
                    Ingin Melakukan Restore / Import Backup?
                  </div>
                  <p>
                    Buka tab <strong>Restore / Import Data</strong> di atas (atau klik tombol{" "}
                    <strong>Restore</strong> di tabel riwayat di bawah) untuk memulihkan data
                    perusahaan langsung dari arsip R2 maupun file <span className="font-mono">.sql.gz</span> lokal.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Backup History Table */}
          <Card className="border-border shadow-2xs">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-sm font-bold">
                    Riwayat Arsip Backup ({totalJobs})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Daftar backup terbaru di Cloudflare R2 lengkap dengan ukuran &amp; checksum.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={filterScope}
                    onChange={(e) => setFilterScope(e.target.value)}
                    className="h-8 rounded-md border border-border bg-white px-2 text-xs"
                  >
                    <option value="">Semua Cakupan</option>
                    <option value="tenant">Data Perusahaan</option>
                    <option value="control_plane">Sistem Utama</option>
                  </select>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="h-8 rounded-md border border-border bg-white px-2 text-xs"
                  >
                    <option value="">Semua Status</option>
                    <option value="success">Berhasil</option>
                    <option value="running">Berjalan</option>
                    <option value="failed">Gagal</option>
                    <option value="pruned">Dihapus</option>
                  </select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-y border-border bg-slate-50/70 text-[11px] font-bold text-muted-foreground">
                    <th className="px-4 py-2.5">Waktu Mulai (WIB)</th>
                    <th className="px-3 py-2.5">Cakupan</th>
                    <th className="px-3 py-2.5">Nama File Arsip</th>
                    <th className="px-3 py-2.5">Pemicu</th>
                    <th className="px-3 py-2.5">Ukuran</th>
                    <th className="px-3 py-2.5">Durasi</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                        Memuat riwayat backup...
                      </td>
                    </tr>
                  ) : jobs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                        Belum ada riwayat backup. Klik &quot;Backup Sekarang ke R2&quot; untuk membuat arsip pertama.
                      </td>
                    </tr>
                  ) : (
                    jobs.map((job) => (
                      <tr key={job.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <div className="font-medium text-foreground">
                            {formatDateTimeWIB(job.startedAt)}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            Oleh: {job.triggeredByName || "-"}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="font-semibold">
                            {job.scope === "control_plane" ? "Sistem Utama" : "Data Perusahaan"}
                          </div>
                          <div className="font-mono text-[10px] text-muted-foreground">
                            {job.databaseName}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-mono text-[11px] font-medium text-foreground break-all max-w-[260px]">
                            {job.fileName}
                          </div>
                          {job.errorMessage && (
                            <div className="text-[10px] text-rose-600 mt-0.5 line-clamp-2">
                              {job.errorMessage}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <Badge variant="outline" className="text-[10px]">
                            {triggerLabel(job.triggerType)}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                          {job.sizeBytes > 0 ? formatBytes(job.sizeBytes) : "-"}
                        </td>
                        <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                          {formatDuration(job.durationMs)}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <StatusPill status={job.status} />
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setDetailJob(job)}
                              className="h-7 px-2 text-[11px]"
                            >
                              Detail
                            </Button>
                            {job.status === "success" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={downloadingId === job.id}
                                onClick={() => void handleDownload(job)}
                                className="h-7 px-2 text-[11px] gap-1"
                              >
                                {downloadingId === job.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Download className="h-3 w-3" />
                                )}
                                Unduh
                              </Button>
                            )}
                            {job.status === "success" && job.scope === "tenant" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={hasRunningOp || !statusData?.psqlAvailable}
                                onClick={() => openRestoreConfirmFromR2(job)}
                                className="h-7 px-2 text-[11px] gap-1 text-amber-700 border-amber-200 hover:bg-amber-50"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Restore
                              </Button>
                            )}
                            {job.status !== "running" && job.status !== "pruned" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => void handleDelete(job)}
                                className="h-7 px-2 text-[11px] text-rose-600 hover:bg-rose-50 border-rose-200"
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      ) : (
        <>
          {/* Safety Architecture Banner */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950 space-y-1.5">
            <div className="font-bold flex items-center gap-1.5 text-emerald-900">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              Mekanisme Restore Aman, Hemat Memori &amp; Anti Server Down
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-[11px] text-emerald-900">
              <li>
                <strong>Backup Pengaman Otomatis:</strong> Sebelum menimpa database, sistem otomatis
                membuat snapshot pengaman kondisi saat ini ke R2. Jika gagal, restore dibatalkan.
              </li>
              <li>
                <strong>Streaming Memori Konstan (32 KB):</strong> File dari R2 atau upload lokal{" "}
                <span className="font-mono">.sql.gz</span> langsung dialirkan ke disk &amp;{" "}
                <span className="font-mono">psql</span> tanpa ditampung di RAM server.
              </li>
              <li>
                <strong>Transaksi Atomik &amp; Isolasi Perusahaan / Unit:</strong> Restore berjalan dalam satu
                transaksi tunggal (<span className="font-mono">ON_ERROR_STOP=1</span>). Jika ada
                error SQL, seluruh perubahan otomatis di-rollback. Saat restore berlangsung, hanya
                akses database perusahaan ini yang dijeda sebentar; server backend tetap hidup.
              </li>
            </ul>
          </div>

          {/* Two Restore Sources */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Panel A: Restore from R2 */}
            <Card className="border-border shadow-2xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <RotateCcw className="h-4 w-4 text-brand-primary" />
                  1. Restore dari Arsip Cloudflare R2
                </CardTitle>
                <CardDescription className="text-xs">
                  Pilih salah satu arsip backup Data Perusahaan yang tersimpan di R2. Checksum
                  SHA-256 diverifikasi otomatis sebelum database diubah.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <label className="space-y-1.5 font-semibold block">
                  Pilih Arsip Backup (Data Perusahaan)
                  <SearchSelect
                    value={selectedR2JobId}
                    onChange={(e) => setSelectedR2JobId(e.target.value)}
                    className="w-full h-10 rounded-lg border border-border bg-white px-3 text-xs font-normal"
                  >
                    <option value="">-- Pilih Arsip R2 --</option>
                    {restorableR2Archives.map((j) => (
                      <option key={j.id} value={j.id}>
                        {formatDateTimeWIB(j.startedAt)} · {j.fileName} ({formatBytes(j.sizeBytes)})
                      </option>
                    ))}
                  </SearchSelect>
                </label>

                {selectedR2JobId && (() => {
                  const chosen = restorableR2Archives.find((j) => j.id === selectedR2JobId);
                  if (!chosen) return null;
                  return (
                    <div className="rounded-lg border border-border bg-slate-50 p-3 text-[11px] space-y-1">
                      <div>
                        File: <span className="font-mono font-semibold">{chosen.fileName}</span>
                      </div>
                      <div>
                        Ukuran: <span className="font-mono">{formatBytes(chosen.sizeBytes)}</span>{" "}
                        · Pemicu: {triggerLabel(chosen.triggerType)}
                      </div>
                      {chosen.sha256 && (
                        <div className="truncate">
                          SHA-256: <span className="font-mono">{chosen.sha256}</span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="gradient"
                    size="sm"
                    disabled={
                      hasRunningOp ||
                      !selectedR2JobId ||
                      !statusData?.psqlAvailable ||
                      !statusData?.pgDumpAvailable
                    }
                    onClick={() => openRestoreConfirmFromR2()}
                    className="gap-1.5 text-xs font-semibold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore dari Arsip R2
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Panel B: Upload Local Backup */}
            <Card className="border-border shadow-2xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <Upload className="h-4 w-4 text-brand-primary" />
                  2. Import &amp; Restore dari File Lokal (.sql.gz / .sql)
                </CardTitle>
                <CardDescription className="text-xs">
                  Unggah file hasil unduhan backup (<span className="font-mono">.sql.gz</span> atau{" "}
                  <span className="font-mono">.sql</span>, maks. {statusData?.maxRestoreMB || 256}{" "}
                  MB). Upload dialirkan langsung ke disk server tanpa menumpuk di RAM.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <label className="space-y-1.5 font-semibold block">
                  Pilih File Backup Lokal
                  <input
                    type="file"
                    accept=".gz,.sql,.sql.gz"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setSelectedUploadFile(f);
                    }}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-border file:text-xs file:font-semibold file:bg-slate-50 file:text-foreground hover:file:bg-slate-100 cursor-pointer"
                  />
                </label>

                {selectedUploadFile && (
                  <div className="rounded-lg border border-border bg-slate-50 p-3 text-[11px] space-y-0.5">
                    <div>
                      File terpilih:{" "}
                      <span className="font-mono font-semibold">{selectedUploadFile.name}</span>
                    </div>
                    <div>
                      Ukuran:{" "}
                      <span className="font-mono">{formatBytes(selectedUploadFile.size)}</span>
                    </div>
                  </div>
                )}

                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="gradient"
                    size="sm"
                    disabled={
                      hasRunningOp ||
                      !selectedUploadFile ||
                      !statusData?.psqlAvailable ||
                      !statusData?.pgDumpAvailable
                    }
                    onClick={openRestoreConfirmFromUpload}
                    className="gap-1.5 text-xs font-semibold"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import &amp; Restore File
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Restore History Table */}
          <Card className="border-border shadow-2xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold">
                Riwayat Restore Database ({totalRestoreJobs})
              </CardTitle>
              <CardDescription className="text-xs">
                Log lengkap pemulihan database beserta status backup pengaman otomatisnya.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-y border-border bg-slate-50/70 text-[11px] font-bold text-muted-foreground">
                    <th className="px-4 py-2.5">Waktu Mulai (WIB)</th>
                    <th className="px-3 py-2.5">Sumber</th>
                    <th className="px-3 py-2.5">File Sumber</th>
                    <th className="px-3 py-2.5">Ukuran</th>
                    <th className="px-3 py-2.5">Durasi</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {restoreJobs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                        Belum ada riwayat proses restore.
                      </td>
                    </tr>
                  ) : (
                    restoreJobs.map((rj) => (
                      <tr key={rj.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <div className="font-medium text-foreground">
                            {formatDateTimeWIB(rj.startedAt)}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            Oleh: {rj.triggeredByName || "-"}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <Badge variant="outline" className="text-[10px]">
                            {rj.source === "file_upload" ? "Upload File" : "Arsip R2"}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-mono text-[11px] font-medium break-all max-w-[260px]">
                            {rj.sourceFileName}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                          {rj.sourceSizeBytes > 0 ? formatBytes(rj.sourceSizeBytes) : "-"}
                        </td>
                        <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                          {formatDuration(rj.durationMs)}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <StatusPill status={rj.status} />
                        </td>
                        <td className="px-4 py-2.5 text-[11px]">
                          {rj.errorMessage ? (
                            <span className="text-rose-600">{rj.errorMessage}</span>
                          ) : rj.preRestoreBackupJobId ? (
                            <span className="text-emerald-700">
                              Backup pengaman dibuat otomatis sebelum restore.
                            </span>
                          ) : (
                            "-"
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}

      {/* Double-Confirmation Modal before executing Restore */}
      <GlobalModal
        open={pendingRestore !== null}
        onOpenChange={(o) => {
          if (!o && !submittingRestore) {
            setPendingRestore(null);
            setRestoreConfirmInput("");
          }
        }}
        size="lg"
        title="Konfirmasi Restore Database Perusahaan"
      >
        {pendingRestore && (
          <form onSubmit={handleConfirmRestore} className="space-y-4 text-xs">
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-900 space-y-1">
              <p className="font-bold">Perhatian — Data Saat Ini Akan Digantikan!</p>
              <p>
                Proses ini akan membuat <strong>backup pengaman otomatis ke R2 terlebih dahulu</strong>,
                kemudian menimpa isi database perusahaan Anda dengan file:{" "}
                <span className="font-mono font-semibold">
                  {pendingRestore.kind === "r2"
                    ? pendingRestore.job.fileName
                    : pendingRestore.file.name}
                </span>
                .
              </p>
              <p>
                Selama beberapa detik proses berlangsung, akses user lain ke perusahaan ini akan
                dijeda sementara (<span className="font-mono">503</span>) agar tidak terjadi konflik data.
              </p>
            </div>

            <label className="space-y-1.5 font-semibold block">
              Ketik <span className="font-mono text-rose-700">RESTORE</span> untuk melanjutkan:
              <Input
                value={restoreConfirmInput}
                onChange={(e) => setRestoreConfirmInput(e.target.value)}
                placeholder="RESTORE"
                autoComplete="off"
                className="font-mono"
                required
              />
            </label>

            <GlobalModalFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={submittingRestore}
                onClick={() => {
                  setPendingRestore(null);
                  setRestoreConfirmInput("");
                }}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={
                  submittingRestore || restoreConfirmInput.trim() !== "RESTORE"
                }
                className="gap-1.5 font-semibold"
              >
                {submittingRestore ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                {submittingRestore ? "Memulai Restore..." : "Ya, Jalankan Restore"}
              </Button>
            </GlobalModalFooter>
          </form>
        )}
      </GlobalModal>

      {/* Detail Modal */}
      <GlobalModal
        open={detailJob !== null}
        onOpenChange={(o) => !o && setDetailJob(null)}
        size="lg"
        title="Detail Arsip Backup"
      >
        {detailJob && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-muted-foreground block">Status</span>
                <div className="mt-0.5">
                  <StatusPill status={detailJob.status} />
                </div>
              </div>
              <div>
                <span className="text-muted-foreground block">Database</span>
                <span className="font-mono font-semibold">{detailJob.databaseName}</span>
              </div>
              <div>
                <span className="text-muted-foreground block">Waktu Mulai</span>
                <span className="font-medium">{formatDateTimeWIB(detailJob.startedAt)}</span>
              </div>
              <div>
                <span className="text-muted-foreground block">Waktu Selesai</span>
                <span className="font-medium">{formatDateTimeWIB(detailJob.completedAt)}</span>
              </div>
              <div>
                <span className="text-muted-foreground block">Provider / Bucket</span>
                <span className="font-mono">
                  {detailJob.storageProvider} · {detailJob.bucketName || "-"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">Ukuran / Durasi</span>
                <span className="font-mono">
                  {formatBytes(detailJob.sizeBytes)} · {formatDuration(detailJob.durationMs)}
                </span>
              </div>
            </div>
            <div>
              <span className="text-muted-foreground block mb-1">Object Key R2</span>
              <div className="p-2 rounded bg-slate-50 border border-border font-mono text-[11px] break-all">
                {detailJob.objectKey}
              </div>
            </div>
            {detailJob.sha256 && (
              <div>
                <span className="text-muted-foreground block mb-1">Checksum SHA-256</span>
                <div className="p-2 rounded bg-slate-50 border border-border font-mono text-[11px] break-all">
                  {detailJob.sha256}
                </div>
              </div>
            )}
            {detailJob.errorMessage && (
              <div>
                <span className="text-rose-700 font-semibold block mb-1">Pesan Error</span>
                <div className="p-2 rounded bg-rose-50 border border-rose-200 font-mono text-[11px] text-rose-800 whitespace-pre-wrap">
                  {detailJob.errorMessage}
                </div>
              </div>
            )}
            <GlobalModalFooter>
              {detailJob.status === "success" && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleDownload(detailJob)}
                  className="gap-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Unduh .sql.gz
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDetailJob(null)}
              >
                Tutup
              </Button>
            </GlobalModalFooter>
          </div>
        )}
      </GlobalModal>

      {/* Emergency CLI Restore SOP Modal */}
      <GlobalModal
        open={showRestoreGuide}
        onOpenChange={setShowRestoreGuide}
        size="xl"
        title="Panduan Pemulihan via Terminal (SOP CLI IT)"
        description="Gunakan panduan CLI di bawah khusus untuk memulihkan Database Sistem Utama (Control-Plane) atau saat akses web tidak tersedia."
      >
        <div className="space-y-3 text-xs">
          <div>
            <p className="font-semibold mb-1">1. Verifikasi Checksum SHA-256 File Unduhan</p>
            <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
{`sha256sum nama_file_backup.sql.gz`}
            </pre>
            <p className="text-[11px] text-muted-foreground mt-1">
              Cocokkan hasilnya dengan SHA-256 yang tercatat di menu Detail arsip backup.
            </p>
          </div>
          <div>
            <p className="font-semibold mb-1">2. Restore ke Database PostgreSQL</p>
            <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
{`gunzip -c nama_file_backup.sql.gz | psql --single-transaction -v ON_ERROR_STOP=1 -h localhost -U postgres -d nama_database`}
            </pre>
          </div>
          <GlobalModalFooter>
            <Button type="button" size="sm" onClick={() => setShowRestoreGuide(false)}>
              Mengerti
            </Button>
          </GlobalModalFooter>
        </div>
      </GlobalModal>
    </div>
  );
}
