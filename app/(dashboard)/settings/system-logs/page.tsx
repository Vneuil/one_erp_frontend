"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ServerCrash,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SearchSelect } from "@/components/ui/search-select";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { Stat, td, th, thr, today, monthStart, selectCls, ReportState } from "@/components/reports/report-ui";
import { ACTION_BADGE_CLS, ChangeDetailDialog } from "@/components/activity-log/change-detail-dialog";
import { useConfirmDelete } from "@/components/shared/global-modal";
import { useNavigationAccess } from "@/providers/navigation-access";
import {
  ActivityLogItem,
  DataChangeNotificationRule,
  DataChangeReportSummary,
  SUB_ACTION_LABELS,
  formatDiffValue,
  getActionLabel,
  getActorTypeLabel,
  getModuleLabel,
  getSubActionLabel,
} from "@/lib/api/activity-log";
import { systemLogsApi, SystemLogEntry } from "@/lib/api/system-logs";

const AUTO_REFRESH_MS = 15000;
type TabKey = "activities" | "analytics" | "errors" | "rules";

const ACTOR_BADGE_CLS: Record<string, string> = {
  ai: "bg-purple-50 text-purple-700 border-purple-200",
  public: "bg-teal-50 text-teal-700 border-teal-200",
  device: "bg-orange-50 text-orange-700 border-orange-200",
  webhook: "bg-cyan-50 text-cyan-700 border-cyan-200",
  system: "bg-slate-100 text-slate-700 border-slate-300",
};

function formatDateTimeWIB(iso?: string): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

