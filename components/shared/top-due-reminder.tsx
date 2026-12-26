"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Clock, ArrowRight, X, ChevronDown, ChevronUp } from "lucide-react";
import { salesApi, type InvoiceItem } from "@/lib/api/sales";
import { financeApi, type ReceivableItem } from "@/lib/api/finance";
import { usePermission } from "@/lib/hooks/use-permission";
import { getTodayJakartaIso, formatCertDate } from "@/lib/utils/certificate-status";
import { cn } from "@/lib/utils";

interface TopDueReminderProps {
  dismissible?: boolean;
  className?: string;
}

interface TopReminderRow {
  key: string;
  invoiceNo: string;
  customerName: string;
  paymentTerm?: string;
  dueDate: string;
  daysLeft: number;
  overdue: boolean;
}

const DEFAULT_VISIBLE = 5;
const TOP_REMINDER_LEAD_DAYS = 7;
const EXCLUDED_STATUSES = new Set([
  "paid",
  "cancelled",
  "void",
  "rejected",
  "draft",
  "pending_approval",
]);

function normalizeDateIso(raw?: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (trimmed.length < 10) return "";
  const candidate = trimmed.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) return "";
  const parsed = new Date(`${candidate}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? "" : candidate;
}

function addDaysIso(baseIso: string, days: number): string {
  const dt = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return baseIso;
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function diffDaysIso(todayIso: string, targetIso: string): number {
  const start = new Date(`${todayIso}T00:00:00Z`);
  const end = new Date(`${targetIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

function formatDueDaysLeft(daysLeft: number): string {
  if (daysLeft < 0) return `Lewat ${Math.abs(daysLeft)} hari`;
  if (daysLeft === 0) return "Jatuh tempo hari ini";
  return `Sisa ${daysLeft} hari`;
}

export function TopDueReminder({ dismissible = false, className }: TopDueReminderProps) {
  const salesPerm = usePermission("sales");
  const financePerm = usePermission("finance");
  const canViewSales = salesPerm.canView;
  const canViewFinance = financePerm.canView;

  const [invoices, setInvoices] = React.useState<InvoiceItem[]>([]);
  const [receivables, setReceivables] = React.useState<ReceivableItem[]>([]);
  const [dismissed, setDismissed] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);

  React.useEffect(() => {
    if (!canViewSales) return;
    let active = true;
    salesApi
      .listInvoices({ perPage: 200 })
      .then((res) => {
        if (active) setInvoices(res.data || []);
      })
      .catch(() => {
        // Silent fallback: reminder is informational only.
      });
    return () => {
      active = false;
    };
  }, [canViewSales]);

  React.useEffect(() => {
    if (!canViewFinance) return;
    let active = true;
    financeApi
      .listReceivables({ perPage: 200 })
      .then((res) => {
        if (active) setReceivables(res.data || []);
      })
      .catch(() => {
        // Silent fallback: reminder is informational only.
      });
    return () => {
      active = false;
    };
  }, [canViewFinance]);

  const rows = React.useMemo<TopReminderRow[]>(() => {
    if (!canViewSales && !canViewFinance) return [];
    const todayIso = getTodayJakartaIso();
    const threshold = addDaysIso(todayIso, TOP_REMINDER_LEAD_DAYS);
    const out: TopReminderRow[] = [];
    const seenSalesInvoiceIds = new Set<string>();

    if (canViewSales) {
      for (const inv of invoices) {
        seenSalesInvoiceIds.add(inv.id);
        const dueDate = normalizeDateIso(inv.dueDate);
        if (!dueDate || dueDate > threshold) continue;
        const status = (inv.status || "").trim().toLowerCase();
        if (EXCLUDED_STATUSES.has(status)) continue;
        const outstanding = Number(inv.outstanding ?? (inv.totalAmount - (inv.creditedAmount || 0) - inv.paidAmount));
        if (!Number.isFinite(outstanding) || outstanding <= 0.01) continue;
        const daysLeft = diffDaysIso(todayIso, dueDate);
        out.push({
          key: `sales-${inv.id}`,
          invoiceNo: inv.invoiceNumber || "-",
          customerName: inv.customerName || "-",
          paymentTerm: inv.paymentTerm?.trim() || undefined,
          dueDate,
          daysLeft,
          overdue: dueDate < todayIso,
        });
      }
    }

    if (canViewFinance) {
      for (const rec of receivables) {
        if (rec.sourceDoc?.startsWith("sales-invoice:")) {
          const sourceId = rec.sourceDoc.slice("sales-invoice:".length);
          if (seenSalesInvoiceIds.has(sourceId)) continue;
        }
        const dueDate = normalizeDateIso(rec.dueDate);
        if (!dueDate || dueDate > threshold) continue;
        const status = (rec.status || "").trim().toLowerCase();
        if (EXCLUDED_STATUSES.has(status)) continue;
        const outstanding = Number(rec.outstanding ?? (rec.totalInvoice - rec.paidAmount));
        if (!Number.isFinite(outstanding) || outstanding <= 0.01) continue;
        const daysLeft = diffDaysIso(todayIso, dueDate);
        out.push({
          key: `ar-${rec.id}`,
          invoiceNo: rec.invoiceNo || "-",
          customerName: rec.customerName || "-",
          paymentTerm: rec.paymentTerms?.trim() || undefined,
          dueDate,
          daysLeft,
          overdue: dueDate < todayIso,
        });
      }
    }

    return out.sort(
      (a, b) => a.dueDate.localeCompare(b.dueDate) || a.invoiceNo.localeCompare(b.invoiceNo)
    );
  }, [canViewSales, canViewFinance, invoices, receivables]);

  if ((!canViewSales && !canViewFinance) || dismissed || rows.length === 0) {
    return null;
  }

  const overdueCount = rows.filter((r) => r.overdue).length;
  const dueSoonCount = rows.length - overdueCount;
  const hasOverdue = overdueCount > 0;
  const visibleRows = expanded ? rows : rows.slice(0, DEFAULT_VISIBLE);

  return (
    <div
      role="alert"
      className={cn(
        "rounded-xl border p-4 shadow-xs print:hidden",
        hasOverdue
          ? "border-rose-200 bg-rose-50/70 text-rose-950"
          : "border-amber-200 bg-amber-50/70 text-amber-950",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={cn(
              "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
              hasOverdue
                ? "border-rose-200 bg-white text-rose-600"
                : "border-amber-200 bg-white text-amber-600"
            )}
          >
            {hasOverdue ? (
              <AlertTriangle className="h-4 w-4" />
            ) : (
              <Clock className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold leading-snug">
                Pengingat Jatuh Tempo Piutang (TOP)
              </h3>
              {overdueCount > 0 && (
                <span className="inline-flex items-center rounded-full border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                  {overdueCount} lewat jatuh tempo
                </span>
              )}
              {dueSoonCount > 0 && (
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  {dueSoonCount} segera jatuh tempo
                </span>
              )}
            </div>
            <p className="text-xs text-foreground/75">
              Informasi pengingat tagihan piutang yang sudah lewat atau akan jatuh tempo dalam 7 hari ke depan (tidak memblokir transaksi).
            </p>
          </div>
        </div>
        {dismissible && (
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Tutup pengingat jatuh tempo piutang"
            className="rounded-md p-1 text-muted-foreground hover:bg-white/80 hover:text-foreground cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <ul className="mt-3 divide-y divide-black/5 rounded-lg border border-black/10 bg-white/90">
        {visibleRows.map((row) => (
          <li
            key={row.key}
            className="flex flex-col gap-1.5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0 text-xs">
              <span className="font-semibold text-foreground">{row.invoiceNo}</span>
              <span className="text-muted-foreground truncate">{row.customerName}</span>
              {row.paymentTerm && (
                <span className="inline-flex shrink-0 items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                  TOP: {row.paymentTerm}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0 text-xs">
              <span className="text-muted-foreground tabular-nums">
                Jatuh tempo {formatCertDate(row.dueDate)}
              </span>
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums whitespace-nowrap",
                  row.overdue
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                )}
              >
                {formatDueDaysLeft(row.daysLeft)}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {canViewSales && (
            <Link
              href="/sales/invoices"
              className="inline-flex items-center gap-1 font-semibold text-foreground hover:underline"
            >
              Kelola Invoice Penjualan <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
          {canViewFinance && (
            <Link
              href="/finance/receivables"
              className="inline-flex items-center gap-1 font-semibold text-foreground hover:underline"
            >
              Kelola Piutang (AR) <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {rows.length > DEFAULT_VISIBLE && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 font-semibold text-foreground hover:underline cursor-pointer"
          >
            {expanded ? (
              <>
                Tampilkan lebih sedikit <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Lihat semua ({rows.length}) <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
