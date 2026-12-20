"use client";

import * as React from "react";
import { CheckCircle2, Copy, FileEdit, Lock, Pencil, Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/shared/global-modal";
import { usePermission } from "@/lib/hooks/use-permission";
import { formatAuditTimestamp } from "./audit-trail-info";

export const FINAL_DOCUMENT_STATUSES = new Set([
  "final",
  "approved",
  "completed",
  "posted",
  "transferred",
  "verified_qc",
  "accepted_warehouse",
  "warehouse_approved",
  "in_production",
]);

export function isDocumentFinal(status?: string | null): boolean {
  return FINAL_DOCUMENT_STATUSES.has((status ?? "").trim().toLowerCase());
}

export function useDocumentAccess() {
  const { canEdit: canOverrideFinal } = usePermission("final-doc-override");
  return {
    isAdminOrOwner: canOverrideFinal,
    isFinal: (status?: string | null) => isDocumentFinal(status),
    canEdit: (status?: string | null) => !isDocumentFinal(status) || canOverrideFinal,
    canDelete: (status?: string | null) => !isDocumentFinal(status) || canOverrideFinal,
  };
}

export interface DocumentLockBadgeProps {
  status?: string | null;
  postedBy?: string;
  postedAt?: string;
  draftLabel?: string;
  postedLabel?: string;
}

export function DocumentLockBadge({
  status,
  postedBy,
  postedAt,
  draftLabel,
  postedLabel,
}: DocumentLockBadgeProps) {
  const final = isDocumentFinal(status);

  if (final) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
        title={`Posted oleh ${postedBy || "-"} (${formatAuditTimestamp(postedAt)})`}
      >
        <Lock className="h-2.5 w-2.5 shrink-0" />
        {postedLabel || "Posted"}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
      <FileEdit className="h-2.5 w-2.5 shrink-0" />
      {draftLabel || "Draft"}
    </span>
  );
}

export interface DocumentRowActionsProps {
  status?: string | null;
  onEdit?: () => void;
  onPost?: () => void | Promise<void>;
  onDelete?: () => void;
  /** Salin: buka form baru berisi data baris ini (tanggal hari ini) untuk pekerjaan rutin harian. */
  onCopy?: () => void;
  /** Cetak / simpan PDF baris ini. */
  onPrint?: () => void;
  posting?: boolean;
  hidePost?: boolean;
  postConfirmMessage?: string;
}

export function DocumentRowActions({
  status,
  onEdit,
  onPost,
  onDelete,
  onCopy,
  onPrint,
  posting,
  hidePost,
  postConfirmMessage,
}: DocumentRowActionsProps) {
  const { isAdminOrOwner, isFinal, canEdit, canDelete } = useDocumentAccess();
  const confirm = useConfirm();
  const final = isFinal(status);

  return (
    <div className="inline-flex items-center gap-1">
      {!final && onPost && !hidePost && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={posting}
          onClick={async () => {
            const ok = await confirm({
              title: "Post & Finalisasi Dokumen",
              message:
                postConfirmMessage ||
                "Posting dokumen ini untuk finalisasi? Setelah diposting, dokumen terkunci dan hanya Admin/Owner yang dapat mengubahnya.",
              confirmText: "Ya, Post Dokumen",
            });
            if (ok) {
              await onPost();
            }
          }}
          className="h-7 px-2 text-[11px] font-semibold text-emerald-700 border-emerald-300 hover:bg-emerald-50 gap-1"
          title="Post & Finalisasi Dokumen"
        >
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          <span>{posting ? "Posting..." : "Post"}</span>
        </Button>
      )}
      {onCopy && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCopy}
          className="h-7 w-7 p-0 text-sky-600 hover:text-sky-800 hover:bg-sky-50"
          title="Salin ke catatan baru (tanggal hari ini)"
        >
          <Copy className="h-3.5 w-3.5" />
        </Button>
      )}
      {onPrint && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onPrint}
          className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900"
          title="Cetak / simpan PDF"
        >
          <Printer className="h-3.5 w-3.5" />
        </Button>
      )}
      {onEdit &&
        (canEdit(status) ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onEdit}
            className={`h-7 w-7 p-0 ${
              final && isAdminOrOwner
                ? "text-amber-600 hover:text-amber-800 hover:bg-amber-50"
                : "text-indigo-600 hover:text-indigo-900"
            }`}
            title={final && isAdminOrOwner ? "Override Edit (Admin/Owner)" : "Edit"}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <span
            className="inline-flex h-7 w-7 items-center justify-center text-muted-foreground/60"
            title="Dokumen terkunci (Final). Hanya Admin/Owner yang dapat mengubah."
          >
            <Lock className="h-3.5 w-3.5" />
          </span>
        ))}
      {onDelete && canDelete(status) && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDelete}
          className="h-7 w-7 p-0 text-rose-600 hover:text-rose-900"
          title="Hapus"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
