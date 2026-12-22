"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PaymentTermStep } from "@/lib/api/procurement";

const PRESET_30_30_40: PaymentTermStep[] = [
  { label: "DP", percent: 30 },
  { label: "Termin 2", percent: 30 },
  { label: "Pelunasan", percent: 40 },
];

/** Jadwal termin bertahap (mis. 30-30-40). Kosong = mengikuti TOP tunggal. */
export function PaymentScheduleEditor({ value, onChange }: { value: PaymentTermStep[]; onChange: (next: PaymentTermStep[]) => void }) {
  const total = value.reduce((sum, s) => sum + (Number(s.percent) || 0), 0);
  const update = (i: number, patch: Partial<PaymentTermStep>) =>
    onChange(value.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));

  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">Termin Bertahap (opsional)</span>
        <div className="flex gap-2">
          {value.length === 0 && (
            <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => onChange(PRESET_30_30_40)}>
              Contoh 30-30-40
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1 text-[11px]"
            disabled={value.length >= 12}
            onClick={() =>
              onChange(
                value.length === 0
                  ? [{ label: "DP", percent: 50 }, { label: "Pelunasan", percent: 50 }]
                  : [...value, { label: `Termin ${value.length + 1}`, percent: Math.max(0, 100 - total) }]
              )
            }
          >
            <Plus className="h-3 w-3" /> Tambah Tahap
          </Button>
        </div>
      </div>
      {value.map((step, i) => (
        <div key={i} className="grid grid-cols-[1fr_5rem_9rem_auto] items-center gap-2">
          <Input aria-label={`Nama tahap ${i + 1}`} value={step.label} onChange={(e) => update(i, { label: e.target.value })} className="h-8 text-xs" />
          <Input aria-label={`Persen tahap ${i + 1}`} type="number" min="0" max="100" step="0.01" value={step.percent || ""} onChange={(e) => update(i, { percent: Number(e.target.value) })} className="h-8 text-xs" />
          <Input aria-label={`Jatuh tempo tahap ${i + 1}`} type="date" value={step.dueDate || ""} onChange={(e) => update(i, { dueDate: e.target.value })} className="h-8 text-xs" />
          <button type="button" aria-label={`Hapus tahap ${i + 1}`} onClick={() => onChange(value.filter((_, idx) => idx !== i))} className="p-1 text-muted-foreground hover:text-rose-600">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      {value.length > 0 && (
        <p className={`text-[11px] ${Math.abs(total - 100) > 0.01 || value.length < 2 ? "text-rose-600" : "text-muted-foreground"}`}>
          Total {total}% (harus 100%, minimal 2 tahap).
        </p>
      )}
    </div>
  );
}