function RuleEditorCard({
  title,
  description,
  initialRule,
  availableRoles,
  onSave,
  onDelete,
}: {
  title: string;
  description?: string;
  initialRule: DataChangeNotificationRule;
  availableRoles: string[];
  onSave: (rule: DataChangeNotificationRule, emailsText: string) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [rule, setRule] = React.useState<DataChangeNotificationRule>(initialRule);
  const [emailsText, setEmailsText] = React.useState((initialRule.targetEmails || []).join(", "));
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setRule(initialRule);
    setEmailsText((initialRule.targetEmails || []).join(", "));
  }, [initialRule]);

  const toggleRole = (roleName: string) => {
    const key = roleName.toLowerCase();
    const exists = rule.targetRoles.some((r) => r.toLowerCase() === key);
    setRule((prev) => ({
      ...prev,
      targetRoles: exists
        ? prev.targetRoles.filter((r) => r.toLowerCase() !== key)
        : [...prev.targetRoles, key],
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(rule, emailsText);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-border shadow-2xs">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-bold">{title}</CardTitle>
            {description && <CardDescription className="text-xs mt-0.5">{description}</CardDescription>}
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={rule.isEnabled}
              onChange={(e) => setRule((prev) => ({ ...prev, isEnabled: e.target.checked }))}
              className="h-4 w-4 rounded border-border accent-brand-primary"
            />
            Aktif
          </label>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        <div className="flex flex-wrap gap-4">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={rule.notifyCreate}
              disabled={!rule.isEnabled}
              onChange={(e) => setRule((prev) => ({ ...prev, notifyCreate: e.target.checked }))}
              className="h-4 w-4 accent-emerald-600"
            />
            Tambah (Create)
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={rule.notifyUpdate}
              disabled={!rule.isEnabled}
              onChange={(e) => setRule((prev) => ({ ...prev, notifyUpdate: e.target.checked }))}
              className="h-4 w-4 accent-amber-600"
            />
            Ubah (Update)
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={rule.notifyDelete}
              disabled={!rule.isEnabled}
              onChange={(e) => setRule((prev) => ({ ...prev, notifyDelete: e.target.checked }))}
              className="h-4 w-4 accent-rose-600"
            />
            Hapus (Delete)
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={rule.excludeSelf}
              disabled={!rule.isEnabled}
              onChange={(e) => setRule((prev) => ({ ...prev, excludeSelf: e.target.checked }))}
              className="h-4 w-4 accent-brand-primary"
            />
            Jangan kirim ke pelaku perubahan sendiri
          </label>
        </div>

        <div className="space-y-1.5">
          <div className="font-semibold">Role Penerima Notifikasi</div>
          <div className="flex flex-wrap gap-1.5">
            {availableRoles.map((roleName) => {
              const active = rule.targetRoles.some((r) => r.toLowerCase() === roleName.toLowerCase());
              return (
                <button
                  key={roleName}
                  type="button"
                  onClick={() => toggleRole(roleName)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-brand-primary text-white border-brand-primary"
                      : "bg-white text-muted-foreground border-border hover:text-foreground"
                  }`}
                >
                  {roleName}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Catatan: Notifikasi lonceng hanya dikirim untuk aksi mutasi data (Tambah / Ubah / Hapus), tidak untuk aktivitas Baca/Auth.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="font-semibold block">Email Penerima Tambahan (pisahkan dengan koma)</label>
          <Input
            placeholder="mis. audit@perusahaan.com, direktur@perusahaan.com"
            value={emailsText}
            onChange={(e) => setEmailsText(e.target.value)}
            className="h-9 text-xs"
          />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border">
          <div className="text-[11px] text-muted-foreground">
            {rule.updatedByEmail ? `Terakhir diubah oleh ${rule.updatedByEmail}` : "Menggunakan konfigurasi default"}
          </div>
          <div className="flex items-center gap-2">
            {onDelete && (
              <Button variant="outline" size="sm" className="h-8 text-xs text-rose-600 hover:text-rose-700 gap-1" onClick={onDelete}>
                <Trash2 className="h-3.5 w-3.5" />
                Hapus Override
              </Button>
            )}
            <Button size="sm" className="h-8 text-xs gap-1.5" onClick={handleSave} disabled={saving}>
              <Save className="h-3.5 w-3.5" />
              {saving ? "Menyimpan..." : "Simpan Aturan"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SystemLogsInner() {
  const confirmDelete = useConfirmDelete();
  const searchParams = useSearchParams();
  const { isAdminOrOwner } = useNavigationAccess();

  const initialTabParam = searchParams.get("tab");
  const initialTab: TabKey =
    initialTabParam === "analytics" || initialTabParam === "errors" || initialTabParam === "rules"
      ? initialTabParam
      : "activities";

  const [activeTab, setActiveTab] = React.useState<TabKey>(initialTab);
  const [autoRefresh, setAutoRefresh] = React.useState(false);

  // Shared filters for Activities & Analytics tabs
  const [fromDate, setFromDate] = React.useState(monthStart);
  const [toDate, setToDate] = React.useState(today);
  const [moduleFilter, setModuleFilter] = React.useState("");
  const [actionFilter, setActionFilter] = React.useState("");
  const [subActionFilter, setSubActionFilter] = React.useState("");
  const [actorTypeFilter, setActorTypeFilter] = React.useState("");
  const [userFilter, setUserFilter] = React.useState("");
  const [onlyMutations, setOnlyMutations] = React.useState(false);
  const [searchInput, setSearchInput] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [perPage, setPerPage] = React.useState(25);
  const [showReadInChart, setShowReadInChart] = React.useState(true);

  // Data state
  const [logs, setLogs] = React.useState<ActivityLogItem[]>([]);
  const [summary, setSummary] = React.useState<DataChangeReportSummary | null>(null);
  const [totalItems, setTotalItems] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loadingLogs, setLoadingLogs] = React.useState(true);
  const [logError, setLogError] = React.useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = React.useState(false);
  const [exportingExcel, setExportingExcel] = React.useState(false);

  // Detail dialog state
  const [selectedLogId, setSelectedLogId] = React.useState<string | null>(null);
  const [detailOpen, setDetailOpen] = React.useState(false);

  // Server errors tab state
  const [errorEntries, setErrorEntries] = React.useState<SystemLogEntry[]>([]);
  const [loadingErrors, setLoadingErrors] = React.useState(false);
  const [serverErrorLoadErr, setServerErrorLoadErr] = React.useState<string | null>(null);
  const [expandedErrorId, setExpandedErrorId] = React.useState<string | null>(null);

  // Rules tab state
  const [rules, setRules] = React.useState<DataChangeNotificationRule[]>([]);
  const [availableRoles, setAvailableRoles] = React.useState<string[]>(["admin", "superadmin", "owner", "manager", "staff"]);
  const [availableModules, setAvailableModules] = React.useState<string[]>([]);
  const [rulesLoading, setRulesLoading] = React.useState(false);
  const [rulesMessage, setRulesMessage] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [newModule, setNewModule] = React.useState("");

  // Sync URL query params
  React.useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "activities" || t === "analytics" || t === "errors" || t === "rules") {
      setActiveTab(t);
    }
    const logId = searchParams.get("logId");
    if (logId && isAdminOrOwner) {
      setSelectedLogId(logId);
      setDetailOpen(true);
    }
  }, [searchParams, isAdminOrOwner]);

  // Debounce search text
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const filterParams = React.useMemo(
    () => ({
      from: fromDate || undefined,
      to: toDate || undefined,
      module: moduleFilter || undefined,
      action: actionFilter || undefined,
      subAction: subActionFilter || undefined,
      actorType: actorTypeFilter || undefined,
      userEmail: userFilter || undefined,
      onlyMutations: onlyMutations || undefined,
      search: search || undefined,
    }),
    [fromDate, toDate, moduleFilter, actionFilter, subActionFilter, actorTypeFilter, userFilter, onlyMutations, search]
  );

  const fetchActivitiesAndSummary = React.useCallback(() => {
    if (!isAdminOrOwner) return;
    setLoadingLogs(true);
    setLogError(null);
    Promise.all([
      systemLogsApi.listActivities({ ...filterParams, page, perPage }),
      systemLogsApi.summary(filterParams),
    ])
      .then(([listRes, sumRes]) => {
        setLogs(listRes.data || []);
        setTotalItems(listRes.meta?.totalItems ?? (listRes.data?.length || 0));
        setTotalPages(Math.max(1, listRes.meta?.totalPages ?? 1));
        setSummary(sumRes.data || null);
      })
      .catch((err) => {
        setLogError(
          err instanceof Error
            ? err.message
            : "Gagal memuat System Logs. Pastikan akun Anda adalah Admin atau Owner."
        );
      })
      .finally(() => setLoadingLogs(false));
  }, [isAdminOrOwner, filterParams, page, perPage]);

  const fetchErrors = React.useCallback(() => {
    if (!isAdminOrOwner) return;
    setLoadingErrors(true);
    setServerErrorLoadErr(null);
    systemLogsApi
      .listErrors({ limit: 200 })
      .then((res) => {
        setErrorEntries(res.data?.entries || []);
      })
      .catch((err) => {
        setServerErrorLoadErr(
          err instanceof Error
            ? err.message
            : "Gagal memuat server error logs."
        );
      })
      .finally(() => setLoadingErrors(false));
  }, [isAdminOrOwner]);

  const fetchRules = React.useCallback(() => {
    if (!isAdminOrOwner) return;
    setRulesLoading(true);
    systemLogsApi
      .listNotificationRules()
      .then((res) => {
        setRules(res.data?.rules || []);
        setAvailableRoles(res.data?.availableRoles || ["admin", "superadmin", "owner", "manager", "staff"]);
        setAvailableModules(res.data?.availableModules || []);
      })
      .catch(() => {
        setRulesMessage({ type: "err", text: "Gagal memuat aturan notifikasi." });
      })
      .finally(() => setRulesLoading(false));
  }, [isAdminOrOwner]);

  React.useEffect(() => {
    if (!isAdminOrOwner) return;
    if (activeTab === "activities" || activeTab === "analytics") {
      fetchActivitiesAndSummary();
    } else if (activeTab === "errors") {
      fetchErrors();
    } else if (activeTab === "rules") {
      fetchRules();
    }
  }, [isAdminOrOwner, activeTab, fetchActivitiesAndSummary, fetchErrors, fetchRules]);

  React.useEffect(() => {
    if (!isAdminOrOwner || !autoRefresh) return;
    const interval = setInterval(() => {
      if (activeTab === "errors") {
        fetchErrors();
      } else if (activeTab === "activities" || activeTab === "analytics") {
        fetchActivitiesAndSummary();
      }
    }, AUTO_REFRESH_MS);
    return () => clearInterval(interval);
  }, [isAdminOrOwner, autoRefresh, activeTab, fetchErrors, fetchActivitiesAndSummary]);

  const resetFilters = () => {
    setFromDate(monthStart());
    setToDate(today());
    setModuleFilter("");
    setActionFilter("");
    setSubActionFilter("");
    setActorTypeFilter("");
    setUserFilter("");
    setOnlyMutations(false);
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const handleRefresh = () => {
    if (activeTab === "errors") fetchErrors();
    else if (activeTab === "rules") fetchRules();
    else fetchActivitiesAndSummary();
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      await systemLogsApi.exportCsv(filterParams);
    } catch {
      setLogError("Gagal mengekspor CSV System Logs.");
    } finally {
      setExportingCsv(false);
    }
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      const [ExcelJS, allRes] = await Promise.all([
        import("exceljs"),
        systemLogsApi.listActivities({ ...filterParams, page: 1, perPage: 2000 }),
      ]);
      const workbook = new ExcelJS.Workbook();
      workbook.creator = "One ERP";
      workbook.created = new Date();

      const sumSheet = workbook.addWorksheet("Ringkasan");
      sumSheet.columns = [
        { header: "Metrik", key: "metric", width: 28 },
        { header: "Nilai", key: "value", width: 20 },
      ];
      sumSheet.addRows([
        { metric: "Periode Dari", value: fromDate || "-" },
        { metric: "Periode Sampai", value: toDate || "-" },
        { metric: "Total Aktivitas", value: summary?.totalChanges ?? 0 },
        { metric: "Tambah (CREATE)", value: summary?.totalCreate ?? 0 },
        { metric: "Baca / Export / Print (READ)", value: summary?.totalRead ?? 0 },
        { metric: "Ubah (UPDATE)", value: summary?.totalUpdate ?? 0 },
        { metric: "Hapus (DELETE)", value: summary?.totalDelete ?? 0 },
        { metric: "Autentikasi (AUTH)", value: summary?.totalAuth ?? 0 },
        { metric: "Pengguna Aktif", value: summary?.uniqueUsers ?? 0 },
        { metric: "Modul Terdampak", value: summary?.uniqueModules ?? 0 },
      ]);
      sumSheet.getRow(1).font = { bold: true };

      if (summary?.byModule?.length) {
        sumSheet.addRow({});
        const hdr = sumSheet.addRow(["Modul", "Total", "Tambah", "Baca", "Ubah", "Hapus", "Auth"]);
        hdr.font = { bold: true };
        summary.byModule.forEach((m) => {
          sumSheet.addRow([getModuleLabel(m.module), m.total, m.create, m.read, m.update, m.delete, m.auth]);
        });
      }

      const detailSheet = workbook.addWorksheet("Detail System Logs");
      detailSheet.columns = [
        { header: "Waktu (WIB)", key: "waktu", width: 22 },
        { header: "Pengguna", key: "pengguna", width: 24 },
        { header: "Email", key: "email", width: 26 },
        { header: "Pelaku", key: "pelaku", width: 14 },
        { header: "Aksi", key: "aksi", width: 12 },
        { header: "Sub-Aksi", key: "subAksi", width: 18 },
        { header: "Modul", key: "modul", width: 20 },
        { header: "Tabel Entitas", key: "entitas", width: 24 },
        { header: "Label Dokumen", key: "label", width: 24 },
        { header: "Tabel Induk", key: "induk", width: 24 },
        { header: "Ringkasan", key: "ringkasan", width: 42 },
        { header: "Detail Diff", key: "diff", width: 55 },
        { header: "Status", key: "status", width: 10 },
        { header: "Durasi (ms)", key: "durasi", width: 12 },
        { header: "IP", key: "ip", width: 15 },
      ];
      detailSheet.getRow(1).font = { bold: true };
      (allRes.data || []).forEach((item) => {
        const diffStr = (item.changes || [])
          .map((c) => `${c.label}: ${formatDiffValue(c.oldValue)} → ${formatDiffValue(c.newValue)}`)
          .join(" | ");
        detailSheet.addRow({
          waktu: formatDateTimeWIB(item.createdAt),
          pengguna: item.userName || item.userEmail || "-",
          email: item.userEmail || "-",
          pelaku: getActorTypeLabel(item.actorType, item.viaAi),
          aksi: getActionLabel(item.action, item.method),
          subAksi: getSubActionLabel(item.subAction) || "-",
          modul: getModuleLabel(item.module),
          entitas: item.entityTable || "-",
          label: item.entityLabel || "-",
          induk: item.parentEntityTable ? `${item.parentEntityTable} (${item.parentEntityId || "-"})` : "-",
          ringkasan: item.summary || `${item.method} ${item.path}`,
          diff: diffStr || "-",
          status: item.statusCode,
          durasi: item.durationMs ?? 0,
          ip: item.ipAddress || "-",
        });
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `system-logs-crud-${fromDate || "awal"}-${toDate || "akhir"}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setLogError("Gagal mengekspor Excel System Logs.");
    } finally {
      setExportingExcel(false);
    }
  };

  const handleSaveRule = async (rule: DataChangeNotificationRule, emailsText: string) => {
    setRulesMessage(null);
    const targetEmails = emailsText.split(",").map((s) => s.trim()).filter(Boolean);
    try {
      await systemLogsApi.upsertNotificationRule({
        module: rule.module,
        isEnabled: rule.isEnabled,
        notifyCreate: rule.notifyCreate,
        notifyUpdate: rule.notifyUpdate,
        notifyDelete: rule.notifyDelete,
        targetRoles: rule.targetRoles,
        targetEmails,
        excludeSelf: rule.excludeSelf,
      });
      setRulesMessage({ type: "ok", text: `Aturan notifikasi untuk "${getModuleLabel(rule.module)}" berhasil disimpan.` });
      fetchRules();
    } catch {
      setRulesMessage({ type: "err", text: "Gagal menyimpan aturan notifikasi." });
    }
  };

  const handleDeleteRule = async (mod: string) => {
    if (!(await confirmDelete("aturan notifikasi modul"))) return;
    setRulesMessage(null);
    try {
      await systemLogsApi.deleteNotificationRule(mod);
      setRulesMessage({ type: "ok", text: `Override modul "${getModuleLabel(mod)}" dihapus (kembali ke aturan global).` });
      fetchRules();
    } catch {
      setRulesMessage({ type: "err", text: "Gagal menghapus override modul." });
    }
  };

  const handleAddOverride = async () => {
    if (!newModule) return;
    setRulesMessage(null);
    const globalRule = rules.find((r) => r.module === "*");
    try {
      await systemLogsApi.upsertNotificationRule({
        module: newModule,
        isEnabled: true,
        notifyCreate: globalRule?.notifyCreate ?? true,
        notifyUpdate: globalRule?.notifyUpdate ?? true,
        notifyDelete: globalRule?.notifyDelete ?? true,
        targetRoles: globalRule?.targetRoles ?? ["admin", "superadmin", "owner"],
        targetEmails: globalRule?.targetEmails ?? [],
        excludeSelf: globalRule?.excludeSelf ?? false,
      });
      setNewModule("");
      setRulesMessage({ type: "ok", text: `Aturan khusus untuk modul "${getModuleLabel(newModule)}" berhasil ditambahkan.` });
      fetchRules();
    } catch {
      setRulesMessage({ type: "err", text: "Gagal menambahkan override modul." });
    }
  };

  const chartData = React.useMemo(
    () =>
      (summary?.byDay || []).map((d) => ({
        date: d.date.slice(5),
        Tambah: d.create,
        ...(showReadInChart ? { Baca: d.read } : {}),
        Ubah: d.update,
        Hapus: d.delete,
        Auth: d.auth,
      })),
    [summary, showReadInChart]
  );

  const errorColumns: Column<SystemLogEntry>[] = [
    {
      key: "time",
      header: "Waktu",
      render: (e) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {new Date(e.time).toLocaleString("id-ID")}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (e) => (
        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold border bg-rose-50 text-rose-700 border-rose-200">
          {e.status}
        </span>
      ),
    },
    {
      key: "method",
      header: "Method",
      render: (e) => <span className="text-xs font-semibold text-foreground">{e.method}</span>,
    },
    {
      key: "path",
      header: "Endpoint",
      render: (e) => <span className="font-mono text-[11px] text-muted-foreground">{e.path}</span>,
    },
    {
      key: "userEmail",
      header: "Pengguna",
      render: (e) => <span className="text-xs text-foreground">{e.userEmail || "-"}</span>,
    },
    {
      key: "message",
      header: "Pesan Error",
      render: (e) => (
        <button
          type="button"
          onClick={() => setExpandedErrorId((cur) => (cur === e.id ? null : e.id))}
          className="text-left text-xs text-rose-700 hover:underline line-clamp-1 max-w-md cursor-pointer"
          title="Klik untuk lihat detail lengkap"
        >
          {e.message}
        </button>
      ),
    },
  ];

  const expandedError = errorEntries.find((e) => e.id === expandedErrorId);
  const serverErrCount = Math.max(summary?.serverErrorCount ?? 0, errorEntries.length);

  if (!isAdminOrOwner) {
    return (
      <div className="max-w-lg mx-auto mt-16 p-6 rounded-xl border border-rose-200 bg-rose-50/70 text-center space-y-2">
        <ShieldAlert className="h-9 w-9 text-rose-600 mx-auto" />
        <h2 className="text-base font-bold text-rose-800">Akses Ditolak</h2>
        <p className="text-xs text-rose-700 leading-relaxed">
          Halaman <strong>System Logs</strong> (seluruh aktivitas CRUD, analitik audit, aturan notifikasi, dan server error logs) hanya dapat diakses oleh <strong>Admin</strong> dan <strong>Owner</strong> perusahaan.
        </p>
      </div>
    );
  }

  const globalRule: DataChangeNotificationRule = rules.find((r) => r.module === "*") || {
    id: "",
    module: "*",
    isEnabled: true,
    notifyCreate: true,
    notifyUpdate: true,
    notifyDelete: true,
    targetRoles: ["admin", "superadmin", "owner"],
    targetEmails: [],
    excludeSelf: false,
  };
  const overrideRules = rules.filter((r) => r.module !== "*");
  const unusedModules = availableModules.filter((m) => !overrideRules.some((r) => r.module === m));

  return (
    <div className="space-y-5">
      <PageHeader
        title="System Logs"
        description="Pusat audit terpadu seluruh aktivitas CRUD (Create, Read/Print/Export, Update, Delete), autentikasi, form publik, mesin absensi, analitik perubahan, dan error server. Khusus Admin & Owner."
      >
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button
            variant={autoRefresh ? "gradient" : "outline"}
            size="sm"
            className="h-9 gap-1.5 text-xs font-semibold"
            onClick={() => setAutoRefresh((v) => !v)}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${autoRefresh ? "animate-spin" : ""}`} />
            {autoRefresh ? "Live 15s" : "Auto-Refresh"}
          </Button>
          <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleRefresh}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {(activeTab === "activities" || activeTab === "analytics") && (
            <>
              <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleExportCsv} disabled={exportingCsv}>
                <Download className="h-3.5 w-3.5" />
                {exportingCsv ? "Ekspor..." : "CSV"}
              </Button>
              <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleExportExcel} disabled={exportingExcel}>
                <FileSpreadsheet className="h-3.5 w-3.5" />
                {exportingExcel ? "Menyiapkan..." : "Excel"}
              </Button>
              <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" />
                Cetak
              </Button>
            </>
          )}
        </div>
      </PageHeader>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-2 print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab("activities")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
            activeTab === "activities" ? "bg-brand-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          Semua Aktivitas CRUD
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("analytics")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
            activeTab === "analytics" ? "bg-brand-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          Analitik &amp; Rekap CRUD
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("errors")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
            activeTab === "errors" ? "bg-brand-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
          }`}
        >
          <ServerCrash className="h-3.5 w-3.5" />
          Server Error 500
          {serverErrCount > 0 && (
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${activeTab === "errors" ? "bg-white/25 text-white" : "bg-rose-100 text-rose-700"}`}>
              {serverErrCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("rules")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
            activeTab === "rules" ? "bg-brand-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          Aturan Notifikasi
        </button>
      </div>

      {/* Shared Filter Bar & KPI Strip for Activities & Analytics */}
      {(activeTab === "activities" || activeTab === "analytics") && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <Stat label="Total Aktivitas">{(summary?.totalChanges ?? 0).toLocaleString("id-ID")}</Stat>
            <Stat label="Tambah (Create)">
              <span className="text-emerald-600">{(summary?.totalCreate ?? 0).toLocaleString("id-ID")}</span>
            </Stat>
            <Stat label="Baca (Read/Export)">
              <span className="text-sky-600">{(summary?.totalRead ?? 0).toLocaleString("id-ID")}</span>
            </Stat>
            <Stat label="Ubah (Update)">
              <span className="text-amber-600">{(summary?.totalUpdate ?? 0).toLocaleString("id-ID")}</span>
            </Stat>
            <Stat label="Hapus (Delete)">
              <span className="text-rose-600">{(summary?.totalDelete ?? 0).toLocaleString("id-ID")}</span>
            </Stat>
            <Stat label="Auth / Sesi">
              <span className="text-slate-600">{(summary?.totalAuth ?? 0).toLocaleString("id-ID")}</span>
            </Stat>
          </div>

          <Card className="border-border shadow-2xs print:hidden">
            <CardContent className="p-3.5 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
                <div className="relative lg:col-span-2">
                  <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
                  <Input
                    placeholder="Cari user, modul, dokumen, endpoint, atau diff..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="h-9 text-xs pl-8"
                  />
                </div>
                <Input
                  type="date"
                  value={fromDate}
                  max={toDate}
                  onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
                  className="h-9 text-xs"
                  title="Dari tanggal"
                />
                <Input
                  type="date"
                  value={toDate}
                  min={fromDate}
                  onChange={(e) => { setToDate(e.target.value); setPage(1); }}
                  className="h-9 text-xs"
                  title="Sampai tanggal"
                />
                <select
                  className={selectCls}
                  value={actionFilter}
                  onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
                >
                  <option value="">Semua Aksi</option>
                  <option value="CREATE">Tambah (CREATE)</option>
                  <option value="READ">Baca / Export / Print (READ)</option>
                  <option value="UPDATE">Ubah / Approval (UPDATE)</option>
                  <option value="DELETE">Hapus (DELETE)</option>
                  <option value="AUTH">Autentikasi (AUTH)</option>
                </select>
                <select
                  className={selectCls}
                  value={subActionFilter}
                  onChange={(e) => { setSubActionFilter(e.target.value); setPage(1); }}
                >
                  <option value="">Semua Sub-Aksi</option>
                  {Object.entries(SUB_ACTION_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>{lbl}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-center">
                <SearchSelect
                  value={moduleFilter}
                  onChange={(e) => { setModuleFilter(e.target.value); setPage(1); }}
                  className={selectCls}
                >
                  <option value="">Semua Modul</option>
                  {(summary?.availableModules || []).map((m) => (
                    <option key={m} value={m}>{getModuleLabel(m)}</option>
                  ))}
                </SearchSelect>
                <select
                  className={selectCls}
                  value={userFilter}
                  onChange={(e) => { setUserFilter(e.target.value); setPage(1); }}
                >
                  <option value="">Semua Pengguna</option>
                  {(summary?.availableUsers || []).map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
                <select
                  className={selectCls}
                  value={actorTypeFilter}
                  onChange={(e) => { setActorTypeFilter(e.target.value); setPage(1); }}
                >
                  <option value="">Semua Tipe Pelaku</option>
                  <option value="user">Pengguna</option>
                  <option value="ai">via AI</option>
                  <option value="public">Form Publik</option>
                  <option value="device">Mesin Absensi</option>
                  <option value="webhook">Webhook</option>
                </select>
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onlyMutations}
                    onChange={(e) => { setOnlyMutations(e.target.checked); setPage(1); }}
                    className="h-4 w-4 accent-brand-primary"
                  />
                  Hanya Mutasi (Sembunyikan Read)
                </label>
                <div className="flex justify-end">
                  <Button variant="ghost" size="sm" className="h-8 text-xs gap-1" onClick={resetFilters}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Filter
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* TAB 1: ALL CRUD ACTIVITIES */}
      {activeTab === "activities" && (
        <div className="bg-white rounded-xl border border-border shadow-xs overflow-hidden p-4 space-y-3">
          {logError && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {logError}
            </div>
          )}

          {loadingLogs ? (
            <div className="py-10 text-center text-xs text-muted-foreground">Memuat seluruh log aktivitas CRUD...</div>
          ) : logs.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground space-y-2">
              <Activity className="h-8 w-8 text-muted-foreground/40 mx-auto" />
              <p>Belum ada aktivitas tercatat untuk filter ini.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto border border-border rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className={th}>Waktu (WIB)</th>
                      <th className={th}>Pengguna / Pelaku</th>
                      <th className={th}>Aksi</th>
                      <th className={th}>Modul</th>
                      <th className={th}>Entitas, Ringkasan &amp; Diff</th>
                      <th className={th}>HTTP / Durasi</th>
                      <th className={`${thr} print:hidden`}>Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {logs.map((row) => {
                      const actKey = (row.action || "UPDATE").toUpperCase();
                      const previewChanges = (row.changes || []).slice(0, 2);
                      const moreCount = (row.changes?.length || 0) - previewChanges.length;
                      const actorKey = row.viaAi ? "ai" : (row.actorType || "user").toLowerCase();
                      return (
                        <tr key={row.id} className="hover:bg-muted/30 align-top">
                          <td className={`${td} whitespace-nowrap text-muted-foreground text-[11px]`}>
                            {formatDateTimeWIB(row.createdAt)}
                          </td>
                          <td className={td}>
                            <div className="font-semibold text-foreground">{row.userName || row.userEmail || "-"}</div>
                            {row.userEmail && row.userName !== row.userEmail && (
                              <div className="text-[10px] text-muted-foreground">{row.userEmail}</div>
                            )}
                            {actorKey !== "user" && (
                              <span className={`inline-block mt-0.5 px-1.5 py-0.2 rounded border text-[9px] font-bold ${ACTOR_BADGE_CLS[actorKey] || "bg-slate-100 text-slate-700 border-slate-200"}`}>
                                {getActorTypeLabel(row.actorType, row.viaAi)}
                              </span>
                            )}
                          </td>
                          <td className={`${td} whitespace-nowrap`}>
                            <div className="flex flex-col items-start gap-1">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${ACTION_BADGE_CLS[actKey] || "bg-slate-50 text-slate-700 border-slate-200"}`}>
                                {getActionLabel(row.action, row.method)}
                              </span>
                              {row.subAction && row.subAction !== row.action && (
                                <span className="text-[10px] text-muted-foreground font-medium">
                                  {getSubActionLabel(row.subAction)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className={`${td} whitespace-nowrap`}>
                            <button
                              type="button"
                              onClick={() => { setModuleFilter(row.module); setPage(1); }}
                              className="font-medium text-brand-primary hover:underline cursor-pointer"
                            >
                              {getModuleLabel(row.module)}
                            </button>
                          </td>
                          <td className={`${td} max-w-md`}>
                            <div className="font-medium text-foreground">{row.summary || `${row.method} ${row.path}`}</div>
                            <div className="font-mono text-[10px] text-muted-foreground mt-0.5 break-all">
                              {row.entityTable ? `${row.entityTable}${row.entityLabel ? ` • ${row.entityLabel}` : ""}` : `${row.method} ${row.path}`}
                              {row.parentEntityTable ? `  ↳ Induk: ${row.parentEntityTable}` : ""}
                            </div>
                            {previewChanges.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {previewChanges.map((ch) => (
                                  <span
                                    key={ch.field}
                                    className="inline-block px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-mono text-slate-700 max-w-xs truncate"
                                    title={`${ch.label}: ${formatDiffValue(ch.oldValue)} → ${formatDiffValue(ch.newValue)}`}
                                  >
                                    {ch.label}: {formatDiffValue(ch.oldValue)} → {formatDiffValue(ch.newValue)}
                                  </span>
                                ))}
                                {moreCount > 0 && (
                                  <span className="inline-block px-1.5 py-0.5 rounded bg-brand-primary/10 text-[10px] font-semibold text-brand-primary">
                                    +{moreCount} field
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className={`${td} whitespace-nowrap text-[11px]`}>
                            <div className={`font-semibold ${row.statusCode >= 400 ? "text-rose-600" : "text-foreground"}`}>
                              {row.statusCode} • {row.method}
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              {row.durationMs > 0 ? `${row.durationMs} ms` : "-"}
                              {row.notifiedCount > 0 ? ` • ${row.notifiedCount} notif` : ""}
                            </div>
                          </td>
                          <td className={`${td} text-right print:hidden`}>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-[11px] gap-1"
                              onClick={() => {
                                setSelectedLogId(row.id);
                                setDetailOpen(true);
                              }}
                            >
                              <Eye className="h-3 w-3" />
                              Detail
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-muted-foreground print:hidden">
                <div className="flex items-center gap-3">
                  <span>
                    Menampilkan {logs.length} dari {totalItems.toLocaleString("id-ID")} aktivitas (Hal {page} / {totalPages})
                  </span>
                  <select
                    value={perPage}
                    onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
                    className="h-7 rounded border border-input bg-background px-1.5 text-[11px]"
                  >
                    <option value={25}>25 / hal</option>
                    <option value={50}>50 / hal</option>
                    <option value={100}>100 / hal</option>
                  </select>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button variant="outline" size="sm" className="h-8 gap-1 text-xs" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </Button>
                  <Button variant="outline" size="sm" className="h-8 gap-1 text-xs" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: ANALYTICS & RECAP */}
      {activeTab === "analytics" && (
        <div className="space-y-4">
          <ReportState
            loading={loadingLogs}
            error={logError}
            empty={!loadingLogs && !logError && (!summary || summary.totalChanges === 0) && "Tidak ada data aktivitas pada periode ini."}
          />
          {summary && summary.totalChanges > 0 && (
            <>
              <Card className="border-border shadow-2xs">
                <CardHeader className="pb-2 flex flex-row flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold">Tren Aktivitas CRUD Harian</CardTitle>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showReadInChart}
                      onChange={(e) => setShowReadInChart(e.target.checked)}
                      className="h-3.5 w-3.5 accent-sky-600"
                    />
                    Sertakan Baca (Read)
                  </label>
                </CardHeader>
                <CardContent className="h-72">
                  {chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="Tambah" stackId="a" fill="#10b981" />
                        {showReadInChart && <Bar dataKey="Baca" stackId="a" fill="#0ea5e9" />}
                        <Bar dataKey="Ubah" stackId="a" fill="#f59e0b" />
                        <Bar dataKey="Hapus" stackId="a" fill="#ef4444" />
                        <Bar dataKey="Auth" stackId="a" fill="#64748b" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-muted-foreground">Tidak ada data grafik</div>
                  )}
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="border-border shadow-2xs">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold">Modul Paling Aktif</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border bg-muted/40">
                          <th className={th}>Modul</th>
                          <th className={thr}>C</th>
                          <th className={thr}>R</th>
                          <th className={thr}>U</th>
                          <th className={thr}>D</th>
                          <th className={thr}>Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {summary.byModule.slice(0, 15).map((m) => (
                          <tr key={m.module}>
                            <td className={td}>{getModuleLabel(m.module)}</td>
                            <td className={`${td} text-right text-emerald-700 tabular-nums`}>{m.create}</td>
                            <td className={`${td} text-right text-sky-700 tabular-nums`}>{m.read}</td>
                            <td className={`${td} text-right text-amber-700 tabular-nums`}>{m.update}</td>
                            <td className={`${td} text-right text-rose-700 tabular-nums`}>{m.delete}</td>
                            <td className={`${td} text-right font-semibold tabular-nums`}>{m.total}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>

                <Card className="border-border shadow-2xs">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold">Pengguna Teraktif</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border bg-muted/40">
                          <th className={th}>Pengguna</th>
                          <th className={thr}>C</th>
                          <th className={thr}>R</th>
                          <th className={thr}>U</th>
                          <th className={thr}>D</th>
                          <th className={thr}>Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {summary.byUser.slice(0, 15).map((u) => (
                          <tr key={u.userEmail}>
                            <td className={`${td} truncate max-w-[180px]`} title={u.userEmail}>
                              {u.userName || u.userEmail}
                            </td>
                            <td className={`${td} text-right text-emerald-700 tabular-nums`}>{u.create}</td>
                            <td className={`${td} text-right text-sky-700 tabular-nums`}>{u.read}</td>
                            <td className={`${td} text-right text-amber-700 tabular-nums`}>{u.update}</td>
                            <td className={`${td} text-right text-rose-700 tabular-nums`}>{u.delete}</td>
                            <td className={`${td} text-right font-semibold tabular-nums`}>{u.total}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: SERVER ERROR 500 & PANIC LOGS */}
      {activeTab === "errors" && (
        <div className="space-y-4">
          {expandedError && (
            <div className="bg-white rounded-xl border border-rose-200 shadow-xs p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
                  <ServerCrash className="h-3.5 w-3.5" /> Detail Error Server
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedErrorId(null)}
                  className="text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Tutup
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                <span className="text-muted-foreground">Waktu</span>
                <span>{new Date(expandedError.time).toLocaleString("id-ID")}</span>
                <span className="text-muted-foreground">Endpoint</span>
                <span className="font-mono">{expandedError.method} {expandedError.path}</span>
                <span className="text-muted-foreground">Status</span>
                <span>{expandedError.status}</span>
                <span className="text-muted-foreground">Pengguna</span>
                <span>{expandedError.userEmail || "-"}</span>
                {expandedError.requestId && (
                  <>
                    <span className="text-muted-foreground">Request ID</span>
                    <span className="font-mono">{expandedError.requestId}</span>
                  </>
                )}
              </div>
              <pre className="mt-2 p-3 rounded-lg bg-slate-950 text-slate-100 text-[11px] whitespace-pre-wrap break-all">
                {expandedError.message}
              </pre>
            </div>
          )}

          <div className="bg-white rounded-xl border border-border shadow-xs overflow-hidden space-y-3 p-4">
            {serverErrorLoadErr && (
              <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {serverErrorLoadErr}
              </div>
            )}
            {loadingErrors ? (
              <div className="py-10 text-center text-xs text-muted-foreground">Memuat server error logs...</div>
            ) : errorEntries.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground space-y-2">
                <AlertTriangle className="h-8 w-8 text-muted-foreground/40 mx-auto" />
                <p>Tidak ada error server 500 atau panic tercatat.</p>
              </div>
            ) : (
              <DataTable columns={errorColumns} data={errorEntries} />
            )}
          </div>

          <p className="text-[11px] text-muted-foreground">
            Catatan: Error server 500/panic disimpan sementara di memori server (maksimal 500 entri terbaru per proses backend), sedangkan seluruh aktivitas CRUD tersimpan permanen di database PostgreSQL.
          </p>
        </div>
      )}

      {/* TAB 4: NOTIFICATION RULES */}
      {activeTab === "rules" && (
        <div className="space-y-4">
          {rulesMessage && (
            <div
              className={`p-3 rounded-lg border text-xs ${
                rulesMessage.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-700"
              }`}
            >
              {rulesMessage.text}
            </div>
          )}

          {rulesLoading ? (
            <div className="py-10 text-center text-xs text-muted-foreground">Memuat aturan notifikasi...</div>
          ) : (
            <>
              <RuleEditorCard
                title="Aturan Global Default (*)"
                description="Berlaku untuk seluruh modul yang tidak memiliki aturan khusus di bawah."
                initialRule={globalRule}
                availableRoles={availableRoles}
                onSave={handleSaveRule}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div>
                  <h3 className="text-sm font-bold text-foreground">Override Per Modul</h3>
                  <p className="text-xs text-muted-foreground">Atur penerima atau jenis aksi khusus untuk modul tertentu.</p>
                </div>
                {unusedModules.length > 0 && (
                  <div className="flex items-center gap-2">
                    <SearchSelect
                      value={newModule}
                      onChange={(e) => setNewModule(e.target.value)}
                      className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="">Pilih modul...</option>
                      {unusedModules.map((m) => (
                        <option key={m} value={m}>{getModuleLabel(m)}</option>
                      ))}
                    </SearchSelect>
                    <Button size="sm" className="h-9 text-xs gap-1.5" disabled={!newModule} onClick={handleAddOverride}>
                      <Plus className="h-3.5 w-3.5" />
                      Tambah Aturan Modul
                    </Button>
                  </div>
                )}
              </div>

              {overrideRules.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                  Belum ada override per modul. Seluruh modul saat ini mengikuti Aturan Global Default.
                </div>
              ) : (
                <div className="space-y-3">
                  {overrideRules.map((rule) => (
                    <RuleEditorCard
                      key={rule.module}
                      title={`Modul: ${getModuleLabel(rule.module)} (${rule.module})`}
                      initialRule={rule}
                      availableRoles={availableRoles}
                      onSave={handleSaveRule}
                      onDelete={() => handleDeleteRule(rule.module)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <ChangeDetailDialog
        logId={selectedLogId}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onSelectLog={(id) => {
          setSelectedLogId(id);
          setDetailOpen(true);
        }}
      />
    </div>
  );
}

export default function SystemLogsPage() {
  return (
    <React.Suspense fallback={<div className="py-12 text-center text-xs text-muted-foreground">Memuat System Logs...</div>}>
      <SystemLogsInner />
    </React.Suspense>
  );
}
