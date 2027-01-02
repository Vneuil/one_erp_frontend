"use client";

import * as React from "react";
import { ArrowRight, Bell, Code2, Eye, Layers, ListFilter, Loader2, ShieldAlert } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ActivityLogDetail,
  formatDiffValue,
  getActionLabel,
  getActorTypeLabel,
  getModuleLabel,
  getSubActionLabel,
} from "@/lib/api/activity-log";
import { systemLogsApi } from "@/lib/api/system-logs";

export const ACTION_BADGE_CLS: Record<string, string> = {
  CREATE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  READ: "bg-sky-50 text-sky-700 border-sky-200",
  UPDATE: "bg-amber-50 text-amber-700 border-amber-200",
  DELETE: "bg-rose-50 text-rose-700 border-rose-200",
  AUTH: "bg-slate-100 text-slate-700 border-slate-300",
};

interface ChangeDetailDialogProps {
  logId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectLog?: (id: string) => void;
}

export function ChangeDetailDialog({ logId, open, onOpenChange, onSelectLog }: ChangeDetailDialogProps) {
  const [detail, setDetail] = React.useState<ActivityLogDetail | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<"diff" | "json" | "related">("diff");

  React.useEffect(() => {
    if (!open || !logId) return;
    let alive = true;
    setLoading(true);
    setError(null);
    setTab("diff");
    systemLogsApi
      .getActivityById(logId)
      .then((res) => {
        if (!alive) return;
        setDetail(res.data || null);
      })
      .catch(() => {
        if (!alive) return;
        setError("Gagal memuat detail log aktivitas. Pastikan Anda login sebagai Admin atau Owner.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open, logId]);

  const formattedTime = detail?.createdAt
    ? new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        timeStyle: "medium",
        timeZone: "Asia/Jakarta",
      }).format(new Date(detail.createdAt)) + " WIB"
    : "-";

  const actionKey = (detail?.action || "UPDATE").toUpperCase();
  const changes = detail?.changes || [];
  const relatedLogs = detail?.relatedLogs || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[88vh] overflow-y-auto p-6">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 text-base">
            <span>Detail Aktivitas System Log</span>
            {detail && (
              <>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                    ACTION_BADGE_CLS[actionKey] || "bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  {getActionLabel(detail.action, detail.method)}
                </span>
                {detail.subAction && detail.subAction !== detail.action && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold border bg-indigo-50 text-indigo-700 border-indigo-200">
                    {getSubActionLabel(detail.subAction)}
                  </span>
                )}
              </>
            )}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Rincian aktivitas, metadata request, nilai sebelum/sesudah, dan perubahan baris terkait dalam 1 transaksi.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Memuat detail aktivitas...
          </div>
        ) : error ? (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            {error}
          </div>
        ) : detail ? (
          <div className="space-y-4">
            {/* Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-3.5 rounded-lg bg-muted/40 border border-border text-xs">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Waktu</div>
                <div className="font-medium mt-0.5">{formattedTime}</div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Pengguna / Pelaku</div>
                <div className="font-semibold mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span>{detail.userName || detail.userEmail || "-"}</span>
                  <span className="px-1.5 py-0.2 rounded bg-slate-200/80 text-slate-700 text-[10px] font-semibold">
                    {getActorTypeLabel(detail.actorType, detail.viaAi)}
                  </span>
                </div>
                {detail.userEmail && detail.userName !== detail.userEmail && (
                  <div className="text-[11px] text-muted-foreground">{detail.userEmail}</div>
                )}
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Modul &amp; Entitas</div>
                <div className="font-medium mt-0.5 text-brand-primary">{getModuleLabel(detail.module)}</div>
                <div className="text-[11px] text-muted-foreground font-mono break-all">
                  {detail.entityTable || "-"}
                  {detail.entityLabel ? ` • ${detail.entityLabel}` : ""}
                  {detail.entityId ? ` (${detail.entityId.slice(0, 8)}…)` : ""}
                </div>
                {detail.parentEntityTable && detail.parentEntityId && (
                  <div className="text-[10px] text-indigo-700 font-mono mt-0.5">
                    Induk: {detail.parentEntityTable} • {detail.parentEntityId}
                  </div>
                )}
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Endpoint</div>
                <div className="font-mono text-[11px] mt-0.5 break-all">
                  {detail.method} {detail.path}
                </div>
                {detail.queryParams && (
                  <div className="font-mono text-[10px] text-muted-foreground mt-0.5 break-all">
                    ?{detail.queryParams}
                  </div>
                )}
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">IP, Status &amp; Durasi</div>
                <div className="font-medium mt-0.5">
                  {detail.ipAddress || "-"} • HTTP {detail.statusCode}
                  {detail.durationMs > 0 ? ` • ${detail.durationMs} ms` : ""}
                </div>
                {detail.userAgent && (
                  <div className="text-[10px] text-muted-foreground mt-0.5 truncate" title={detail.userAgent}>
                    {detail.userAgent}
                  </div>
                )}
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Notifikasi &amp; Request ID</div>
                <div className="font-medium mt-0.5 inline-flex items-center gap-1">
                  <Bell className="h-3.5 w-3.5 text-brand-primary" />
                  {detail.notifiedCount > 0 ? `${detail.notifiedCount} penerima` : "Tidak dinotifikasi"}
                </div>
                {detail.requestId && (
                  <div className="font-mono text-[10px] text-muted-foreground mt-0.5 break-all">
                    Req: {detail.requestId}
                  </div>
                )}
              </div>
            </div>

            {detail.summary && (
              <div className="px-3.5 py-2.5 rounded-lg border border-border bg-white text-xs font-medium">
                {detail.summary}
              </div>
            )}

            {/* Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-border pb-2">
              <button
                type="button"
                onClick={() => setTab("diff")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  tab === "diff" ? "bg-brand-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                <ListFilter className="h-3.5 w-3.5" />
                Perubahan Field ({changes.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("json")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  tab === "json" ? "bg-brand-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                Snapshot Data (JSON)
              </button>
              {relatedLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTab("related")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    tab === "related" ? "bg-brand-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Perubahan Terkait ({relatedLogs.length})
                </button>
              )}
            </div>

            {tab === "diff" ? (
              changes.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                  Tidak ada diff field-level yang tercatat untuk aksi ini (normal untuk aksi Baca/Auth/Client Event). Periksa tab Snapshot JSON atau metadata di atas.
                </div>
              ) : (
                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/50 border-b border-border">
                        <tr>
                          <th className="text-left px-3 py-2 font-bold text-muted-foreground w-48">Field</th>
                          <th className="text-left px-3 py-2 font-bold text-rose-700">Nilai Sebelum</th>
                          <th className="w-8" />
                          <th className="text-left px-3 py-2 font-bold text-emerald-700">Nilai Sesudah</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {changes.map((ch) => (
                          <tr key={ch.field} className="align-top">
                            <td className="px-3 py-2">
                              <div className="font-semibold text-foreground">{ch.label}</div>
                              <div className="font-mono text-[10px] text-muted-foreground">{ch.field}</div>
                            </td>
                            <td className="px-3 py-2 bg-rose-50/40 text-rose-900 break-all whitespace-pre-wrap font-mono text-[11px]">
                              {formatDiffValue(ch.oldValue)}
                            </td>
                            <td className="px-1 py-2 text-center text-muted-foreground">
                              <ArrowRight className="h-3.5 w-3.5 inline" />
                            </td>
                            <td className="px-3 py-2 bg-emerald-50/40 text-emerald-900 break-all whitespace-pre-wrap font-mono text-[11px]">
                              {formatDiffValue(ch.newValue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            ) : tab === "json" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="border border-rose-200 rounded-lg overflow-hidden">
                  <div className="px-3 py-1.5 bg-rose-50 border-b border-rose-200 text-[11px] font-bold text-rose-800">
                    Snapshot Sebelum (Before)
                  </div>
                  <pre className="p-3 text-[11px] font-mono overflow-auto max-h-80 bg-white text-foreground">
                    {detail.beforeData ? JSON.stringify(detail.beforeData, null, 2) : "(tidak ada)"}
                  </pre>
                </div>
                <div className="border border-emerald-200 rounded-lg overflow-hidden">
                  <div className="px-3 py-1.5 bg-emerald-50 border-b border-emerald-200 text-[11px] font-bold text-emerald-800">
                    Snapshot Sesudah (After)
                  </div>
                  <pre className="p-3 text-[11px] font-mono overflow-auto max-h-80 bg-white text-foreground">
                    {detail.afterData ? JSON.stringify(detail.afterData, null, 2) : "(tidak ada)"}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="border border-border rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="text-left px-3 py-2 font-bold text-muted-foreground">Aksi</th>
                      <th className="text-left px-3 py-2 font-bold text-muted-foreground">Tabel</th>
                      <th className="text-left px-3 py-2 font-bold text-muted-foreground">Ringkasan</th>
                      <th className="text-right px-3 py-2 font-bold text-muted-foreground">Lihat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {relatedLogs.map((rl) => (
                      <tr key={rl.id} className="hover:bg-muted/30">
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              ACTION_BADGE_CLS[(rl.action || "").toUpperCase()] || "bg-slate-50 text-slate-700 border-slate-200"
                            }`}
                          >
                            {getActionLabel(rl.action, rl.method)}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                          {rl.entityTable || "-"}
                        </td>
                        <td className="px-3 py-2">{rl.summary || rl.path}</td>
                        <td className="px-3 py-2 text-right">
                          {onSelectLog ? (
                            <button
                              type="button"
                              onClick={() => onSelectLog(rl.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-primary hover:underline cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              Buka
                            </button>
                          ) : (
                            "-"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
