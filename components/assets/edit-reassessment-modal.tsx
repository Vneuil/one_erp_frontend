"use client";

import * as React from "react";
import { Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlobalModal } from "@/components/shared/global-modal";
import { MoneyDisplay } from "@/components/shared/money-display";
import {
  assetsApi,
  AssetReassessment,
  DEPRECIATION_FREQUENCIES,
  DepreciationFrequency,
  ReassessmentSimulation,
  RESIDUAL_VALUE_BASES,
  ResidualValueBasis,
} from "@/lib/api/assets";

const selectClass =
  "mt-1 flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary";

const textareaClass =
  "mt-1 flex w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary";

interface EditReassessmentModalProps {
  reassessment: AssetReassessment | null;
  open: boolean;
  onClose: () => void;
  onSaved: (updated: AssetReassessment) => void;
}

export function EditReassessmentModal({
  reassessment,
  open,
  onClose,
  onSaved,
}: EditReassessmentModalProps) {
  const [form, setForm] = React.useState({
    effectiveDate: "",
    newResidualValue: 0,
    newResidualValueBasis: "estimated_resale" as ResidualValueBasis,
    newUsefulLifeMonths: 12,
    newDepreciationFrequency: "monthly" as DepreciationFrequency,
    reason: "",
    supportingNotes: "",
    submitNow: false,
  });
  const [simResult, setSimResult] = React.useState<ReassessmentSimulation | null>(null);
  const [simLoading, setSimLoading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const syncKey = open && reassessment ? `${reassessment.id}:${reassessment.status}:${reassessment.effectiveDate}:${reassessment.reason}` : "";
  const [prevSyncKey, setPrevSyncKey] = React.useState("");

  if (syncKey && syncKey !== prevSyncKey && reassessment) {
    setPrevSyncKey(syncKey);
    setForm({
      effectiveDate: reassessment.effectiveDate,
      newResidualValue: reassessment.newResidualValue,
      newResidualValueBasis: reassessment.newResidualValueBasis,
      newUsefulLifeMonths: reassessment.newUsefulLifeMonths,
      newDepreciationFrequency: reassessment.newDepreciationFrequency,
      reason: reassessment.reason,
      supportingNotes: reassessment.supportingNotes || "",
      submitNow: false,
    });
    setSimResult(null);
    setError(null);
  } else if (!open && prevSyncKey) {
    setPrevSyncKey("");
  }

  if (!reassessment) return null;

  const runSimulation = async () => {
    try {
      setSimLoading(true);
      setError(null);
      const res = await assetsApi.simulateReassessment(reassessment.assetId, {
        bookType: reassessment.bookType,
        effectiveDate: form.effectiveDate,
        newResidualValue: Number(form.newResidualValue),
        newResidualValueBasis: form.newResidualValueBasis,
        newUsefulLifeMonths: Number(form.newUsefulLifeMonths),
        newDepreciationFrequency: form.newDepreciationFrequency,
      });
      setSimResult(res.data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal menjalankan simulasi");
    } finally {
      setSimLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setSubmitting(true);
      const res = await assetsApi.updateReassessment(reassessment.id, {
        bookType: reassessment.bookType,
        effectiveDate: form.effectiveDate,
        newResidualValue: Number(form.newResidualValue),
        newResidualValueBasis: form.newResidualValueBasis,
        newUsefulLifeMonths: Number(form.newUsefulLifeMonths),
        newDepreciationFrequency: form.newDepreciationFrequency,
        reason: form.reason,
        supportingNotes: form.supportingNotes || undefined,
        submitNow: form.submitNow,
      });
      onSaved(res.data);
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan perubahan reassessment");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModal
      open={open}
      onOpenChange={(next) => {
        if (!next && !submitting) onClose();
      }}
      size="xl"
      title={`${reassessment.status === "rejected" ? "Revisi" : "Edit"} Reassessment — ${reassessment.reassessmentNumber}`}
      description={
        <span>
          {reassessment.assetCode} {reassessment.assetName ? `(${reassessment.assetName})` : ""} • Buku{" "}
          <span className="font-semibold uppercase">{reassessment.bookType}</span>
        </span>
      }
      dismissible={!submitting}
    >
      <div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Tanggal Efektif *</label>
              <Input
                type="date"
                value={form.effectiveDate}
                onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
                required
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Frekuensi Baru</label>
              <select
                className={selectClass}
                value={form.newDepreciationFrequency}
                onChange={(e) => setForm({ ...form, newDepreciationFrequency: e.target.value as DepreciationFrequency })}
              >
                {DEPRECIATION_FREQUENCIES.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Nilai Residu Baru (Rp) *</label>
              <Input
                type="number"
                min="0"
                value={form.newResidualValue}
                onChange={(e) => setForm({ ...form, newResidualValue: Number(e.target.value) || 0 })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Pendekatan Estimasi</label>
              <select
                className={selectClass}
                value={form.newResidualValueBasis}
                onChange={(e) => setForm({ ...form, newResidualValueBasis: e.target.value as ResidualValueBasis })}
              >
                {RESIDUAL_VALUE_BASES.map((b) => (
                  <option key={b.value} value={b.value}>{b.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground">Total Umur Ekonomis Baru (Bulan) *</label>
            <Input
              type="number"
              min="1"
              value={form.newUsefulLifeMonths}
              onChange={(e) => setForm({ ...form, newUsefulLifeMonths: Number(e.target.value) || 1 })}
              className="mt-1"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground">Alasan Penilaian Ulang (Min. 10 karakter) *</label>
            <textarea
              rows={3}
              className={textareaClass}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground">Catatan Pendukung (Opsional)</label>
            <Input
              value={form.supportingNotes}
              onChange={(e) => setForm({ ...form, supportingNotes: e.target.value })}
              placeholder="Nomor memo atau hasil survei"
              className="mt-1"
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={form.submitNow}
                onChange={(e) => setForm({ ...form, submitNow: e.target.checked })}
              />
              Simpan & Langsung Ajukan (Submit & Approval)
            </label>
            <Button type="button" variant="outline" size="sm" onClick={runSimulation} disabled={simLoading} className="gap-1.5 text-xs">
              <Calculator className="h-3.5 w-3.5" />
              {simLoading ? "Menghitung..." : "Simulasi Dampak"}
            </Button>
          </div>

          {simResult && (
            <div className="rounded-xl border border-brand-primary/30 bg-brand-tint/50 p-3 text-xs space-y-2">
              <div className="font-bold text-brand-indigo">Simulasi Dampak Prospektif</div>
              <div className="grid grid-cols-2 gap-2 text-foreground">
                <div>Nilai Buku per {simResult.effectiveDate}: <span className="font-bold"><MoneyDisplay amount={simResult.nbvAtEffectiveDate} /></span></div>
                <div>Sisa Umur Manfaat: <span className="font-bold">{simResult.remainingMonths} bulan</span></div>
                <div>Penyusutan/Bln Lama: <span className="font-semibold"><MoneyDisplay amount={simResult.oldMonthlyDepreciation} /></span></div>
                <div>Penyusutan/Bln Baru: <span className="font-bold"><MoneyDisplay amount={simResult.newMonthlyDepreciation} className="text-brand-indigo" /></span></div>
              </div>
              {simResult.pausedByResidualFloor && (
                <div className="text-amber-700 font-semibold">
                  Perhatian (PSAK 16): Nilai buku saat ini sudah &lt;= nilai residu baru. Penyusutan akan dihentikan sementara (Rp0).
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button type="submit" variant="gradient" disabled={submitting}>
              {submitting ? "Menyimpan..." : form.submitNow ? "Simpan & Ajukan" : reassessment.status === "rejected" ? "Simpan Revisi" : "Simpan Draft"}
            </Button>
          </div>
        </form>
      </div>
    </GlobalModal>
  );
}
