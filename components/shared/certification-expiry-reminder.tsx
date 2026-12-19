"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Clock, ArrowRight, X, ChevronDown, ChevronUp } from "lucide-react";
import { certificationsApi, type CertificationItem } from "@/lib/api/products";
import { supplierCertificatesApi, type SupplierCertificateItem } from "@/lib/api/suppliers";
import {
  computeCertDaysLeft,
  formatCertDate,
  formatDaysLeft,
  getTodayJakartaIso,
  isWithinCertReminderWindow,
} from "@/lib/utils/certificate-status";
import { cn } from "@/lib/utils";

interface CertificationExpiryReminderProps {
  scope?: "all" | "company" | "supplier";
  companyCerts?: CertificationItem[];
  supplierCerts?: SupplierCertificateItem[];
  dismissible?: boolean;
  className?: string;
}

interface ReminderRow {
  key: string;
  kind: "company" | "supplier";
  title: string;
  subtitle: string;
  validUntil: string;
  daysLeft: number;
  expired: boolean;
  href: string;
}

const DEFAULT_VISIBLE = 5;

export function CertificationExpiryReminder({
  scope = "all",
  companyCerts: companyCertsProp,
  supplierCerts: supplierCertsProp,
  dismissible = false,
  className,
}: CertificationExpiryReminderProps) {
  const shouldFetchCompany =
    (scope === "all" || scope === "company") && companyCertsProp === undefined;
  const shouldFetchSupplier =
    (scope === "all" || scope === "supplier") && supplierCertsProp === undefined;

  const [fetchedCompany, setFetchedCompany] = React.useState<CertificationItem[]>([]);
  const [fetchedSupplier, setFetchedSupplier] = React.useState<SupplierCertificateItem[]>([]);
  const [dismissed, setDismissed] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);

  React.useEffect(() => {
    if (!shouldFetchCompany) return;
    let active = true;
    certificationsApi
      .list()
      .then((res) => {
        if (active) setFetchedCompany(res.data || []);
      })
      .catch(() => {
        // Silent fallback when role lacks access
      });
    return () => {
      active = false;
    };
  }, [shouldFetchCompany]);

  React.useEffect(() => {
    if (!shouldFetchSupplier) return;
    let active = true;
    supplierCertificatesApi
      .list()
      .then((res) => {
        if (active) setFetchedSupplier(res.data || []);
      })
      .catch(() => {
        // Silent fallback when role lacks access
      });
    return () => {
      active = false;
    };
  }, [shouldFetchSupplier]);

  const rows = React.useMemo<ReminderRow[]>(() => {
    const todayIso = getTodayJakartaIso();
    const out: ReminderRow[] = [];

    if (scope === "all" || scope === "company") {
      const src = companyCertsProp ?? fetchedCompany;
      for (const c of src) {
        if (c.isActive === false || !c.validUntil) continue;
        if (!isWithinCertReminderWindow(c.validUntil, todayIso)) continue;
        const days = computeCertDaysLeft(c.validUntil, todayIso) ?? c.daysLeft ?? 0;
        out.push({
          key: `company-${c.id}`,
          kind: "company",
          title: c.name,
          subtitle: c.code,
          validUntil: c.validUntil,
          daysLeft: days,
          expired: c.validUntil < todayIso,
          href: "/master-data/certifications",
        });
      }
    }

    if (scope === "all" || scope === "supplier") {
      const src = supplierCertsProp ?? fetchedSupplier;
      for (const c of src) {
        if (c.status !== "active" || !c.validUntil) continue;
        if (!isWithinCertReminderWindow(c.validUntil, todayIso)) continue;
        const days = computeCertDaysLeft(c.validUntil, todayIso) ?? c.daysLeft ?? 0;
        const vendor = c.supplierName ? ` · ${c.supplierName}` : "";
        out.push({
          key: `supplier-${c.id}`,
          kind: "supplier",
          title: c.scheme,
          subtitle: `${c.number}${vendor}`,
          validUntil: c.validUntil,
          daysLeft: days,
          expired: c.validUntil < todayIso,
          href: "/master-data/supplier-certificates",
        });
      }
    }

    return out.sort(
      (a, b) => a.validUntil.localeCompare(b.validUntil) || a.title.localeCompare(b.title)
    );
  }, [scope, companyCertsProp, supplierCertsProp, fetchedCompany, fetchedSupplier]);

  if (dismissed || rows.length === 0) return null;

  const expiredCount = rows.filter((r) => r.expired).length;
  const expiringCount = rows.length - expiredCount;
  const hasCompany = rows.some((r) => r.kind === "company");
  const hasSupplier = rows.some((r) => r.kind === "supplier");
  const hasExpired = expiredCount > 0;

  const visibleRows = expanded ? rows : rows.slice(0, DEFAULT_VISIBLE);

  return (
    <div
      role="alert"
      className={cn(
        "rounded-xl border p-4 shadow-xs print:hidden",
        hasExpired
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
              hasExpired
                ? "border-rose-200 bg-white text-rose-600"
                : "border-amber-200 bg-white text-amber-600"
            )}
          >
            {hasExpired ? (
              <AlertTriangle className="h-4 w-4" />
            ) : (
              <Clock className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold leading-snug">
                Reminder Masa Berlaku Sertifikasi (&le; 1 Bulan)
              </h3>
              {expiredCount > 0 && (
                <span className="inline-flex items-center rounded-full border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                  {expiredCount} kedaluwarsa
                </span>
              )}
              {expiringCount > 0 && (
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  {expiringCount} segera berakhir
                </span>
              )}
            </div>
            <p className="text-xs text-foreground/75">
              Daftar sertifikasi yang sudah berakhir atau akan berakhir dalam 1 bulan ke depan. Segera siapkan perpanjangan.
            </p>
          </div>
        </div>
        {dismissible && (
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Tutup reminder sertifikasi"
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
              <span
                className={cn(
                  "inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide border",
                  row.kind === "company"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-sky-200 bg-sky-50 text-sky-700"
                )}
              >
                {row.kind === "company" ? "Perusahaan" : "Vendor"}
              </span>
              <span className="font-semibold text-foreground">{row.title}</span>
              <span className="text-muted-foreground truncate">{row.subtitle}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0 text-xs">
              <span className="text-muted-foreground tabular-nums">
                s/d {formatCertDate(row.validUntil)}
              </span>
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums whitespace-nowrap",
                  row.expired
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                )}
              >
                {formatDaysLeft(row.daysLeft)}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {hasCompany && scope !== "supplier" && (
            <Link
              href="/master-data/certifications"
              className="inline-flex items-center gap-1 font-semibold text-foreground hover:underline"
            >
              Kelola Sertifikasi <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
          {hasSupplier && scope !== "company" && (
            <Link
              href="/master-data/supplier-certificates"
              className="inline-flex items-center gap-1 font-semibold text-foreground hover:underline"
            >
              Kelola Sertifikat Vendor <ArrowRight className="h-3.5 w-3.5" />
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
