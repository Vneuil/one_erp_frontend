"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";

/** Isian yang hanya tampil bila produk memerlukannya. Default "Tidak"; "Ada isinya" langsung "Perlu". */
export function OptionalField({ label, value, onChange, placeholder, maxLength, labelClassName = "font-semibold" }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  /** Samakan dengan label field di sebelahnya. */
  labelClassName?: string;
}) {
  const [needed, setNeeded] = React.useState(() => !!value.trim());
  const id = React.useId();
  return (
    // Label di atas dan tinggi h-10, sama seperti field lain di baris yang sama.
    <div className="space-y-2">
      <label htmlFor={id} className={`text-xs text-foreground ${labelClassName}`}>{label}</label>
      <div className="flex gap-2">
        <select
          id={id}
          value={needed ? "perlu" : "tidak"}
          onChange={(e) => {
            const next = e.target.value === "perlu";
            setNeeded(next);
            if (!next) onChange("");
          }}
          className={`h-10 rounded-lg border border-border bg-white px-3 text-sm text-foreground ${needed ? "w-24 shrink-0" : "w-full"}`}
        >
          <option value="tidak">Tidak</option>
          <option value="perlu">Perlu</option>
        </select>
        {needed && <Input aria-label={`Isi ${label}`} className="min-w-0 flex-1" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength} />}
      </div>
    </div>
  );
}
