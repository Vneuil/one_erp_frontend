"use client";

import * as React from "react";
import { FileSpreadsheet, Download, PieChart, TrendingUp, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { financeApi, FinancialInsight, ProfitLossReport, BalanceSheetReport, CashFlowReport, TrialBalanceReport, JournalEntryItem } from "@/lib/api/finance";
import {
  exportBalanceSheetToExcel,
  exportCashFlowToExcel,
  exportFinancialPackageToExcel,
  exportJournalEntriesToExcel,
  exportProfitLossToExcel,
  exportTrialBalanceToExcel,
} from "@/lib/utils/export-finance-excel";
import { todayStamp } from "@/lib/utils/excel-helpers";
import { useAlert } from "@/components/shared/global-modal";

type ReportKey = "pnl" | "balanceSheet" | "cashFlow" | "trialBalance" | "memorialJournals";

export default function FinancialReportsPage() {
  const alert = useAlert();
  const [pnl, setPnl] = React.useState<ProfitLossReport | null>(null);
  const [balanceSheet, setBalanceSheet] = React.useState<BalanceSheetReport | null>(null);
  const [cashFlow, setCashFlow] = React.useState<CashFlowReport | null>(null);
  const [trialBalance, setTrialBalance] = React.useState<TrialBalanceReport | null>(null);
  const [memorialJournals, setMemorialJournals] = React.useState<JournalEntryItem[] | null>(null);

  const [insights, setInsights] = React.useState<FinancialInsight[] | null>(null);
  const [insightsError, setInsightsError] = React.useState<string | null>(null);
  const [pnlFrom, setPnlFrom] = React.useState("");
  const [pnlTo, setPnlTo] = React.useState("");

  const loadPnl = React.useCallback((f?: string, t?: string) => {
    financeApi
      .profitAndLoss(f || undefined, t || undefined)
      .then((res) => setPnl(res.data))
      .catch((err) => console.warn("P&L unavailable", err));
  }, []);

  React.useEffect(() => {
    financeApi
      .insights()
      .then((res) => setInsights(res.data))
      .catch((err) => setInsightsError(err instanceof Error ? err.message : "Gagal memuat insight."));
    loadPnl();
    financeApi.balanceSheet().then((res) => setBalanceSheet(res.data)).catch((err) => console.warn("Balance sheet unavailable", err));
    financeApi.cashFlow().then((res) => setCashFlow(res.data)).catch((err) => console.warn("Cash flow unavailable", err));
    financeApi.trialBalance().then((res) => setTrialBalance(res.data)).catch((err) => console.warn("Trial balance unavailable", err));
    financeApi.memorialJournals().then((res) => setMemorialJournals(res.data)).catch((err) => console.warn("Memorial journals unavailable", err));
  }, [loadPnl]);

  const handleExportExcel = async (key: ReportKey) => {
    if (key === "pnl" && pnl) {
      await exportProfitLossToExcel(pnl);
    } else if (key === "balanceSheet" && balanceSheet) {
      await exportBalanceSheetToExcel(balanceSheet);
    } else if (key === "cashFlow" && cashFlow) {
      await exportCashFlowToExcel(cashFlow);
    } else if (key === "trialBalance" && trialBalance) {
      await exportTrialBalanceToExcel(trialBalance);
    } else if (key === "memorialJournals" && memorialJournals) {
      await exportJournalEntriesToExcel(memorialJournals, {
        title: "LAPORAN JURNAL MEMORIAL / PENYESUAIAN (JM)",
        subtitle: `Jumlah Jurnal Memorial: ${memorialJournals.length}`,
        filename: `Jurnal-Memorial-${todayStamp()}.xlsx`,
      });
    } else {
      await alert("No posted journal entries yet to export.");
    }
  };

  const hasAnyReport = !!(pnl || balanceSheet || cashFlow || trialBalance || (memorialJournals && memorialJournals.length > 0));

  const financialReports: { key: ReportKey; title: string; description: string; frequency: string; icon: typeof TrendingUp; summary: React.ReactNode }[] = [
    {
      key: "pnl",
      title: "Income Statement (Profit & Loss)",
      description: "Revenue, Cost of Goods Sold (COGS), Gross Profit, Operating Expenses, and Net Margin.",
      frequency: "Monthly / Quarterly / Annual",
      icon: TrendingUp,
      summary: pnl ? (
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-muted-foreground font-normal">Gross Profit:</span>
            <span><MoneyDisplay amount={pnl.grossProfit} highlight /> <span className="text-[11px] text-muted-foreground">({(pnl.grossMarginPct ?? (pnl.revenue ? (pnl.grossProfit / pnl.revenue) * 100 : 0)).toFixed(2)}%)</span></span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground font-normal">Net Profit:</span>
            <span><MoneyDisplay amount={pnl.netProfit} highlight /> <span className="text-[11px] text-muted-foreground">({(pnl.netMarginPct ?? (pnl.revenue ? (pnl.netProfit / pnl.revenue) * 100 : 0)).toFixed(2)}%)</span></span>
          </div>
        </div>
      ) : (
        "No posted journal entries yet"
      ),
    },
    {
      key: "balanceSheet",
      title: "Balance Sheet (Neraca Keuangan)",
      description: "Current & Non-Current Assets, Short & Long Term Liabilities, and Shareholders Equity.",
      frequency: "As of Specified Date",
      icon: DollarSign,
      summary: balanceSheet ? (
        <span>
          Total Assets: <MoneyDisplay amount={balanceSheet.assets} highlight />
        </span>
      ) : (
        "No posted journal entries yet"
      ),
    },
    {
      key: "cashFlow",
      title: "Cash Flow Statement (Arus Kas)",
      description: "Operational cash flow, capital investment outflows, and financing cash movements.",
      frequency: "Monthly / YTD",
      icon: PieChart,
      summary: cashFlow ? (
        <span>
          Net Cash Flow: <MoneyDisplay amount={cashFlow.netCashFlow} highlight />
        </span>
      ) : (
        "No posted journal entries yet"
      ),
    },
    {
      key: "trialBalance",
      title: "General Trial Balance (Neraca Saldo)",
      description: "Full debit & credit verification across all Chart of Account ledger nodes.",
      frequency: "Monthly Closing",
      icon: FileSpreadsheet,
      summary: trialBalance ? (
        <span>
          Total Debit: <MoneyDisplay amount={trialBalance.totalDebit} highlight /> / Total Credit:{" "}
          <MoneyDisplay amount={trialBalance.totalCredit} highlight />
        </span>
      ) : (
        "No posted journal entries yet"
      ),
    },
    {
      key: "memorialJournals",
      title: "Memorial Journals Report",
      description: "Laporan khusus jurnal manual (adjustment/memorial) tanpa jurnal otomatis.",
      frequency: "As Needed",
      icon: FileSpreadsheet,
      summary: memorialJournals ? (
        <span>{memorialJournals.length} memorial entries found</span>
      ) : (
        "No memorial journals yet"
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Statements & Reports"
        description="Generate GAAP/IFRS standard financial statements and statutory accounting reports."
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          disabled={!hasAnyReport}
          onClick={() =>
            exportFinancialPackageToExcel({
              pnl,
              balanceSheet,
              cashFlow,
              trialBalance,
              memorialJournals,
            })
          }
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Export Semua (.xlsx)
        </Button>
      </PageHeader>

      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base font-bold">Insight & Audit Otomatis</CardTitle>
          <CardDescription>Pemeriksaan aturan atas jurnal 90 hari terakhir dan piutang terbuka: jurnal tidak seimbang, dobel, bertanggal mundur, nominal janggal, dan piutang macet.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {insightsError && <p role="alert" className="text-xs text-rose-700">{insightsError}</p>}
          {insights === null && !insightsError && <p className="text-xs text-muted-foreground">Memeriksa…</p>}
          {insights && insights.length === 0 && <p className="text-xs text-emerald-700">Tidak ada temuan. Semua pemeriksaan otomatis lolos.</p>}
          {insights?.map((i) => (
            <div key={i.rule} className={`rounded-lg border p-3 text-xs ${i.severity === "critical" ? "border-rose-300 bg-rose-50" : i.severity === "warning" ? "border-amber-300 bg-amber-50" : "border-border bg-slate-50"}`}>
              <div className="font-bold">{i.severity === "critical" ? "⛔ " : i.severity === "warning" ? "⚠️ " : "ℹ️ "}{i.title}</div>
              <p>{i.detail}</p>
              {i.refs && i.refs.length > 0 && <p className="mt-1 font-mono text-[10px] text-muted-foreground">{i.refs.join(" · ")}</p>}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* S3-02: Laporan Laba Rugi (P&L) dengan kolom Persentase (%) selaras Excel */}
      <Card className="border-border">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-bold">Laporan Laba Rugi (Profit &amp; Loss)</CardTitle>
            <CardDescription>Tampilan nominal IDR beserta persentase (%) terhadap Total Pendapatan — selaras dengan export Excel.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input type="date" value={pnlFrom} onChange={(e) => setPnlFrom(e.target.value)} className="h-8 w-36 text-xs" />
            <Input type="date" value={pnlTo} onChange={(e) => setPnlTo(e.target.value)} className="h-8 w-36 text-xs" />
            <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => loadPnl(pnlFrom, pnlTo)}>Terapkan</Button>
            <Button variant="gradient" size="sm" className="h-8 gap-1.5 text-xs" disabled={!pnl} onClick={() => pnl && exportProfitLossToExcel(pnl)}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {!pnl ? (
            <div className="px-4 py-6 text-center text-xs text-muted-foreground">Belum ada data jurnal untuk ditampilkan.</div>
          ) : (() => {
            const pct = (v: number) => (pnl.revenue !== 0 ? (v / pnl.revenue) * 100 : 0);
            const fmtPct = (v: number) => `${v.toFixed(2)}%`;
            return (
              <table className="w-full text-xs">
                <thead className="border-y bg-slate-50 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-semibold">Pos / Akun</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Nominal (IDR)</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Persentase (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  <tr className="bg-slate-50/60 font-semibold">
                    <td className="px-4 py-2">Pendapatan Usaha (Revenue)</td>
                    <td className="px-4 py-2 text-right tabular-nums"><MoneyDisplay amount={pnl.revenue} /></td>
                    <td className="px-4 py-2 text-right tabular-nums">{pnl.revenue !== 0 ? "100.00%" : "0.00%"}</td>
                  </tr>
                  {(pnl.revenueLines || []).map((ln) => (
                    <tr key={ln.accountId}>
                      <td className="px-4 py-1.5 pl-8 text-muted-foreground"><span className="font-mono mr-2">{ln.accountCode}</span>{ln.accountName}</td>
                      <td className="px-4 py-1.5 text-right tabular-nums"><MoneyDisplay amount={ln.amount} /></td>
                      <td className="px-4 py-1.5 text-right tabular-nums text-muted-foreground">{fmtPct(ln.percentage)}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50/60 font-semibold">
                    <td className="px-4 py-2">Harga Pokok Penjualan (COGS)</td>
                    <td className="px-4 py-2 text-right tabular-nums"><MoneyDisplay amount={pnl.costOfGoodsSold} /></td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmtPct(pnl.cogsPct ?? pct(pnl.costOfGoodsSold))}</td>
                  </tr>
                  {(pnl.cogsLines || []).map((ln) => (
                    <tr key={ln.accountId}>
                      <td className="px-4 py-1.5 pl-8 text-muted-foreground"><span className="font-mono mr-2">{ln.accountCode}</span>{ln.accountName}</td>
                      <td className="px-4 py-1.5 text-right tabular-nums"><MoneyDisplay amount={ln.amount} /></td>
                      <td className="px-4 py-1.5 text-right tabular-nums text-muted-foreground">{fmtPct(ln.percentage)}</td>
                    </tr>
                  ))}
                  <tr className="bg-blue-50/50 font-bold">
                    <td className="px-4 py-2">Laba Kotor (Gross Profit)</td>
                    <td className="px-4 py-2 text-right tabular-nums"><MoneyDisplay amount={pnl.grossProfit} highlight /></td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmtPct(pnl.grossMarginPct ?? pct(pnl.grossProfit))}</td>
                  </tr>
                  <tr className="bg-slate-50/60 font-semibold">
                    <td className="px-4 py-2">Beban Operasional (Operating Expense)</td>
                    <td className="px-4 py-2 text-right tabular-nums"><MoneyDisplay amount={pnl.operatingExpense} /></td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmtPct(pnl.operatingExpensePct ?? pct(pnl.operatingExpense))}</td>
                  </tr>
                  {(pnl.expenseLines || []).map((ln) => (
                    <tr key={ln.accountId}>
                      <td className="px-4 py-1.5 pl-8 text-muted-foreground"><span className="font-mono mr-2">{ln.accountCode}</span>{ln.accountName}</td>
                      <td className="px-4 py-1.5 text-right tabular-nums"><MoneyDisplay amount={ln.amount} /></td>
                      <td className="px-4 py-1.5 text-right tabular-nums text-muted-foreground">{fmtPct(ln.percentage)}</td>
                    </tr>
                  ))}
                  <tr className="bg-emerald-50/70 font-bold text-sm">
                    <td className="px-4 py-2.5">Laba Bersih (Net Profit)</td>
                    <td className="px-4 py-2.5 text-right tabular-nums"><MoneyDisplay amount={pnl.netProfit} highlight /></td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{fmtPct(pnl.netMarginPct ?? pct(pnl.netProfit))}</td>
                  </tr>
                </tbody>
              </table>
            );
          })()}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {financialReports.map((rpt, idx) => {
          const Icon = rpt.icon;
          return (
            <Card key={idx} className="hover:border-brand-primary/40 transition-all flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-brand-tint text-brand-primary flex items-center justify-center shrink-0">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold">{rpt.title}</CardTitle>
                    <CardDescription>{rpt.frequency}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground">{rpt.description}</p>
                <div className="text-xs font-semibold text-foreground">{rpt.summary}</div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-border">
                  <Button variant="outline" size="sm" className="h-9 sm:h-8 gap-1.5 text-xs flex-1 sm:flex-initial" onClick={() => window.print()}>
                    <Download className="h-3.5 w-3.5" /> PDF
                  </Button>
                  <Button
                    variant="gradient"
                    size="sm"
                    className="h-9 sm:h-8 gap-1.5 text-xs font-semibold flex-1 sm:flex-initial"
                    onClick={() => handleExportExcel(rpt.key)}
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" /> Generate Excel
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
