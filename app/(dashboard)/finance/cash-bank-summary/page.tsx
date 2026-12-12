"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BarChart3, Download, ArrowDownLeft, ArrowUpRight, Wallet, X, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import {
  bankingApi,
  AccountSummaryDetail,
  BankSummaryDetail,
  OverviewSummaryReport,
} from "@/lib/api/banking";
import { downloadCsv } from "@/lib/utils/csv";
import { exportAccountMutationsToExcel, exportCashBankSummaryToExcel } from "@/lib/utils/export-finance-excel";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const monthStart = () => today().slice(0, 8) + "01";
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function CashBankSummaryInner() {
  const searchParams = useSearchParams();
  const initialGroup = (searchParams.get("groupBy") as "account" | "bank" | "type") || "account";
  const initialAcctId = searchParams.get("accountId") || "";
  const initialBankId = searchParams.get("bankId") || "";

  const [groupBy, setGroupBy] = React.useState<"account" | "bank" | "type">(
    ["account", "bank", "type"].includes(initialGroup) ? initialGroup : "account"
  );
  const [from, setFrom] = React.useState(monthStart());
  const [to, setTo] = React.useState(today());
  const [overview, setOverview] = React.useState<OverviewSummaryReport | null>(null);
  const [acctDetail, setAcctDetail] = React.useState<AccountSummaryDetail | null>(null);
  const [bankDetail, setBankDetail] = React.useState<BankSummaryDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    bankingApi
      .getOverviewSummary({ from, to, groupBy })
      .then((res) => {
        if (!alive) return;
        setOverview(res.data);
        setError(null);
      })
      .catch((e) => alive && setError(errText(e, "Gagal memuat rekap kas & bank.")))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [from, to, groupBy]);

  const openAccountDetail = React.useCallback(
    async (id: string) => {
      setBankDetail(null);
      try {
        const res = await bankingApi.getAccountSummary(id, { from, to });
        setAcctDetail(res.data);
      } catch (e) {
        setError(errText(e, "Gagal memuat detail mutasi rekening."));
      }
    },
    [from, to]
  );

  const openBankDetail = React.useCallback(
    async (id: string) => {
      setAcctDetail(null);
      try {
        const res = await bankingApi.getBankSummary(id, { from, to });
        setBankDetail(res.data);
      } catch (e) {
        setError(errText(e, "Gagal memuat rekap bank."));
      }
    },
    [from, to]
  );

  React.useEffect(() => {
    if (initialAcctId) openAccountDetail(initialAcctId);
    else if (initialBankId) openBankDetail(initialBankId);
  }, [initialAcctId, initialBankId, openAccountDetail, openBankDetail]);

  const exportOverviewCsv = () => {
    if (!overview) return;
    downloadCsv(
      `rekap-kas-bank-${from}-${to}.csv`,
      ["Rekening", "Bank", "Tipe", "Valas", "Saldo Awal", "Pemasukan", "Pengeluaran", "Saldo Akhir", "Saldo Akhir IDR"],
      (overview.byAccount || []).map((a) => [
        a.name,
        a.bankName || "Kas",
        a.type,
        a.currency,
        a.openingFc,
        a.totalInFc,
        a.totalOutFc,
        a.closingFc,
        a.closingIdr,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rekap Pemasukan & Pengeluaran Kas / Bank"
        description="Pantau saldo awal, total pemasukan, total pengeluaran, dan saldo akhir per Rekening, per Bank, dan per Tipe (Kas / Bank / Kartu Kredit) beserta rincian mutasinya."
      >
        <Link href="/finance/cash-bank-accounts">
          <Button variant="outline" size="sm" className="h-9 text-xs">
            Master Rekening
          </Button>
        </Link>
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          disabled={!overview}
          onClick={() => overview && exportCashBankSummaryToExcel(overview)}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel (.xlsx)
        </Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" disabled={!overview} onClick={exportOverviewCsv}>
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-4 p-4">
          <div className="flex gap-1.5">
            {(
              [
                ["account", "Per Rekening"],
                ["bank", "Per Bank"],
                ["type", "Per Tipe (Kas/Bank/KK)"],
              ] as const
            ).map(([k, lbl]) => (
              <Button
                key={k}
                type="button"
                variant={groupBy === k ? "default" : "outline"}
                size="sm"
                className="h-9 text-xs"
                onClick={() => setGroupBy(k)}
              >
                {lbl}
              </Button>
            ))}
          </div>
          <div className="flex gap-3">
            <label className="space-y-1 text-xs font-semibold">
              Dari
              <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="h-9 text-xs" />
            </label>
            <label className="space-y-1 text-xs font-semibold">
              Sampai
              <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="h-9 text-xs" />
            </label>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {overview && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Saldo Awal Total (IDR)</div>
                <div className="mt-1 text-base font-bold">
                  <MoneyDisplay amount={overview.totalOpeningIdr} />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <div className="text-xs text-muted-foreground">Total Pemasukan (IDR)</div>
                  <div className="mt-1 text-base font-bold text-emerald-700">
                    <MoneyDisplay amount={overview.totalInIdr} />
                  </div>
                </div>
                <ArrowDownLeft className="h-6 w-6 text-emerald-600" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <div className="text-xs text-muted-foreground">Total Pengeluaran (IDR)</div>
                  <div className="mt-1 text-base font-bold text-rose-700">
                    <MoneyDisplay amount={overview.totalOutIdr} />
                  </div>
                </div>
                <ArrowUpRight className="h-6 w-6 text-rose-600" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <div className="text-xs text-muted-foreground">Saldo Akhir Total (IDR)</div>
                  <div className="mt-1 text-base font-bold">
                    <MoneyDisplay amount={overview.totalClosingIdr} highlight />
                  </div>
                </div>
                <Wallet className="h-6 w-6 text-brand-primary" />
              </CardContent>
            </Card>
          </div>

          {overview.byCurrency.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {overview.byCurrency.map((c) => (
                <div key={c.currency} className="rounded-lg border bg-white px-3 py-2 text-xs shadow-2xs">
                  <span className="font-mono font-bold text-brand-primary">{c.currency}</span> • Masuk:{" "}
                  <MoneyDisplay amount={c.totalInFc} currency={c.currency} /> • Keluar:{" "}
                  <MoneyDisplay amount={c.totalOutFc} currency={c.currency} /> • Saldo Akhir:{" "}
                  <MoneyDisplay amount={c.closingFc} currency={c.currency} highlight />
                </div>
              ))}
            </div>
          )}

          {groupBy === "account" && (
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b bg-slate-50 text-left text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Rekening / Kas</th>
                      <th className="px-4 py-3 font-semibold">Bank / Tipe</th>
                      <th className="px-4 py-3 font-semibold">Valas</th>
                      <th className="px-4 py-3 font-semibold text-right">Saldo Awal</th>
                      <th className="px-4 py-3 font-semibold text-right">Pemasukan</th>
                      <th className="px-4 py-3 font-semibold text-right">Pengeluaran</th>
                      <th className="px-4 py-3 font-semibold text-right">Saldo Akhir</th>
                      <th className="px-4 py-3 font-semibold text-right">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {loading ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                          Memuat rekap...
                        </td>
                      </tr>
                    ) : (overview.byAccount || []).length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                          <BarChart3 className="mx-auto mb-2 h-6 w-6 text-muted-foreground/60" />
                          Belum ada rekening terdaftar di Master Rekening.
                        </td>
                      </tr>
                    ) : (
                      overview.byAccount.map((a) => (
                        <tr key={a.accountId} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-semibold">{a.name}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {a.voucherPrefix} • GL {a.glAccountCode} ({a.mutationCount} mutasi)
                            </div>
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">{a.bankName || a.type}</td>
                          <td className="px-4 py-3 font-mono font-bold">{a.currency}</td>
                          <td className="px-4 py-3 text-right">
                            <MoneyDisplay amount={a.openingFc} currency={a.currency} />
                          </td>
                          <td className="px-4 py-3 text-right text-emerald-700">
                            <MoneyDisplay amount={a.totalInFc} currency={a.currency} />
                          </td>
                          <td className="px-4 py-3 text-right text-rose-700">
                            <MoneyDisplay amount={a.totalOutFc} currency={a.currency} />
                          </td>
                          <td className="px-4 py-3 text-right font-bold">
                            <MoneyDisplay amount={a.closingFc} currency={a.currency} highlight />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => openAccountDetail(a.accountId)}
                            >
                              Mutasi
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {groupBy === "bank" && (
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b bg-slate-50 text-left text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Bank / Kelompok</th>
                      <th className="px-4 py-3 font-semibold text-right">Jml Rekening</th>
                      <th className="px-4 py-3 font-semibold text-right">Saldo Awal (IDR)</th>
                      <th className="px-4 py-3 font-semibold text-right">Pemasukan (IDR)</th>
                      <th className="px-4 py-3 font-semibold text-right">Pengeluaran (IDR)</th>
                      <th className="px-4 py-3 font-semibold text-right">Saldo Akhir (IDR)</th>
                      <th className="px-4 py-3 font-semibold text-right">Rincian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(overview.byBank || []).map((b, i) => (
                      <tr key={b.bankId || `nobank-${i}`} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold">{b.bankName}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {b.totalsByCurrency.map((c) => `${c.currency}: ${c.closingFc.toLocaleString("id-ID")}`).join(" | ")}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">{b.accountCount}</td>
                        <td className="px-4 py-3 text-right"><MoneyDisplay amount={b.totalOpeningIdr} /></td>
                        <td className="px-4 py-3 text-right text-emerald-700"><MoneyDisplay amount={b.totalInIdr} /></td>
                        <td className="px-4 py-3 text-right text-rose-700"><MoneyDisplay amount={b.totalOutIdr} /></td>
                        <td className="px-4 py-3 text-right font-bold"><MoneyDisplay amount={b.totalClosingIdr} highlight /></td>
                        <td className="px-4 py-3 text-right">
                          {b.bankId && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => openBankDetail(b.bankId!)}
                            >
                              Lihat Rekening
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {groupBy === "type" && (
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b bg-slate-50 text-left text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Tipe Rekening</th>
                      <th className="px-4 py-3 font-semibold text-right">Jumlah</th>
                      <th className="px-4 py-3 font-semibold text-right">Saldo Awal (IDR)</th>
                      <th className="px-4 py-3 font-semibold text-right">Pemasukan (IDR)</th>
                      <th className="px-4 py-3 font-semibold text-right">Pengeluaran (IDR)</th>
                      <th className="px-4 py-3 font-semibold text-right">Saldo Akhir (IDR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(overview.byType || []).map((t) => (
                      <tr key={t.type}>
                        <td className="px-4 py-3 font-semibold uppercase">{t.type.replace("_", " ")}</td>
                        <td className="px-4 py-3 text-right">{t.count}</td>
                        <td className="px-4 py-3 text-right"><MoneyDisplay amount={t.openingIdr} /></td>
                        <td className="px-4 py-3 text-right text-emerald-700"><MoneyDisplay amount={t.totalInIdr} /></td>
                        <td className="px-4 py-3 text-right text-rose-700"><MoneyDisplay amount={t.totalOutIdr} /></td>
                        <td className="px-4 py-3 text-right font-bold"><MoneyDisplay amount={t.closingIdr} highlight /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Bank Drilldown */}
      {bankDetail && (
        <Card className="border-brand-primary/40">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <div>
                <h3 className="text-sm font-bold">
                  Rekap Bank: {bankDetail.bankName} ({bankDetail.bankCode})
                </h3>
                <p className="text-xs text-muted-foreground">
                  Periode {bankDetail.from} s/d {bankDetail.to}
                </p>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setBankDetail(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
              {bankDetail.accounts.map((a) => (
                <div key={a.accountId} className="rounded-lg border p-3 flex justify-between items-center">
                  <div>
                    <div className="font-semibold">{a.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      Masuk: <MoneyDisplay amount={a.totalInFc} currency={a.currency} /> • Keluar:{" "}
                      <MoneyDisplay amount={a.totalOutFc} currency={a.currency} />
                    </div>
                  </div>
                  <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => openAccountDetail(a.accountId)}>
                    Mutasi
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Account Mutations Drilldown */}
      {acctDetail && (
        <Card className="border-brand-primary/40">
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center justify-between border-b pb-2">
              <div>
                <h3 className="text-sm font-bold">
                  Mutasi Rekening: {acctDetail.name} [{acctDetail.currency}]
                </h3>
                <p className="text-xs text-muted-foreground">
                  COA {acctDetail.glAccountCode} • Saldo Awal:{" "}
                  <MoneyDisplay amount={acctDetail.openingFc} currency={acctDetail.currency} /> • Saldo Akhir:{" "}
                  <MoneyDisplay amount={acctDetail.closingFc} currency={acctDetail.currency} highlight />
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                  onClick={() => exportAccountMutationsToExcel(acctDetail)}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Export Mutasi (.xlsx)
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setAcctDetail(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="border-b bg-slate-50 text-left text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Tanggal</th>
                    <th className="px-3 py-2">No. Bukti</th>
                    <th className="px-3 py-2">Pihak</th>
                    <th className="px-3 py-2">Keterangan</th>
                    <th className="px-3 py-2 text-right">Masuk ({acctDetail.currency})</th>
                    <th className="px-3 py-2 text-right">Keluar ({acctDetail.currency})</th>
                    <th className="px-3 py-2 text-right">Saldo ({acctDetail.currency})</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {acctDetail.mutations.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                        Tidak ada mutasi pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    acctDetail.mutations.map((m, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 whitespace-nowrap">{m.date}</td>
                        <td className="px-3 py-2 font-mono font-bold text-brand-primary">{m.entryNumber}</td>
                        <td className="px-3 py-2 text-muted-foreground">{m.partyName || "-"}</td>
                        <td className="px-3 py-2">{m.description || m.memo}</td>
                        <td className="px-3 py-2 text-right text-emerald-700">
                          {m.inflowFc > 0 ? <MoneyDisplay amount={m.inflowFc} currency={acctDetail.currency} /> : "-"}
                        </td>
                        <td className="px-3 py-2 text-right text-rose-700">
                          {m.outflowFc > 0 ? <MoneyDisplay amount={m.outflowFc} currency={acctDetail.currency} /> : "-"}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold">
                          <MoneyDisplay amount={m.balanceFc} currency={acctDetail.currency} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function CashBankSummaryPage() {
  return (
    <React.Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Memuat Rekap Kas & Bank...</div>}>
      <CashBankSummaryInner />
    </React.Suspense>
  );
}
