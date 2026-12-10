"use client";

import * as React from "react";
import ExcelJS from "exceljs";
import { BarChart3, Download, Eye, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { hrisApi, type TrainingReportSummary, type TrainingScheduleReport } from "@/lib/api/hris";

export default function TrainingReportsPage() {
  const [year, setYear] = React.useState(new Date().getFullYear());
  const [summary, setSummary] = React.useState<TrainingReportSummary | null>(null);
  const [detail, setDetail] = React.useState<TrainingScheduleReport | null>(null);
  const [loading, setLoading] = React.useState(true);

  const loadSummary = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await hrisApi.getTrainingReportSummary(year);
      if (res.success) setSummary(res.data);
    } finally {
      setLoading(false);
    }
  }, [year]);

  React.useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const openDetail = async (scheduleId: string) => {
    const res = await hrisApi.getTrainingScheduleReport(scheduleId);
    if (res.success) setDetail(res.data);
  };

  const handleExportExcel = async () => {
    if (!summary) return;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(`Laporan Training ${year}`);
    ws.addRow([
      "Judul Pelatihan",
      "Kategori",
      "Pemateri",
      "Tanggal",
      "Status",
      "Peserta",
      "Sudah Mengisi",
      "Partisipasi (%)",
      "Skor Materi",
      "Skor Pemateri",
      "Skor Fasilitas",
      "Relevansi",
      "Rata-Rata",
    ]);
    ws.getRow(1).font = { bold: true };
    for (const s of summary.schedules) {
      ws.addRow([
        s.title,
        s.category,
        s.trainerName,
        `${s.startDate} s/d ${s.endDate}`,
        s.status,
        s.participantCount,
        s.submittedCount,
        s.completionRatePct,
        s.avgContentScore,
        s.avgTrainerScore,
        s.avgFacilityScore,
        s.avgApplicabilityScore,
        s.avgOverallScore,
      ]);
    }
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-evaluasi-training-${year}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-brand-primary" />
            <span>Laporan Evaluasi Training</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Rekapitulasi skor kepuasan peserta, tingkat pengisian evaluasi, dan masukan kualitatif per pelatihan.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value) || new Date().getFullYear())}
            className="w-24 h-9 text-xs font-bold"
          />
          <Button variant="outline" size="sm" className="gap-1.5 text-xs font-bold" onClick={handleExportExcel} disabled={!summary}>
            <Download className="h-3.5 w-3.5" />
            Export Excel
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground font-semibold">Total Program Training</div>
            <div className="text-2xl font-black text-foreground mt-1">{summary?.totalSchedules ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground font-semibold">Responden Evaluasi</div>
            <div className="text-2xl font-black text-foreground mt-1">
              {summary?.totalSubmitted ?? 0} / {summary?.totalParticipants ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground font-semibold">Tingkat Pengisian</div>
            <div className="text-2xl font-black text-brand-primary mt-1">{summary?.overallCompletionPct ?? 0}%</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground font-semibold">Rata-Rata Skor Kepuasan</div>
            <div className="text-2xl font-black text-emerald-600 mt-1 flex items-center gap-1">
              <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
              {summary?.overallAvgScore ?? 0} / 5
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border shadow-2xs">
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">Memuat rekap evaluasi training...</div>
          ) : !summary || summary.schedules.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">Belum ada data training untuk tahun {year}.</div>
          ) : (
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-border">
                <tr className="text-left text-muted-foreground">
                  <th className="p-3 font-semibold">Pelatihan</th>
                  <th className="p-3 font-semibold">Pemateri</th>
                  <th className="p-3 font-semibold text-center">Partisipasi</th>
                  <th className="p-3 font-semibold text-center">Materi</th>
                  <th className="p-3 font-semibold text-center">Pemateri</th>
                  <th className="p-3 font-semibold text-center">Fasilitas</th>
                  <th className="p-3 font-semibold text-center">Relevansi</th>
                  <th className="p-3 font-semibold text-center">Skor Akhir</th>
                  <th className="p-3 font-semibold text-right">Rincian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {summary.schedules.map((s) => (
                  <tr key={s.scheduleId} className="hover:bg-slate-50/60">
                    <td className="p-3">
                      <div className="font-bold text-foreground">{s.title}</div>
                      <div className="text-[11px] text-muted-foreground">{s.startDate}</div>
                    </td>
                    <td className="p-3 text-muted-foreground">{s.trainerName || "-"}</td>
                    <td className="p-3 text-center">
                      <span className="font-semibold">{s.submittedCount}/{s.participantCount}</span>{" "}
                      <span className="text-muted-foreground">({s.completionRatePct}%)</span>
                    </td>
                    <td className="p-3 text-center font-medium">{s.avgContentScore}</td>
                    <td className="p-3 text-center font-medium">{s.avgTrainerScore}</td>
                    <td className="p-3 text-center font-medium">{s.avgFacilityScore}</td>
                    <td className="p-3 text-center font-medium">{s.avgApplicabilityScore}</td>
                    <td className="p-3 text-center font-black text-emerald-700">{s.avgOverallScore}</td>
                    <td className="p-3 text-right">
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => openDetail(s.scheduleId)}>
                        <Eye className="h-3.5 w-3.5" />
                        Feedback
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detail Feedback: {detail?.title}</DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 text-xs">
              {(detail.evaluations || []).length === 0 ? (
                <div className="p-6 text-center text-muted-foreground">Belum ada responden yang mengisi evaluasi.</div>
              ) : (
                (detail.evaluations || []).map((ev) => (
                  <div key={ev.id} className="rounded-xl border border-border p-3 space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span>{ev.employeeName}</span>
                      <span className="text-emerald-700">Rata-rata: {ev.averageScore}/5</span>
                    </div>
                    <div className="text-muted-foreground">
                      Materi {ev.contentScore} · Pemateri {ev.trainerScore} · Fasilitas {ev.facilityScore} · Relevansi {ev.applicabilityScore}
                    </div>
                    {ev.keyTakeaways && <div><strong>Takeaway:</strong> {ev.keyTakeaways}</div>}
                    {ev.suggestions && <div><strong>Saran:</strong> {ev.suggestions}</div>}
                  </div>
                ))
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
