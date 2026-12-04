"use client";

import * as React from "react";
import { Clock, User, Pencil } from "lucide-react";

export interface AuditTrailProps {
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: string;
  postedAt?: string;
  postedBy?: string;
  isOverrideMode?: boolean;
}

/** Formats an ISO timestamp into DD/MM/YYYY HH:mm (returns "-" if missing/invalid). */
export function formatAuditTimestamp(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const mins = String(d.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${year} ${hours}:${mins}`;
}

/**
 * Compact audit summary cell for Sprint 2 data tables.
 * Displays creator + creation time, and last editor + update time when edited.
 */
export function AuditTrailCell({
  createdAt,
  createdBy,
  updatedAt,
  updatedBy,
}: AuditTrailProps) {
  const hasEdit = Boolean(updatedBy && updatedBy.trim() !== "");

  return (
    <div className="space-y-0.5 text-[11px] leading-tight">
      <div className="flex items-center gap-1 text-foreground">
        <User className="h-3 w-3 shrink-0 text-muted-foreground" />
        <span className="font-medium truncate max-w-[140px]" title={createdBy || "-"}>
          {createdBy || "-"}
        </span>
      </div>
      <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
        <Clock className="h-2.5 w-2.5 shrink-0" />
        <span>{formatAuditTimestamp(createdAt)}</span>
      </div>
      {hasEdit ? (
        <div
          className="flex items-center gap-1 text-[10px] text-amber-700 dark:text-amber-400 pt-0.5"
          title={`Terakhir diubah oleh ${updatedBy} pada ${formatAuditTimestamp(updatedAt)}`}
        >
          <Pencil className="h-2.5 w-2.5 shrink-0" />
          <span className="truncate max-w-[140px]">
            {updatedBy} ({formatAuditTimestamp(updatedAt)})
          </span>
        </div>
      ) : (
        <div className="text-[10px] text-muted-foreground/70 italic">Belum diubah</div>
      )}
    </div>
  );
}

/**
 * Structured 4-field audit panel (Created At, Created By, Last Updated At, Last Updated By)
 * for Edit & Detail modal dialogs.
 */
export function AuditTrailPanel({
  createdAt,
  createdBy,
  updatedAt,
  updatedBy,
  documentStatus,
  postedAt,
  postedBy,
  isOverrideMode,
}: AuditTrailProps) {
  const hasEdit = Boolean(updatedBy && updatedBy.trim() !== "");
  const hasPost = Boolean((postedBy && postedBy.trim() !== "") || postedAt);
  const statusNorm = (documentStatus ?? "").trim().toLowerCase();
  const isFinal = new Set([
    "final",
    "approved",
    "completed",
    "posted",
    "transferred",
    "verified_qc",
    "accepted_warehouse",
    "warehouse_approved",
    "in_production",
  ]).has(statusNorm);

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Riwayat Pencatatan (Audit Trail)
        </div>
        {documentStatus && (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
              isFinal
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-amber-50 text-amber-700 border-amber-200"
            }`}
          >
            {isFinal ? "Final / Posted" : "Draft"}
          </span>
        )}
      </div>
      {isOverrideMode && (
        <div className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
          Mode Override Admin/Owner — Dokumen ini berstatus Final dan terkunci bagi pengguna biasa.
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <div className="text-[10px] text-muted-foreground">Created By</div>
          <div className="font-medium text-foreground mt-0.5">{createdBy || "-"}</div>
        </div>
        <div>
          <div className="text-[10px] text-muted-foreground">Created At</div>
          <div className="font-mono text-[11px] text-foreground mt-0.5">
            {formatAuditTimestamp(createdAt)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-muted-foreground">Last Updated By</div>
          <div className="font-medium text-foreground mt-0.5">
            {hasEdit ? updatedBy : "-"}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-muted-foreground">Last Updated At</div>
          <div className="font-mono text-[11px] text-foreground mt-0.5">
            {hasEdit ? formatAuditTimestamp(updatedAt) : "-"}
          </div>
        </div>
      </div>
      {hasPost && (
        <div className="border-t border-border/60 pt-1.5 text-[11px] text-muted-foreground">
          Diposting oleh <span className="font-medium text-foreground">{postedBy || "-"}</span> pada{" "}
          <span className="font-mono">{formatAuditTimestamp(postedAt)}</span>
        </div>
      )}
    </div>
  );
}
