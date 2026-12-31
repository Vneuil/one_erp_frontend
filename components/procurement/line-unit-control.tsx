"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { LineUnit, UnitProduct, unitOptions, lineFactor } from "@/lib/unit-conversion";

interface Props {
  product?: UnitProduct | null;
  value: LineUnit;
  onChange: (next: { unit: string; unitFactor: number }) => void;
  disabled?: boolean;
}

/**
 * Pilih satuan baris dokumen (Jerigen / Liter / Kg ...). Untuk satuan beli seperti Jerigen,
 * isinya (dalam satuan dasar produk) bisa diubah per baris karena ukuran jerigen beda tiap supplier.
 */
export function LineUnitControl({ product, value, onChange, disabled }: Props) {
  const options = unitOptions(product);
  if (!product || options.length <= 1) {
    return <span className="text-xs text-muted-foreground">{product?.unit || ""}</span>;
  }
  const currentName = (value.unit || "").trim() || product.unit;
  const current = options.find((o) => o.unit.toLowerCase() === currentName.toLowerCase()) ?? options[0];
  const factor = lineFactor(value);
  return (
    <div className="flex flex-col gap-1">
      <SearchSelect
        className="h-8 rounded-md border bg-white px-2 text-xs"
        value={current.unit}
        disabled={disabled}
        onChange={(e) => {
          const opt = options.find((o) => o.unit === e.target.value);
          if (!opt) return;
          onChange({ unit: opt.factor === 1 && opt.unit === product.unit ? "" : opt.unit, unitFactor: opt.factor });
        }}
      >
        {options.map((o) => (
          <option key={o.unit} value={o.unit}>
            {o.unit}
          </option>
        ))}
      </SearchSelect>
      {current.editable && (
        <label className="flex items-center gap-1 text-[11px] text-muted-foreground">
          1 {current.unit} =
          <input
            type="number"
            min={0}
            step="any"
            disabled={disabled}
            className="h-7 w-16 rounded-md border bg-white px-1 text-xs text-foreground"
            value={factor}
            onChange={(e) => onChange({ unit: value.unit || current.unit, unitFactor: Number(e.target.value) || 0 })}
          />
          {product.unit}
        </label>
      )}
      {!current.editable && current.factor !== 1 && (
        <span className="text-[11px] text-muted-foreground">
          1 {current.unit} = {current.factor.toLocaleString("id-ID", { maximumFractionDigits: 3 })} {product.unit}
        </span>
      )}
    </div>
  );
}
