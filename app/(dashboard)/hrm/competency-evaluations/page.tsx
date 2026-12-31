"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { ClipboardCheck, Plus, Settings2, CheckCircle2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GlobalModal, GlobalModalFooter, useConfirmDelete } from "@/components/shared/global-modal";
import { hrmApi, type EmployeeItem } from "@/lib/api/hrm";
import { hrisApi, type KPIEvaluation, type KPIParameter } from "@/lib/api/hris";

export default function CompetencyEvaluationsPage() {
  const confirmDelete = useConfirmDelete();
  const [tab, setTab] = React.useState<"evaluations" | "parameters">("evaluations");
  const [year, setYear] = React.useState<number>(new Date().getFullYear());
  const [employees, setEmployees] = React.useState<EmployeeItem[]>([]);
  const [params, setParams] = React.useState<KPIParameter[]>([]);
  const [evals, setEvals] = React.useState<KPIEvaluation[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Evaluation Form Modal
  const [openEval, setOpenEval] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [selectedEmpId, setSelectedEmpId] = React.useState("");
  const [evalDate, setEvalDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [scores, setScores] = React.useState<Record<string, { score: number; notes: string }>>({});
  const [strengthsNote, setStrengthsNote] = React.useState("");
  const [improvementNote, setImprovementNote] = React.useState("");
  const [recommendation, setRecommendation] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  // Parameter Form
  const [newParam, setNewParam] = React.useState({
    code: "",
    name: "",
    description: "",
    weight: 20,
    minScore: 1,
    maxScore: 100,
    sortOrder: 6,
  });

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, pRes, evRes] = await Promise.all([
        hrmApi.listEmployees({ page: 1, perPage: 200 }),
        hrisApi.listKpiParameters(false),
        hrisApi.listKpiEvaluations({ year }),
      ]);
      if (eRes.success) setEmployees(eRes.data || []);
      if (pRes.success) setParams(pRes.data || []);
      if (evRes.success) setEvals(evRes.data || []);
    } catch (e: unknown) {
      setNotice({ kind: "err", text: e instanceof Error ? e.message : "Gagal memuat data evaluasi." });
    } finally {
      setLoading(false);
    }
  }, [year]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeParams = params.filter((p) => p.isActive);

  const openNewEval = () => {
    setEditingId(null);
    setSelectedEmpId(employees[0]?.id || "");
    setEvalDate(new Date().toISOString().slice(0, 10));
    const init: Record<string, { score: number; notes: string }> = {};
    activeParams.forEach((p) => {
      init[p.id] = { score: 80, notes: "" };
    });
    setScores(init);
    setStrengthsNote("");
    setImprovementNote("");
    setRecommendation("");
    setOpenEval(true);
  };

  const openEditEval = (ev: KPIEvaluation) => {
    setEditingId(ev.id);
    setSelectedEmpId(ev.employeeId);
    setEvalDate(ev.evaluationDate || new Date().toISOString().slice(0, 10));
    const init: Record<string, { score: number; notes: string }> = {};
    activeParams.forEach((p) => {
      const found = ev.items?.find((it) => it.parameterId === p.id);
      init[p.id] = { score: found ? found.score : 80, notes: found?.notes || "" };
    });
    setScores(init);
    setStrengthsNote(ev.strengthsNote || "");
    setImprovementNote(ev.improvementNote || "");
    setRecommendation(ev.recommendation || "");
    setOpenEval(true);
  };

  const previewScore = React.useMemo(() => {
    const totalWeight = activeParams.reduce((s, p) => s + p.weight, 0);
    if (totalWeight <= 0) return 0;
    let sum = 0;
    for (const p of activeParams) {
      const sc = scores[p.id]?.score ?? 0;
      const w = (p.weight / totalWeight) * 100;
      sum += (p.maxScore > 0 ? sc / p.maxScore : 0) * w;
    }
    return Math.round(sum * 100) / 100;
  }, [activeParams, scores]);

  const handleSaveEval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmpId) return;
    setSaving(true);
    setNotice(null);
    try {
      const items = activeParams.map((p) => ({
        parameterId: p.id,
        score: Number(scores[p.id]?.score ?? 0),
        notes: scores[p.id]?.notes || "",
      }));
      const payload = {
        employeeId: selectedEmpId,
        evaluationYear: year,
        evaluationDate: evalDate,
        strengthsNote,
        improvementNote,
        recommendation,
        items,
      };
      if (editingId) {
        await hrisApi.updateKpiEvaluation(editingId, payload);
        setNotice({ kind: "ok", text: "Evaluasi kompetensi tahunan berhasil diperbarui." });
      } else {
        await hrisApi.createKpiEvaluation(payload);
        setNotice({ kind: "ok", text: "Evaluasi kompetensi tahunan berhasil disimpan." });
      }
      setOpenEval(false);
      await loadAll();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal menyimpan evaluasi kompetensi." });
    } finally {
      setSaving(false);
    }
  };

  const handleFinalize = async (id: string) => {
    try {
      await hrisApi.finalizeKpiEvaluation(id);
      setNotice({ kind: "ok", text: "Evaluasi kompetensi telah difinalisasi." });
      await loadAll();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal memfinalisasi evaluasi." });
    }
  };

  const handleAddParam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newParam.name.trim()) return;
    try {
      await hrisApi.createKpiParameter({
        code: newParam.code || newParam.name.toUpperCase().replace(/\s+/g, "_"),
        name: newParam.name,
        description: newParam.description,
        weight: Number(newParam.weight),
        minScore: Number(newParam.minScore),
        maxScore: Number(newParam.maxScore),
        rubricJson: "{}",
        sortOrder: Number(newParam.sortOrder),
        isActive: true,
      });
      setNewParam({ code: "", name: "", description: "", weight: 10, minScore: 1, maxScore: 100, sortOrder: params.length + 1 });
      setNotice({ kind: "ok", text: "Parameter KPI baru berhasil ditambahkan." });
      await loadAll();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal menambahkan parameter KPI." });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
            <ClipboardCheck className="h-6 w-6 text-brand-primary" />
            <span>Evaluasi Kompetensi Tahunan (KPI)</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Penilaian tahunan satu arah oleh Atasan / HR (tanpa self-assessment) dengan parameter seragam dan master indikator dinamis.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            groupDigits={false}
            value={year}
            onChange={(e) => setYear(Number(e.target.value) || new Date().getFullYear())}
            className="w-24 h-9 text-xs font-bold"
          />
          <Button variant="gradient" size="sm" className="gap-1.5 font-bold" onClick={openNewEval}>
            <Plus className="h-4 w-4" />
            Isi Penilaian Tahunan
          </Button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-border pb-2">
        <button
          type="button"
          onClick={() => setTab("evaluations")}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
            tab === "evaluations" ? "bg-brand-tint text-brand-primary" : "text-muted-foreground hover:bg-slate-100"
          }`}
        >
          Daftar Penilaian ({evals.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("parameters")}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
            tab === "parameters" ? "bg-brand-tint text-brand-primary" : "text-muted-foreground hover:bg-slate-100"
          }`}
        >
          <Settings2 className="h-3.5 w-3.5" />
          Master Parameter KPI Dinamis ({params.length})
        </button>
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

      {tab === "evaluations" && (
        <div className="space-y-3">
          {loading ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-muted-foreground">Memuat evaluasi KPI...</CardContent>
            </Card>
          ) : evals.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-muted-foreground">
                Belum ada evaluasi kompetensi untuk tahun {year}. Klik &quot;Isi Penilaian Tahunan&quot; untuk memulai.
              </CardContent>
            </Card>
          ) : (
            evals.map((ev) => (
              <Card key={ev.id} className="border-border shadow-2xs">
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-foreground text-sm">
                        {ev.employeeName} <span className="text-xs font-normal text-muted-foreground">· {ev.department}</span>
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Tahun {ev.evaluationYear} · Penilai: {ev.evaluatorName || "HR/Atasan"} · Tanggal: {ev.evaluationDate}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <div className="text-lg font-black text-brand-primary">{ev.totalWeightedScore}</div>
                        <div className="text-[10px] font-bold text-muted-foreground">Grade {ev.finalGrade}</div>
                      </div>
                      <Badge variant={ev.status === "FINALIZED" ? "default" : "secondary"}>{ev.status}</Badge>
                      {ev.status !== "FINALIZED" && (
                        <>
                          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openEditEval(ev)}>
                            Ubah
                          </Button>
                          <Button size="sm" variant="gradient" className="h-7 text-xs gap-1" onClick={() => handleFinalize(ev.id)}>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Finalisasi
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {(ev.items || []).map((it) => (
                      <div key={it.parameterId} className="rounded-lg border border-border bg-slate-50/70 p-2 text-xs">
                        <div className="font-semibold text-foreground truncate">{it.parameterName}</div>
                        <div className="text-muted-foreground">
                          Skor: <strong>{it.score}</strong> / {it.maxScoreSnapshot} (Bobot {it.weightSnapshot}%)
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "parameters" && (
        <div className="space-y-4">
          <Card className="border-border shadow-2xs">
            <CardContent className="p-4 space-y-3">
              <div className="text-xs font-bold text-foreground">
                Parameter Dinamis KPI (dapat disesuaikan langsung saat template resmi dari HR / Ko Steven masuk)
              </div>
              <div className="space-y-2">
                {params.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3 text-xs">
                    <div className="space-y-0.5 flex-1 min-w-[200px]">
                      <div className="font-bold text-foreground">
                        {p.sortOrder}. {p.name} <span className="text-[10px] font-mono text-muted-foreground">({p.code})</span>
                      </div>
                      <div className="text-muted-foreground">{p.description}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1">
                        <span>Bobot %:</span>
                        <Input
                          type="number"
                          className="w-16 h-7 text-xs"
                          defaultValue={p.weight}
                          onBlur={async (e) => {
                            const w = Number(e.target.value);
                            if (w !== p.weight) {
                              await hrisApi.updateKpiParameter(p.id, { ...p, weight: w });
                              await loadAll();
                            }
                          }}
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        <span>Maks:</span>
                        <Input
                          type="number"
                          className="w-16 h-7 text-xs"
                          defaultValue={p.maxScore}
                          onBlur={async (e) => {
                            const mx = Number(e.target.value);
                            if (mx !== p.maxScore) {
                              await hrisApi.updateKpiParameter(p.id, { ...p, maxScore: mx });
                              await loadAll();
                            }
                          }}
                        />
                      </label>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs text-rose-600"
                        onClick={async () => {
                          if (!(await confirmDelete("parameter KPI"))) return;
                          await hrisApi.deleteKpiParameter(p.id);
                          await loadAll();
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border shadow-2xs">
            <CardContent className="p-4">
              <form onSubmit={handleAddParam} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs items-end">
                <label className="space-y-1 font-semibold sm:col-span-2">
                  Nama Parameter *
                  <Input value={newParam.name} onChange={(e) => setNewParam({ ...newParam, name: e.target.value })} required />
                </label>
                <label className="space-y-1 font-semibold sm:col-span-2">
                  Indikator Penilaian
                  <Input value={newParam.description} onChange={(e) => setNewParam({ ...newParam, description: e.target.value })} />
                </label>
                <label className="space-y-1 font-semibold">
                  Bobot (%)
                  <Input type="number" value={newParam.weight} onChange={(e) => setNewParam({ ...newParam, weight: Number(e.target.value) })} />
                </label>
                <Button type="submit" size="sm" variant="gradient" className="h-9">
                  + Tambah Parameter
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal Form Evaluasi KPI 1 Arah */}
      <GlobalModal
        open={openEval}
        onOpenChange={setOpenEval}
        size="2xl"
        title={<span className="font-bold">{editingId ? "Edit Evaluasi Kompetensi Tahunan" : `Penilaian Kompetensi Tahunan (${year})`}</span>}
      >
          <form onSubmit={handleSaveEval} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 font-semibold">
                Karyawan yang Dinilai *
                <SearchSelect
                  value={selectedEmpId}
                  disabled={Boolean(editingId)}
                  onChange={(e) => setSelectedEmpId(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                  required
                >
                  <option value="">Pilih Karyawan...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.nip} - {emp.department})
                    </option>
                  ))}
                </SearchSelect>
              </label>
              <label className="space-y-1 font-semibold">
                Tanggal Evaluasi
                <Input type="date" value={evalDate} onChange={(e) => setEvalDate(e.target.value)} />
              </label>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold">Parameter Penilaian Seragam</span>
                <span className="font-bold text-brand-primary">Pratinjau Skor Akhir: {previewScore}</span>
              </div>
              {activeParams.map((p) => (
                <div key={p.id} className="rounded-xl border border-border p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-foreground">
                        {p.name} <span className="text-muted-foreground font-normal">(Bobot {p.weight}%)</span>
                      </div>
                      <div className="text-[11px] text-muted-foreground">{p.description}</div>
                    </div>
                    <Input
                      type="number"
                      min={p.minScore}
                      max={p.maxScore}
                      step="0.5"
                      className="w-24 h-8 text-xs font-bold"
                      value={scores[p.id]?.score ?? 0}
                      onChange={(e) =>
                        setScores({
                          ...scores,
                          [p.id]: { score: Number(e.target.value), notes: scores[p.id]?.notes || "" },
                        })
                      }
                    />
                  </div>
                  <Input
                    placeholder="Catatan penilai untuk parameter ini (opsional)"
                    value={scores[p.id]?.notes ?? ""}
                    onChange={(e) =>
                      setScores({
                        ...scores,
                        [p.id]: { score: scores[p.id]?.score ?? 0, notes: e.target.value },
                      })
                    }
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 font-semibold">
                Keunggulan Karyawan
                <textarea rows={2} value={strengthsNote} onChange={(e) => setStrengthsNote(e.target.value)} className="w-full rounded-md border border-input p-2 text-xs" />
              </label>
              <label className="space-y-1 font-semibold">
                Area Perbaikan
                <textarea rows={2} value={improvementNote} onChange={(e) => setImprovementNote(e.target.value)} className="w-full rounded-md border border-input p-2 text-xs" />
              </label>
              <label className="space-y-1 font-semibold">
                Rekomendasi HR / Atasan
                <textarea rows={2} value={recommendation} onChange={(e) => setRecommendation(e.target.value)} className="w-full rounded-md border border-input p-2 text-xs" />
              </label>
            </div>

            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setOpenEval(false)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan Evaluasi"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
