"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import {
  CurrencyRevisionTable,
  revisionKey,
} from "@/components/finance/currency-revision-table";
import {
  bankingApi,
  CreateBankAccountInput,
  CurrencyChangeImpact,
  CurrencyItemRevisionInput,
  CurrencyRevisionAction,
  CurrencyRevisionCategory,
  CurrencyRevisionValidation,
} from "@/lib/api/banking";

const round2 = (v: number) => Math.round(v * 100) / 100;
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function buildInitialRevisions(
  impact: CurrencyChangeImpact,
  preserve?: Record<string, CurrencyItemRevisionInput>
): Record<string, CurrencyItemRevisionInput> {
  const isTargetIDR = impact.targetCurrency === "IDR";
  const next: Record<string, CurrencyItemRevisionInput> = {};

  for (const item of impact.items) {
    const key = revisionKey(item);
    if (preserve && preserve[key]) {
      next[key] = preserve[key];
      continue;
    }
    const action = item.recommendedAction;
    const rev: CurrencyItemRevisionInput = {
      category: item.category,
      entityId: item.entityId,
      action,
    };
    if (action === "convert") {
      const rate = isTargetIDR ? 1 : item.suggestedRate || 16000;
      rev.exchangeRate = rate;
      rev.amountFc = isTargetIDR ? item.amountIdr : round2(item.amountIdr / rate);
    } else if (action === "reassign") {
      const compat = impact.replacementAccounts.find((a) =>
        item.counterCurrency
          ? a.currency === item.counterCurrency || a.currency === "IDR"
          : a.currency === impact.currentCurrency
      );
      rev.targetBankAccountId = compat?.id || "";
    }
    next[key] = rev;
  }
  return next;
}

function CurrencyRevisionInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const accountId = params?.id || "";
  const targetCurrency = (searchParams.get("to") || "USD").toUpperCase();

  const [impact, setImpact] = React.useState<CurrencyChangeImpact | null>(null);
  const [revisions, setRevisions] = React.useState<Record<string, CurrencyItemRevisionInput>>({});
  const [activeCategory, setActiveCategory] = React.useState<"all" | CurrencyRevisionCategory>("all");
  const [reason, setReason] = React.useState("");
  const [validation, setValidation] = React.useState<CurrencyRevisionValidation | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [validating, setValidating] = React.useState(false);
  const [applying, setApplying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [staleWarning, setStaleWarning] = React.useState(false);
  const [bulkIncompatAccountId, setBulkIncompatAccountId] = React.useState("");
  const [bulkRefAction, setBulkRefAction] = React.useState<CurrencyRevisionAction>("reassign");
  const [bulkRefAccountId, setBulkRefAccountId] = React.useState("");
  const [draftUpdates, setDraftUpdates] = React.useState<Partial<CreateBankAccountInput> | null>(null);

  // Load optional pending master updates from sessionStorage
  React.useEffect(() => {
    if (!accountId || typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(`currency-rev-draft:${accountId}`);
      if (raw) {
        setDraftUpdates(JSON.parse(raw));
      }
    } catch {
      // ignore
    }
  }, [accountId]);

  const loadImpact = React.useCallback(
    async (preserveExisting = false) => {
      if (!accountId || !targetCurrency) return;
      setLoading(true);
      setError(null);
      setStaleWarning(false);
      try {
        const res = await bankingApi.getCurrencyChangeImpact(accountId, targetCurrency);
        const data = res.data;
        setImpact(data);
        setRevisions((prev) => buildInitialRevisions(data, preserveExisting ? prev : undefined));
        const sameAsOld = data.replacementAccounts.find((a) => a.currency === data.currentCurrency);
        if (sameAsOld) {
          setBulkIncompatAccountId((cur) => cur || sameAsOld.id);
          setBulkRefAccountId((cur) => cur || sameAsOld.id);
        }
        setValidation(null);
      } catch (e) {
        setError(errText(e, "Gagal memuat daftar data terdampak."));
      } finally {
        setLoading(false);
      }
    },
    [accountId, targetCurrency]
  );

  React.useEffect(() => {
    loadImpact(false);
  }, [loadImpact]);

  const handleChangeRevision = (key: string, next: CurrencyItemRevisionInput) => {
    setRevisions((prev) => ({ ...prev, [key]: next }));
    setValidation((prev) => {
      if (!prev) return null;
      const copyErrs = { ...prev.itemErrors };
      delete copyErrs[key];
      return { ...prev, itemErrors: copyErrs };
    });
  };

  // Bulk Action 1: Apply suggested exchange rate & recalculate FC for all "convert" rows
  const handleBulkApplySuggestedRate = () => {
    if (!impact) return;
    const isTargetIDR = impact.targetCurrency === "IDR";
    setRevisions((prev) => {
      const next = { ...prev };
      for (const item of impact.items) {
        const key = revisionKey(item);
        const cur = next[key];
        if (cur?.action !== "convert") continue;
        const rate = isTargetIDR ? 1 : item.suggestedRate || 16000;
        next[key] = {
          ...cur,
          exchangeRate: rate,
          amountFc: isTargetIDR ? item.amountIdr : round2(item.amountIdr / rate),
        };
      }
      return next;
    });
  };

  // Bulk Action 2: Reassign all incompatible invoice/DP payments to chosen account
  const handleBulkReassignIncompatible = () => {
    if (!impact || !bulkIncompatAccountId) return;
    setRevisions((prev) => {
      const next = { ...prev };
      for (const item of impact.items) {
        if (!item.compatibleForConvert && item.allowedActions.includes("reassign")) {
          const key = revisionKey(item);
          next[key] = {
            category: item.category,
            entityId: item.entityId,
            action: "reassign",
            targetBankAccountId: bulkIncompatAccountId,
          };
        }
      }
      return next;
    });
  };

  // Bulk Action 3: Set action for all document reference items
  const handleBulkReferences = () => {
    if (!impact) return;
    const refCats: CurrencyRevisionCategory[] = [
      "sales_invoice_ref",
      "trade_invoice_ref",
      "company_default_ref",
    ];
    setRevisions((prev) => {
      const next = { ...prev };
      for (const item of impact.items) {
        if (!refCats.includes(item.category)) continue;
        const key = revisionKey(item);
        next[key] = {
          category: item.category,
          entityId: item.entityId,
          action: bulkRefAction,
          targetBankAccountId: bulkRefAction === "reassign" ? bulkRefAccountId || null : null,
        };
      }
      return next;
    });
  };

  const buildPayload = () => ({
    targetCurrency,
    reason: reason.trim(),
    snapshotHash: impact?.snapshotHash || "",
    accountUpdates: draftUpdates,
    items: (impact?.items || []).map((it) => revisions[revisionKey(it)]).filter(Boolean),
  });

  const handleValidate = async () => {
    if (!impact) return;
    setValidating(true);
    setError(null);
    try {
      const res = await bankingApi.validateCurrencyRevision(accountId, buildPayload());
      setValidation(res.data);
      if (res.data.snapshotStale) {
        setStaleWarning(true);
      }
    } catch (e) {
      setError(errText(e, "Gagal memvalidasi revisi."));
    } finally {
      setValidating(false);
    }
  };

  const handleApply = async () => {
    if (!impact) return;
    if (!reason.trim()) {
      setError("Alasan perubahan mata uang wajib diisi untuk jejak audit.");
      return;
    }
    setApplying(true);
    setError(null);
    try {
      const res = await bankingApi.applyCurrencyRevision(accountId, buildPayload());
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(`currency-rev-draft:${accountId}`);
      }
      router.push(
        `/finance/cash-bank-accounts?currencyRevised=1&count=${res.data.revisedCount}`
      );
    } catch (e) {
      const msg = errText(e, "Gagal menerapkan revisi perubahan mata uang.");
      setError(msg);
      const errWithDetails = e as Error & { details?: CurrencyRevisionValidation; status?: number };
      if (errWithDetails.status === 409 && msg.toLowerCase().includes("berubah")) {
        setStaleWarning(true);
      }
      if (errWithDetails.details && errWithDetails.details.itemErrors) {
        setValidation(errWithDetails.details);
      }
    } finally {
      setApplying(false);
    }
  };

  // Live readiness counter
  const { readyCount, incompatCount, refCount } = React.useMemo(() => {
    if (!impact) return { readyCount: 0, incompatCount: 0, refCount: 0 };
    const isIDR = impact.targetCurrency === "IDR";
    let ready = 0;
    let incompat = 0;
    let refs = 0;
    for (const item of impact.items) {
      if (!item.compatibleForConvert && item.category === "invoice_payment") incompat++;
      if (
        item.category === "sales_invoice_ref" ||
        item.category === "trade_invoice_ref" ||
        item.category === "company_default_ref"
      ) {
        refs++;
      }
      const rev = revisions[revisionKey(item)];
      if (!rev) continue;
      if (rev.action === "convert") {
        const rateOk = isIDR || (rev.exchangeRate || 0) > 0;
        const amtOk = item.category === "statement_line" || item.amountIdr === 0 || (rev.amountFc || 0) > 0;
        if (rateOk && amtOk) ready++;
      } else if (rev.action === "reassign") {
        if (rev.targetBankAccountId) ready++;
      } else {
        ready++;
      }
    }
    return { readyCount: ready, incompatCount: incompat, refCount: refs };
  }, [impact, revisions]);

  const filteredItems = React.useMemo(() => {
    if (!impact) return [];
    if (activeCategory === "all") return impact.items;
    return impact.items.filter((i) => i.category === activeCategory);
  }, [impact, activeCategory]);

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Revisi Perubahan Mata Uang Rekening" description="Memindai seluruh data yang menggunakan rekening..." />
        <Card>
          <CardContent className="py-12 text-center text-xs text-muted-foreground">
            Memuat data terdampak...
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!impact) {
    return (
      <div className="space-y-4">
        <PageHeader title="Revisi Perubahan Mata Uang Rekening" description="">
          <Link href="/finance/cash-bank-accounts">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" /> Kembali
            </Button>
          </Link>
        </PageHeader>
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          {error || "Data dampak perubahan mata uang tidak ditemukan."}
        </div>
      </div>
    );
  }

  const allReady = readyCount === impact.totalCount && impact.canRevise;

  return (
    <div className="space-y-5 pb-28">
      <PageHeader
        title={`Revisi Perubahan Mata Uang: ${impact.accountName}`}
        description={`No. Rekening: ${impact.accountNumber || "-"} • COA: ${impact.glAccountCode || "-"} • Transisi: ${impact.currentCurrency} → ${impact.targetCurrency}`}
      >
        <Link href="/finance/cash-bank-accounts">
          <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Master Rekening
          </Button>
        </Link>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={() => loadImpact(true)}>
          <RefreshCw className="h-3.5 w-3.5" /> Muat Ulang
        </Button>
      </PageHeader>

      {/* Option 2 Blocked Banner */}
      {!impact.canRevise && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
          <div className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="text-sm font-bold">
                Revisi Diblokir — Terdapat {impact.closedPeriodTxCount} Transaksi di Periode Tutup Buku
              </p>
              <p className="mt-1">
                Periode tertutup: <span className="font-mono font-semibold">{impact.closedPeriods.join(", ")}</span>.
                Sesuai kebijakan Opsi 2, silakan kembali ke Master Rekening lalu gunakan tombol{" "}
                <strong>Nonaktifkan & Buat Rekening Baru ({impact.targetCurrency})</strong> agar laporan keuangan historis tetap utuh.
              </p>
              <Link href="/finance/cash-bank-accounts" className="mt-2 inline-block">
                <Button variant="outline" size="sm" className="h-8 border-rose-300 bg-white text-xs text-rose-700">
                  Kembali ke Master Rekening
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}

      {staleWarning && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span>Data transaksi rekening berubah sejak halaman dibuka. Muat ulang untuk sinkronisasi (isian Anda tetap dipertahankan).</span>
          </div>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => loadImpact(true)}>
            Muat Ulang Data
          </Button>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {validation && validation.valid && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>
            Validasi berhasil! Seluruh {impact.totalCount} data siap diterapkan. Estimasi saldo baru:{" "}
            <strong><MoneyDisplay amount={validation.projectedBalanceFc} currency={impact.targetCurrency} /></strong>{" "}
            (≈ <MoneyDisplay amount={validation.projectedBalanceIdr} currency="IDR" />).
          </span>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] text-muted-foreground">Transisi Mata Uang</p>
            <div className="mt-1 flex items-center gap-2 text-base font-bold">
              <span>{impact.currentCurrency}</span>
              <ArrowRightLeft className="h-4 w-4 text-brand-primary" />
              <span className="text-brand-primary">{impact.targetCurrency}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] text-muted-foreground">Progress Revisi</p>
            <p className="mt-1 text-base font-bold">
              <span className={allReady ? "text-emerald-700" : "text-amber-700"}>{readyCount}</span> / {impact.totalCount} data
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] text-muted-foreground">Saldo Saat Ini ({impact.currentCurrency})</p>
            <p className="mt-1 text-base font-bold">
              <MoneyDisplay amount={impact.currentBalanceFc} currency={impact.currentCurrency} />
            </p>
            {impact.currentCurrency !== "IDR" && (
              <p className="text-[10px] text-muted-foreground">
                ≈ <MoneyDisplay amount={impact.currentBalanceIdr} currency="IDR" />
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] text-muted-foreground">Status Perubahan DB</p>
            <p className="mt-1 text-xs font-semibold text-amber-700">
              Menunggu Konfirmasi Akhir
            </p>
            <p className="text-[10px] text-muted-foreground">Atomik dalam 1 transaksi database</p>
          </CardContent>
        </Card>
      </div>

      {/* Bulk Actions Toolbar */}
      {impact.canRevise && impact.totalCount > 0 && (
        <Card>
          <CardContent className="flex flex-wrap items-center gap-3 p-3.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <Wand2 className="h-4 w-4 text-brand-primary" /> Aksi Massal:
            </div>

            <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={handleBulkApplySuggestedRate}>
              Terapkan Kurs Referensi ke Semua Konversi
            </Button>

            {incompatCount > 0 && (
              <div className="flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1">
                <span className="text-[11px] text-amber-800">{incompatCount} tidak kompatibel →</span>
                <SearchSelect
                  value={bulkIncompatAccountId}
                  onChange={(e) => setBulkIncompatAccountId(e.target.value)}
                  className="h-6 rounded border border-input bg-white px-1.5 text-[11px]"
                >
                  <option value="">Pilih rekening...</option>
                  {impact.replacementAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      [{a.currency}] {a.name}
                    </option>
                  ))}
                </SearchSelect>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={handleBulkReassignIncompatible}
                >
                  Pindahkan
                </Button>
              </div>
            )}

            {refCount > 0 && (
              <div className="flex items-center gap-1.5 rounded-md border border-border bg-slate-50 px-2 py-1">
                <span className="text-[11px] text-muted-foreground">{refCount} referensi →</span>
                <select
                  value={bulkRefAction}
                  onChange={(e) => setBulkRefAction(e.target.value as CurrencyRevisionAction)}
                  className="h-6 rounded border border-input bg-white px-1.5 text-[11px]"
                >
                  <option value="reassign">Pindahkan</option>
                  <option value="keep">Biarkan</option>
                  <option value="clear">Kosongkan</option>
                </select>
                {bulkRefAction === "reassign" && (
                  <SearchSelect
                    value={bulkRefAccountId}
                    onChange={(e) => setBulkRefAccountId(e.target.value)}
                    className="h-6 rounded border border-input bg-white px-1.5 text-[11px]"
                  >
                    <option value="">Pilih rekening...</option>
                    {impact.replacementAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        [{a.currency}] {a.name}
                      </option>
                    ))}
                  </SearchSelect>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={handleBulkReferences}
                >
                  Terapkan
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        <Button
          type="button"
          size="sm"
          variant={activeCategory === "all" ? "default" : "outline"}
          className="h-8 text-xs"
          onClick={() => setActiveCategory("all")}
        >
          Semua ({impact.totalCount})
        </Button>
        {impact.summaryByCategory.map((cat) => (
          <Button
            key={cat.category}
            type="button"
            size="sm"
            variant={activeCategory === cat.category ? "default" : "outline"}
            className="h-8 text-xs"
            onClick={() => setActiveCategory(cat.category)}
          >
            {cat.label} ({cat.count})
          </Button>
        ))}
      </div>

      {/* Main Revision Table */}
      <CurrencyRevisionTable
        items={filteredItems}
        targetCurrency={impact.targetCurrency}
        replacementAccounts={impact.replacementAccounts}
        revisions={revisions}
        itemErrors={validation?.itemErrors || {}}
        onChangeRevision={handleChangeRevision}
      />

      {/* Sticky Bottom Commit Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-white/95 px-6 py-3 shadow-lg backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-[260px] flex-1 items-center gap-2">
            <label className="shrink-0 text-xs font-semibold text-foreground">
              Alasan Audit *:
            </label>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={`Contoh: Koreksi mata uang rekening ${impact.currentCurrency} → ${impact.targetCurrency}`}
              className="h-9 max-w-md text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <Link href="/finance/cash-bank-accounts">
              <Button type="button" variant="outline" size="sm" className="h-9 text-xs" disabled={applying}>
                Batal
              </Button>
            </Link>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 text-xs"
              disabled={!impact.canRevise || validating || applying}
              onClick={handleValidate}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {validating ? "Memvalidasi..." : "Validasi Dampak"}
            </Button>
            <Button
              type="button"
              variant="gradient"
              size="sm"
              className="h-9 gap-1.5 text-xs font-semibold"
              disabled={!allReady || !reason.trim() || applying}
              onClick={handleApply}
            >
              {applying ? "Menerapkan..." : `Terapkan Semua Revisi & Ubah ke ${impact.targetCurrency}`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CurrencyRevisionPage() {
  return (
    <React.Suspense fallback={<div className="p-6 text-xs text-muted-foreground">Memuat halaman revisi...</div>}>
      <CurrencyRevisionInner />
    </React.Suspense>
  );
}
