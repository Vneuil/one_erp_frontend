"use client";

import * as React from "react";
import Link from "next/link";
import {
  Users,
  UserCheck,
  Clock,
  FileCheck2,
  ShieldCheck,
  Lock,
  DollarSign,
  Award,
  TrendingDown,
  Wallet,
  GraduationCap,
  UserPlus,
  Fingerprint,
  AlertTriangle,
  FileText,
  RefreshCw,
  Download,
  Loader2,
  ChevronRight,
  CheckCircle2,
  BadgeCheck,
} from "lucide-react";
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { BirthdayCard } from "@/components/hr/birthday-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { useNavigationAccess } from "@/providers/navigation-access";
import { formatCurrency } from "@/lib/utils";
import { downloadCsv } from "@/lib/utils/csv";
import { fetchAllPages } from "@/lib/api/pagination";
import { hrmApi, EmployeeItem } from "@/lib/api/hrm";
import { hropsApi, HRDashboard, AttendanceSummaryRow } from "@/lib/api/hrops";
import {
  hrisApi,
  KPIEvaluation,
  TrainingReportSummary,
  TrainingSchedule,
  EmployeeRequisition,
} from "@/lib/api/hris";
import { hrLettersApi, Letter, ExpiringContract } from "@/lib/api/hrletters";
import { fingerprintApi, FingerprintDevice, FingerprintPunch } from "@/lib/api/fingerprint";
import { payrollApi, PayrollEntry, ShipmentBonus, TeladanReward } from "@/lib/api/payroll";

const getJakartaToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

const diffDaysFromToday = (dateStr?: string) => {
  if (!dateStr) return null;
  const clean = dateStr.slice(0, 10);
  const target = new Date(`${clean}T00:00:00+07:00`).getTime();
  const now = new Date(`${getJakartaToday()}T00:00:00+07:00`).getTime();
  if (Number.isNaN(target) || Number.isNaN(now)) return null;
  return Math.round((target - now) / (24 * 60 * 60 * 1000));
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

const formatCompactIdr = (val: number) => {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(0)}jt`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(0)}rb`;
  return String(val);
};

const CONTRACT_LABEL: Record<string, string> = {
  PERMANENT: "Tetap (PKWTT)",
  CONTRACT_1Y: "Kontrak 1 Tahun",
  PROBATION_3M: "Probation 3 Bulan",
  FREELANCE: "Freelance / Harian",
  PKWTT: "Tetap (PKWTT)",
  PKWT: "Kontrak (PKWT)",
  Magang: "Magang",
};

const LETTER_TYPE_LABEL: Record<string, string> = {
  contract: "Kontrak",
  summons: "Panggilan",
  reprimand: "Teguran",
  warning: "Surat Peringatan (SP)",
  termination: "PHK",
  memo: "Memo Internal",
  overtime_order: "Surat Lembur",
  mutation: "Mutasi",
};

const PIE_COLORS = ["#50b747", "#0ea5e9", "#f59e0b", "#8b5cf6", "#ef4444", "#14b8a6"];

interface UnifiedExpiryAlert {
  key: string;
  employeeName: string;
  title: string;
  category: "Kontrak" | "Dokumen";
  expiresOn: string;
  daysLeft: number;
  href: string;
}

