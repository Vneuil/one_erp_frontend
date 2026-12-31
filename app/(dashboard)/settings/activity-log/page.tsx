"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileBarChart2,
  History,
  Plus,
  Save,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { ChangeDetailDialog } from "@/components/activity-log/change-detail-dialog";
import {
  activityLogApi,
  ActivityLogItem,
  DataChangeNotificationRule,
  getActionLabel,
  getModuleLabel,
} from "@/lib/api/activity-log";
import { usePermission } from "@/lib/hooks/use-permission";
import { useAppStore } from "@/stores/app-store";
import { useConfirmDelete } from "@/components/shared/global-modal";

const ACTION_COLORS: Record<string, string> = {
  CREATE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  UPDATE: "bg-amber-50 text-amber-700 border-amber-200",
  DELETE: "bg-rose-50 text-rose-700 border-rose-200",
};

function formatDateTimeWIB(iso?: string): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

function RuleEditorCard({
  title,
  description,
  initialRule,
  availableRoles,
  isAdmin,
  onSave,
  onDelete,
}: {
  title: string;
  description?: string;
  initialRule: DataChangeNotificationRule;
  availableRoles: string[];
  isAdmin: boolean;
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
        : [...prev.targetRoles, roleName.toLowerCase()],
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
              disabled={!isAdmin}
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
              disabled={!isAdmin || !rule.isEnabled}
              onChange={(e) => setRule((prev) => ({ ...prev, notifyCreate: e.target.checked }))}
              className="h-4 w-4 accent-emerald-600"
            />
            Tambah (Create)
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={rule.notifyUpdate}
              disabled={!isAdmin || !rule.isEnabled}
              onChange={(e) => setRule((prev) => ({ ...prev, notifyUpdate: e.target.checked }))}
              className="h-4 w-4 accent-amber-600"
            />
            Ubah (Update)
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={rule.notifyDelete}
              disabled={!isAdmin || !rule.isEnabled}
              onChange={(e) => setRule((prev) => ({ ...prev, notifyDelete: e.target.checked }))}
              className="h-4 w-4 accent-rose-600"
            />
            Hapus (Delete)
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={rule.excludeSelf}
              disabled={!isAdmin || !rule.isEnabled}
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
                  disabled={!isAdmin}
                  onClick={() => toggleRole(roleName)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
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
        </div>

        <div className="space-y-1.5">
          <label className="font-semibold block">Email Penerima Tambahan (pisahkan dengan koma)</label>
          <Input
            placeholder="mis. audit@perusahaan.com, direktur@perusahaan.com"
            value={emailsText}
            disabled={!isAdmin}
            onChange={(e) => setEmailsText(e.target.value)}
            className="h-9 text-xs"
          />
        </div>

        {isAdmin && (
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
        )}
      </CardContent>
    </Card>
  );
}

function ActivityLogInner() {
  const confirmDelete = useConfirmDelete();
  const searchParams = useSearchParams();
  const { currentUser } = useAppStore();
  const { canEdit: isAdmin } = usePermission("activity-logs");

  const initialTab = searchParams.get("tab") === "rules" ? "rules" : "logs";
  const [activeTab, setActiveTab] = React.useState<"logs" | "rules">(initialTab);

  // Logs tab state
  const [logs, setLogs] = React.useState<ActivityLogItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [moduleFilter, setModuleFilter] = React.useState("");
  const [actionFilter, setActionFilter] = React.useState("");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [totalItems, setTotalItems] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [selectedLogId, setSelectedLogId] = React.useState<string | null>(null);
  const [detailOpen, setDetailOpen] = React.useState(false);

  // Rules tab state
  const [rules, setRules] = React.useState<DataChangeNotificationRule[]>([]);
  const [availableRoles, setAvailableRoles] = React.useState<string[]>(["admin", "superadmin", "owner", "manager", "staff"]);
  const [availableModules, setAvailableModules] = React.useState<string[]>([]);
  const [rulesLoading, setRulesLoading] = React.useState(false);
  const [rulesMessage, setRulesMessage] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [newModule, setNewModule] = React.useState("");

  React.useEffect(() => {
    if (searchParams.get("tab") === "rules") {
      setActiveTab("rules");
    }
  }, [searchParams]);

  const fetchLogs = React.useCallback(() => {
    setIsLoading(true);
    setLoadError(null);
    activityLogApi
      .list({
        page,
        perPage: 25,
        search: search || undefined,
        module: moduleFilter || undefined,
        action: actionFilter || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      })
      .then((res) => {
        setLogs(res.data || []);
        setTotalItems(res.meta?.totalItems ?? (res.data?.length || 0));
        setTotalPages(Math.max(1, res.meta?.totalPages ?? 1));
      })
      .catch(() => {
        setLoadError("Gagal memuat riwayat aktivitas dari server.");
      })
      .finally(() => setIsLoading(false));
  }, [page, search, moduleFilter, actionFilter, fromDate, toDate]);

  React.useEffect(() => {
    if (activeTab !== "logs") return;
    const timer = setTimeout(fetchLogs, 250);
    return () => clearTimeout(timer);
  }, [activeTab, fetchLogs]);

  const fetchRules = React.useCallback(() => {
    setRulesLoading(true);
    activityLogApi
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
  }, []);

  React.useEffect(() => {
    if (activeTab === "rules") {
      fetchRules();
    }
  }, [activeTab, fetchRules]);

  const handleSaveRule = async (rule: DataChangeNotificationRule, emailsText: string) => {
    setRulesMessage(null);
    const targetEmails = emailsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      await activityLogApi.upsertNotificationRule({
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
      setRulesMessage({ type: "err", text: "Gagal menyimpan aturan notifikasi. Pastikan Anda login sebagai Admin/Owner." });
    }
  };

  const handleDeleteRule = async (mod: string) => {
    if (!(await confirmDelete("aturan notifikasi modul"))) return;
    setRulesMessage(null);
    try {
      await activityLogApi.deleteNotificationRule(mod);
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
      await activityLogApi.upsertNotificationRule({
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

  const globalRule = rules.find((r) => r.module === "*") || {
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
    <div className="space-y-6">
      <PageHeader
        title="Activity Log & Notifikasi Perubahan"
        description="Riwayat audit perubahan data lengkap (before/after) dan konfigurasi penerima notifikasi perubahan per modul."
      >
        <Button asChild variant="outline" size="sm" className="h-9 gap-1.5 text-xs">
          <Link href="/reports/data-changes">
            <FileBarChart2 className="h-3.5 w-3.5" />
            Laporan Perubahan Data
          </Link>
        </Button>
      </PageHeader>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("logs")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
            activeTab === "logs" ? "bg-brand-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Log Aktivitas
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("rules")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
            activeTab === "rules" ? "bg-brand-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          Aturan Notifikasi Perubahan
        </button>
      </div>

      {activeTab === "logs" ? (
        <div className="bg-white rounded-xl border border-border shadow-xs overflow-hidden space-y-3 p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
            <div className="relative lg:col-span-2">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
              <Input
                placeholder="Cari email, modul, label, atau ringkasan..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="h-9 text-xs pl-8"
              />
            </div>
            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="">Semua aksi</option>
              <option value="CREATE">Tambah (Create)</option>
              <option value="UPDATE">Ubah (Update)</option>
              <option value="DELETE">Hapus (Delete)</option>
            </select>
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="h-9 text-xs"
              title="Dari tanggal"
            />
            <Input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="h-9 text-xs"
              title="Sampai tanggal"
            />
          </div>

          {moduleFilter && (
            <div className="flex items-center gap-2 text-xs">
              <span>Filter modul: <strong>{getModuleLabel(moduleFilter)}</strong></span>
              <button type="button" className="text-brand-primary hover:underline cursor-pointer" onClick={() => setModuleFilter("")}>
                Hapus
              </button>
            </div>
          )}

          {loadError && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {loadError}
            </div>
          )}

          {isLoading ? (
            <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
          ) : logs.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground space-y-2">
              <History className="h-8 w-8 text-muted-foreground/40 mx-auto" />
              <p>Belum ada aktivitas tercatat.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto border border-border rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="text-left px-3 py-2 font-bold text-muted-foreground">Waktu</th>
                      <th className="text-left px-3 py-2 font-bold text-muted-foreground">Pengguna</th>
                      <th className="text-left px-3 py-2 font-bold text-muted-foreground">Aksi</th>
                      <th className="text-left px-3 py-2 font-bold text-muted-foreground">Modul</th>
                      <th className="text-left px-3 py-2 font-bold text-muted-foreground">Entitas &amp; Ringkasan</th>
                      <th className="text-left px-3 py-2 font-bold text-muted-foreground">Perubahan</th>
                      <th className="text-left px-3 py-2 font-bold text-muted-foreground">Notif</th>
                      <th className="text-right px-3 py-2 font-bold text-muted-foreground">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {logs.map((l) => {
                      const actKey = (l.action || "UPDATE").toUpperCase();
                      return (
                        <tr key={l.id} className="hover:bg-muted/30 align-top">
                          <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">{formatDateTimeWIB(l.createdAt)}</td>
                          <td className="px-3 py-2">
                            <div className="font-semibold text-foreground">{l.userName || l.userEmail || "-"}</div>
                            {l.userName && l.userName !== l.userEmail && (
                              <div className="text-[10px] text-muted-foreground">{l.userEmail}</div>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${ACTION_COLORS[actKey] || "bg-slate-50 text-slate-700 border-slate-200"}`}>
                              {getActionLabel(l.action, l.method)}
                            </span>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setModuleFilter(l.module);
                                setPage(1);
                              }}
                              className="font-medium text-brand-primary hover:underline cursor-pointer"
                            >
                              {getModuleLabel(l.module)}
                            </button>
                          </td>
                          <td className="px-3 py-2 max-w-md">
                            <div className="font-medium text-foreground">{l.summary || `${l.method} ${l.path}`}</div>
                            <div className="font-mono text-[10px] text-muted-foreground mt-0.5">
                              {l.entityTable ? `${l.entityTable}${l.entityLabel ? ` • ${l.entityLabel}` : ""}` : l.path}
                            </div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                            {l.changedCount > 0 ? `${l.changedCount} field` : "-"}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {l.notifiedCount > 0 ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                                <Bell className="h-3 w-3" />
                                {l.notifiedCount}
                              </span>
                            ) : (
                              <span className="text-[10px] text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-[11px] gap-1"
                              onClick={() => {
                                setSelectedLogId(l.id);
                                setDetailOpen(true);
                              }}
                            >
                              <Eye className="h-3 w-3" />
                              Diff
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
                <div>
                  Menampilkan {logs.length} dari {totalItems.toLocaleString("id-ID")} aktivitas (Hal {page} / {totalPages})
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
      ) : (
        <div className="space-y-4">
          {!isAdmin && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Hanya Admin, Superadmin, atau Owner yang dapat mengubah aturan notifikasi perubahan data. Tampilan di bawah bersifat baca-saja.
            </div>
          )}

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
                isAdmin={isAdmin}
                onSave={handleSaveRule}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div>
                  <h3 className="text-sm font-bold text-foreground">Override Per Modul</h3>
                  <p className="text-xs text-muted-foreground">Atur penerima atau jenis aksi khusus untuk modul tertentu.</p>
                </div>
                {isAdmin && unusedModules.length > 0 && (
                  <div className="flex items-center gap-2">
                    <SearchSelect
                      value={newModule}
                      onChange={(e) => setNewModule(e.target.value)}
                      className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="">Pilih modul...</option>
                      {unusedModules.map((m) => (
                        <option key={m} value={m}>
                          {getModuleLabel(m)}
                        </option>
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
                      isAdmin={isAdmin}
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

      <ChangeDetailDialog logId={selectedLogId} open={detailOpen} onOpenChange={setDetailOpen} />
    </div>
  );
}

export default function ActivityLogPage() {
  return (
    <React.Suspense fallback={<div className="py-10 text-center text-xs text-muted-foreground">Memuat halaman...</div>}>
      <ActivityLogInner />
    </React.Suspense>
  );
}
