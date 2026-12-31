"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { BookOpen, Download, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { CashBankAccountSelect } from "@/components/finance/cash-bank-account-select";
import { JournalEntryDetailModal } from "@/components/finance/journal-entry-detail-modal";
import { financeApi, AccountItem, GeneralLedgerReport } from "@/lib/api/finance";
import { downloadCsv } from "@/lib/utils/csv";
import { exportGeneralLedgerToExcel } from "@/lib/utils/export-finance-excel";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const monthStart = () => today().slice(0, 8) + "01";
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function GeneralLedgerInner() {
  const searchParams = useSearchParams();
  const [accounts, setAccounts] = React.useState<AccountItem[]>([]);
  const [accountId, setAccountId] = React.useState(searchParams.get("accountId") || "");
  const [cashBankAccountId, setCashBankAccountId] = React.useState(searchParams.get("cashBankAccountId") || "");
  const [partyType, setPartyType] = React.useState(searchParams.get("partyType") || "");
  const [from, setFrom] = React.useState(searchParams.get("from") || monthStart());
  const [to, setTo] = React.useState(searchParams.get("to") || today());
  const [accountsError, setAccountsError] = React.useState<string | null>(null);
  const [selectedEntryId, setSelectedEntryId] = React.useState<string | null>(null);

  const key = `${accountId}|${cashBankAccountId}|${partyType}|${from}|${to}`;
  const [result, setResult] = React.useState<{ key: string; data: GeneralLedgerReport | null; error: string | null } | null>(null);

  React.useEffect(() => {
    financeApi
      .listAccounts({ perPage: 500 })
      .then((r) => setAccounts(r.data || []))
      .catch((e) => setAccountsError(errText(e, "Gagal memuat daftar akun.")));
  }, []);

  React.useEffect(() => {
    let alive = true;
    financeApi
      .generalLedger({
        accountId: accountId || undefined,
        cashBankAccountId: cashBankAccountId || undefined,
        partyType: partyType || undefined,
        from,
        to,
      })
      .then((res) => alive && setResult({ key, data: res.data, error: null }))
      .catch((e) => alive && setResult({ key, data: null, error: errText(e, "Gagal memuat buku besar.") }));
    return () => {
      alive = false;
    };
  }, [key, accountId, cashBankAccountId, partyType, from, to]);

  const current = result?.key === key ? result : null;
  const loading = current === null;
  const report = current?.data ?? null;
  const error = current?.error ?? accountsError;

  const exportCsv = () => {
    if (!report) return;
    const rows: (string | number)[][] = [];
    report.accounts.forEach((a) => {
      rows.push([a.code, a.name, a.currency || "IDR", "", "Saldo awal", "", 0, 0, a.openingBalance]);
      a.lines.forEach((l) =>
        rows.push([
          a.code,
          a.name,
          l.currency || a.currency || "IDR",
          l.date,
          l.entryNumber,
          l.partyName || l.description || l.memo,
          l.debit,
          l.credit,
          l.balance,
        ])
      );
      rows.push([a.code, a.name, a.currency || "IDR", "", "Saldo akhir", "", a.totalDebit, a.totalCredit, a.closingBalance]);
    });
    downloadCsv(
      `buku-besar-${from}-${to}.csv`,
      ["Kode", "Akun", "Valas", "Tanggal", "No. Jurnal", "Keterangan / Pihak", "Debit (IDR)", "Kredit (IDR)", "Saldo (IDR)"],
      rows
    );
  };

  const th = "text-left text-[11px] font-bold text-muted-foreground px-3 py-2";
  const thr = `${th} text-right`;
  const td = "px-3 py-1.5 text-xs";
  const tdr = `${td} text-right tabular-nums`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Buku Besar (General Ledger)"
        description="Mutasi per akun dari Jurnal Umum yang sudah diposting, lengkap dengan saldo awal, saldo berjalan, filter rekening Kas/Bank, serta dukungan USD + IDR."
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          disabled={!report || report.accounts.length === 0}
          onClick={() => report && exportGeneralLedgerToExcel(report)}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel (.xlsx)
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs"
          disabled={!report || report.accounts.length === 0}
          onClick={exportCsv}
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
        <Button variant="outline" size="sm" className="h-9 text-xs" onClick={() => window.print()}>
          Cetak
        </Button>
      </PageHeader>

      <Card className="print:hidden">
        <CardContent className="erp-card-body grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <label className="space-y-1 text-xs font-semibold sm:col-span-2">
            Akun COA
            <SearchSelect
              value={accountId}
              onChange={(e) => {
                setAccountId(e.target.value);
                if (e.target.value) setCashBankAccountId("");
              }}
              className="h-9 w-full rounded-md border border-input bg-white px-2 text-xs"
            >
              <option value="">Semua akun yang bergerak</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} - {a.name} ({a.currency || "IDR"})
                </option>
              ))}
            </SearchSelect>
          </label>
          <div className="space-y-1 text-xs font-semibold sm:col-span-2">
            <span>Rekening Kas / Bank</span>
            <CashBankAccountSelect
              value={cashBankAccountId}
              onChange={(id) => {
                setCashBankAccountId(id);
                if (id) setAccountId("");
              }}
              placeholder="Semua Rekening"
            />
          </div>
          <label className="space-y-1 text-xs font-semibold">
            Dari
            <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            Sampai
            <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-semibold sm:col-span-2">
            Filter Jenis Pihak
            <select
              value={partyType}
              onChange={(e) => setPartyType(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-white px-2 text-xs"
            >
              <option value="">Semua Pihak</option>
              <option value="customer">Customer</option>
              <option value="supplier">Supplier</option>
              <option value="employee">Karyawan</option>
              <option value="other">Pihak Lain</option>
            </select>
          </label>
        </CardContent>
      </Card>

      {error && (
        <div role="alert" className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error}
        </div>
      )}
      {loading && <div className="py-10 text-center text-xs text-muted-foreground">Memuat buku besar...</div>}
      {!loading && report && report.accounts.length === 0 && (
        <div className="py-10 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
          <BookOpen className="h-6 w-6" />
          Tidak ada mutasi pada periode ini.
        </div>
      )}

      {!loading &&
        report?.accounts.map((a) => {
          const curr = (a.currency || "IDR").toUpperCase();
          const showFC = curr !== "IDR";
          return (
            <Card key={a.accountId}>
              <div className="px-3 py-2 border-b border-border bg-slate-50 flex flex-wrap items-baseline justify-between gap-2 rounded-t-xl">
                <div className="text-sm font-bold">
                  <span className="font-mono text-brand-primary">{a.code}</span> {a.name}
                  {showFC && (
                    <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-800">
                      {curr}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-muted-foreground">{a.type}</div>
              </div>
              <CardContent className="p-0 erp-table-scroll">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th className={`${th} erp-col-sticky`}>Tanggal</th>
                      <th className={th}>No. Jurnal</th>
                      <th className={th}>No. Bukti</th>
                      <th className={th}>Pihak</th>
                      <th className={th}>Keterangan</th>
                      {showFC && (
                        <>
                          <th className={thr}>Debit ({curr})</th>
                          <th className={thr}>Kredit ({curr})</th>
                          <th className={thr}>Saldo ({curr})</th>
                        </>
                      )}
                      <th className={thr}>Debit (IDR)</th>
                      <th className={thr}>Kredit (IDR)</th>
                      <th className={thr}>Saldo (IDR)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-slate-50/70 font-medium">
                      <td className={td} colSpan={5}>
                        Saldo awal sebelum {from}
                      </td>
                      {showFC && (
                        <>
                          <td className={tdr} />
                          <td className={tdr} />
                          <td className={tdr}>
                            <MoneyDisplay amount={a.openingBalanceFc || 0} currency={curr} />
                          </td>
                        </>
                      )}
                      <td className={tdr} />
                      <td className={tdr} />
                      <td className={tdr}>
                        <MoneyDisplay amount={a.openingBalance} />
                      </td>
                    </tr>
                    {a.lines.map((l, i) => (
                      <tr
                        key={i}
                        className={`border-t border-border/60 ${l.journalEntryId ? "cursor-pointer hover:bg-blue-50/60" : ""}`}
                        onClick={() => l.journalEntryId && setSelectedEntryId(l.journalEntryId)}
                        title={l.journalEntryId ? "Klik untuk melihat detail Jurnal Umum" : undefined}
                      >
                        <td className={td}>{l.date}</td>
                        <td className={`${td} font-mono font-bold text-brand-primary underline-offset-2 hover:underline`}>{l.entryNumber}</td>
                        <td className={`${td} font-mono text-muted-foreground`}>{l.voucherNumber || "—"}</td>
                        <td className={`${td} text-muted-foreground`}>{l.partyName || "-"}</td>
                        <td className={td}>{l.description || l.memo}</td>
                        {showFC && (
                          <>
                            <td className={tdr}>
                              {(l.debitFc || 0) > 0 ? <MoneyDisplay amount={l.debitFc || 0} currency={curr} /> : "-"}
                            </td>
                            <td className={tdr}>
                              {(l.creditFc || 0) > 0 ? <MoneyDisplay amount={l.creditFc || 0} currency={curr} /> : "-"}
                            </td>
                            <td className={tdr}>
                              <MoneyDisplay amount={l.balanceFc || 0} currency={curr} />
                            </td>
                          </>
                        )}
                        <td className={tdr}>{l.debit > 0 ? <MoneyDisplay amount={l.debit} /> : "-"}</td>
                        <td className={tdr}>{l.credit > 0 ? <MoneyDisplay amount={l.credit} /> : "-"}</td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.balance} />
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t-2 border-border bg-slate-50 font-semibold">
                      <td className={td} colSpan={5}>
                        Total mutasi & saldo akhir
                      </td>
                      {showFC && (
                        <>
                          <td className={tdr}>
                            <MoneyDisplay amount={a.totalDebitFc || 0} currency={curr} />
                          </td>
                          <td className={tdr}>
                            <MoneyDisplay amount={a.totalCreditFc || 0} currency={curr} />
                          </td>
                          <td className={tdr}>
                            <MoneyDisplay amount={a.closingBalanceFc || 0} currency={curr} highlight />
                          </td>
                        </>
                      )}
                      <td className={tdr}>
                        <MoneyDisplay amount={a.totalDebit} />
                      </td>
                      <td className={tdr}>
                        <MoneyDisplay amount={a.totalCredit} />
                      </td>
                      <td className={tdr}>
                        <MoneyDisplay amount={a.closingBalance} highlight />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </CardContent>
            </Card>
          );
        })}
      <JournalEntryDetailModal
        entryId={selectedEntryId}
        open={!!selectedEntryId}
        onClose={() => setSelectedEntryId(null)}
        onUpdated={() => setResult(null)}
      />
    </div>
  );
}

export default function GeneralLedgerPage() {
  return (
    <React.Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Memuat Buku Besar...</div>}>
      <GeneralLedgerInner />
    </React.Suspense>
  );
}
