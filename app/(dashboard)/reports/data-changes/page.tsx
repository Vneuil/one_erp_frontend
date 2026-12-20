"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  History,
  Printer,
  RotateCcw,
  Search,
  Settings,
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { monthStart, ReportState, selectCls, Stat, td, th, thr, today } from "@/components/reports/report-ui";
import { ChangeDetailDialog } from "@/components/activity-log/change-detail-dialog";
import {
  activityLogApi,
  ActivityLogItem,
  DataChangeReportSummary,
  formatDiffValue,
  getActionLabel,
  getModuleLabel,
} from "@/lib/api/activity-log";
import { usePermission } from "@/lib/hooks/use-permission";
import { useAppStore } from "@/stores/app-store";

const ACTION_BADGE: Record<string, string> = {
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

function DataChangesReportInner() {
  const searchParams = useSearchParams();
  const { currentUser } = useAppStore();
  const { canEdit: isAdmin } = usePermission("activity-logs");

  const [from, setFrom] = React.useState(monthStart);
  const [to, setTo] = React.useState(today);
  const [moduleFilter, setModuleFilter] = React.useState("");
  const [actionFilter, setActionFilter] = React.useState("");
  const [userFilter, setUserFilter] = React.useState("");
  const [searchInput, setSearchInput] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const perPage = 25;

  const [summary, setSummary] = React.useState<DataChangeReportSummary | null>(null);
  const [rows, setRows] = React.useState<ActivityLogItem[]>([]);
  const [totalItems, setTotalItems] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = React.useState(false);
  const [exportingExcel, setExportingExcel] = React.useState(false);

  const [selectedLogId, setSelectedLogId] = React.useState<string | null>(null);
  const [detailOpen, setDetailOpen] = React.useState(false);

  // Deep-link support from header notification bell: /reports/data-changes?logId=<uuid>
  React.useEffect(() => {
    const logId = searchParams.get("logId");
    if (logId) {
      setSelectedLogId(logId);
      setDetailOpen(true);
    }
  }, [searchParams]);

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
      from: from || undefined,
      to: to || undefined,
      module: moduleFilter || undefined,
      action: actionFilter || undefined,
      userEmail: userFilter || undefined,
      search: search || undefined,
    }),
    [from, to, moduleFilter, actionFilter, userFilter, search]
  );

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    Promise.all([
      activityLogApi.reportSummary(filterParams),
      activityLogApi.list({ ...filterParams, page, perPage }),
    ])
      .then(([sumRes, listRes]) => {
        if (!alive) return;
        setSummary(sumRes.data || null);
        setRows(listRes.data || []);
        setTotalItems(listRes.meta?.totalItems ?? (listRes.data?.length || 0));
        setTotalPages(Math.max(1, listRes.meta?.totalPages ?? 1));
      })
      .catch(() => {
        if (!alive) return;
        setError("Gagal memuat laporan perubahan data dari server.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [filterParams, page]);

  const resetFilters = () => {
    setFrom(monthStart());
    setTo(today());
    setModuleFilter("");
    setActionFilter("");
    setUserFilter("");
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const openDetail = (id: string) => {
    setSelectedLogId(id);
    setDetailOpen(true);
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      await activityLogApi.exportCsv(filterParams);
    } catch {
      setError("Gagal mengekspor CSV.");
    } finally {
      setExportingCsv(false);
    }
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      const [ExcelJS, allRes] = await Promise.all([
        import("exceljs"),
        activityLogApi.list({ ...filterParams, page: 1, perPage: 2000 }),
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
        { metric: "Periode Dari", value: from || "-" },
        { metric: "Periode Sampai", value: to || "-" },
        { metric: "Total Perubahan", value: summary?.totalChanges ?? 0 },
        { metric: "Tambah (CREATE)", value: summary?.totalCreate ?? 0 },
        { metric: "Ubah (UPDATE)", value: summary?.totalUpdate ?? 0 },
        { metric: "Hapus (DELETE)", value: summary?.totalDelete ?? 0 },
        { metric: "Pengguna Aktif", value: summary?.uniqueUsers ?? 0 },
        { metric: "Modul Terdampak", value: summary?.uniqueModules ?? 0 },
      ]);
      sumSheet.getRow(1).font = { bold: true };

      if (summary?.byModule?.length) {
        sumSheet.addRow({});
        const hdr = sumSheet.addRow(["Modul", "Total", "Tambah", "Ubah", "Hapus"]);
        hdr.font = { bold: true };
        summary.byModule.forEach((m) => {
          sumSheet.addRow([getModuleLabel(m.module), m.total, m.create, m.update, m.delete]);
        });
      }

      const detailSheet = workbook.addWorksheet("Detail Perubahan");
      detailSheet.columns = [
        { header: "Waktu (WIB)", key: "waktu", width: 22 },
        { header: "Pengguna", key: "pengguna", width: 24 },
        { header: "Email", key: "email", width: 28 },
        { header: "Aksi", key: "aksi", width: 12 },
        { header: "Modul", key: "modul", width: 20 },
        { header: "Entitas / Tabel", key: "entitas", width: 22 },
        { header: "Label Dokumen", key: "label", width: 26 },
        { header: "Ringkasan", key: "ringkasan", width: 42 },
        { header: "Detail Field (Sebelum → Sesudah)", key: "diff", width: 55 },
        { header: "Notifikasi Terkirim", key: "notif", width: 18 },
        { header: "IP Address", key: "ip", width: 16 },
      ];
      detailSheet.getRow(1).font = { bold: true };
      (allRes.data || []).forEach((item) => {
        const diffStr = (item.changes || [])
          .map((c) => `${c.label}: ${formatDiffValue(c.oldValue)} → ${formatDiffValue(c.newValue)}`)
          .join(" | ");
        detailSheet.addRow({
          waktu: formatDateTimeWIB(item.createdAt),
          pengguna: item.userName || item.userEmail,
          email: item.userEmail,
          aksi: getActionLabel(item.action, item.method),
          modul: getModuleLabel(item.module),
          entitas: item.entityTable || "-",
          label: item.entityLabel || "-",
          ringkasan: item.summary || `${item.method} ${item.path}`,
          diff: diffStr || "-",
          notif: item.notifiedCount,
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
      a.download = `laporan-perubahan-data-${from || "awal"}-${to || "akhir"}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Gagal mengekspor Excel.");
    } finally {
      setExportingExcel(false);
    }
  };

  const chartData = React.useMemo(
    () =>
      (summary?.byDay || []).map((d) => ({
        date: d.date.slice(5),
        Tambah: d.create,
        Ubah: d.update,
        Hapus: d.delete,
      })),
    [summary]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan Perubahan Data"
        description="Rekap audit seluruh perubahan data (Tambah, Ubah, Hapus) lengkap dengan nilai sebelum & sesudah di seluruh modul ERP."
      >
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs print:hidden" onClick={handleExportCsv} disabled={exportingCsv}>
          <Download className="h-3.5 w-3.5" />
          {exportingCsv ? "Mengekspor..." : "Export CSV"}
        </Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs print:hidden" onClick={handleExportExcel} disabled={exportingExcel}>
          <FileSpreadsheet className="h-3.5 w-3.5" />
          {exportingExcel ? "Menyiapkan..." : "Export Excel"}
        </Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs print:hidden" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5" />
          Cetak / PDF
        </Button>
        {isAdmin && (
          <Button asChild size="sm" className="h-9 gap-1.5 text-xs print:hidden">
            <Link href="/settings/activity-log?tab=rules">
              <Settings className="h-3.5 w-3.5" />
              Atur Notifikasi
            </Link>
          </Button>
        )}
      </PageHeader>

      {/* Filters */}
      <Card className="border-border shadow-2xs print:hidden">
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-xs font-semibold">Dari</label>
            <Input
              type="date"
              value={from}
              max={to}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Sampai</label>
            <Input
              type="date"
              value={to}
              min={from}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Modul</label>
            <select
              className={selectCls}
              value={moduleFilter}
              onChange={(e) => {
                setModuleFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua modul</option>
              {(summary?.availableModules || []).map((m) => (
                <option key={m} value={m}>
                  {getModuleLabel(m)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Aksi</label>
            <select
              className={selectCls}
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua aksi</option>
              <option value="CREATE">Tambah (Create)</option>
              <option value="UPDATE">Ubah (Update)</option>
              <option value="DELETE">Hapus (Delete)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Pengguna</label>
            <select
              className={selectCls}
              value={userFilter}
              onChange={(e) => {
                setUserFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua pengguna</option>
              {(summary?.availableUsers || []).map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Cari</label>
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
                <Input
                  placeholder="Label, field, ringkasan..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="h-9 text-xs pl-8"
                />
              </div>
              <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={resetFilters} title="Reset filter">
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Stat label="Total Perubahan">{(summary?.totalChanges ?? 0).toLocaleString("id-ID")}</Stat>
        <Stat label="Tambah (Create)">
          <span className="text-emerald-600">{(summary?.totalCreate ?? 0).toLocaleString("id-ID")}</span>
        </Stat>
        <Stat label="Ubah (Update)">
          <span className="text-amber-600">{(summary?.totalUpdate ?? 0).toLocaleString("id-ID")}</span>
        </Stat>
        <Stat label="Hapus (Delete)">
          <span className="text-rose-600">{(summary?.totalDelete ?? 0).toLocaleString("id-ID")}</span>
        </Stat>
        <Stat label="User / Modul">
          {summary?.uniqueUsers ?? 0} / {summary?.uniqueModules ?? 0}
        </Stat>
      </div>

      {/* Analytics */}
      {summary && summary.totalChanges > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 print:break-inside-avoid">
          <Card className="lg:col-span-2 border-border shadow-2xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Tren Perubahan Harian</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Tambah" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="Ubah" stackId="a" fill="#f59e0b" />
                    <Bar dataKey="Hapus" stackId="a" fill="#ef4444" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-muted-foreground">Tidak ada data grafik</div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card className="border-border shadow-2xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Modul Paling Aktif</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/40">
                      <th className={th}>Modul</th>
                      <th className={thr}>Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {summary.byModule.slice(0, 6).map((m) => (
                      <tr key={m.module}>
                        <td className={td}>{getModuleLabel(m.module)}</td>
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
              <CardContent className="p-0">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/40">
                      <th className={th}>Pengguna</th>
                      <th className={thr}>Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {summary.byUser.slice(0, 5).map((u) => (
                      <tr key={u.userEmail}>
                        <td className={`${td} truncate max-w-[180px]`} title={u.userEmail}>
                          {u.userName || u.userEmail}
                        </td>
                        <td className={`${td} text-right font-semibold tabular-nums`}>{u.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Detail Table */}
      <ReportState
        loading={loading}
        error={error}
        empty={!loading && !error && rows.length === 0 && "Tidak ada perubahan data yang cocok dengan filter periode ini."}
      />

      {!loading && !error && rows.length > 0 && (
        <Card className="border-border shadow-2xs overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className={th}>Waktu (WIB)</th>
                    <th className={th}>Pengguna</th>
                    <th className={th}>Aksi</th>
                    <th className={th}>Modul</th>
                    <th className={th}>Entitas / Label</th>
                    <th className={th}>Ringkasan &amp; Diff</th>
                    <th className={th}>Notif</th>
                    <th className={`${thr} print:hidden`}>Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((row) => {
                    const actKey = (row.action || "UPDATE").toUpperCase();
                    const previewChanges = (row.changes || []).slice(0, 2);
                    const moreCount = (row.changes?.length || 0) - previewChanges.length;
                    return (
                      <tr key={row.id} className="hover:bg-muted/30 align-top">
                        <td className={`${td} whitespace-nowrap text-muted-foreground`}>
                          {formatDateTimeWIB(row.createdAt)}
                        </td>
                        <td className={td}>
                          <div className="font-semibold text-foreground">{row.userName || row.userEmail || "-"}</div>
                          {row.userName && row.userName !== row.userEmail && (
                            <div className="text-[10px] text-muted-foreground">{row.userEmail}</div>
                          )}
                        </td>
                        <td className={`${td} whitespace-nowrap`}>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              ACTION_BADGE[actKey] || "bg-slate-50 text-slate-700 border-slate-200"
                            }`}
                          >
                            {getActionLabel(row.action, row.method)}
                          </span>
                        </td>
                        <td className={`${td} whitespace-nowrap font-medium text-brand-primary`}>
                          {getModuleLabel(row.module)}
                        </td>
                        <td className={td}>
                          <div className="font-medium text-foreground">{row.entityLabel || "-"}</div>
                          <div className="font-mono text-[10px] text-muted-foreground">{row.entityTable || row.path}</div>
                        </td>
                        <td className={`${td} max-w-md`}>
                          <div className="text-foreground font-medium">{row.summary || `${row.method} ${row.path}`}</div>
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
                        <td className={`${td} whitespace-nowrap`}>
                          {row.notifiedCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                              <Bell className="h-3 w-3" />
                              {row.notifiedCount}
                            </span>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">-</span>
                          )}
                        </td>
                        <td className={`${td} text-right print:hidden`}>
                          <Button variant="outline" size="sm" className="h-7 px-2 text-[11px] gap-1" onClick={() => openDetail(row.id)}>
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

            {/* Pagination */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-border text-xs text-muted-foreground print:hidden">
              <div>
                Menampilkan {rows.length} dari {totalItems.toLocaleString("id-ID")} perubahan (Hal {page} / {totalPages})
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
          </CardContent>
        </Card>
      )}

      {!loading && rows.length === 0 && (
        <div className="hidden">
          <History />
        </div>
      )}

      <ChangeDetailDialog logId={selectedLogId} open={detailOpen} onOpenChange={setDetailOpen} />
    </div>
  );
}

export default function DataChangesReportPage() {
  return (
    <React.Suspense fallback={<div className="py-12 text-center text-xs text-muted-foreground">Memuat laporan perubahan data...</div>}>
      <DataChangesReportInner />
    </React.Suspense>
  );
}
