"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { MessageSquareQuote, CheckCircle2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { hrisApi, type TrainingEvaluation, type TrainingSchedule } from "@/lib/api/hris";

export default function TrainingEvaluationsPage() {
  const [schedules, setSchedules] = React.useState<TrainingSchedule[]>([]);
  const [selectedScheduleId, setSelectedScheduleId] = React.useState("");
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState("");
  const [evaluations, setEvaluations] = React.useState<TrainingEvaluation[]>([]);
  const [scores, setScores] = React.useState({
    contentScore: 5,
    trainerScore: 5,
    facilityScore: 5,
    applicabilityScore: 5,
  });
  const [keyTakeaways, setKeyTakeaways] = React.useState("");
  const [suggestions, setSuggestions] = React.useState("");
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const loadData = React.useCallback(async () => {
    try {
      const sRes = await hrisApi.listTrainingSchedules();
      if (sRes.success && sRes.data) {
        setSchedules(sRes.data);
        const firstId = selectedScheduleId || sRes.data[0]?.id || "";
        setSelectedScheduleId(firstId);
        if (firstId) {
          const evRes = await hrisApi.listTrainingEvaluations(firstId);
          if (evRes.success) setEvaluations(evRes.data || []);
        }
      }
    } catch {
      // ignore
    }
  }, [selectedScheduleId]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSchedule = schedules.find((s) => s.id === selectedScheduleId);
  const participants = activeSchedule?.participants || [];

  const handleScheduleChange = async (id: string) => {
    setSelectedScheduleId(id);
    setSelectedEmployeeId("");
    const evRes = await hrisApi.listTrainingEvaluations(id);
    if (evRes.success) setEvaluations(evRes.data || []);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedScheduleId || !selectedEmployeeId) {
      setNotice({ kind: "err", text: "Pilih jadwal training dan nama peserta terlebih dahulu." });
      return;
    }
    setSubmitting(true);
    setNotice(null);
    try {
      await hrisApi.submitTrainingEvaluation({
        trainingScheduleId: selectedScheduleId,
        employeeId: selectedEmployeeId,
        ...scores,
        keyTakeaways,
        suggestions,
      });
      setNotice({ kind: "ok", text: "Kuesioner evaluasi training berhasil disimpan." });
      setKeyTakeaways("");
      setSuggestions("");
      await loadData();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal menyimpan evaluasi training." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
          <MessageSquareQuote className="h-6 w-6 text-brand-primary" />
          <span>Evaluasi Training Karyawan</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Form kuesioner evaluasi pasca-training dan pemantauan status pengisian peserta.
        </p>
      </div>

      {notice && (
        <div
          role={notice.kind === "err" ? "alert" : "status"}
          className={`px-3 py-2 rounded-lg border text-xs font-medium ${
            notice.kind === "err" ? "bg-rose-50 border-rose-200 text-rose-700" : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border shadow-2xs">
          <CardContent className="p-5 space-y-4 text-xs">
            <div className="font-bold text-sm text-foreground">Form Kuesioner Pasca-Training</div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <label className="block space-y-1 font-semibold">
                Jadwal Training *
                <SearchSelect
                  value={selectedScheduleId}
                  onChange={(e) => handleScheduleChange(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="">Pilih Pelatihan...</option>
                  {schedules.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.startDate})
                    </option>
                  ))}
                </SearchSelect>
              </label>

              <label className="block space-y-1 font-semibold">
                Nama Peserta *
                <SearchSelect
                  value={selectedEmployeeId}
                  onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="">Pilih Peserta...</option>
                  {participants.map((p) => (
                    <option key={p.employeeId} value={p.employeeId}>
                      {p.employeeName} ({p.department}) {p.evaluationSubmitted ? "✓ Sudah Mengisi" : ""}
                    </option>
                  ))}
                </SearchSelect>
              </label>

              <div className="grid grid-cols-2 gap-3 pt-1">
                {(
                  [
                    ["contentScore", "Kualitas Materi (1-5)"],
                    ["trainerScore", "Penyampaian Pemateri (1-5)"],
                    ["facilityScore", "Fasilitas Training (1-5)"],
                    ["applicabilityScore", "Relevansi Pekerjaan (1-5)"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="space-y-1 font-semibold">
                    {label}
                    <select
                      value={scores[key]}
                      onChange={(e) => setScores({ ...scores, [key]: Number(e.target.value) })}
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      {[5, 4, 3, 2, 1].map((v) => (
                        <option key={v} value={v}>
                          {v} Bintang
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>

              <label className="block space-y-1 font-semibold">
                Poin Penting / Kesimpulan Pelatihan
                <textarea
                  rows={2}
                  value={keyTakeaways}
                  onChange={(e) => setKeyTakeaways(e.target.value)}
                  className="w-full rounded-md border border-input p-2 text-xs"
                />
              </label>

              <label className="block space-y-1 font-semibold">
                Saran Perbaikan
                <textarea
                  rows={2}
                  value={suggestions}
                  onChange={(e) => setSuggestions(e.target.value)}
                  className="w-full rounded-md border border-input p-2 text-xs"
                />
              </label>

              <Button type="submit" variant="gradient" size="sm" disabled={submitting}>
                {submitting ? "Mengirim..." : "Simpan Kuesioner Evaluasi"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-border shadow-2xs">
          <CardContent className="p-5 space-y-4 text-xs">
            <div className="font-bold text-sm text-foreground">
              Status Pengisian & Hasil Kuesioner ({evaluations.length} / {participants.length})
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {participants.length === 0 ? (
                <div className="p-6 text-center text-muted-foreground border border-dashed rounded-xl">
                  Belum ada peserta ditugaskan pada jadwal training ini.
                </div>
              ) : (
                participants.map((p) => {
                  const ev = evaluations.find((x) => x.employeeId === p.employeeId);
                  return (
                    <div key={p.id} className="rounded-xl border border-border p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-foreground">{p.employeeName}</span>
                        {ev ? (
                          <Badge className="gap-1 bg-emerald-600">
                            <Star className="h-3 w-3" /> {ev.averageScore}/5
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Belum Mengisi</Badge>
                        )}
                      </div>
                      {ev && (
                        <div className="text-[11px] text-muted-foreground">
                          <CheckCircle2 className="h-3 w-3 inline mr-1 text-emerald-600" />
                          Takeaway: {ev.keyTakeaways || "-"} · Saran: {ev.suggestions || "-"}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
