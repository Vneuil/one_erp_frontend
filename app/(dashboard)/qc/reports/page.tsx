"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Download,
  Filter,
  ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { useReport } from "@/components/reports/report-ui";
import { qcApi } from "@/lib/api/qc";
import { exportQCSummaryExcel } from "@/lib/utils/export-qc-excel";

export default function QCReportsPage() {
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [reload, setReload] = React.useState(0);

  const { data: summary, error: summaryError } = useReport(
    `qc-report-summary|${dateFrom}|${dateTo}|${reload}`,
    () => qcApi.getReportSummary({ fromDate: dateFrom || undefined, toDate: dateTo || undefined }).then((res) => res.data)
  );

  const { data: rawInspections, error } = useReport(
    `qc-report-inspections|${dateFrom}|${dateTo}|${reload}`,
    () => qcApi.listInspections({ startDate: dateFrom, endDate: dateTo, perPage: 200 }).then((res) => res.data || [])
  );
  const inspections = rawInspections ?? [];

  const moistureValues: number[] = [];
  const brixValues: number[] = [];
  let metalPass = 0;
  let metalFail = 0;

  inspections.forEach((insp) => {
    if (insp.isVoided) return;
    insp.items?.forEach((itm) => {
      const pName = itm.parameterName.toLowerCase();
      if ((pName.includes("air") || pName.includes("moisture")) && itm.numericValue !== undefined) {
        moistureValues.push(itm.numericValue);
      }
      if (pName.includes("brix") && itm.numericValue !== undefined) {
        brixValues.push(itm.numericValue);
      }
      if (pName.includes("metal")) {
        if (itm.isPassed) metalPass++;
        else metalFail++;
      }
    });
  });

  const avgMoisture = moistureValues.length > 0 ? (moistureValues.reduce((a, b) => a + b, 0) / moistureValues.length).toFixed(2) : "-";
  const avgBrix = brixValues.length > 0 ? (brixValues.reduce((a, b) => a + b, 0) / brixValues.length).toFixed(1) : "-";
  const overallPassRate = summary ? summary.overallPassRate.toFixed(1) : "100.0";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan Analitik Mutu (QC Reports)"
        description="Agregasi real-time lintas seluruh 24 form QC/QA (GMP, Incoming, Ayak, Oven, Gula Cair, Metal Detector CCP, Produk Jadi & Ekspor)."
      >
        <div className="flex items-center gap-2">
          {summary && (
            <Button variant="outline" onClick={() => exportQCSummaryExcel(summary)} className="gap-2 text-xs">
              <Download className="w-4 h-4 text-emerald-600" />
              Export Ringkasan Excel
            </Button>
          )}
          <Button variant="outline" onClick={() => window.print()} className="gap-2 text-xs">
            <Download className="w-4 h-4" />
            Cetak PDF
          </Button>
        </div>
      </PageHeader>

      <Card className="print:hidden">
        <CardContent className="p-4 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <Filter className="w-4 h-4 text-muted-foreground" />
            Rentang Waktu:
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-40 text-xs" />
            <span className="text-muted-foreground">s/d</span>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-40 text-xs" />
          </div>
          <Button variant="ghost" size="sm" onClick={() => setReload((n) => n + 1)} className="text-xs">
            Muat Ulang
          </Button>
        </CardContent>
      </Card>

      {(error || summaryError) && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {summaryError || error}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Total Catatan QC</div>
            <div className="text-2xl font-bold text-foreground mt-1">{summary?.totalRecords ?? 0}</div>
            <div className="text-[11px] text-muted-foreground mt-0.5">Lintas 24 form aktif</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Tingkat Lulus Global</div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">{overallPassRate}%</div>
            <div className="text-[11px] text-muted-foreground mt-0.5">Lolos: {summary?.totalPassed ?? 0} · Gagal: {summary?.totalFailed ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Kasus Brontol / Reject</div>
            <div className="text-2xl font-bold text-amber-700 mt-1">{summary?.brontolTotal ?? 0}</div>
            <div className="text-[11px] text-muted-foreground mt-0.5">Terbuka / Hold: {summary?.brontolOpen ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Rata-rata Kadar Air</div>
            <div className="text-2xl font-bold text-foreground mt-1">{avgMoisture} %</div>
            <div className="text-[11px] text-muted-foreground mt-0.5">Batas Maksimal: &le; 2.0%</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Rata-rata Kadar Brix</div>
            <div className="text-2xl font-bold text-foreground mt-1">{avgBrix} °Bx</div>
            <div className="text-[11px] text-muted-foreground mt-0.5">Metal Reject: {metalFail} ({metalPass} Lolos)</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-primary" />
            Rekapitulasi Per Form Mutu & Kepatuhan (Real Database)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b bg-muted/40 text-muted-foreground font-semibold">
                <th className="py-2.5 px-3">Kode Form</th>
                <th className="py-2.5 px-3">Nama Form</th>
                <th className="py-2.5 px-3">Kategori</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-3 text-right">Lolos</th>
                <th className="py-2.5 px-3 text-right">Gagal / Tindakan</th>
                <th className="py-2.5 px-3 text-right">Posted (Final)</th>
                <th className="py-2.5 px-3 text-right">Pass Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(summary?.forms || []).map((f) => (
                <tr key={f.formCode} className="hover:bg-muted/20">
                  <td className="py-2 px-3 font-mono font-semibold text-primary">{f.formCode}</td>
                  <td className="py-2 px-3">{f.formName}</td>
                  <td className="py-2 px-3 text-muted-foreground">{f.category}</td>
                  <td className="py-2 px-3 text-right font-mono">{f.totalCount}</td>
                  <td className="py-2 px-3 text-right font-mono text-emerald-700">{f.passedCount}</td>
                  <td className="py-2 px-3 text-right font-mono text-rose-700">{f.failedCount}</td>
                  <td className="py-2 px-3 text-right font-mono">{f.postedCount}</td>
                  <td className="py-2 px-3 text-right font-semibold">{f.passRatePercent.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold flex items-center justify-between">
              <span>Distribusi Kadar Air Gula Semut</span>
              <span className="text-xs font-normal text-muted-foreground font-mono">BRL-01</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-muted/40 border border-border space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-emerald-700 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Kadar Air &le; 2.0%
                </span>
                <span className="font-mono font-bold">{moistureValues.filter((v) => v <= 2.0).length} Batch</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-amber-700 font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Kadar Air &gt; 2.0% (Re-Oven)
                </span>
                <span className="font-mono font-bold">{moistureValues.filter((v) => v > 2.0).length} Batch</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold flex items-center justify-between">
              <span>Gate Metal Detector (CCP)</span>
              <span className="text-xs font-normal text-muted-foreground font-mono">BRL-03</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-muted/40 border border-border space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-emerald-700 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Lulus Uji Logam
                </span>
                <span className="font-mono font-bold">{metalPass} Lot</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-rose-700 font-semibold flex items-center gap-1.5">
                  <XCircle className="w-3.5 h-3.5" /> Gagal / Reject
                </span>
                <span className="font-mono font-bold text-rose-700">{metalFail} Lot</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
