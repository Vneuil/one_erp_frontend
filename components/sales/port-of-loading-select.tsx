"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Input } from "@/components/ui/input";

/** Pelabuhan dan bandara muat yang umum di Indonesia. */
const PORTS = [
  "Semarang, Indonesia",
  "Tanjung Emas, Semarang, Indonesia",
  "Tanjung Priok, Jakarta, Indonesia",
  "Tanjung Perak, Surabaya, Indonesia",
  "Belawan, Medan, Indonesia",
  "Makassar, Indonesia",
  "Soekarno-Hatta Airport, Jakarta, Indonesia",
  "Juanda Airport, Surabaya, Indonesia",
];
const OTHER = "__other__";

interface Props {
  value: string;
  onChange: (port: string) => void;
  /** Pelabuhan yang pernah dipakai di dokumen lain. */
  used?: (string | undefined)[];
  className: string;
}

export function PortOfLoadingSelect({ value, onChange, used = [], className }: Props) {
  const options = [...new Set([...PORTS, ...used.filter((p): p is string => !!p?.trim())])];
  const [typing, setTyping] = React.useState(false);

  if (typing) {
    return (
      <div className="flex gap-1.5">
        <Input autoFocus aria-label="Port of Loading" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Nama pelabuhan, negara" />
        <button type="button" className="text-[11px] text-brand-primary whitespace-nowrap" onClick={() => setTyping(false)}>
          Pilih dari daftar
        </button>
      </div>
    );
  }
  return (
    <SearchSelect
      aria-label="Port of Loading"
      className={className}
      value={value}
      onChange={(e) => {
        if (e.target.value === OTHER) {
          onChange("");
          setTyping(true);
        } else onChange(e.target.value);
      }}
    >
      <option value="">— Pilih pelabuhan —</option>
      {value && !options.includes(value) && <option value={value}>{value}</option>}
      {options.map((p) => (
        <option key={p} value={p}>
          {p}
        </option>
      ))}
      <option value={OTHER}>Lainnya (ketik manual)…</option>
    </SearchSelect>
  );
}
