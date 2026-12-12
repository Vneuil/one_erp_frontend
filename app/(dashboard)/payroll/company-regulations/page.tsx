"use client";

import * as React from "react";
import { BookOpen, Upload, Eye, Trash2, Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MoneyDisplay } from "@/components/shared/money-display";
import { PayrollAccessGuard } from "@/components/hris/payroll-access-guard";
import { payrollApi, type CompanyRegulation } from "@/lib/api/payroll";
import { apiClientDownload } from "@/lib/api/client";

interface SeveranceRule {
  minYears: number;
  maxYears: number;
  label: string;
  severanceMonths: number;
  serviceAwardMonths: number;
}

const DEFAULT_RULES: SeveranceRule[] = [
  { minYears: 0, maxYears: 1, label: "< 1 Tahun", severanceMonths: 1, serviceAwardMonths: 0 },
  { minYears: 1, maxYears: 2, label: "1 s/d < 2 Tahun", severanceMonths: 2, serviceAwardMonths: 0 },
  { minYears: 2, maxYears: 3, label: "2 s/d < 3 Tahun", severanceMonths: 3, serviceAwardMonths: 0 },
  { minYears: 3, maxYears: 4, label: "3 s/d < 4 Tahun", severanceMonths: 4, serviceAwardMonths: 2 },
  { minYears: 4, maxYears: 5, label: "4 s/d < 5 Tahun", severanceMonths: 5, serviceAwardMonths: 2 },
  { minYears: 5, maxYears: 6, label: "5 s/d < 6 Tahun", severanceMonths: 6, serviceAwardMonths: 2 },
  { minYears: 6, maxYears: 7, label: "6 s/d < 7 Tahun", severanceMonths: 7, serviceAwardMonths: 3 },
  { minYears: 7, maxYears: 8, label: "7 s/d < 8 Tahun", severanceMonths: 8, serviceAwardMonths: 3 },
  { minYears: 8, maxYears: 99, label: ">= 8 Tahun", severanceMonths: 9, serviceAwardMonths: 3 },
];

