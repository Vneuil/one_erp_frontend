"use client";

import * as React from "react";
import { GraduationCap, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { hrisApi, type TrainingSchedule } from "@/lib/api/hris";

export default function MyTrainingsPortalPage() {
  const [trainings, setTrainings] = React.useState<TrainingSchedule[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [activeTraining, setActiveTraining] = React.useState<TrainingSchedule | null>(null);
  const [scores, setScores] = React.useState({
    contentScore: 5,
    trainerScore: 5,
    facilityScore: 5,
    applicabilityScore: 5,
  });
  const [keyTakeaways, setKeyTakeaways] = React.useState("");
  const [suggestions, setSuggestions] = React.useState("");
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await hrisApi.getMyTrainings();
      if (res.success) setTrainings(res.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTraining) return;
    try {
      await hrisApi.submitMyTrainingEvaluation(activeTraining.id, {
        ...scores,
        keyTakeaways,
        suggestions,
      });
      setActiveTraining(null);
      setKeyTakeaways("");
      setSuggestions("");
      setNotice({ kind: "ok", text: "Terima kasih! Kuesioner evaluasi training Anda telah tersimpan." });
      await load();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal mengirim evaluasi." });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
          <GraduationCap className="h-6 w-6 text-brand-primary" />
          <span>Jadwal & Evaluasi Training Saya</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Daftar program pelatihan yang Anda ikuti beserta kuesioner evaluasi pasca-training.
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

      <div className="space-y-3">
        {loading ? (
          <Card>
            <CardContent className="p-8 text-center text-xs text-muted-foreground">Memuat daftar training Anda...</CardContent>
          </Card>
        ) : trainings.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-xs text-muted-foreground">
              Anda belum terdaftar pada jadwal training mana pun saat ini.
            </CardContent>
          </Card>
        ) : (
          trainings.map((t) => {
            const myPart = t.participants?.[0];
            const done = Boolean(myPart?.evaluationSubmitted);
            return (
              <Card key={t.id} className="border-border shadow-2xs">
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-foreground">{t.title}</span>
                      <Badge variant="outline">{t.status}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t.startDate} s/d {t.endDate} · Pemateri: {t.trainerName || "-"} · Lokasi: {t.location || "-"}
                    </div>
                  </div>
                  {done ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-bold">
                      <CheckCircle2 className="h-4 w-4" />
                      Evaluasi Sudah Diisi
                    </span>
                  ) : (
                    <Button variant="gradient" size="sm" onClick={() => setActiveTraining(t)}>
                      Isi Kuesioner Evaluasi
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      <Dialog open={Boolean(activeTraining)} onOpenChange={(open) => !open && setActiveTraining(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Kuesioner Evaluasi: {activeTraining?.title}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ["contentScore", "Kualitas Materi (1-5)"],
                  ["trainerScore", "Penyampaian Pemateri (1-5)"],
                  ["facilityScore", "Fasilitas Training (1-5)"],
                  ["applicabilityScore", "Manfaat di Pekerjaan (1-5)"],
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
              Hal Utama yang Dipelajari
              <textarea rows={2} value={keyTakeaways} onChange={(e) => setKeyTakeaways(e.target.value)} className="w-full rounded-md border border-input p-2 text-xs" />
            </label>
            <label className="block space-y-1 font-semibold">
              Saran untuk Training Berikutnya
              <textarea rows={2} value={suggestions} onChange={(e) => setSuggestions(e.target.value)} className="w-full rounded-md border border-input p-2 text-xs" />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setActiveTraining(null)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm">
                Kirim Evaluasi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
