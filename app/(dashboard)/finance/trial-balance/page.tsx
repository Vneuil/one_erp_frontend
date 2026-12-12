"use client";

import * as React from "react";
import Link from "next/link";
import { Download, FileSpreadsheet, Scale, CheckCircle2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { financeApi, TrialBalanceReport } from "@/lib/api/finance";
import { downloadCsv } from "@/lib/utils/csv";
import { exportTrialBalanceToExcel } from "@/lib/utils/export-finance-excel";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const monthStart = () => today().slice(0, 8) + "01";
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export default function TrialBalancePage() {
  const [from, setFrom] = React.useState(monthStart());
  const [to, setTo] = React.useState(today());
  const [includeZero, setIncludeZero] = React.useState(false);
  const [report, setReport] = React.useState<TrialBalanceReport | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    financeApi
      .trialBalance({ from, to, includeZero })
      .then((res) => {
        if (!alive) return;
        setReport(res.data);
        setError(null);
      })
      .catch((e) => {
        if (alive) setError(errText(e, "Gagal memuat Neraca Saldo."));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [from, to, includeZero]);

  const exportCsv = () => {
    if (!report) return;
    downloadCsv(
      `neraca-saldo-${from}-${to}.csv`,
      [
        "Kode Akun",
        "Nama Akun",
        "Tipe",
        "Saldo Awal Debit",
        "Saldo Awal Kredit",
        "Mutasi Debit",
        "Mutasi Kredit",
        "Saldo Akhir Debit",
        "Saldo Akhir Kredit",
      ],
      report.lines.map((l) => [
        l.accountCode,
        l.accountName,
        l.accountType || "",
        l.openingDebit || 0,
        l.openingCredit || 0,
        l.mutationDebit || 0,
        l.mutationCredit || 0,
        l.closingDebit ?? l.debit ?? 0,
        l.closingCredit ?? l.credit ?? 0,
      ])
    );
  };

  const th = "px-3 py-2 text-[11px] font-bold text-muted-foreground";
  const thr = `${th} text-right`;
  const td = "px-3 py-2 text-xs";
  const tdr = `${td} text-right tabular-nums`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Neraca Saldo (Trial Balance 6 Kolom)"
        description="Rekap otomatis seluruh akun Buku Besar: Saldo Awal, Mutasi Periode, dan Saldo Akhir (Debit & Kredit)."
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          disabled={!report}
          onClick={() => report && exportTrialBalanceToExcel(report, { from, to })}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel (.xlsx)
        </Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" disabled={!report} onClick={exportCsv}>
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
        <Button variant="outline" size="sm" className="h-9 text-xs" onClick={() => window.print()}>
          Cetak
        </Button>
      </PageHeader>

      <Card className="print:hidden">
        <CardContent className="flex flex-wrap items-end gap-4 p-4">
          <label className="space-y-1 text-xs font-semibold">
            Dari Tanggal
            <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            Sampai Tanggal
            <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </label>
          <label className="flex items-center gap-2 pb-2 text-xs font-medium">
            <input type="checkbox" checked={includeZero} onChange={(e) => setIncludeZero(e.target.checked)} />
            Tampilkan Akun Saldo Nol
          </label>
          {report && (
            <div className="ml-auto pb-1.5">
              {report.isBalanced !== false ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Balance (Debit = Kredit)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 border border-rose-200">
                  <AlertTriangle className="h-3.5 w-3.5" /> Tidak Seimbang
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      <Card>
        <CardContent className="p-0 erp-table-scroll">
          <table className="erp-table">
            <thead className="border-b bg-slate-50">
              <tr>
                <th className={`${th} erp-col-sticky`} rowSpan={2}>Kode</th>
                <th className={th} rowSpan={2}>Nama Akun</th>
                <th className={`${th} text-center border-l`} colSpan={2}>Saldo Awal</th>
                <th className={`${th} text-center border-l`} colSpan={2}>Mutasi Periode</th>
                <th className={`${th} text-center border-l`} colSpan={2}>Saldo Akhir</th>
              </tr>
              <tr className="border-t">
                <th className={`${thr} border-l`}>Debit</th>
                <th className={thr}>Kredit</th>
                <th className={`${thr} border-l`}>Debit</th>
                <th className={thr}>Kredit</th>
                <th className={`${thr} border-l`}>Debit</th>
                <th className={thr}>Kredit</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-muted-foreground">
                    Menghitung Neraca Saldo...
                  </td>
                </tr>
              ) : !report || report.lines.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-muted-foreground">
                    <Scale className="mx-auto mb-2 h-6 w-6 text-muted-foreground/60" />
                    Belum ada saldo Buku Besar pada periode ini.
                  </td>
                </tr>
              ) : (
                report.lines.map((l) => (
                  <tr key={l.accountId} className="hover:bg-slate-50/70">
                    <td className={`${td} erp-col-sticky font-mono font-bold text-brand-primary`}>
                      <Link
                        href={`/finance/general-ledger?accountId=${l.accountId}&from=${from}&to=${to}`}
                        className="hover:underline"
                      >
                        {l.accountCode}
                      </Link>
                    </td>
                    <td className={td}>
                      <Link
                        href={`/finance/general-ledger?accountId=${l.accountId}&from=${from}&to=${to}`}
                        className="hover:underline font-medium"
                      >
                        {l.accountName}
                      </Link>
                    </td>
                    <td className={`${tdr} border-l`}>{(l.openingDebit || 0) > 0 ? <MoneyDisplay amount={l.openingDebit || 0} /> : "-"}</td>
                    <td className={tdr}>{(l.openingCredit || 0) > 0 ? <MoneyDisplay amount={l.openingCredit || 0} /> : "-"}</td>
                    <td className={`${tdr} border-l`}>{(l.mutationDebit || 0) > 0 ? <MoneyDisplay amount={l.mutationDebit || 0} /> : "-"}</td>
                    <td className={tdr}>{(l.mutationCredit || 0) > 0 ? <MoneyDisplay amount={l.mutationCredit || 0} /> : "-"}</td>
                    <td className={`${tdr} border-l`}>{(l.closingDebit ?? l.debit) > 0 ? <MoneyDisplay amount={l.closingDebit ?? l.debit} /> : "-"}</td>
                    <td className={tdr}>{(l.closingCredit ?? l.credit) > 0 ? <MoneyDisplay amount={l.closingCredit ?? l.credit} /> : "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
            {report && report.lines.length > 0 && (
              <tfoot className="border-t-2 bg-slate-50 font-bold">
                <tr>
                  <td className={td} colSpan={2}>TOTAL NERACA SALDO</td>
                  <td className={`${tdr} border-l`}><MoneyDisplay amount={report.totalOpeningDebit || 0} /></td>
                  <td className={tdr}><MoneyDisplay amount={report.totalOpeningCredit || 0} /></td>
                  <td className={`${tdr} border-l`}><MoneyDisplay amount={report.totalMutationDebit || 0} /></td>
                  <td className={tdr}><MoneyDisplay amount={report.totalMutationCredit || 0} /></td>
                  <td className={`${tdr} border-l`}><MoneyDisplay amount={report.totalClosingDebit ?? report.totalDebit} highlight /></td>
                  <td className={tdr}><MoneyDisplay amount={report.totalClosingCredit ?? report.totalCredit} highlight /></td>
                </tr>
              </tfoot>
            )}
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
