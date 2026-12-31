"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { customersApi, CountryItem } from "@/lib/api/customers";

interface CountrySelectProps {
  /** Nama negara (disimpan sebagai teks agar data lama tetap terbaca). */
  value: string;
  onChange: (name: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  id?: string;
}

const SELECT_CLASS =
  "flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary";

/** Dropdown Master Negara (`/customer-countries`). Nilai lama yang tidak ada di master tetap ditampilkan. */
export function CountrySelect({ value, onChange, placeholder = "-- Pilih negara --", className, disabled, id }: CountrySelectProps) {
  const [countries, setCountries] = React.useState<CountryItem[]>([]);

  React.useEffect(() => {
    let cancelled = false;
    customersApi
      .listCountries()
      .then((res) => {
        if (!cancelled) setCountries([...(res.data || [])].sort((a, b) => a.name.localeCompare(b.name)));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const known = countries.some((c) => c.name === value);
  return (
    <SearchSelect id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={className ?? SELECT_CLASS}>
      <option value="">{placeholder}</option>
      {value && !known && <option value={value}>{value}</option>}
      {countries.map((c) => (
        <option key={c.id} value={c.name}>
          {c.name}
        </option>
      ))}
    </SearchSelect>
  );
}
