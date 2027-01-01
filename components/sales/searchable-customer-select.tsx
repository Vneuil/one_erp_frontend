"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";
import { customersApi, CustomerItem } from "@/lib/api/customers";
import { fetchAllPages } from "@/lib/api/pagination";
import { cn } from "@/lib/utils";
import { pickFirstOnEnter } from "@/lib/picker-keys";

interface Props {
  /** ID pelanggan terpilih ("" bila belum ada). */
  value: string;
  onChange: (customer: CustomerItem | null) => void;
  /** Opsional: bila diberikan, komponen tidak fetch ulang. */
  customers?: CustomerItem[];
  loading?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

/** Dropdown berpencarian dari Master Pelanggan (hanya pelanggan aktif). */
export function SearchableCustomerSelect({ value, onChange, customers: providedCustomers, loading: providedLoading, disabled, placeholder = "Pilih / cari pelanggan...", className }: Props) {
  const [fetchedCustomers, setFetchedCustomers] = React.useState<CustomerItem[]>([]);
  const [fetching, setFetching] = React.useState(!providedCustomers);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (providedCustomers) return;
    let cancelled = false;
    setFetching(true);
    fetchAllPages((p) => customersApi.list(p))
      .then((all) => {
        if (!cancelled) setFetchedCustomers(all.filter((c) => c.status?.toLowerCase() !== "inactive").sort((a, b) => a.name.localeCompare(b.name)));
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setFetching(false));
    return () => {
      cancelled = true;
    };
  }, [providedCustomers]);

  const customers = React.useMemo(() => {
    if (!providedCustomers) return fetchedCustomers;
    return providedCustomers
      .filter((c) => c.status?.toLowerCase() !== "inactive" || c.id === value)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [providedCustomers, fetchedCustomers, value]);
  const loading = providedCustomers ? Boolean(providedLoading) : fetching;

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const selected = customers.find((c) => c.id === value);
  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? customers.filter((c) => `${c.name} ${c.code}`.toLowerCase().includes(q)) : customers;
  }, [customers, query]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm disabled:opacity-50"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={cn("truncate text-left", !selected && "text-muted-foreground")}>
          {selected ? `${selected.name}${selected.code ? ` (${selected.code})` : ""}` : loading ? "Memuat pelanggan..." : placeholder}
        </span>
        <span className="flex items-center gap-1">
          {selected && !disabled && (
            <X
              className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground"
              aria-label="Hapus pilihan pelanggan"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
            />
          )}
          <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
        </span>
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 rounded-lg border border-border bg-white shadow-lg">
          <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onKeyDown={pickFirstOnEnter}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama atau kode pelanggan..."
              className="w-full bg-transparent text-xs focus:outline-none"
            />
          </div>
          <ul role="listbox" className="max-h-56 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <li className="px-2.5 py-3 text-center text-xs text-muted-foreground">{loading ? "Memuat..." : "Pelanggan tidak ditemukan."}</li>
            ) : (
              filtered.map((c) => (
                <li
                  key={c.id}
                  role="option"
                  aria-selected={c.id === value}
                  onClick={() => {
                    onChange(c);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={cn("flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs hover:bg-slate-100", c.id === value && "bg-brand-primary/5 font-semibold")}
                >
                  <span className="truncate">
                    {c.name} {c.code && <span className="font-mono text-[10px] text-muted-foreground">{c.code}</span>}
                  </span>
                  {c.id === value && <Check className="h-3.5 w-3.5 text-brand-primary" />}
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
