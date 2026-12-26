"use client";

import * as React from "react";
import Link from "next/link";
import {
  Landmark,
  TrendingUp,
  TrendingDown,
  Wallet,
  Receipt,
  Scale,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  LockOpen,
  RefreshCw,
  Download,
  Loader2,
  BookOpen,
  FileSpreadsheet,
  ArrowLeftRight,
  Banknote,
  FileText,
  ShieldAlert,
  Info,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import {
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { formatCurrency } from "@/lib/utils";
import { downloadCsv } from "@/lib/utils/csv";
import { fetchAllPages } from "@/lib/api/pagination";
import { bankingApi, OverviewSummaryReport } from "@/lib/api/banking";
import { exportProfitLossToExcel } from "@/lib/utils/export-finance-excel";
import { buildProfitLossRows, formatStatementNumber } from "@/lib/utils/profit-loss-rows";
import { taxApi, VATSummary } from "@/lib/api/tax";
import {
  financeApi,
  AccountItem,
  ProfitLossReport,
  BalanceSheetReport,
  CashFlowReport,
  ExpenseBreakdownReport,
  NonOperatingReport,
  AgingReport,
  ReceivableItem,
  PayableItem,
  AccountingPeriodItem,
  PeriodChecklistReport,
  FinancialInsight,
  OutstandingTempAdvances,
  CashAdvanceOutstandingReportItem,
  CashVoucherItem,
  JournalEntryItem,
} from "@/lib/api/finance";

const getJakartaToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

const getMonthRange = (ym: string) => {
  const [yStr, mStr] = ym.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    from: `${yStr}-${mStr}-01`,
    to: `${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}`,
  };
};

const getPresetRange = (preset: "thisMonth" | "lastMonth" | "thisQuarter" | "thisYear") => {
  const todayStr = getJakartaToday();
  const [yStr, mStr] = todayStr.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (preset === "thisMonth") {
    return { from: `${yStr}-${mStr}-01`, to: todayStr };
  }
  if (preset === "lastMonth") {
    const prevDate = new Date(y, m - 2, 1);
    const py = prevDate.getFullYear();
    const pm = String(prevDate.getMonth() + 1).padStart(2, "0");
    return getMonthRange(`${py}-${pm}`);
  }
  if (preset === "thisQuarter") {
    const qStartMonth = Math.floor((m - 1) / 3) * 3 + 1;
    return { from: `${yStr}-${String(qStartMonth).padStart(2, "0")}-01`, to: todayStr };
  }
  return { from: `${yStr}-01-01`, to: todayStr };
};

const formatCompactIdr = (val: number) => {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(0)}jt`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(0)}rb`;
  return String(val);
};

const safePct = (num: number, den: number) => {
  if (!Number.isFinite(den) || den <= 0) return null;
  return (num / den) * 100;
};

const diffDaysFromToday = (dateStr?: string) => {
  if (!dateStr) return null;
  const clean = dateStr.slice(0, 10);
  const due = new Date(`${clean}T00:00:00+07:00`).getTime();
  const now = new Date(`${getJakartaToday()}T00:00:00+07:00`).getTime();
  if (Number.isNaN(due) || Number.isNaN(now)) return null;
  return Math.round((due - now) / (24 * 60 * 60 * 1000));
};