export default function HRDashboardPage() {
  const { canView } = useNavigationAccess();
  const showPayroll = canView("/payroll/runs");

  const initialToday = React.useMemo(() => getJakartaToday(), []);
  const currentYear = Number(initialToday.slice(0, 4)) || new Date().getFullYear();

  const [period, setPeriod] = React.useState(initialToday.slice(0, 7));
  const [year, setYear] = React.useState(currentYear);
  const [structureTab, setStructureTab] = React.useState<"contract" | "kpi">("contract");
  const [attempt, setAttempt] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // HRIS General State
  const [hrDash, setHrDash] = React.useState<HRDashboard | null>(null);
  const [employees, setEmployees] = React.useState<EmployeeItem[]>([]);
  const [attendanceSummary, setAttendanceSummary] = React.useState<AttendanceSummaryRow[]>([]);
  const [kpiEvaluations, setKpiEvaluations] = React.useState<KPIEvaluation[]>([]);
  const [trainingReport, setTrainingReport] = React.useState<TrainingReportSummary | null>(null);
  const [trainingSchedules, setTrainingSchedules] = React.useState<TrainingSchedule[]>([]);
  const [requisitions, setRequisitions] = React.useState<EmployeeRequisition[]>([]);
  const [letters, setLetters] = React.useState<Letter[]>([]);
  const [expiringContracts, setExpiringContracts] = React.useState<ExpiringContract[]>([]);
  const [devices, setDevices] = React.useState<FingerprintDevice[]>([]);
  const [unresolvedPunches, setUnresolvedPunches] = React.useState<FingerprintPunch[]>([]);

  // HRIS Private & Payroll State (STRICTLY populated only when showPayroll === true)
  const [payrollEntries, setPayrollEntries] = React.useState<PayrollEntry[]>([]);
  const [shipmentBonuses, setShipmentBonuses] = React.useState<ShipmentBonus[]>([]);
  const [teladanRewards, setTeladanRewards] = React.useState<TeladanReward[]>([]);

  React.useEffect(() => {
    let alive = true;
    const load = async () => {
      setLoading(true);
      setError(null);

      const generalTasks = [
        hropsApi.dashboard(),
        fetchAllPages(hrmApi.listEmployees),
        hropsApi.attendanceSummary(period),
        hrisApi.listKpiEvaluations({ year }),
        hrisApi.getTrainingReportSummary(year),
        hrisApi.listTrainingSchedules(year),
        hrisApi.listRequisitions(),
        hrLettersApi.list(),
        hrLettersApi.expiringContracts(60),
        fingerprintApi.listDevices(),
        fingerprintApi.listPunches({ unresolved: true }),
      ] as const;

      const [
        dashRes,
        empRes,
        attRes,
        kpiRes,
        trnRepRes,
        trnSchRes,
        reqRes,
        lettersRes,
        expConRes,
        devRes,
        punchRes,
      ] = await Promise.allSettled(generalTasks);

      // Strictly gate payroll API calls behind showPayroll
      let payEntries: PayrollEntry[] = [];
      let bonuses: ShipmentBonus[] = [];
      let teladan: TeladanReward[] = [];
      if (showPayroll) {
        const [pRes, bRes, tRes] = await Promise.allSettled([
          fetchAllPages((p) => payrollApi.listEntries({ ...p, period })),
          payrollApi.listShipmentBonuses({ period }),
          payrollApi.listTeladanRewards(),
        ]);
        if (pRes.status === "fulfilled" && Array.isArray(pRes.value)) payEntries = pRes.value;
        if (bRes.status === "fulfilled" && Array.isArray(bRes.value.data)) bonuses = bRes.value.data;
        if (tRes.status === "fulfilled" && Array.isArray(tRes.value.data)) teladan = tRes.value.data;
      }

      if (!alive) return;

      const dashData = dashRes.status === "fulfilled" ? dashRes.value.data ?? null : null;
      const empData = empRes.status === "fulfilled" && Array.isArray(empRes.value) ? empRes.value : [];
      if (!dashData && empData.length === 0) {
        const reason =
          dashRes.status === "rejected"
            ? dashRes.reason instanceof Error
              ? dashRes.reason.message
              : "Gagal memuat dasbor SDM."
            : "Gagal memuat data karyawan dan dasbor SDM.";
        setError(reason);
      }

      setHrDash(dashData);
      setEmployees(empData);
      setAttendanceSummary(attRes.status === "fulfilled" && Array.isArray(attRes.value.data) ? attRes.value.data : []);
      setKpiEvaluations(kpiRes.status === "fulfilled" && Array.isArray(kpiRes.value.data) ? kpiRes.value.data : []);
      setTrainingReport(trnRepRes.status === "fulfilled" ? trnRepRes.value.data ?? null : null);
      setTrainingSchedules(trnSchRes.status === "fulfilled" && Array.isArray(trnSchRes.value.data) ? trnSchRes.value.data : []);
      setRequisitions(reqRes.status === "fulfilled" && Array.isArray(reqRes.value.data) ? reqRes.value.data : []);
      setLetters(lettersRes.status === "fulfilled" && Array.isArray(lettersRes.value.data) ? lettersRes.value.data : []);
      setExpiringContracts(expConRes.status === "fulfilled" && Array.isArray(expConRes.value.data) ? expConRes.value.data : []);
      setDevices(devRes.status === "fulfilled" && Array.isArray(devRes.value.data) ? devRes.value.data : []);
      setUnresolvedPunches(punchRes.status === "fulfilled" && Array.isArray(punchRes.value.data) ? punchRes.value.data : []);

      setPayrollEntries(showPayroll ? payEntries : []);
      setShipmentBonuses(showPayroll ? bonuses : []);
      setTeladanRewards(showPayroll ? teladan : []);

      setLoading(false);
    };
    load();
    return () => {
      alive = false;
    };
  }, [period, year, showPayroll, attempt]);

  // Workforce computations
  const activeEmployees = React.useMemo(
    () => employees.filter((e) => (e.status || "").toLowerCase() !== "resigned"),
    [employees]
  );

  const activeHeadcount = activeEmployees.length > 0 ? activeEmployees.length : hrDash?.headcount ?? 0;

  const newJoiners30d = React.useMemo(() => {
    if (activeEmployees.length === 0) return hrDash?.newJoiners30d ?? 0;
    return activeEmployees.filter((e) => {
      const d = diffDaysFromToday(e.joinDate);
      return d !== null && d <= 0 && d >= -30;
    }).length;
  }, [activeEmployees, hrDash]);

  const payCycleSplit = React.useMemo(() => {
    let monthly = 0;
    let weekly = 0;
    for (const e of activeEmployees) {
      if ((e.payCycle || "MONTHLY").toUpperCase() === "WEEKLY") weekly++;
      else monthly++;
    }
    return { monthly, weekly };
  }, [activeEmployees]);

  const jobdescAck = React.useMemo(() => {
    if (activeEmployees.length === 0) return { ack: 0, total: 0, pct: 0 };
    const ack = activeEmployees.filter((e) => e.isJobdescAcknowledged).length;
    return { ack, total: activeEmployees.length, pct: Math.round((ack / activeEmployees.length) * 100) };
  }, [activeEmployees]);

  const departmentData = React.useMemo(() => {
    if (activeEmployees.length > 0) {
      const map = new Map<string, number>();
      for (const e of activeEmployees) {
        const key = (e.department || "Lainnya").trim() || "Lainnya";
        map.set(key, (map.get(key) || 0) + 1);
      }
      return Array.from(map.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);
    }
    return hrDash?.byDepartment ?? [];
  }, [activeEmployees, hrDash]);

  const contractData = React.useMemo(() => {
    const map = new Map<string, number>();
    if (activeEmployees.length > 0) {
      for (const e of activeEmployees) {
        const raw = e.contractStatus || e.contractType || "Lainnya";
        const label = CONTRACT_LABEL[raw] || raw;
        map.set(label, (map.get(label) || 0) + 1);
      }
    } else if (hrDash?.byContract) {
      for (const r of hrDash.byContract) {
        const label = CONTRACT_LABEL[r.name] || r.name || "Lainnya";
        map.set(label, (map.get(label) || 0) + r.count);
      }
    }
    return Array.from(map.entries())
      .map(([name, value], idx) => ({ name, value, color: PIE_COLORS[idx % PIE_COLORS.length] }))
      .sort((a, b) => b.value - a.value);
  }, [activeEmployees, hrDash]);

  // KPI Competency stats
  const kpiStats = React.useMemo(() => {
    const total = kpiEvaluations.length;
    const finalized = kpiEvaluations.filter((k) => k.status === "FINALIZED").length;
    const avgScore = total > 0 ? kpiEvaluations.reduce((s, k) => s + (k.totalWeightedScore || 0), 0) / total : 0;
    const grades = new Map<string, number>([
      ["A", 0],
      ["B", 0],
      ["C", 0],
      ["D", 0],
      ["E", 0],
    ]);
    for (const k of kpiEvaluations) {
      const g = (k.finalGrade || "").toUpperCase().slice(0, 1);
      if (g) grades.set(g, (grades.get(g) || 0) + 1);
    }
    const gradeData = Array.from(grades.entries()).map(([grade, count]) => ({ grade, count }));
    const coveragePct = activeHeadcount > 0 ? Math.min(100, Math.round((total / activeHeadcount) * 100)) : 0;
    return { total, finalized, draft: total - finalized, avgScore, gradeData, coveragePct };
  }, [kpiEvaluations, activeHeadcount]);

  // Attendance today
  const presentToday = hrDash?.presentToday ?? 0;
  const attendancePct = activeHeadcount > 0 ? Math.min(100, Math.round((presentToday / activeHeadcount) * 100)) : 0;

  // Requisitions
  const reqStats = React.useMemo(() => {
    const submitted = requisitions.filter((r) => r.status === "SUBMITTED").length;
    const approved = requisitions.filter((r) => r.status === "APPROVED").length;
    const fulfilled = requisitions.filter((r) => r.status === "FULFILLED").length;
    const headcountOpen = requisitions
      .filter((r) => r.status === "SUBMITTED" || r.status === "APPROVED")
      .reduce((s, r) => s + (r.headcountNeeded || 0), 0);
    const priorityRank: Record<string, number> = { URGENT: 0, HIGH: 1, NORMAL: 2 };
    const activeList = [...requisitions]
      .filter((r) => r.status !== "REJECTED" && r.status !== "FULFILLED")
      .sort((a, b) => (priorityRank[a.priority] ?? 3) - (priorityRank[b.priority] ?? 3))
      .slice(0, 5);
    return { submitted, approved, fulfilled, headcountOpen, activeList };
  }, [requisitions]);

  // Unified pending approvals
  const totalPending = (hrDash?.pending?.total ?? 0) + reqStats.submitted;

  // Unified expiring contracts & documents alert list
  const expiringAlerts = React.useMemo<UnifiedExpiryAlert[]>(() => {
    const list: UnifiedExpiryAlert[] = [];
    const seenContractEmp = new Set<string>();

    for (const ec of expiringContracts) {
      if (ec.letter?.employeeId) seenContractEmp.add(ec.letter.employeeId);
      list.push({
        key: `letter-${ec.letter.id}`,
        employeeName: ec.employeeName || ec.letter.employeeName || "-",
        title: `Kontrak ${ec.letter.number || ec.letter.subject || ""}`.trim(),
        category: "Kontrak",
        expiresOn: ec.letter.endDate || "",
        daysLeft: ec.daysLeft,
        href: "/hrm/letters",
      });
    }

    for (const e of activeEmployees) {
      if (!e.contractEndDate || seenContractEmp.has(e.id)) continue;
      const d = diffDaysFromToday(e.contractEndDate);
      if (d !== null && d <= 60) {
        list.push({
          key: `emp-contract-${e.id}`,
          employeeName: e.name,
          title: `Akhir Kontrak (${CONTRACT_LABEL[e.contractStatus || e.contractType] || e.contractStatus || e.contractType})`,
          category: "Kontrak",
          expiresOn: e.contractEndDate,
          daysLeft: d,
          href: "/hrm/employees",
        });
      }
    }

    for (const doc of hrDash?.expiringDocuments ?? []) {
      list.push({
        key: `doc-${doc.documentId}`,
        employeeName: doc.employeeName,
        title: `${doc.title} (${doc.docType})`,
        category: "Dokumen",
        expiresOn: doc.expiresOn,
        daysLeft: doc.daysLeft,
        href: "/hrm/documents",
      });
    }

    return list.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [expiringContracts, activeEmployees, hrDash]);

  // HR Letters stats
  const letterStats = React.useMemo(() => {
    const activeSP = letters.filter((l) => l.type === "warning" && l.status === "issued").length;
    const mutations = letters.filter((l) => l.type === "mutation").length;
    const unack = letters.filter((l) => l.status === "issued" && !l.acknowledgedAt).length;
    const recent = [...letters]
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice(0, 6);
    return { total: letters.length, activeSP, mutations, unack, recent };
  }, [letters]);

  // Fingerprint & Monthly Attendance Summary
  const activeDevices = devices.filter((d) => d.active).length;
  const totalDaysPresentMonth = attendanceSummary.reduce((s, r) => s + (r.daysPresent || 0), 0);
  const totalLateMonth = attendanceSummary.reduce((s, r) => s + (r.lateCount || 0), 0);
  const topLate = React.useMemo(
    () =>
      [...attendanceSummary]
        .filter((r) => (r.lateCount || 0) > 0)
        .sort((a, b) => (b.lateCount || 0) - (a.lateCount || 0))
        .slice(0, 3),
    [attendanceSummary]
  );

  // Training schedules preview
  const avgScheduleScores = React.useMemo(() => {
    const rows = trainingReport?.schedules ?? [];
    if (rows.length === 0) return { content: 0, trainer: 0, facility: 0, applicability: 0 };
    const n = rows.length;
    return {
      content: rows.reduce((s, r) => s + (r.avgContentScore || 0), 0) / n,
      trainer: rows.reduce((s, r) => s + (r.avgTrainerScore || 0), 0) / n,
      facility: rows.reduce((s, r) => s + (r.avgFacilityScore || 0), 0) / n,
      applicability: rows.reduce((s, r) => s + (r.avgApplicabilityScore || 0), 0) / n,
    };
  }, [trainingReport]);

  const upcomingTrainings = React.useMemo(
    () => [...trainingSchedules].sort((a, b) => (b.startDate || "").localeCompare(a.startDate || "")).slice(0, 4),
    [trainingSchedules]
  );

  // Payroll computations (ONLY when showPayroll === true)
  const payrollStats = React.useMemo(() => {
    if (!showPayroll) return null;
    let totalThp = 0;
    let totalBase = 0;
    let totalAllowance = 0;
    let totalDeduction = 0;
    let totalTax = 0;
    let paidCount = 0;
    let approvedCount = 0;
    let draftCount = 0;
    const deptMap = new Map<string, { name: string; thp: number; count: number }>();

    for (const e of payrollEntries) {
      totalThp += e.takeHomePay || 0;
      totalBase += e.baseSalary || 0;
      totalAllowance += e.allowance || 0;
      const ded =
        (e.deductionTax || 0) +
        (e.deductionCoop || 0) +
        (e.deductionAbsence || 0) +
        (e.deductionLate || 0) +
        (e.deductionCanteen || 0) +
        (e.deductionAdvance || 0);
      totalDeduction += ded;
      totalTax += e.deductionTax || 0;

      const st = (e.status || "").toLowerCase();
      if (st === "paid") paidCount++;
      else if (st === "approved") approvedCount++;
      else draftCount++;

      const dKey = (e.department || "Lainnya").trim() || "Lainnya";
      const cur = deptMap.get(dKey) || { name: dKey, thp: 0, count: 0 };
      cur.thp += e.takeHomePay || 0;
      cur.count += 1;
      deptMap.set(dKey, cur);
    }

    const totalShipmentBonus = shipmentBonuses.reduce((s, b) => s + (b.totalBonusAmount || 0), 0);
    const totalTeladanBonus = teladanRewards.reduce((s, t) => s + (t.bonusAmount || 0), 0);
    const deptChart = Array.from(deptMap.values()).sort((a, b) => b.thp - a.thp);

    return {
      count: payrollEntries.length,
      totalThp,
      totalBase,
      totalAllowance,
      totalDeduction,
      totalTax,
      paidCount,
      approvedCount,
      draftCount,
      totalShipmentBonus,
      shipmentBonusCount: shipmentBonuses.length,
      totalTeladanBonus,
      teladanCount: teladanRewards.length,
      deptChart,
    };
  }, [showPayroll, payrollEntries, shipmentBonuses, teladanRewards]);

  const handleExportCsv = () => {
    const rows: (string | number)[][] = [
      ["RINGKASAN SDM & PERSONALIA", `Periode ${period} / Tahun ${year}`, ""],
      ["Karyawan Aktif", "", activeHeadcount],
      ["Bergabung 30 Hari Terakhir", "", newJoiners30d],
      ["Hadir Hari Ini", "", presentToday],
      ["Terlambat Hari Ini", "", hrDash?.lateToday ?? 0],
      ["Belum Absen Hari Ini", "", hrDash?.notClockedInYet ?? 0],
      ["Jam Lembur Bulan Ini", "", hrDash?.overtimeHoursMonth ?? 0],
      ["Permintaan Pending (Total)", "", totalPending],
      ["Kepatuhan Jobdesc (%)", "", jobdescAck.pct],
      ["Peringatan Kontrak/Dokumen (<=60h)", "", expiringAlerts.length],
      ["", "", ""],
      ["SEBARAN DEPARTEMEN", "Jumlah Karyawan", ""],
      ...departmentData.map((d) => [d.name, d.count, ""]),
    ];

    if (showPayroll && payrollStats) {
      rows.push(["", "", ""]);
      rows.push(["RINGKASAN PAYROLL (CONFIDENTIAL)", period, ""]);
      rows.push(["Total Take-Home Pay (THP)", "", payrollStats.totalThp]);
      rows.push(["Total Gaji Pokok", "", payrollStats.totalBase]);
      rows.push(["Total Tunjangan", "", payrollStats.totalAllowance]);
      rows.push(["Total Potongan", "", payrollStats.totalDeduction]);
      rows.push(["Total PPh 21", "", payrollStats.totalTax]);
      rows.push(["Bonus Pengiriman Sales", "", payrollStats.totalShipmentBonus]);
      rows.push(["Reward Karyawan Teladan", "", payrollStats.totalTeladanBonus]);
      rows.push(["", "", ""]);
      rows.push(["BEBAN PAYROLL PER DEPARTEMEN", "Jumlah Entry", "Total THP (IDR)"]);
      for (const d of payrollStats.deptChart) {
        rows.push([d.name, d.count, d.thp]);
      }
    }

    downloadCsv(`dashboard-sdm-${period}.csv`, ["Kategori", "Keterangan", "Nilai"], rows);
  };

  return (
    <div className="erp-page space-y-5">
      <PageHeader
        title="Dashboard SDM & Personalia"
        description={
          showPayroll
            ? "Ringkasan tenaga kerja, kehadiran, evaluasi kompetensi, training tahunan, surat HR, dan ringkasan payroll rahasia."
            : "Ringkasan tenaga kerja, kehadiran, evaluasi kompetensi, training tahunan, permohonan karyawan, dan surat HR."
        }
      >
        <div className="flex items-center gap-1.5 text-xs">
          <Input
            type="month"
            value={period}
            onChange={(e) => {
              const v = e.target.value;
              setPeriod(v);
              if (v.length >= 4) setYear(Number(v.slice(0, 4)) || currentYear);
            }}
            className="h-9 w-36 text-xs"
          />
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="Tahun evaluasi & training"
            className="h-9 rounded-md border border-input bg-background px-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <option key={y} value={y}>
                Tahun {y}
              </option>
            ))}
          </select>
        </div>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={() => setAttempt((n) => n + 1)} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Muat Ulang
        </Button>
        <Button variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-semibold" onClick={handleExportCsv} disabled={loading}>
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </Button>
      </PageHeader>

      <BirthdayCard />

      {error && (
        <div role="alert" className="px-4 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-3">
          <span>{error}</span>
          <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => setAttempt((n) => n + 1)}>
            Coba Lagi
          </Button>
        </div>
      )}

      {loading && !hrDash && employees.length === 0 ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground text-sm">
          <Loader2 className="h-5 w-5 animate-spin mr-2" /> Memuat data SDM & personalia...
        </div>
      ) : (
        <>
          {/* Section 1: 4 Primary HR KPI Cards */}
          <div className="erp-kpi-grid">
            <Card className="hover:border-brand-primary/40 transition-colors">
              <CardContent className="erp-card-body">
                <div className="flex items-start justify-between gap-2">
                  <span className="erp-kpi-label uppercase tracking-wider">Karyawan Aktif</span>
                  <div className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg bg-brand-tint text-brand-primary flex items-center justify-center">
                    <Users className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                </div>
                <div className="mt-2 sm:mt-3">
                  <h3 className="erp-kpi-value">{activeHeadcount} Orang</h3>
                  <p className="erp-kpi-meta mt-1">
                    {newJoiners30d} baru (30h) · {payCycleSplit.monthly} bln / {payCycleSplit.weekly} mgg
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="hover:border-brand-primary/40 transition-colors">
              <CardContent className="erp-card-body">
                <div className="flex items-start justify-between gap-2">
                  <span className="erp-kpi-label uppercase tracking-wider">Kehadiran Hari Ini</span>
                  <div className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <UserCheck className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                </div>
                <div className="mt-2 sm:mt-3">
                  <h3 className="erp-kpi-value">
                    {presentToday}{" "}
                    <span className="text-sm font-semibold text-muted-foreground">({attendancePct}%)</span>
                  </h3>
                  <p className="erp-kpi-meta mt-1">
                    {hrDash?.lateToday ?? 0} terlambat · {hrDash?.notClockedInYet ?? 0} belum absen · {hrDash?.overtimeHoursMonth ?? 0}j lembur
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="hover:border-brand-primary/40 transition-colors">
              <CardContent className="erp-card-body">
                <div className="flex items-start justify-between gap-2">
                  <span className="erp-kpi-label uppercase tracking-wider">Persetujuan Tertunda</span>
                  <div className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                    <Clock className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                </div>
                <div className="mt-2 sm:mt-3">
                  <h3 className={`erp-kpi-value ${totalPending > 0 ? "text-amber-600" : ""}`}>{totalPending} Pengajuan</h3>
                  <p className="erp-kpi-meta mt-1">
                    {hrDash?.pending?.leaves ?? 0} cuti · {hrDash?.pending?.corrections ?? 0} koreksi · {hrDash?.pending?.overtime ?? 0} lembur ·{" "}
                    {hrDash?.pending?.advances ?? 0} kasbon · {reqStats.submitted} req baru
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="hover:border-brand-primary/40 transition-colors">
              <CardContent className="erp-card-body">
                <div className="flex items-start justify-between gap-2">
                  <span className="erp-kpi-label uppercase tracking-wider">Jobdesc & Kontrak</span>
                  <div className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center">
                    <FileCheck2 className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                </div>
                <div className="mt-2 sm:mt-3">
                  <h3 className="erp-kpi-value">
                    {jobdescAck.pct}%{" "}
                    <span className="text-sm font-semibold text-muted-foreground">({jobdescAck.ack}/{jobdescAck.total})</span>
                  </h3>
                  <p className={`erp-kpi-meta mt-1 ${expiringAlerts.length > 0 ? "text-amber-700 font-semibold" : ""}`}>
                    {expiringAlerts.length} kontrak / dokumen berakhir ≤ 60 hari
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Section 2: HRIS Private & Payroll Panel (STRICTLY RBAC GATED) */}
          {showPayroll && payrollStats && (
            <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50/50 via-white to-white">
              <CardHeader className="pb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <CardTitle className="text-sm sm:text-base font-bold flex items-center gap-2 text-brand-dark">
                    <Lock className="h-4 w-4 text-emerald-700" />
                    Ringkasan HRIS Private & Payroll · {period}
                    <Badge variant="success" className="text-[10px]">
                      <ShieldCheck className="h-3 w-3 mr-1" /> Confidential
                    </Badge>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Hanya tampil untuk role yang memiliki izin akses modul Payroll (Owner / Admin / HRIS_PAYROLL).
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                    <Link href="/payroll/runs">Kalkulator Payroll</Link>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                    <Link href="/payroll/compensation">Gaji & Tunjangan</Link>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                    <Link href="/payroll/shipment-bonuses">Bonus Sales</Link>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                    <Link href="/payroll/teladan-rewards">Teladan</Link>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-border bg-white p-3.5 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                      <span>TOTAL TAKE-HOME PAY (THP)</span>
                      <DollarSign className="h-4 w-4 text-emerald-700" />
                    </div>
                    <div className="text-lg font-bold">
                      <MoneyDisplay amount={payrollStats.totalThp} highlight />
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {payrollStats.paidCount} Paid · {payrollStats.approvedCount} Approved · {payrollStats.draftCount} Draft
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-white p-3.5 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                      <span>GAJI POKOK & TUNJANGAN</span>
                      <Wallet className="h-4 w-4 text-brand-primary" />
                    </div>
                    <div className="text-lg font-bold">
                      <MoneyDisplay amount={payrollStats.totalBase + payrollStats.totalAllowance} />
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Pokok: {formatCompactIdr(payrollStats.totalBase)} · Tunj: {formatCompactIdr(payrollStats.totalAllowance)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-white p-3.5 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                      <span>POTONGAN & PPH 21</span>
                      <TrendingDown className="h-4 w-4 text-rose-600" />
                    </div>
                    <div className="text-lg font-bold">
                      <MoneyDisplay amount={payrollStats.totalDeduction} className="text-rose-600" />
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      PPh 21: {formatCompactIdr(payrollStats.totalTax)} · {payrollStats.count} slip
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-white p-3.5 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                      <span>BONUS SALES & TELADAN</span>
                      <Award className="h-4 w-4 text-amber-600" />
                    </div>
                    <div className="text-lg font-bold">
                      <MoneyDisplay amount={payrollStats.totalShipmentBonus + payrollStats.totalTeladanBonus} />
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Sales: {payrollStats.shipmentBonusCount} ({formatCompactIdr(payrollStats.totalShipmentBonus)}) · Teladan:{" "}
                      {payrollStats.teladanCount} ({formatCompactIdr(payrollStats.totalTeladanBonus)})
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="lg:col-span-2 rounded-xl border border-border bg-white p-3.5">
                    <div className="text-xs font-bold text-foreground mb-2">Beban Payroll (THP) per Departemen · {period}</div>
                    <div className="h-[220px] w-full">
                      {payrollStats.deptChart.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                          Belum ada perhitungan payroll pada periode {period}.
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={payrollStats.deptChart} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e1eedd" />
                            <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5c7059" }} />
                            <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5c7059" }} tickFormatter={formatCompactIdr} width={52} />
                            <Tooltip
                              formatter={(value) => formatCurrency(Number(value) || 0)}
                              contentStyle={{ borderRadius: "8px", border: "1px solid #e1eedd", fontSize: "12px" }}
                            />
                            <Bar dataKey="thp" name="Total THP" fill="#22681c" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-white p-3.5 space-y-2.5 text-xs">
                    <div className="font-bold text-foreground">Status Distribusi Payroll</div>
                    <div className="space-y-2">
                      {[
                        { label: "Paid (Terbayar)", count: payrollStats.paidCount, color: "bg-emerald-500" },
                        { label: "Approved (Siap Bayar)", count: payrollStats.approvedCount, color: "bg-sky-500" },
                        { label: "Draft (Belum Final)", count: payrollStats.draftCount, color: "bg-amber-500" },
                      ].map((row) => {
                        const pct = payrollStats.count > 0 ? Math.round((row.count / payrollStats.count) * 100) : 0;
                        return (
                          <div key={row.label} className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="text-muted-foreground">{row.label}</span>
                              <span className="font-bold tabular-nums">
                                {row.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                              <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="pt-2 border-t border-border text-[11px] text-muted-foreground">
                      Total Bonus Pengiriman Sales:{" "}
                      <span className="font-semibold text-foreground">{formatCurrency(payrollStats.totalShipmentBonus)}</span>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Total Reward Teladan Aktif:{" "}
                      <span className="font-semibold text-foreground">{formatCurrency(payrollStats.totalTeladanBonus)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Section 3: Workforce Structure & KPI Evaluations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm sm:text-base font-bold">Sebaran Karyawan per Departemen</CardTitle>
                <CardDescription className="text-xs">Total {activeHeadcount} karyawan aktif.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[250px] w-full pt-2">
                  {departmentData.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-muted-foreground">Belum ada data departemen.</div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={departmentData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e1eedd" />
                        <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5c7059" }} interval={0} />
                        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5c7059" }} allowDecimals={false} />
                        <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e1eedd", fontSize: "12px" }} />
                        <Bar dataKey="count" name="Karyawan" fill="#50b747" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm sm:text-base font-bold">Komposisi Kontrak & Evaluasi KPI</CardTitle>
                  <CardDescription className="text-xs">Status ikatan kerja & distribusi grade tahun {year}.</CardDescription>
                </div>
                <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => setStructureTab("contract")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      structureTab === "contract" ? "bg-brand-primary text-white" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Status Kontrak
                  </button>
                  <button
                    type="button"
                    onClick={() => setStructureTab("kpi")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      structureTab === "kpi" ? "bg-brand-primary text-white" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Evaluasi KPI ({year})
                  </button>
                </div>
              </CardHeader>
              <CardContent>
                {structureTab === "contract" ? (
                  <div className="h-[250px] w-full pt-1">
                    {contractData.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-muted-foreground">Belum ada data kontrak.</div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 h-full items-center">
                        <div className="h-[220px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie data={contractData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2}>
                                {contractData.map((entry, idx) => (
                                  <Cell key={idx} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e1eedd", fontSize: "12px" }} />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                        <ul className="space-y-2 text-xs">
                          {contractData.map((c) => {
                            const pct = activeHeadcount > 0 ? Math.round((c.value / activeHeadcount) * 100) : 0;
                            return (
                              <li key={c.name} className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-2 min-w-0">
                                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                                  <span className="truncate font-medium">{c.name}</span>
                                </span>
                                <span className="font-bold tabular-nums shrink-0">
                                  {c.value} <span className="text-muted-foreground font-normal">({pct}%)</span>
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-lg bg-muted/40 border border-border p-2">
                        <div className="text-[10px] text-muted-foreground">Cakupan Dinilai</div>
                        <div className="text-sm font-bold text-foreground">{kpiStats.coveragePct}%</div>
                        <div className="text-[10px] text-muted-foreground">
                          {kpiStats.total}/{activeHeadcount}
                        </div>
                      </div>
                      <div className="rounded-lg bg-muted/40 border border-border p-2">
                        <div className="text-[10px] text-muted-foreground">Rata-rata Skor</div>
                        <div className="text-sm font-bold text-brand-primary">{kpiStats.avgScore.toFixed(1)}</div>
                        <div className="text-[10px] text-muted-foreground">Skor Tertimbang</div>
                      </div>
                      <div className="rounded-lg bg-muted/40 border border-border p-2">
                        <div className="text-[10px] text-muted-foreground">Status Form</div>
                        <div className="text-sm font-bold text-emerald-700">{kpiStats.finalized} Final</div>
                        <div className="text-[10px] text-muted-foreground">{kpiStats.draft} draft</div>
                      </div>
                    </div>
                    <div className="h-[145px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={kpiStats.gradeData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e1eedd" />
                          <XAxis dataKey="grade" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5c7059" }} />
                          <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5c7059" }} allowDecimals={false} />
                          <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e1eedd", fontSize: "12px" }} />
                          <Bar dataKey="count" name="Karyawan" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="text-right">
                      <Link href="/hrm/competency-evaluations" className="text-xs font-semibold text-brand-primary hover:underline">
                        Kelola Evaluasi Kompetensi →
                      </Link>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Section 4: Training, Requisitions & Fingerprint */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
            {/* Training */}
            <Card className="flex flex-col">
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                    <GraduationCap className="h-4 w-4 text-brand-primary" />
                    Training Tahunan ({year})
                  </CardTitle>
                  <CardDescription className="text-[11px]">Evaluasi & realisasi jadwal.</CardDescription>
                </div>
                <Link href="/hrm/training-reports" className="text-[11px] font-semibold text-brand-primary hover:underline">
                  Laporan
                </Link>
              </CardHeader>
              <CardContent className="space-y-3 text-xs flex-1">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-muted/40 border border-border p-2">
                    <div className="text-sm font-bold">{trainingReport?.totalSchedules ?? trainingSchedules.length}</div>
                    <div className="text-[10px] text-muted-foreground">Jadwal</div>
                  </div>
                  <div className="rounded-lg bg-muted/40 border border-border p-2">
                    <div className="text-sm font-bold text-emerald-700">
                      {(trainingReport?.overallCompletionPct ?? 0).toFixed(0)}%
                    </div>
                    <div className="text-[10px] text-muted-foreground">Evaluasi</div>
                  </div>
                  <div className="rounded-lg bg-muted/40 border border-border p-2">
                    <div className="text-sm font-bold text-brand-primary">
                      {(trainingReport?.overallAvgScore ?? 0).toFixed(1)}/5
                    </div>
                    <div className="text-[10px] text-muted-foreground">Skor Avg</div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {[
                    ["Materi", avgScheduleScores.content],
                    ["Trainer", avgScheduleScores.trainer],
                    ["Fasilitas", avgScheduleScores.facility],
                    ["Aplikabilitas", avgScheduleScores.applicability],
                  ].map(([label, score]) => (
                    <div key={String(label)} className="space-y-0.5">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-muted-foreground">{label}</span>
                        <span className="font-semibold tabular-nums">{Number(score).toFixed(1)} / 5</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div className="h-full rounded-full bg-brand-primary" style={{ width: `${Math.min(100, (Number(score) / 5) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                {upcomingTrainings.length > 0 && (
                  <ul className="divide-y divide-border/60 pt-1 border-t border-border">
                    {upcomingTrainings.map((t) => (
                      <li key={t.id} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{t.title}</div>
                          <div className="text-muted-foreground">{formatShortDate(t.startDate)}</div>
                        </div>
                        <StatusBadge status={t.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* Requisitions */}
            <Card className="flex flex-col">
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                    <UserPlus className="h-4 w-4 text-sky-600" />
                    Permohonan Karyawan Baru
                  </CardTitle>
                  <CardDescription className="text-[11px]">Butuh {reqStats.headcountOpen} orang aktif.</CardDescription>
                </div>
                <Link href="/hrm/requisitions" className="text-[11px] font-semibold text-brand-primary hover:underline">
                  Kelola
                </Link>
              </CardHeader>
              <CardContent className="space-y-3 text-xs flex-1">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-amber-50 border border-amber-200 p-2">
                    <div className="text-sm font-bold text-amber-700">{reqStats.submitted}</div>
                    <div className="text-[10px] text-amber-700">Review</div>
                  </div>
                  <div className="rounded-lg bg-sky-50 border border-sky-200 p-2">
                    <div className="text-sm font-bold text-sky-700">{reqStats.approved}</div>
                    <div className="text-[10px] text-sky-700">Disetujui</div>
                  </div>
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2">
                    <div className="text-sm font-bold text-emerald-700">{reqStats.fulfilled}</div>
                    <div className="text-[10px] text-emerald-700">Terpenuhi</div>
                  </div>
                </div>

                {reqStats.activeList.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground">Tidak ada permohonan aktif saat ini.</div>
                ) : (
                  <ul className="divide-y divide-border/70">
                    {reqStats.activeList.map((r) => (
                      <li key={r.id} className="py-2 flex items-center justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <div className="font-semibold truncate flex items-center gap-1.5">
                            {r.positionTitle}
                            <Badge variant={r.priority === "URGENT" ? "destructive" : r.priority === "HIGH" ? "warning" : "outline"} className="text-[9px] px-1 py-0">
                              {r.priority}
                            </Badge>
                          </div>
                          <div className="text-muted-foreground">
                            {r.department} · Butuh {r.headcountNeeded} org
                          </div>
                        </div>
                        <StatusBadge status={r.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* Fingerprint & Discipline */}
            <Card className="flex flex-col">
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                    <Fingerprint className="h-4 w-4 text-brand-indigo" />
                    Fingerprint & Disiplin
                  </CardTitle>
                  <CardDescription className="text-[11px]">Periode {period}.</CardDescription>
                </div>
                <Link href="/hrm/fingerprint" className="text-[11px] font-semibold text-brand-primary hover:underline">
                  Detail
                </Link>
              </CardHeader>
              <CardContent className="space-y-3 text-xs flex-1">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-muted/40 border border-border p-2.5">
                    <div className="text-[10px] text-muted-foreground">Mesin Aktif</div>
                    <div className="text-sm font-bold text-foreground">
                      {activeDevices} / {devices.length}
                    </div>
                  </div>
                  <div
                    className={`rounded-lg border p-2.5 ${
                      unresolvedPunches.length > 0 ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-emerald-50 border-emerald-200 text-emerald-800"
                    }`}
                  >
                    <div className="text-[10px]">PIN Belum Map</div>
                    <div className="text-sm font-bold">{unresolvedPunches.length} log</div>
                  </div>
                </div>

                <div className="rounded-lg border border-border p-2.5 space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-muted-foreground">Total Hari Hadir</span>
                    <span className="font-bold tabular-nums">{totalDaysPresentMonth} hari</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-muted-foreground">Total Insiden Terlambat</span>
                    <span className={`font-bold tabular-nums ${totalLateMonth > 0 ? "text-amber-700" : "text-emerald-700"}`}>
                      {totalLateMonth} kali
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-foreground">Keterlambatan Tertinggi ({period})</div>
                  {topLate.length === 0 ? (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-[11px] text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      Disiplin baik, tidak ada keterlambatan tercatat.
                    </div>
                  ) : (
                    <ul className="divide-y divide-border/70">
                      {topLate.map((r) => (
                        <li key={r.nip} className="py-1.5 flex items-center justify-between text-[11px]">
                          <span className="truncate font-medium">{r.employeeName}</span>
                          <Badge variant="warning" className="text-[10px]">
                            {r.lateCount}x telat
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Section 5: Expiring Contracts/Docs & HR Letters */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm sm:text-base font-bold flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Kontrak & Dokumen Akan Berakhir ({expiringAlerts.length})
                  </CardTitle>
                  <CardDescription className="text-xs">Batas waktu ≤ 60 hari ke depan atau sudah lewat.</CardDescription>
                </div>
                <Link href="/hrm/employees" className="text-xs font-semibold text-brand-primary hover:underline">
                  Karyawan →
                </Link>
              </CardHeader>
              <CardContent>
                {expiringAlerts.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground">
                    Tidak ada kontrak atau dokumen karyawan yang akan berakhir dalam 60 hari ke depan.
                  </div>
                ) : (
                  <ul className="divide-y divide-border/70 max-h-[280px] overflow-y-auto pr-1">
                    {expiringAlerts.slice(0, 10).map((item) => (
                      <li key={item.key} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <Link href={item.href} className="font-semibold text-foreground hover:text-brand-primary truncate block">
                            {item.employeeName}
                          </Link>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {item.title} · {formatShortDate(item.expiresOn)}
                          </div>
                        </div>
                        <div className="shrink-0 flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px]">
                            {item.category}
                          </Badge>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                              item.daysLeft < 0
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            {item.daysLeft < 0 ? `Lewat ${Math.abs(item.daysLeft)}h` : `${item.daysLeft}h lagi`}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm sm:text-base font-bold flex items-center gap-1.5">
                    <FileText className="h-4 w-4 text-brand-primary" />
                    Mutasi, Peringatan & Surat HR
                  </CardTitle>
                  <CardDescription className="text-xs">Riwayat surat resmi & kepatuhan tanda terima.</CardDescription>
                </div>
                <Link href="/hrm/letters" className="text-xs font-semibold text-brand-primary hover:underline">
                  Lihat Semua →
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-muted/40 border border-border p-2">
                    <div className="font-bold">{letterStats.total}</div>
                    <div className="text-[10px] text-muted-foreground">Total</div>
                  </div>
                  <div className="rounded-lg bg-rose-50 border border-rose-200 p-2">
                    <div className="font-bold text-rose-700">{letterStats.activeSP}</div>
                    <div className="text-[10px] text-rose-700">SP Aktif</div>
                  </div>
                  <div className="rounded-lg bg-sky-50 border border-sky-200 p-2">
                    <div className="font-bold text-sky-700">{letterStats.mutations}</div>
                    <div className="text-[10px] text-sky-700">Mutasi</div>
                  </div>
                  <div className="rounded-lg bg-amber-50 border border-amber-200 p-2">
                    <div className="font-bold text-amber-700">{letterStats.unack}</div>
                    <div className="text-[10px] text-amber-700">Blm Akui</div>
                  </div>
                </div>

                {letterStats.recent.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground">Belum ada surat HR yang diterbitkan.</div>
                ) : (
                  <ul className="divide-y divide-border/70">
                    {letterStats.recent.map((l) => (
                      <li key={l.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground truncate">
                            {l.employeeName || "Internal"} ·{" "}
                            <span className="font-normal text-muted-foreground">{LETTER_TYPE_LABEL[l.type] || l.type}</span>
                          </div>
                          <div className="text-[11px] text-muted-foreground font-mono truncate">
                            {l.number || "DRAFT"} · {formatShortDate(l.date)}
                          </div>
                        </div>
                        <StatusBadge status={l.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Section 6: Quick Links */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm sm:text-base font-bold flex items-center gap-2">
                <BadgeCheck className="h-4 w-4 text-brand-primary" />
                Akses Cepat SDM & Personalia
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {[
                  { title: "Data Karyawan", desc: "Profil, kontrak & jobdesc", href: "/hrm/employees", icon: Users },
                  { title: "Evaluasi Kompetensi", desc: "KPI tahunan satu arah", href: "/hrm/competency-evaluations", icon: Award },
                  { title: "Jadwal Training", desc: "Rencana & peserta tahunan", href: "/hrm/training-schedules", icon: GraduationCap },
                  { title: "Permohonan Karyawan", desc: "Pengajuan tenaga baru", href: "/hrm/requisitions", icon: UserPlus },
                  { title: "Absensi Fingerprint", desc: "Mesin & pemetaan PIN", href: "/hrm/fingerprint", icon: Fingerprint },
                  { title: "Mutasi & Surat HR", desc: "Kontrak, SP & SK mutasi", href: "/hrm/letters", icon: FileText },
                  ...(showPayroll
                    ? [
                        { title: "Rekap Payroll", desc: "Kalkulator gaji bulanan/mingguan", href: "/payroll/runs", icon: DollarSign },
                        { title: "Gaji & Tunjangan", desc: "Master kompensasi rahasia", href: "/payroll/compensation", icon: Wallet },
                      ]
                    : []),
                ].map((q) => {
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
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-foreground truncate">{q.title}</div>
                        <div className="text-[10px] text-muted-foreground truncate">{q.desc}</div>
                      </div>
                      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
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
