"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";

/** HS Code hanya tampil bila produk memerlukannya (ekspor / CI). Default "Tidak". */
export function HsCodeField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [needed, setNeeded] = React.useState(() => !!value.trim());
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-xs font-semibold text-foreground">
        HS Code (Ekspor / CI)
        <select
          value={needed ? "perlu" : "tidak"}
          onChange={(e) => {
            const next = e.target.value === "perlu";
            setNeeded(next);
            if (!next) onChange("");
          }}
          className="h-8 rounded-lg border border-border bg-white px-2 text-xs"
        >
          <option value="tidak">Tidak</option>
          <option value="perlu">Perlu</option>
        </select>
      </label>
      {needed && <Input aria-label="HS Code" value={value} onChange={(e) => onChange(e.target.value)} placeholder="mis. 1702.90.00" />}
    </div>
  );
}
