"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { formatWeightForInput, getTargetPrefix, parseWeightInput } from "@/lib/utils/bag-weighing";

type Props = Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  weight: number | null | undefined;
  packageSize: number;
  onWeightChange: (weight: number | null) => void;
};

/** Berat karung terisi awal "10," sehingga operator cukup mengetik desimalnya. */
export function BagWeightInput({ weight, packageSize, onWeightChange, disabled, onFocus, onBlur, ...props }: Props) {
  // Teks mentah hanya dipakai selama kolom diedit, agar "10,0" tidak diformat ulang di tengah ketikan.
  const [draft, setDraft] = React.useState<string | null>(null);
  const formatted = disabled && (weight === null || weight === undefined) ? "" : formatWeightForInput(weight, packageSize);

  return (
    <Input
      {...props}
      type="text"
      inputMode="decimal"
      disabled={disabled}
      value={draft ?? formatted}
      onFocus={(e) => {
        setDraft(formatted);
        const el = e.currentTarget;
        requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length));
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setDraft(null);
        onBlur?.(e);
      }}
      onChange={(e) => {
        const { cleaned, weight: next } = parseWeightInput(e.target.value, getTargetPrefix(packageSize));
        setDraft(cleaned);
        onWeightChange(next);
      }}
    />
  );
}
