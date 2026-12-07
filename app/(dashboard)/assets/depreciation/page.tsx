"use client";

import * as React from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import {
  assetsApi,
  DepreciationBookType,
  DepreciationComparisonReport,
  DepreciationReport,
} from "@/lib/api/assets";
import { downloadCsv } from "@/lib/utils/csv";
import { useConfirm } from "@/components/shared/confirm-modal";

const currentPeriod = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date()).slice(0, 7);
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

type DepTab = "commercial" | "fiscal" | "comparison";

const freqShort = (f: string) => {
  switch (f) {
    case "quarterly":
      return "Kuartalan";
    case "annually":
      return "Tahunan";
    default:
      return "Bulanan";
  }
};

export default function DepreciationPage() {
  const confirm = useConfirm();
  const [tab, setTab] = React.useState<DepTab>("commercial");
  const [period, setPeriod] = React.useState(currentPeriod());
  const [catchUp, setCatchUp] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  const key = `${tab}|${period}|${reloadTick}`;
  const [result, setResult] = React.useState<{
    key: string;
    report: DepreciationReport | null;
    comparison: DepreciationComparisonReport | null;
    error: string | null;
  } | null>(null);

  React.useEffect(() => {
    let alive = true;
    if (tab === "comparison") {
      assetsApi
        .depreciationComparison(period)
        .then((res) => alive && setResult({ key, report: null, comparison: res.data, error: null }))
        .catch((e) =>
          alive &&
          setResult({
            key,
            report: null,
            comparison: null,
            error: errText(e, "Gagal memuat perbandingan penyusutan komersial vs fiskal."),
          })
        );
    } else {
      assetsApi
        .depreciationReport(period, tab as DepreciationBookType)
        .then((res) => alive && setResult({ key, report: res.data, comparison: null, error: null }))
        .catch((e) =>
          alive &&
          setResult({
            key,
            report: null,
            comparison: null,
            error: errText(e, "Gagal memuat laporan penyusutan."),
          })
        );
    }
    return () => {
      alive = false;
    };
  }, [key, period, tab]);

  const current = result?.key === key ? result : null;
  const loading = current === null;
  const report = current?.report ?? null;
  const comparison = current?.comparison ?? null;
  const error = actionError ?? current?.error ?? null;

  const unposted = report?.lines.reduce((s, l) => s + l.unpostedPeriods, 0) ?? 0;

  const post = async () => {
    if (tab === "comparison") return;
    const bookLabel = tab === "commercial" ? "Komersial (ke Buku Besar GL)" : "Fiskal (Non-GL / Catatan Pajak)";
    const scope = catchUp ? `semua periode belum tercatat sampai ${period}` : `periode ${period}`;
    const ok = await confirm({
      title: `Posting Penyusutan ${bookLabel}`,
      message: `Proses penyusutan ${bookLabel} untuk ${scope}?`,
      description:
        tab === "commercial"
          ? "Jurnal Dr Beban Penyusutan (5400) / Cr Akumulasi Penyusutan (1590) akan dibuat secara idempoten."
          : "Penyusutan fiskal dicatat tanpa jurnal buku besar komersial dan dipakai untuk rekonsiliasi koreksi fiskal.",
      variant: "info",
      confirmText: tab === "commercial" ? "Posting ke Buku Besar" : "Catat Penyusutan Fiskal",
    });
    if (!ok) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const res = await assetsApi.postDepreciation(period, catchUp, tab);
      const r = res.data;
      setNotice(
        r.postedCount === 0
          ? `Tidak ada penyusutan baru untuk diposting (${r.alreadyPosted} sudah tercatat sebelumnya).`
          : `${r.postedCount} penyusutan ${tab === "commercial" ? "komersial (GL)" : "fiskal (non-GL)"} dicatat, total Rp ${r.totalAmount.toLocaleString("id-ID")}.`
      );
    } catch (e) {
      setActionError(errText(e, "Gagal memposting penyusutan."));
    } finally {
      setBusy(false);
      setReloadTick((t) => t + 1);
    }
  };

  const exportCsv = () => {
    if (tab === "comparison" && comparison) {
      downloadCsv(
        `komparasi-komersial-fiskal-${period}.csv`,
        [
          "Kode",
          "Aset",
          "Kategori",
          "Harga Perolehan",
          "Periode Komersial",
          "Periode Fiskal",
          "Selisih Periode",
          "Akumulasi Komersial",
          "Akumulasi Fiskal",
          "Nilai Buku Komersial",
          "Nilai Buku Fiskal",
          "Beda Temporer Nilai Buku",
        ],
        comparison.lines.map((l) => [
          l.assetCode,
          l.name,
          l.category,
          l.cost,
          l.commercialPeriod,
          l.fiscalPeriod,
          l.periodDifference,
          l.commercialAccumulated,
          l.fiscalAccumulated,
          l.commercialBookValue,
          l.fiscalBookValue,
          l.bookValueDifference,
        ])
      );
      return;
    }
    if (!report) return;
    downloadCsv(
      `penyusutan-${tab}-${period}.csv`,
      [
        "Kode",
        "Aset",
        "Kategori",
        "Mulai Susut",
        "Frekuensi",
        "Harga Perolehan",
        "Nilai Residu",
        "Dasar Penyusutan",
        "Umur (Bln)",
        "Penyusutan/Bln",
        "Periode Ini",
        "Akumulasi",
        "Nilai Buku",
        "Belum Diposting",
      ],
      report.lines.map((l) => [
        l.assetCode,
        l.name,
        l.category,
        l.depreciationStartDate,
        l.depreciationFrequency,
        l.cost,
        l.residualValue,
        l.depreciableBase,
        l.usefulLifeMonths,
        l.monthlyDepreciation,
        l.postedInPeriod,
        l.accumulatedPosted,
        l.bookValue,
        l.unpostedPeriods,
      ])
    );
  };

  const th = "text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-3 py-2.5";
  const thr = `${th} text-right`;
  const td = "px-3 py-2.5 text-xs text-foreground";
  const tdr = `${td} text-right tabular-nums`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Penyusutan Aktiva"
        description="Laporan dan posting penyusutan Straight-Line terpisah antara Buku Komersial (GL 5400/1590) dan Buku Fiskal (UU PPh, Non-GL)."
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs"
          disabled={tab === "comparison" ? !comparison : !report}
          onClick={exportCsv}
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
        <Button variant="outline" size="sm" className="h-9 text-xs" onClick={() => window.print()}>
          Cetak
        </Button>
      </PageHeader>

      {/* Book Switcher Tabs */}
      <div className="flex flex-wrap gap-2 print:hidden">
        {(
          [
            ["commercial", "Buku Komersial (GL)"],
            ["fiscal", "Buku Fiskal (Non-GL)"],
            ["comparison", "Komersial vs Fiskal (Koreksi Fiskal)"],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            size="sm"
            variant={tab === id ? "gradient" : "outline"}
            onClick={() => {
              setTab(id);
              setActionError(null);
              setNotice(null);
            }}
          >
            {label}
          </Button>
        ))}
      </div>

      {error && (
        <div role="alert" className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
          {notice}
        </div>
      )}

      <Card className="border-border bg-white shadow-xs print:hidden">
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <label className="space-y-1 text-xs font-semibold text-foreground">
            Periode
            <Input
              type="month"
              max={currentPeriod()}
              value={period}
              onChange={(e) => e.target.value && setPeriod(e.target.value)}
            />
          </label>
          {tab !== "comparison" ? (
            <>
              <label className="flex items-center gap-2 text-xs font-semibold text-foreground h-9 cursor-pointer">
                <input type="checkbox" checked={catchUp} onChange={(e) => setCatchUp(e.target.checked)} />
                Susulkan periode sebelumnya yang belum tercatat
              </label>
              <div className="sm:col-span-2 flex items-center justify-end gap-3">
                {unposted > 0 && (
                  <span className="text-[11px] text-amber-700 font-semibold">
                    {unposted} periode-aset belum diposting sampai periode ini
                  </span>
                )}
                <Button size="sm" className="h-9 text-xs font-bold" disabled={busy || loading} onClick={post}>
                  {busy
                    ? "Memproses..."
                    : tab === "commercial"
                    ? "Posting ke Buku Besar"
                    : "Catat Penyusutan Fiskal"}
                </Button>
              </div>
            </>
          ) : (
            <div className="sm:col-span-3 text-xs text-muted-foreground flex items-center justify-end">
              Menampilkan perbandingan beban penyusutan & nilai buku Komersial vs Fiskal (Beda Temporer).
            </div>
          )}
        </CardContent>
      </Card>

      {tab !== "comparison" && report && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {(
              [
                ["Harga Perolehan", report.totalCost, "text-foreground"],
                ["Total Nilai Residu", report.totalResidualValue, "text-brand-indigo"],
                ["Penyusutan Periode Ini", report.totalPostedInPeriod, "text-foreground"],
                ["Akumulasi Penyusutan", report.totalAccumulated, "text-amber-700"],
                ["Nilai Buku", report.totalBookValue, "text-emerald-700"],
              ] as const
            ).map(([l, v, cls]) => (
              <Card key={l} className="border-border bg-white shadow-xs">
                <CardContent className="p-4">
                  <div className="text-xs text-muted-foreground font-medium">{l}</div>
                  <div className="text-lg font-bold mt-1">
                    <MoneyDisplay amount={v} className={cls} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="border-border bg-white shadow-xs overflow-hidden">
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-border bg-muted/60">
                  <tr>
                    <th className={th}>Kode</th>
                    <th className={th}>Aset</th>
                    <th className={th}>Mulai / Frek.</th>
                    <th className={thr}>Harga Perolehan</th>
                    <th className={thr}>Nilai Residu</th>
                    <th className={thr}>Dasar Susut</th>
                    <th className={thr}>Per Bulan</th>
                    <th className={thr}>Periode Ini</th>
                    <th className={thr}>Akumulasi</th>
                    <th className={thr}>Nilai Buku</th>
                    <th className={thr}>Belum Posting</th>
                    <th className={`${th} text-right print:hidden`}>Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-white">
                  {loading && (
                    <tr>
                      <td className={td} colSpan={12}>
                        Memuat laporan...
                      </td>
                    </tr>
                  )}
                  {!loading && report.lines.length === 0 && (
                    <tr>
                      <td className={`${td} text-center py-8 text-muted-foreground`} colSpan={12}>
                        {tab === "fiscal"
                          ? "Belum ada aset dengan konfigurasi Buku Fiskal."
                          : "Belum ada aset."}
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    report.lines.map((l) => (
                      <tr key={l.assetId} className="hover:bg-brand-tint/40 transition-colors">
                        <td className={`${td} font-mono`}>
                          <Link href={`/assets/${l.assetId}`} className="text-brand-indigo hover:text-brand-primary hover:underline font-semibold">
                            {l.assetCode}
                          </Link>
                        </td>
                        <td className={`${td} font-semibold`}>
                          {l.name}
                          {l.status === "Disposed" ? " (dilepas)" : ""}
                        </td>
                        <td className={td}>
                          <div>{l.depreciationStartDate}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {freqShort(l.depreciationFrequency)} • {l.usefulLifeMonths} bln
                          </div>
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.cost} />
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.residualValue} className="text-brand-indigo" />
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.depreciableBase} />
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.monthlyDepreciation} />
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.postedInPeriod} />
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.accumulatedPosted} className="text-amber-700" />
                        </td>
                        <td className={`${tdr} font-bold`}>
                          <MoneyDisplay amount={l.bookValue} className="text-emerald-700" />
                        </td>
                        <td className={`${tdr} ${l.unpostedPeriods > 0 ? "text-amber-700 font-bold" : "text-muted-foreground"}`}>
                          {l.unpostedPeriods} prd
                        </td>
                        <td className={`${td} text-right print:hidden whitespace-nowrap`}>
                          <Link href={`/assets/${l.assetId}`}>
                            <Button variant="outline" size="sm" className="h-7 text-[11px]">
                              Detail / Edit
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}

      {tab === "comparison" && comparison && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {(
              [
                ["Komersial Periode Ini", comparison.totalCommercialPeriod, "text-foreground"],
                ["Fiskal Periode Ini", comparison.totalFiscalPeriod, "text-foreground"],
                ["Selisih Periode (Beda Temporer)", comparison.totalPeriodDifference, "text-amber-700"],
                ["Selisih Nilai Buku", comparison.totalBookValueDifference, "text-brand-indigo"],
              ] as const
            ).map(([l, v, cls]) => (
              <Card key={l} className="border-border bg-white shadow-xs">
                <CardContent className="p-4">
                  <div className="text-xs text-muted-foreground font-medium">{l}</div>
                  <div className="text-lg font-bold mt-1">
                    <MoneyDisplay amount={v} className={cls} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="border-border bg-white shadow-xs overflow-hidden">
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-border bg-muted/60">
                  <tr>
                    <th className={th}>Kode</th>
                    <th className={th}>Aset</th>
                    <th className={thr}>Harga Perolehan</th>
                    <th className={thr}>Komersial (Prd)</th>
                    <th className={thr}>Fiskal (Prd)</th>
                    <th className={thr}>Selisih Prd</th>
                    <th className={thr}>Nilai Buku Komersial</th>
                    <th className={thr}>Nilai Buku Fiskal</th>
                    <th className={thr}>Beda Temporer NBV</th>
                    <th className={`${th} text-right print:hidden`}>Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-white">
                  {loading && (
                    <tr>
                      <td className={td} colSpan={10}>
                        Memuat perbandingan...
                      </td>
                    </tr>
                  )}
                  {!loading && comparison.lines.length === 0 && (
                    <tr>
                      <td className={`${td} text-center py-8 text-muted-foreground`} colSpan={10}>
                        Belum ada aset.
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    comparison.lines.map((l) => (
                      <tr key={l.assetId} className="hover:bg-brand-tint/40 transition-colors">
                        <td className={`${td} font-mono`}>
                          <Link href={`/assets/${l.assetId}`} className="text-brand-indigo hover:text-brand-primary hover:underline font-semibold">
                            {l.assetCode}
                          </Link>
                        </td>
                        <td className={`${td} font-semibold`}>
                          {l.name}
                          {!l.hasFiscalBook && (
                            <span className="ml-1.5 text-[10px] rounded bg-muted border border-border px-1.5 py-0.5 text-muted-foreground">
                              Tanpa Buku Fiskal
                            </span>
                          )}
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.cost} />
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.commercialPeriod} />
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.fiscalPeriod} />
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.periodDifference} className={l.periodDifference !== 0 ? "text-amber-700" : ""} />
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.commercialBookValue} />
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.fiscalBookValue} />
                        </td>
                        <td className={tdr}>
                          <MoneyDisplay amount={l.bookValueDifference} className={l.bookValueDifference !== 0 ? "text-brand-indigo font-bold" : ""} />
                        </td>
                        <td className={`${td} text-right print:hidden whitespace-nowrap`}>
                          <Link href={`/assets/${l.assetId}`}>
                            <Button variant="outline" size="sm" className="h-7 text-[11px]">
                              Detail / Edit
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
