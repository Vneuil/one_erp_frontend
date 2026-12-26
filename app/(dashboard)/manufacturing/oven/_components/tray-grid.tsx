"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BagWeightInput } from "@/components/procurement/bag-weight-input";
import { formatWeightForInput, parseWeightInput } from "@/lib/utils/bag-weighing";
import type { OvenCycleItem, OvenTray } from "@/lib/api/manufacturing";

/** Berat kertas alas per loyang (kg). */
export const PAPER_WEIGHT_PER_TRAY = 0.02;
/** Jumlah baris awal grid (satu lembar LHO berisi sekitar 28 loyang). */
export const DEFAULT_TRAY_ROWS = 28;
/** Awalan kolom berat kotor, sehingga operator cukup mengetik desimalnya. */
const GROSS_PREFIX_KG = 12;

const round3 = (v: number) => Math.round(v * 1000) / 1000;

export const emptyTray = (): OvenTray => ({ grossOutWeight: null, trayWeight: null });
export const emptyTrayRows = (n = DEFAULT_TRAY_ROWS): OvenTray[] => Array.from({ length: n }, emptyTray);

/** Baris yang sudah disentuh; baris kosong diabaikan. */
export const filledTrays = (trays: OvenTray[] | undefined) =>
  (trays ?? []).filter((t) => t.grossOutWeight !== null || t.trayWeight !== null);

/** Nomor baris (mulai 1) yang belum lengkap atau berat loyangnya tidak masuk akal. */
export const invalidTrayRows = (trays: OvenTray[] | undefined) =>
  (trays ?? []).flatMap((t, i) => {
    if (t.grossOutWeight === null && t.trayWeight === null) return [];
    const ok = t.grossOutWeight !== null && t.trayWeight !== null && t.trayWeight > 0 && t.grossOutWeight > t.trayWeight;
    return ok ? [] : [i + 1];
  });

/**
 * Total satu siklus. Bila grid per loyang terisi, angka dihitung dari grid;
 * laporan lama tanpa rincian loyang memakai angka total yang tersimpan.
 */
export function summarizeCycle(c: OvenCycleItem) {
  const trays = filledTrays(c.trays);
  const perTray = trays.length > 0;
  const trayCount = perTray ? trays.length : (c.trayCount ?? 0);
  const grossOutWeight = perTray ? round3(trays.reduce((a, t) => a + (t.grossOutWeight ?? 0), 0)) : c.grossOutWeight;
  const trayWeight = perTray ? round3(trays.reduce((a, t) => a + (t.trayWeight ?? 0), 0)) : c.trayWeight;
  const paperWeight = trayCount > 0 ? round3(trayCount * PAPER_WEIGHT_PER_TRAY) : c.paperWeight;
  const netDryWeight = Math.max(0, round3(grossOutWeight - trayWeight - paperWeight));
  const hasResult = netDryWeight > 0 && c.netWetWeight > 0;
  const lossKg = hasResult ? round3(c.netWetWeight - netDryWeight) : 0;
  const moistureLossPercent = hasResult ? (lossKg / c.netWetWeight) * 100 : 0;
  return { trayCount, grossOutWeight, trayWeight, paperWeight, netDryWeight, lossKg, moistureLossPercent };
}

function TrayWeightInput({
  weight,
  onWeightChange,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  weight: number | null;
  onWeightChange: (weight: number | null) => void;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const formatted = weight === null ? "" : formatWeightForInput(weight, 1);
  return (
    <Input
      {...props}
      type="text"
      inputMode="decimal"
      value={draft ?? formatted}
      onFocus={() => setDraft(formatted)}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        const { cleaned, weight: next } = parseWeightInput(e.target.value, "");
        setDraft(cleaned);
        // "3," masih diketik: pertahankan angka bulatnya.
        onWeightChange(next ?? (cleaned.endsWith(",") && cleaned.length > 1 ? parseInt(cleaned, 10) : null));
      }}
    />
  );
}

export function TrayGrid({ trays, onChange }: { trays: OvenTray[]; onChange: (trays: OvenTray[]) => void }) {
  const gridRef = React.useRef<HTMLDivElement>(null);
  const invalid = new Set(invalidTrayRows(trays));
  const update = (i: number, patch: Partial<OvenTray>) =>
    onChange(trays.map((t, j) => (j === i ? { ...t, ...patch } : t)));

  // Enter pindah ke loyang berikutnya pada kolom yang sama (dan tidak menyimpan form).
  const nextRow = (e: React.KeyboardEvent, col: "gross" | "tray", i: number) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    gridRef.current?.querySelector<HTMLInputElement>(`[data-cell="${col}-${i + 1}"]`)?.focus();
  };

  const half = Math.ceil(trays.length / 2);
  const columns = [
    { start: 0, rows: trays.slice(0, half) },
    { start: half, rows: trays.slice(half) },
  ];

  return (
    <div ref={gridRef} className="space-y-2">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
        {columns.map(({ start, rows }) => (
          <div key={start} className="space-y-1">
            <div className="grid grid-cols-[2rem_1fr_1fr] gap-2 text-[10px] font-semibold text-foreground">
              <span>No</span>
              <span>Berat Kotor Sesudah Oven (kg)</span>
              <span>Berat Loyang (kg)</span>
            </div>
            {rows.map((t, offset) => {
              const i = start + offset;
              const cls = `h-8 text-xs font-mono ${invalid.has(i + 1) ? "border-amber-500 bg-amber-50" : ""}`;
              return (
                <div key={i} className="grid grid-cols-[2rem_1fr_1fr] gap-2 items-center">
                  <span className="text-[11px] text-muted-foreground">{i + 1}</span>
                  <BagWeightInput
                    weight={t.grossOutWeight}
                    packageSize={GROSS_PREFIX_KG}
                    onWeightChange={(w) => update(i, { grossOutWeight: w })}
                    onKeyDown={(e) => nextRow(e, "gross", i)}
                    data-cell={`gross-${i}`}
                    aria-label={`Berat kotor loyang ${i + 1}`}
                    autoComplete="off"
                    className={cls}
                  />
                  <TrayWeightInput
                    weight={t.trayWeight}
                    onWeightChange={(w) => update(i, { trayWeight: w })}
                    onKeyDown={(e) => nextRow(e, "tray", i)}
                    data-cell={`tray-${i}`}
                    aria-label={`Berat loyang ${i + 1}`}
                    autoComplete="off"
                    className={cls}
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...trays, emptyTray()])} className="h-7 text-xs gap-1">
        <Plus className="w-3.5 h-3.5" /> Tambah Loyang
      </Button>
    </div>
  );
}
