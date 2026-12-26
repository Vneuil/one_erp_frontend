"use client";

import { useQuery } from "@tanstack/react-query";
import { currencyApi } from "@/lib/api/currency";

/** Mata uang aktif dari Master Data Mata Uang. */
export function useActiveCurrencies() {
  const { data } = useQuery({
    queryKey: ["active-currencies"],
    queryFn: async () => ((await currencyApi.list()).data || []).filter((c) => c.isActive !== false),
  });
  return data ?? [];
}

/**
 * Isi <option> untuk dropdown mata uang. IDR (mata uang dasar) dan nilai yang
 * sedang terpilih selalu tersedia, walaupun sudah nonaktif di master data.
 */
export function CurrencyOptions({ value }: { value?: string }) {
  const options = new Map<string, string>([["IDR", "Rupiah"]]);
  for (const c of useActiveCurrencies()) options.set(c.code, c.name);
  if (value && !options.has(value)) options.set(value, value);

  return [...options].map(([code, name]) => (
    <option key={code} value={code}>
      {code === name ? code : `${code} - ${name}`}
    </option>
  ));
}