export default function CompanyRegulationsPage() {
  const [regs, setRegs] = React.useState<CompanyRegulation[]>([]);
  const [form, setForm] = React.useState({
    title: "",
    version: "1.0",
    effectiveDate: new Date().toISOString().slice(0, 10),
    category: "Peraturan Perusahaan (PP)",
    summaryNotes: "",
    isVisibleToEmployees: false,
  });
  const [file, setFile] = React.useState<File | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [preview, setPreview] = React.useState<{ title: string; url: string; contentType: string } | null>(null);
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Interactive Severance Simulator
  const [simSalary, setSimSalary] = React.useState(6000000);
  const [simYears, setSimYears] = React.useState(3);
  const [simFactor, setSimFactor] = React.useState(1);

  const load = React.useCallback(async () => {
    const res = await payrollApi.listRegulations();
    if (res.success) setRegs(res.data || []);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const activeRules: SeveranceRule[] = React.useMemo(() => {
    const active = regs.find((r) => r.isActive && r.severanceRulesJson);
    if (active) {
      try {
        const parsed = JSON.parse(active.severanceRulesJson);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // fallback
      }
    }
    return DEFAULT_RULES;
  }, [regs]);

  const matchedRule = activeRules.find((r) => simYears >= r.minYears && simYears < r.maxYears) || activeRules[activeRules.length - 1];
  const estSeverance = (matchedRule?.severanceMonths || 0) * simSalary * simFactor;
  const estServiceAward = (matchedRule?.serviceAwardMonths || 0) * simSalary;

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setUploading(true);
    setNotice(null);
    try {
      await payrollApi.uploadRegulation(
        {
          ...form,
          severanceRulesJson: JSON.stringify(DEFAULT_RULES),
        },
        file
      );
      setForm({ ...form, title: "", summaryNotes: "" });
      setFile(null);
      setNotice({ kind: "ok", text: "Dokumen Peraturan Perusahaan (PP) berhasil diunggah." });
      await load();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal mengunggah dokumen PP." });
    } finally {
      setUploading(false);
    }
  };

  const openViewer = async (reg: CompanyRegulation) => {
    const res = await apiClientDownload(`/payroll/company-regulations/${reg.id}/file`);
    if ("blob" in res) {
      setPreview({
        title: `${reg.title} (v${reg.version})`,
        url: URL.createObjectURL(res.blob),
        contentType: reg.contentType || res.blob.type,
      });
    }
  };

  return (
    <PayrollAccessGuard>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-brand-primary" />
            <span>Peraturan Perusahaan (PP) & Acuan Pesangon</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Unggah dan pratinjau dokumen Peraturan Perusahaan (PP) sebagai acuan resmi aturan perusahaan dan simulasi perhitungan pesangon.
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
              <div className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <Upload className="h-4 w-4 text-brand-primary" />
                Unggah Dokumen Peraturan Perusahaan (PP)
              </div>
              <form onSubmit={handleUpload} className="space-y-3">
                <Input placeholder="Judul Dokumen PP *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Input placeholder="Versi (mis. 2026.1)" value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} />
                  <Input type="date" value={form.effectiveDate} onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })} />
                  <Input placeholder="Kategori" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
                </div>
                <Input placeholder="Ringkasan / Catatan Perubahan" value={form.summaryNotes} onChange={(e) => setForm({ ...form, summaryNotes: e.target.value })} />
                <Input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                <label className="flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isVisibleToEmployees}
                    onChange={(e) => setForm({ ...form, isVisibleToEmployees: e.target.checked })}
                  />
                  Tampilkan dokumen PP ini (read-only) di Portal Karyawan
                </label>
                <Button type="submit" variant="gradient" size="sm" disabled={uploading}>
                  {uploading ? "Mengunggah..." : "Simpan & Unggah PP"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border shadow-2xs">
            <CardContent className="p-5 space-y-4 text-xs">
              <div className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <Calculator className="h-4 w-4 text-brand-primary" />
                Simulator Perhitungan Pesangon (Acuan PP)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label className="space-y-1 font-semibold">
                  Upah Pokok + Tetap (Rp)
                  <Input type="number" min={0} value={simSalary} onChange={(e) => setSimSalary(Number(e.target.value))} />
                </label>
                <label className="space-y-1 font-semibold">
                  Masa Kerja (Tahun)
                  <Input type="number" min={0} step="0.5" value={simYears} onChange={(e) => setSimYears(Number(e.target.value))} />
                </label>
                <label className="space-y-1 font-semibold">
                  Pengali Ketentuan PP
                  <select
                    value={simFactor}
                    onChange={(e) => setSimFactor(Number(e.target.value))}
                    className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value={0.5}>0.5x (Efisiensi / Alasan Tertentu)</option>
                    <option value={1}>1.0x (Standar)</option>
                    <option value={1.75}>1.75x (Pensiun)</option>
                    <option value={2}>2.0x</option>
                  </select>
                </label>
              </div>
              <div className="rounded-xl border border-border bg-slate-50 p-3 space-y-1.5">
                <div className="flex justify-between">
                  <span>Uang Pesangon ({matchedRule?.severanceMonths ?? 0} bln × {simFactor}x)</span>
                  <strong><MoneyDisplay amount={estSeverance} /></strong>
                </div>
                <div className="flex justify-between">
                  <span>Uang Penghargaan Masa Kerja ({matchedRule?.serviceAwardMonths ?? 0} bln)</span>
                  <strong><MoneyDisplay amount={estServiceAward} /></strong>
                </div>
                <div className="flex justify-between text-sm font-black border-t border-border pt-1.5 text-brand-primary">
                  <span>Total Estimasi Pesangon + UPMK</span>
                  <MoneyDisplay amount={estSeverance + estServiceAward} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border-border shadow-2xs">
          <CardContent className="p-4 space-y-2 text-xs">
            <div className="font-bold text-sm text-foreground">Arsip Dokumen Peraturan Perusahaan (PP)</div>
            {regs.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground border border-dashed rounded-xl">
                Belum ada dokumen Peraturan Perusahaan diunggah.
              </div>
            ) : (
              regs.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-foreground">{r.title}</span>
                      <Badge variant="outline">v{r.version}</Badge>
                      {r.isVisibleToEmployees && <Badge variant="secondary">Terbuka untuk Karyawan</Badge>}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Berlaku: {r.effectiveDate || "-"} · Berkas: {r.fileName || "Tanpa lampiran"} · {r.summaryNotes || "-"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {r.fileName && (
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => openViewer(r)}>
                        <Eye className="h-3.5 w-3.5" />
                        Pratinjau PP
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs text-rose-600"
                      onClick={async () => {
                        await payrollApi.deleteRegulation(r.id);
                        await load();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Dialog
          open={Boolean(preview)}
          onOpenChange={(open) => {
            if (!open && preview) {
              URL.revokeObjectURL(preview.url);
              setPreview(null);
            }
          }}
        >
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>{preview?.title}</DialogTitle>
            </DialogHeader>
            {preview && (
              <div className="rounded-xl border border-border overflow-hidden bg-slate-100">
                {preview.contentType.includes("pdf") ? (
                  <iframe src={preview.url} title={preview.title} className="w-full h-[560px]" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview.url} alt={preview.title} className="max-h-[560px] mx-auto object-contain" />
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </PayrollAccessGuard>
  );
}