const formatShortDate = (dateStr?: string) => {
  if (!dateStr) return "-";
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00+07:00` : dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
};

const normalizeBucket = (raw: string): string => {
  const s = (raw || "").toLowerCase().trim();
  if (s.includes("current") || s === "0" || s.includes("belum")) return "Current";
  if (s.includes("1-30") || s.includes("1 - 30") || s.includes("0-30")) return "1-30 hari";
  if (s.includes("31-60") || s.includes("31 - 60")) return "31-60 hari";
  if (s.includes("61-90") || s.includes("61 - 90")) return "61-90 hari";
  if (s.includes("90") || s.includes(">90") || s.includes("91+")) return ">90 hari";
  return raw || "Lainnya";
};

const BUCKET_ORDER = ["Current", "1-30 hari", "31-60 hari", "61-90 hari", ">90 hari"];

const PIE_COLORS = ["#50b747", "#22681c", "#3ea435", "#0ea5e9", "#f59e0b", "#8b5cf6", "#ef4444"];

const TYPE_LABEL: Record<string, string> = {
  cash: "Kas",
  bank: "Bank",
  credit_card: "Kartu Kredit",
};

const QUICK_LINKS = [
  { title: "Kas & Bank", desc: "Voucher masuk & keluar", href: "/finance/cash-bank", icon: Landmark },
  { title: "Transfer Rekening", desc: "Mutasi antar kas/bank", href: "/finance/cash-bank/transfer", icon: ArrowLeftRight },
  { title: "Jurnal Umum", desc: "Input & posting jurnal", href: "/finance/journal-entries", icon: BookOpen },
  { title: "Piutang (AR)", desc: "Pelunasan & tagihan", href: "/finance/receivables", icon: ArrowDownLeft },
  { title: "Hutang (AP)", desc: "Pelunasan & jatuh tempo", href: "/finance/payables", icon: ArrowUpRight },
  { title: "Kas Bon (KBS)", desc: "Pengajuan & settlement", href: "/finance/petty-cash", icon: Banknote },
  { title: "Faktur Pajak", desc: "PPN keluaran & masukan", href: "/finance/tax-invoices", icon: Receipt },
  { title: "Tutup Buku", desc: "Lock period & checklist", href: "/finance/periods", icon: Lock },
  { title: "Neraca & Laporan", desc: "Paket laporan keuangan", href: "/finance/reports", icon: FileSpreadsheet },
];

export default function FinanceDashboardPage() {
  const initialRange = React.useMemo(() => getPresetRange("thisMonth"), []);
  const [from, setFrom] = React.useState(initialRange.from);
  const [to, setTo] = React.useState(initialRange.to);
  const [activePreset, setActivePreset] = React.useState<"thisMonth" | "lastMonth" | "thisQuarter" | "thisYear" | "custom">("thisMonth");
  const [attempt, setAttempt] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [coreFailedCount, setCoreFailedCount] = React.useState(0);

  const [pnlTab, setPnlTab] = React.useState<"summary" | "expense">("summary");
  const [agingListTab, setAgingListTab] = React.useState<"ar" | "ap">("ar");
  const [activityTab, setActivityTab] = React.useState<"voucher" | "journal">("voucher");

  const [overview, setOverview] = React.useState<OverviewSummaryReport | null>(null);
  const [accounts, setAccounts] = React.useState<AccountItem[]>([]);
  const [pnl, setPnl] = React.useState<ProfitLossReport | null>(null);
  const [balanceSheet, setBalanceSheet] = React.useState<BalanceSheetReport | null>(null);
  const [cashFlow, setCashFlow] = React.useState<CashFlowReport | null>(null);
  const [expenseBreakdown, setExpenseBreakdown] = React.useState<ExpenseBreakdownReport | null>(null);
  const [nonOp, setNonOp] = React.useState<NonOperatingReport | null>(null);
  const [arAging, setArAging] = React.useState<AgingReport | null>(null);
  const [apAging, setApAging] = React.useState<AgingReport | null>(null);
  const [receivables, setReceivables] = React.useState<ReceivableItem[]>([]);
  const [payables, setPayables] = React.useState<PayableItem[]>([]);
  const [vatSummary, setVatSummary] = React.useState<VATSummary | null>(null);
  const [periods, setPeriods] = React.useState<AccountingPeriodItem[]>([]);
  const [checklist, setChecklist] = React.useState<PeriodChecklistReport | null>(null);
  const [insights, setInsights] = React.useState<FinancialInsight[]>([]);
  const [tempAdvances, setTempAdvances] = React.useState<OutstandingTempAdvances | null>(null);
  const [cashAdvancesOut, setCashAdvancesOut] = React.useState<CashAdvanceOutstandingReportItem[]>([]);
  const [vouchers, setVouchers] = React.useState<CashVoucherItem[]>([]);
  const [journals, setJournals] = React.useState<JournalEntryItem[]>([]);

  const activePeriodStr = to.slice(0, 7);
  const activeYearNum = Number(to.slice(0, 4)) || new Date().getFullYear();

  React.useEffect(() => {
    let alive = true;
    const load = async () => {
      setLoading(true);
      setCoreFailedCount(0);

      const [
        overviewRes,
        pnlRes,
        bsRes,
        cfRes,
        expRes,
        nonOpRes,
        arAgingRes,
        apAgingRes,
        recvRes,
        payRes,
        vatRes,
        periodsRes,
        checklistRes,
        insightsRes,
        tempAdvRes,
        cashAdvRes,
        vouchersRes,
        journalsRes,
        accountsRes,
      ] = await Promise.allSettled([
        bankingApi.getOverviewSummary({ from, to, groupBy: "account" }),
        financeApi.profitAndLoss(from, to),
        financeApi.balanceSheet(to),
        financeApi.cashFlow(from, to),
        financeApi.expenseBreakdown(from, to),
        financeApi.nonOperating(from, to),
        financeApi.arAging(),
        financeApi.apAging(),
        fetchAllPages(financeApi.listReceivables),
        fetchAllPages(financeApi.listPayables),
        taxApi.vatSummary(from, to),
        financeApi.listPeriods(activeYearNum),
        financeApi.getPeriodChecklist(activePeriodStr),
        financeApi.insights(from),
        financeApi.outstandingTempAdvances(to),
        financeApi.getOutstandingCashAdvances(),
        financeApi.listCashVouchers({ from, to }),
        financeApi.listJournalEntries({ perPage: 8, from, to }),
        financeApi.listAccounts({ perPage: 500 }),
      ]);

      if (!alive) return;

      let failures = 0;
      if (overviewRes.status === "fulfilled" && overviewRes.value.data) {
        setOverview(overviewRes.value.data);
      } else {
        setOverview(null);
      }

      if (pnlRes.status === "fulfilled" && pnlRes.value.data) setPnl(pnlRes.value.data);
      else {
        setPnl(null);
        failures++;
      }

      if (bsRes.status === "fulfilled" && bsRes.value.data) setBalanceSheet(bsRes.value.data);
      else {
        setBalanceSheet(null);
        failures++;
      }

      if (cfRes.status === "fulfilled" && cfRes.value.data) setCashFlow(cfRes.value.data);
      else {
        setCashFlow(null);
        failures++;
      }

      setExpenseBreakdown(expRes.status === "fulfilled" ? expRes.value.data ?? null : null);
      setNonOp(nonOpRes.status === "fulfilled" ? nonOpRes.value.data ?? null : null);
      setArAging(arAgingRes.status === "fulfilled" ? arAgingRes.value.data ?? null : null);
      setApAging(apAgingRes.status === "fulfilled" ? apAgingRes.value.data ?? null : null);
      setReceivables(recvRes.status === "fulfilled" && Array.isArray(recvRes.value) ? recvRes.value : []);
      setPayables(payRes.status === "fulfilled" && Array.isArray(payRes.value) ? payRes.value : []);
      setVatSummary(vatRes.status === "fulfilled" ? vatRes.value.data ?? null : null);
      setPeriods(periodsRes.status === "fulfilled" && Array.isArray(periodsRes.value.data) ? periodsRes.value.data : []);
      setChecklist(checklistRes.status === "fulfilled" ? checklistRes.value.data ?? null : null);
      setInsights(insightsRes.status === "fulfilled" && Array.isArray(insightsRes.value.data) ? insightsRes.value.data : []);
      setTempAdvances(tempAdvRes.status === "fulfilled" ? tempAdvRes.value.data ?? null : null);
      setCashAdvancesOut(cashAdvRes.status === "fulfilled" && Array.isArray(cashAdvRes.value.data) ? cashAdvRes.value.data : []);
      setVouchers(vouchersRes.status === "fulfilled" && Array.isArray(vouchersRes.value.data) ? vouchersRes.value.data : []);
      setJournals(journalsRes.status === "fulfilled" && Array.isArray(journalsRes.value.data) ? journalsRes.value.data : []);
      setAccounts(accountsRes.status === "fulfilled" && Array.isArray(accountsRes.value.data) ? accountsRes.value.data : []);

      setCoreFailedCount(failures);
      setLoading(false);
    };
    load();
    return () => {
      alive = false;
    };
  }, [from, to, attempt, activeYearNum, activePeriodStr]);

  const applyPreset = (preset: "thisMonth" | "lastMonth" | "thisQuarter" | "thisYear") => {
    const r = getPresetRange(preset);
    setFrom(r.from);
    setTo(r.to);
    setActivePreset(preset);
  };

  // Fallback cash balance if banking overview is unavailable
  const fallbackCashAccounts = React.useMemo(
    () => accounts.filter((a) => a.isCashBank && !a.isHeader && a.isActive !== false),
    [accounts]
  );
  const fallbackCashBalance = React.useMemo(
    () => fallbackCashAccounts.reduce((s, a) => s + (a.balance || 0), 0),
    [fallbackCashAccounts]
  );

  const totalCashClosing = overview ? overview.totalClosingIdr : fallbackCashBalance;
  const activeAccountCount = overview ? (overview.byAccount || []).length : fallbackCashAccounts.length;
  const netCashMovement = overview
    ? (overview.totalInIdr || 0) - (overview.totalOutIdr || 0)
    : cashFlow?.netCashFlow ?? 0;

  // Receivables / Payables computations
  const openReceivables = React.useMemo(
    () => receivables.filter((r) => (r.status || "").toLowerCase() !== "paid" && (r.outstanding || 0) > 0.005),
    [receivables]
  );
  const openPayables = React.useMemo(
    () => payables.filter((p) => (p.status || "").toLowerCase() !== "paid" && (p.outstanding || 0) > 0.005),
    [payables]
  );

  const totalAR = openReceivables.reduce((s, r) => s + (r.outstanding || 0), 0);
  const overdueAR = openReceivables
    .filter((r) => {
      const d = diffDaysFromToday(r.dueDate);
      return (r.status || "").toLowerCase() === "overdue" || (d !== null && d < 0);
    })
    .reduce((s, r) => s + (r.outstanding || 0), 0);

  const totalAP = openPayables.reduce((s, p) => s + (p.outstanding || 0), 0);
  const overdueAP = openPayables
    .filter((p) => {
      const d = diffDaysFromToday(p.dueDate);
      return (p.status || "").toLowerCase() === "overdue" || (d !== null && d < 0);
    })
    .reduce((s, p) => s + (p.outstanding || 0), 0);

  const urgentAR = React.useMemo(
    () => [...openReceivables].sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999")).slice(0, 6),
    [openReceivables]
  );
  const urgentAP = React.useMemo(
    () => [...openPayables].sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999")).slice(0, 6),
    [openPayables]
  );

  // Margins
  const grossMargin = safePct(pnl?.grossProfit ?? 0, pnl?.revenue ?? 0);
  const netMargin = safePct(pnl?.netProfit ?? 0, pnl?.revenue ?? 0);

  // Balance Sheet Equity including Retained Earnings
  const totalEquity = (balanceSheet?.equity ?? 0) + (balanceSheet?.retainedEarnings ?? 0);

  // Period status & drafts
  const currentPeriodObj = periods.find((p) => p.period === activePeriodStr);
  const periodStatus = (currentPeriodObj?.status || checklist?.status || "open").toLowerCase();
  const totalDrafts = checklist
    ? (checklist.draftVouchers || 0) +
      (checklist.draftNotes || 0) +
      (checklist.draftTransfers || 0) +
      (checklist.draftMemorials || 0)
    : 0;

  // Cash Advances (KBS)
  const kbsTempTotal = tempAdvances?.total ?? 0;
  const kbsFormTotal = cashAdvancesOut.reduce((s, r) => s + (r.kbsAmount || 0), 0);
  const kbsGrandTotal = kbsTempTotal + kbsFormTotal;

  // Merged AR vs AP Aging Chart Data
  const agingChartData = React.useMemo(() => {
    const map = new Map<string, { bucket: string; ar: number; ap: number }>();
    for (const label of BUCKET_ORDER) {
      map.set(label, { bucket: label, ar: 0, ap: 0 });
    }
    for (const b of arAging?.buckets || []) {
      const key = normalizeBucket(b.bucket);
      const cur = map.get(key) || { bucket: key, ar: 0, ap: 0 };
      cur.ar += b.amount || 0;
      map.set(key, cur);
    }
    for (const b of apAging?.buckets || []) {
      const key = normalizeBucket(b.bucket);
      const cur = map.get(key) || { bucket: key, ar: 0, ap: 0 };
      cur.ap += b.amount || 0;
      map.set(key, cur);
    }
    return Array.from(map.values()).filter((row) => BUCKET_ORDER.includes(row.bucket) || row.ar > 0 || row.ap > 0);
  }, [arAging, apAging]);

  // P&L Summary Chart
  const pnlChartData = React.useMemo(() => {
    if (!pnl) return [];
    return [
      { name: "Pendapatan", value: pnl.revenue || 0, color: "#50b747" },
      { name: "HPP", value: pnl.costOfGoodsSold || 0, color: "#f59e0b" },
      { name: "Laba Kotor", value: pnl.grossProfit || 0, color: "#0ea5e9" },
      { name: "Beban Usaha", value: pnl.operatingExpense || 0, color: "#ef4444" },
      {
        name: "Laba Bersih",
        value: pnl.netProfit || 0,
        color: (pnl.netProfit || 0) >= 0 ? "#16a34a" : "#dc2626",
      },
    ];
  }, [pnl]);

  // Expense Breakdown Pie Data
  const expensePieData = React.useMemo(() => {
    const groups = expenseBreakdown?.groups || [];
    return groups
      .filter((g) => (g.total || 0) > 0)
      .map((g, idx) => ({
        name: g.label || g.category || "Lainnya",
        value: g.total || 0,
        color: PIE_COLORS[idx % PIE_COLORS.length],
      }));
  }, [expenseBreakdown]);

  // Top accounts table
  const topAccounts = React.useMemo(
    () =>
      [...(overview?.byAccount || [])]
        .sort((a, b) => Math.abs(b.closingIdr || 0) - Math.abs(a.closingIdr || 0))
        .slice(0, 6),
    [overview]
  );

  // Recent vouchers & journals
  const recentVouchers = React.useMemo(
    () =>
      [...vouchers]
        .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.number || "").localeCompare(a.number || ""))
        .slice(0, 6),
    [vouchers]
  );
  const recentJournals = React.useMemo(
    () =>
      [...journals]
        .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.entryNumber || "").localeCompare(a.entryNumber || ""))
        .slice(0, 6),
    [journals]
  );

  const handleExportCsv = () => {
    const rows: (string | number)[][] = [
      ["RINGKASAN KEUANGAN", `${from} s/d ${to}`, ""],
      ["Saldo Kas & Bank (IDR)", "", totalCashClosing],
      ["Pendapatan", "", pnl?.revenue ?? 0],
      ["HPP", "", pnl?.costOfGoodsSold ?? 0],
      ["Laba Kotor", "", pnl?.grossProfit ?? 0],
      ["Beban Usaha", "", pnl?.operatingExpense ?? 0],
      ["Laba Bersih", "", pnl?.netProfit ?? 0],
      ["Total Aset", "", balanceSheet?.assets ?? 0],
      ["Total Kewajiban", "", balanceSheet?.liabilities ?? 0],
      ["Total Ekuitas + Laba Ditahan", "", totalEquity],
      ["Arus Kas Masuk", "", cashFlow?.cashInflow ?? 0],
      ["Arus Kas Keluar", "", cashFlow?.cashOutflow ?? 0],
      ["Arus Kas Bersih", "", cashFlow?.netCashFlow ?? 0],
      ["Total Piutang Terbuka (AR)", "", totalAR],
      ["Piutang Jatuh Tempo (AR Overdue)", "", overdueAR],
      ["Total Hutang Terbuka (AP)", "", totalAP],
      ["Hutang Jatuh Tempo (AP Overdue)", "", overdueAP],
      ["PPN Keluaran", "", vatSummary?.total?.outputVat ?? 0],
      ["PPN Masukan", "", vatSummary?.total?.inputVat ?? 0],
      ["PPN Net", "", vatSummary?.total?.net ?? 0],
      ["KBS Beredar (Temp + Form)", "", kbsGrandTotal],
      ["", "", ""],
      ["AGING AR vs AP", "AR (IDR)", "AP (IDR)"],
      ...agingChartData.map((r) => [r.bucket, r.ar, r.ap]),
    ];
    if (overview?.byAccount?.length) {
      rows.push(["", "", ""]);
      rows.push(["REKENING KAS & BANK", "Mata Uang", "Saldo Akhir (IDR)"]);
      for (const a of overview.byAccount) {
        rows.push([`${a.name}${a.bankName ? ` (${a.bankName})` : ""}`, a.currency, a.closingIdr]);
      }
    }
    downloadCsv(`dashboard-keuangan-${from}-${to}.csv`, ["Kategori / Akun", "Keterangan", "Nilai"], rows);
  };

  const renderAgingBadge = (dueDate?: string) => {
    const days = diffDaysFromToday(dueDate);
    if (days === null) return null;
    if (days < 0) {
      return (
        <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
          Lewat {Math.abs(days)}h
        </span>
      );
    }
    if (days === 0) {
      return (
        <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
          Hari ini
        </span>
      );
    }
    if (days <= 7) {
      return (
        <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          {days}h lagi
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] text-muted-foreground bg-muted">
        {days}h lagi
      </span>
    );
  };

  return (
    <div className="erp-page space-y-5">
      <PageHeader
        title="Dashboard Keuangan & Akuntansi"
        description="Ikhtisar likuiditas kas & bank, profitabilitas, piutang/hutang, PPN, kontrol tutup buku, dan deteksi anomali jurnal."
      >
        <Badge
          variant={periodStatus === "closed" ? "secondary" : "success"}
          className="h-8 px-2.5 gap-1 text-[11px] font-semibold"
        >
          {periodStatus === "closed" ? <Lock className="h-3 w-3" /> : <LockOpen className="h-3 w-3" />}
          Periode {activePeriodStr}: {periodStatus === "closed" ? "CLOSED" : "OPEN"}
        </Badge>
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs"
          onClick={() => setAttempt((n) => n + 1)}
          disabled={loading}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Muat Ulang
        </Button>
        <Button variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-semibold" onClick={handleExportCsv} disabled={loading}>
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </Button>
      </PageHeader>

      {/* Period Filter Bar */}
      <Card>
        <CardContent className="p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["thisMonth", "Bulan Ini"],
                ["lastMonth", "Bulan Lalu"],
                ["thisQuarter", "Kuartal Ini"],
                ["thisYear", "Tahun Ini"],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                type="button"
                variant={activePreset === key ? "default" : "outline"}
                size="sm"
                className="h-8 text-xs"
                onClick={() => applyPreset(key)}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground font-medium">Periode:</span>
            <Input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setActivePreset("custom");
              }}
              className="h-8 w-36 text-xs"
            />
            <span className="text-muted-foreground">s/d</span>
            <Input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setActivePreset("custom");
              }}
              className="h-8 w-36 text-xs"
            />
          </div>
        </CardContent>
      </Card>

      {coreFailedCount > 0 && (
        <div role="alert" className="px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Sebagian laporan keuangan ({coreFailedCount}) gagal dimuat. Periksa koneksi atau hak akses modul Anda.
          </span>
          <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => setAttempt((n) => n + 1)}>
            Coba Lagi
          </Button>
        </div>
      )}

      {loading && !pnl && !overview ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground text-sm">
          <Loader2 className="h-5 w-5 animate-spin mr-2" /> Memuat data keuangan & akuntansi...
        </div>
      ) : (
        <>
          {/* Row 1: 4 Primary KPI Cards */}
          <div className="erp-kpi-grid">
            <Card className="hover:border-brand-primary/40 transition-colors">
              <CardContent className="erp-card-body">
                <div className="flex items-start justify-between gap-2">
                  <span className="erp-kpi-label uppercase tracking-wider">Saldo Kas & Bank</span>
                  <div className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg bg-brand-tint text-brand-primary flex items-center justify-center">
                    <Landmark className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                </div>
                <div className="mt-2 sm:mt-3">
                  <h3 className="erp-kpi-value">
                    <MoneyDisplay amount={totalCashClosing} />
                  </h3>
                  <p className="erp-kpi-meta mt-1">
                    {activeAccountCount} rekening aktif · Net:{" "}
                    <span className={netCashMovement >= 0 ? "text-emerald-700 font-semibold" : "text-rose-600 font-semibold"}>
                      {netCashMovement >= 0 ? "+" : ""}
                      {formatCompactIdr(netCashMovement)}
                    </span>
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="hover:border-brand-primary/40 transition-colors">
              <CardContent className="erp-card-body">
                <div className="flex items-start justify-between gap-2">
                  <span className="erp-kpi-label uppercase tracking-wider">Laba Bersih</span>
                  <div
                    className={`h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg flex items-center justify-center ${
                      (pnl?.netProfit ?? 0) >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    {(pnl?.netProfit ?? 0) >= 0 ? (
                      <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5" />
                    ) : (
                      <TrendingDown className="h-4 w-4 sm:h-5 sm:w-5" />
                    )}
                  </div>
                </div>
                <div className="mt-2 sm:mt-3">
                  <h3 className="erp-kpi-value">
                    <MoneyDisplay
                      amount={pnl?.netProfit ?? 0}
                      className={(pnl?.netProfit ?? 0) >= 0 ? "text-emerald-700" : "text-rose-600"}
                    />
                  </h3>
                  <p className="erp-kpi-meta mt-1">
                    Pendapatan {formatCompactIdr(pnl?.revenue ?? 0)} · Gross {grossMargin !== null ? `${grossMargin.toFixed(1)}%` : "-"} · Net{" "}
                    {netMargin !== null ? `${netMargin.toFixed(1)}%` : "-"}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="hover:border-brand-primary/40 transition-colors">
              <CardContent className="erp-card-body">
                <div className="flex items-start justify-between gap-2">
                  <span className="erp-kpi-label uppercase tracking-wider">Piutang Belum Lunas (AR)</span>
                  <div className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center">
                    <ArrowDownLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                </div>
                <div className="mt-2 sm:mt-3">
                  <h3 className="erp-kpi-value">
                    <MoneyDisplay amount={totalAR} />
                  </h3>
                  <p className={`erp-kpi-meta mt-1 ${overdueAR > 0 ? "text-rose-600 font-semibold" : ""}`}>
                    {openReceivables.length} faktur terbuka · Overdue: {formatCompactIdr(overdueAR)}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="hover:border-brand-primary/40 transition-colors">
              <CardContent className="erp-card-body">
                <div className="flex items-start justify-between gap-2">
                  <span className="erp-kpi-label uppercase tracking-wider">Hutang Belum Lunas (AP)</span>
                  <div className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                    <ArrowUpRight className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                </div>
                <div className="mt-2 sm:mt-3">
                  <h3 className="erp-kpi-value">
                    <MoneyDisplay amount={totalAP} />
                  </h3>
                  <p className={`erp-kpi-meta mt-1 ${overdueAP > 0 ? "text-amber-700 font-semibold" : ""}`}>
                    {openPayables.length} tagihan terbuka · Overdue: {formatCompactIdr(overdueAP)}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Row 2: 4 Secondary Health Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Card>
              <CardContent className="p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                  <span>Posisi Neraca</span>
                  <Scale className="h-4 w-4 text-brand-indigo" />
                </div>
                <div className="text-base font-bold text-foreground tabular-nums">
                  <MoneyDisplay amount={balanceSheet?.assets ?? 0} />
                </div>
                <div className="text-[11px] text-muted-foreground flex flex-wrap gap-x-2">
                  <span>Kewajiban: {formatCompactIdr(balanceSheet?.liabilities ?? 0)}</span>
                  <span>·</span>
                  <span>Ekuitas: {formatCompactIdr(totalEquity)}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                  <span>Arus Kas Periode</span>
                  <Wallet className="h-4 w-4 text-brand-primary" />
                </div>
                <div className="text-base font-bold tabular-nums">
                  <MoneyDisplay
                    amount={cashFlow?.netCashFlow ?? 0}
                    className={(cashFlow?.netCashFlow ?? 0) >= 0 ? "text-emerald-700" : "text-rose-600"}
                  />
                </div>
                <div className="text-[11px] text-muted-foreground flex flex-wrap gap-x-2">
                  <span className="text-emerald-700">Masuk: {formatCompactIdr(cashFlow?.cashInflow ?? 0)}</span>
                  <span>·</span>
                  <span className="text-rose-600">Keluar: {formatCompactIdr(cashFlow?.cashOutflow ?? 0)}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                  <span>Ringkasan PPN (VAT)</span>
                  <Receipt className="h-4 w-4 text-sky-600" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold tabular-nums">
                    <MoneyDisplay amount={Math.abs(vatSummary?.total?.net ?? 0)} />
                  </span>
                  <Badge variant={(vatSummary?.total?.net ?? 0) > 0 ? "warning" : "success"} className="text-[10px]">
                    {(vatSummary?.total?.net ?? 0) > 0 ? "Kurang Bayar" : "Lebih Bayar"}
                  </Badge>
                </div>
                <div className="text-[11px] text-muted-foreground flex flex-wrap gap-x-2">
                  <span>Kel: {formatCompactIdr(vatSummary?.total?.outputVat ?? 0)}</span>
                  <span>·</span>
                  <span>Mas: {formatCompactIdr(vatSummary?.total?.inputVat ?? 0)}</span>
                  {(vatSummary?.total?.outputWithoutFaktur ?? 0) > 0 && (
                    <span className="text-amber-700 font-semibold">
                      · {vatSummary?.total?.outputWithoutFaktur} blm faktur
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                  <span>Kas Bon (KBS) & Draft</span>
                  <Clock className="h-4 w-4 text-amber-600" />
                </div>
                <div className="text-base font-bold tabular-nums">
                  <MoneyDisplay amount={kbsGrandTotal} />
                </div>
                <div className="text-[11px] text-muted-foreground flex flex-wrap gap-x-2">
                  <span>{(tempAdvances?.rows?.length ?? 0) + cashAdvancesOut.length} KBS aktif</span>
                  <span>·</span>
                  <span className={totalDrafts > 0 ? "text-amber-700 font-semibold" : "text-emerald-700"}>
                    {totalDrafts} draft belum posting
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Row 3: Charts (Aging AR vs AP & Profitability / Expense Breakdown) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm sm:text-base font-bold">Analisa Umur Piutang (AR) vs Hutang (AP)</CardTitle>
                  <CardDescription className="text-xs">Perbandingan saldo terbuka berdasarkan bucket jatuh tempo.</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-[250px] w-full pt-2">
                  {agingChartData.every((d) => d.ar === 0 && d.ap === 0) ? (
                    <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                      Belum ada saldo piutang atau hutang terbuka.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={agingChartData} margin={{ top: 10, right: 8, left: -4, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e1eedd" />
                        <XAxis dataKey="bucket" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5c7059" }} />
                        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5c7059" }} tickFormatter={formatCompactIdr} width={52} />
                        <Tooltip
                          formatter={(value) => formatCurrency(Number(value) || 0)}
                          contentStyle={{ borderRadius: "8px", border: "1px solid #e1eedd", fontSize: "12px" }}
                        />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar dataKey="ar" name="Piutang (AR)" fill="#50b747" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="ap" name="Hutang (AP)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm sm:text-base font-bold">Profitabilitas & Komposisi Biaya</CardTitle>
                  <CardDescription className="text-xs">
                    {from} s/d {to}
                  </CardDescription>
                </div>
                <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => setPnlTab("summary")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                      pnlTab === "summary" ? "bg-brand-primary text-white" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Ikhtisar Laba Rugi
                  </button>
                  <button
                    type="button"
                    onClick={() => setPnlTab("expense")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                      pnlTab === "expense" ? "bg-brand-primary text-white" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Rincian Beban Usaha
                  </button>
                </div>
              </CardHeader>
              <CardContent>
                {pnlTab === "summary" ? (
                  <div className="space-y-2">
                    <div className="h-[220px] w-full pt-2">
                      {pnlChartData.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                          Belum ada data laba rugi pada periode ini.
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={pnlChartData} margin={{ top: 10, right: 8, left: -4, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e1eedd" />
                            <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5c7059" }} />
                            <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5c7059" }} tickFormatter={formatCompactIdr} width={52} />
                            <Tooltip
                              formatter={(value) => formatCurrency(Number(value) || 0)}
                              contentStyle={{ borderRadius: "8px", border: "1px solid #e1eedd", fontSize: "12px" }}
                            />
                            <Bar dataKey="value" name="Nilai" radius={[4, 4, 0, 0]}>
                              {pnlChartData.map((entry, idx) => (
                                <Cell key={idx} fill={entry.color} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                    {pnl && (
                      <div className="pt-2 border-t border-border space-y-2">
                        <div className="flex justify-end">
                          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => exportProfitLossToExcel(pnl)}>
                            Export Excel
                          </Button>
                        </div>
                        <div className="max-h-[360px] overflow-auto">
                          <table className="w-full text-xs">
                            <thead className="sticky top-0 bg-card">
                              <tr className="border-b border-border text-muted-foreground">
                                <th className="py-1.5 text-left font-semibold">Laporan Laba Rugi</th>
                                <th className="py-1.5 pl-2 text-right font-semibold">Nominal (IDR)</th>
                                <th className="py-1.5 pl-3 text-right font-semibold">%</th>
                              </tr>
                            </thead>
                            <tbody>
                              {buildProfitLossRows(pnl).map((row, idx) => (
                                <tr
                                  key={idx}
                                  className={
                                    row.kind === "grand"
                                      ? "border-y border-border bg-muted/60 font-bold"
                                      : row.kind === "line"
                                        ? ""
                                        : "font-semibold"
                                  }
                                >
                                  <td className={`py-1 ${row.kind === "line" ? "pl-3" : ""}`}>{row.label}</td>
                                  <td className="py-1 pl-2 text-right tabular-nums whitespace-nowrap">
                                    {row.amount === undefined ? "" : formatStatementNumber(row.amount)}
                                  </td>
                                  <td className="py-1 pl-3 text-right tabular-nums whitespace-nowrap">
                                    {row.kind === "header" ? "" : row.pct === undefined ? "-" : formatStatementNumber(row.pct, 2)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                    {nonOp && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border text-[11px] text-muted-foreground">
                        <span>Pendapatan Non-Operasional: {formatCurrency(nonOp.totalIncome || 0)}</span>
                        <span>Beban Non-Operasional: {formatCurrency(nonOp.totalExpenses || 0)}</span>
                        <span className="font-semibold text-foreground">Bersih: {formatCurrency(nonOp.net || 0)}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="h-[250px] w-full pt-1">
                    {expensePieData.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                        Belum ada rincian beban usaha pada periode ini.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 h-full items-center">
                        <div className="h-[220px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={expensePieData}
                                dataKey="value"
                                nameKey="name"
                                cx="50%"
                                cy="50%"
                                innerRadius={50}
                                outerRadius={80}
                                paddingAngle={2}
                              >
                                {expensePieData.map((e, i) => (
                                  <Cell key={i} fill={e.color} />
                                ))}
                              </Pie>
                              <Tooltip
                                formatter={(value) => formatCurrency(Number(value) || 0)}
                                contentStyle={{ borderRadius: "8px", border: "1px solid #e1eedd", fontSize: "12px" }}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                        <ul className="space-y-2 text-xs max-h-[220px] overflow-y-auto pr-1">
                          {expensePieData.map((item) => {
                            const pct = safePct(item.value, expenseBreakdown?.total ?? 0);
                            return (
                              <li key={item.name} className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-2 min-w-0">
                                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                                  <span className="truncate text-foreground font-medium">{item.name}</span>
                                </span>
                                <span className="shrink-0 text-right tabular-nums">
                                  <span className="font-semibold">{formatCompactIdr(item.value)}</span>
                                  {pct !== null && <span className="text-muted-foreground ml-1">({pct.toFixed(0)}%)</span>}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Row 4: Treasury Accounts & Bookkeeping Control / Audit Insights */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
            <Card className="lg:col-span-2">
              <CardHeader className="pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm sm:text-base font-bold">Posisi Rekening Kas & Bank</CardTitle>
                  <CardDescription className="text-xs">Rekening aktif beserta mutasi periode {from} s/d {to}.</CardDescription>
                </div>
                <Link
                  href="/finance/cash-bank-summary"
                  className="text-xs font-semibold text-brand-primary hover:underline flex items-center gap-0.5"
                >
                  Rekap Lengkap <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {overview && (
                  <div className="flex flex-wrap items-center gap-2">
                    {(overview.byType || []).map((t) => (
                      <div key={t.type} className="rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-[11px]">
                        <span className="text-muted-foreground">{TYPE_LABEL[t.type] || t.type} ({t.count}): </span>
                        <span className="font-bold text-foreground tabular-nums">{formatCurrency(t.closingIdr)}</span>
                      </div>
                    ))}
                    {(overview.byCurrency || []).map((c) => (
                      <Badge key={c.currency} variant="outline" className="text-[10px] font-mono">
                        {c.currency}: {formatCompactIdr(c.closingFc)}
                      </Badge>
                    ))}
                  </div>
                )}

                {topAccounts.length > 0 ? (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/50 text-muted-foreground border-b border-border">
                        <tr>
                          <th className="text-left px-3 py-2 font-semibold">Rekening</th>
                          <th className="text-left px-3 py-2 font-semibold hidden sm:table-cell">Tipe / Bank</th>
                          <th className="text-center px-2 py-2 font-semibold">Valas</th>
                          <th className="text-right px-3 py-2 font-semibold hidden md:table-cell">Masuk</th>
                          <th className="text-right px-3 py-2 font-semibold hidden md:table-cell">Keluar</th>
                          <th className="text-right px-3 py-2 font-semibold">Saldo Akhir (IDR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {topAccounts.map((a) => (
                          <tr key={a.accountId} className="hover:bg-brand-tint/30 transition-colors">
                            <td className="px-3 py-2 font-semibold text-foreground">
                              {a.name}
                              {a.accountNumber && <div className="text-[10px] font-normal text-muted-foreground font-mono">{a.accountNumber}</div>}
                            </td>
                            <td className="px-3 py-2 text-muted-foreground hidden sm:table-cell">
                              {a.bankName || TYPE_LABEL[a.type] || a.type}
                            </td>
                            <td className="px-2 py-2 text-center font-mono text-[11px]">{a.currency || "IDR"}</td>
                            <td className="px-3 py-2 text-right text-emerald-700 tabular-nums hidden md:table-cell">
                              {formatCompactIdr(a.totalInIdr || 0)}
                            </td>
                            <td className="px-3 py-2 text-right text-rose-600 tabular-nums hidden md:table-cell">
                              {formatCompactIdr(a.totalOutIdr || 0)}
                            </td>
                            <td className="px-3 py-2 text-right font-bold tabular-nums">
                              <MoneyDisplay amount={a.closingIdr || 0} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : fallbackCashAccounts.length > 0 ? (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/50 text-muted-foreground border-b border-border">
                        <tr>
                          <th className="text-left px-3 py-2 font-semibold">Kode</th>
                          <th className="text-left px-3 py-2 font-semibold">Akun Kas / Bank</th>
                          <th className="text-right px-3 py-2 font-semibold">Saldo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {fallbackCashAccounts.slice(0, 6).map((a) => (
                          <tr key={a.id}>
                            <td className="px-3 py-2 font-mono text-muted-foreground">{a.code}</td>
                            <td className="px-3 py-2 font-semibold">{a.name}</td>
                            <td className="px-3 py-2 text-right font-bold">
                              <MoneyDisplay amount={a.balance || 0} currency={a.currency || "IDR"} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                    Belum ada rekening kas/bank aktif yang dapat ditampilkan.
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="flex flex-col">
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm sm:text-base font-bold">Kontrol Tutup Buku & Anomali</CardTitle>
                  <CardDescription className="text-xs">Status {activePeriodStr} & audit otomatis.</CardDescription>
                </div>
                <Link href="/finance/periods" className="text-xs font-semibold text-brand-primary hover:underline">
                  Kelola
                </Link>
              </CardHeader>
              <CardContent className="space-y-4 flex-1">
                {checklist ? (
                  <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Neraca Saldo</span>
                      <span className={`font-bold flex items-center gap-1 ${checklist.isTrialBalanced ? "text-emerald-700" : "text-rose-600"}`}>
                        {checklist.isTrialBalanced ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                        {checklist.isTrialBalanced ? "Seimbang" : "Tidak Seimbang"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px] pt-1 border-t border-border/70">
                      <span>Voucher Draft: <b className={checklist.draftVouchers > 0 ? "text-amber-700" : ""}>{checklist.draftVouchers}</b></span>
                      <span>Jurnal Memorial: <b className={checklist.draftMemorials > 0 ? "text-amber-700" : ""}>{checklist.draftMemorials}</b></span>
                      <span>Transfer Draft: <b className={checklist.draftTransfers > 0 ? "text-amber-700" : ""}>{checklist.draftTransfers}</b></span>
                      <span>Nota D/K Draft: <b className={checklist.draftNotes > 0 ? "text-amber-700" : ""}>{checklist.draftNotes}</b></span>
                    </div>
                    {(checklist.unreconciledAccounts || []).length > 0 && (
                      <div className="text-[11px] text-amber-700 pt-1 border-t border-border/70 font-medium">
                        {checklist.unreconciledAccounts.length} rekening belum rekonsiliasi penuh.
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                    Checklist tutup buku periode {activePeriodStr} belum tersedia.
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-brand-primary" />
                    Deteksi Anomali Pembukuan ({insights.length})
                  </div>
                  {insights.length === 0 ? (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      Tidak ada anomali pembukuan terdeteksi.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
                      {insights.map((ins, i) => {
                        const style =
                          ins.severity === "critical"
                            ? "bg-rose-50 border-rose-200 text-rose-800"
                            : ins.severity === "warning"
                            ? "bg-amber-50 border-amber-200 text-amber-800"
                            : "bg-sky-50 border-sky-200 text-sky-800";
                        const Icon =
                          ins.severity === "critical"
                            ? ShieldAlert
                            : ins.severity === "warning"
                            ? AlertTriangle
                            : Info;
                        return (
                          <div key={`${ins.rule}-${i}`} className={`rounded-lg border p-2.5 text-[11px] space-y-1 ${style}`}>
                            <div className="font-bold flex items-center gap-1.5">
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span>{ins.title}</span>
                            </div>
                            <p className="leading-snug opacity-90">{ins.detail}</p>
                            {ins.refs && ins.refs.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {ins.refs.slice(0, 4).map((ref) => (
                                  <span key={ref} className="rounded bg-white/70 px-1.5 py-0.5 font-mono text-[10px]">
                                    {ref}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Row 5: Urgent AR/AP Invoices & Recent Transactions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            <Card>
              <CardHeader className="pb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm sm:text-base font-bold">Tagihan Mendesak / Jatuh Tempo</CardTitle>
                  <CardDescription className="text-xs">Diurutkan dari tanggal jatuh tempo paling awal.</CardDescription>
                </div>
                <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => setAgingListTab("ar")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      agingListTab === "ar" ? "bg-brand-primary text-white" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Piutang ({openReceivables.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgingListTab("ap")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      agingListTab === "ap" ? "bg-brand-primary text-white" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Hutang ({openPayables.length})
                  </button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {agingListTab === "ar" ? (
                  urgentAR.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">Tidak ada piutang yang belum lunas.</div>
                  ) : (
                    <ul className="divide-y divide-border/70">
                      {urgentAR.map((r) => (
                        <li key={r.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground truncate">{r.customerName}</div>
                            <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-1.5 mt-0.5">
                              <span className="font-mono">{r.invoiceNo}</span>
                              <span>·</span>
                              <span>JT: {formatShortDate(r.dueDate)}</span>
                              {renderAgingBadge(r.dueDate)}
                            </div>
                          </div>
                          <div className="text-right shrink-0 space-y-1">
                            <div className="font-bold">
                              <MoneyDisplay amount={r.outstanding || 0} />
                            </div>
                            <StatusBadge status={r.status} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )
                ) : urgentAP.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground">Tidak ada hutang yang belum lunas.</div>
                ) : (
                  <ul className="divide-y divide-border/70">
                    {urgentAP.map((p) => (
                      <li key={p.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground truncate">{p.vendorName}</div>
                          <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="font-mono">{p.invoiceNo}</span>
                            <span>·</span>
                            <span>JT: {formatShortDate(p.dueDate)}</span>
                            {renderAgingBadge(p.dueDate)}
                          </div>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <div className="font-bold">
                            <MoneyDisplay amount={p.outstanding || 0} />
                          </div>
                          <StatusBadge status={p.status} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="pt-2 border-t border-border text-right">
                  <Link
                    href={agingListTab === "ar" ? "/finance/receivables" : "/finance/payables"}
                    className="text-xs font-semibold text-brand-primary hover:underline"
                  >
                    Lihat Semua {agingListTab === "ar" ? "Piutang (AR)" : "Hutang (AP)"} →
                  </Link>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm sm:text-base font-bold">Aktivitas Transaksi Terbaru</CardTitle>
                  <CardDescription className="text-xs">Voucher kas/bank & jurnal pada rentang {from} s/d {to}.</CardDescription>
                </div>
                <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => setActivityTab("voucher")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      activityTab === "voucher" ? "bg-brand-primary text-white" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Voucher ({vouchers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivityTab("journal")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      activityTab === "journal" ? "bg-brand-primary text-white" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Jurnal ({journals.length})
                  </button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {activityTab === "voucher" ? (
                  recentVouchers.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">Belum ada voucher kas/bank pada periode ini.</div>
                  ) : (
                    <ul className="divide-y divide-border/70">
                      {recentVouchers.map((v) => (
                        <li key={v.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                              <span className="font-mono text-[11px]">{v.number}</span>
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                                  v.type === "receipt" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                {v.type === "receipt" ? "Masuk" : "Keluar"}
                              </span>
                            </div>
                            <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                              {formatShortDate(v.date)} · {v.partyName || v.counterparty || v.description || "-"}
                            </div>
                          </div>
                          <div className="text-right shrink-0 space-y-1">
                            <div className="font-bold">
                              <MoneyDisplay amount={v.total || 0} />
                            </div>
                            <StatusBadge status={v.status || (v.posted ? "posted" : "draft")} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )
                ) : recentJournals.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground">Belum ada jurnal umum pada periode ini.</div>
                ) : (
                  <ul className="divide-y divide-border/70">
                    {recentJournals.map((j) => (
                      <li key={j.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground flex items-center gap-1.5">
                            <span className="font-mono text-[11px]">{j.entryNumber}</span>
                            {j.journalType && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                                {j.journalType}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {formatShortDate(j.date)} · {j.memo || j.sourceDoc || "-"}
                          </div>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <div className="font-bold">
                            <MoneyDisplay amount={j.totalDebit || 0} />
                          </div>
                          <StatusBadge status={j.status} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="pt-2 border-t border-border text-right">
                  <Link
                    href={activityTab === "voucher" ? "/finance/cash-bank" : "/finance/journal-entries"}
                    className="text-xs font-semibold text-brand-primary hover:underline"
                  >
                    Lihat Semua {activityTab === "voucher" ? "Voucher Kas & Bank" : "Jurnal Umum"} →
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Row 6: Quick Links */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm sm:text-base font-bold flex items-center gap-2">
                <FileText className="h-4 w-4 text-brand-primary" />
                Akses Cepat Keuangan & Akuntansi
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {QUICK_LINKS.map((q) => {
                  const Icon = q.icon;
                  return (
                    <Link
                      key={q.href}
                      href={q.href}
                      className="flex items-center gap-2.5 rounded-xl border border-border bg-white p-3 hover:border-brand-primary/50 hover:bg-brand-tint/30 transition-colors"
                    >
                      <div className="h-8 w-8 rounded-lg bg-brand-tint text-brand-primary flex items-center justify-center shrink-0">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-foreground truncate">{q.title}</div>
                        <div className="text-[10px] text-muted-foreground truncate">{q.desc}</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
