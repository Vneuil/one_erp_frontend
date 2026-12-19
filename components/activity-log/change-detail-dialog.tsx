"use client";

import * as React from "react";
import { ArrowRight, Bell, Code2, ListFilter, Loader2, ShieldAlert } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  activityLogApi,
  ActivityLogDetail,
  formatDiffValue,
  getActionLabel,
  getModuleLabel,
} from "@/lib/api/activity-log";

const ACTION_BADGE_CLS: Record<string, string> = {
  CREATE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  UPDATE: "bg-amber-50 text-amber-700 border-amber-200",
  DELETE: "bg-rose-50 text-rose-700 border-rose-200",
};

interface ChangeDetailDialogProps {
  logId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ChangeDetailDialog({ logId, open, onOpenChange }: ChangeDetailDialogProps) {
  const [detail, setDetail] = React.useState<ActivityLogDetail | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<"diff" | "json">("diff");

  React.useEffect(() => {
    if (!open || !logId) return;
    let alive = true;
    setLoading(true);
    setError(null);
    setTab("diff");
    activityLogApi
      .getById(logId)
      .then((res) => {
        if (!alive) return;
        setDetail(res.data || null);
      })
      .catch(() => {
        if (!alive) return;
        setError("Gagal memuat detail perubahan data.");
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[88vh] overflow-y-auto p-6">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 text-base">
            <span>Detail Perubahan Data</span>
            {detail && (
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                  ACTION_BADGE_CLS[actionKey] || "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                {getActionLabel(detail.action, detail.method)}
              </span>
            )}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Rincian nilai sebelum dan sesudah perubahan untuk keperluan audit.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Memuat detail perubahan...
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
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Pengguna</div>
                <div className="font-semibold mt-0.5">{detail.userName || detail.userEmail}</div>
                {detail.userName && detail.userName !== detail.userEmail && (
                  <div className="text-[11px] text-muted-foreground">{detail.userEmail}</div>
                )}
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Modul &amp; Entitas</div>
                <div className="font-medium mt-0.5 text-brand-primary">{getModuleLabel(detail.module)}</div>
                <div className="text-[11px] text-muted-foreground font-mono">
                  {detail.entityTable || "-"}
                  {detail.entityLabel ? ` • ${detail.entityLabel}` : ""}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Endpoint</div>
                <div className="font-mono text-[11px] mt-0.5 break-all">
                  {detail.method} {detail.path}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">IP &amp; Status</div>
                <div className="font-medium mt-0.5">
                  {detail.ipAddress || "-"} • HTTP {detail.statusCode}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Notifikasi</div>
                <div className="font-medium mt-0.5 inline-flex items-center gap-1">
                  <Bell className="h-3.5 w-3.5 text-brand-primary" />
                  {detail.notifiedCount > 0 ? `${detail.notifiedCount} penerima dinotifikasi` : "Tidak ada notifikasi dikirim"}
                </div>
              </div>
            </div>

            {detail.summary && (
              <div className="px-3.5 py-2.5 rounded-lg border border-border bg-white text-xs font-medium">
                {detail.summary}
              </div>
            )}

            {/* Tabs */}
            <div className="flex items-center gap-2 border-b border-border pb-2">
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
            </div>

            {tab === "diff" ? (
              changes.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                  Tidak ada diff field-level yang tercatat untuk aksi ini. Periksa tab Snapshot JSON atau metadata endpoint.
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
            ) : (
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
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
