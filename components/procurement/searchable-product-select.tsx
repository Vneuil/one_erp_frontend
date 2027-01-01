"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";
import { ProductItem } from "@/lib/api/products";
import { cn } from "@/lib/utils";
import { pickFirstOnEnter } from "@/lib/picker-keys";

interface SearchableProductSelectProps {
  products: ProductItem[];
  value: string;
  onChange: (productId: string, product?: ProductItem) => void;
  placeholder?: string;
  showPrice?: boolean;
  disabled?: boolean;
  className?: string;
}

export function SearchableProductSelect({
  products,
  value,
  onChange,
  placeholder = "Pilih / cari produk...",
  showPrice = false,
  disabled = false,
  className,
}: SearchableProductSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const containerRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const selected = React.useMemo(
    () => products.find((p) => p.id === value) || null,
    [products, value]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.name} ${p.sku || ""} ${p.unit || ""} ${p.category || ""}`.toLowerCase().includes(q)
    );
  }, [products, query]);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  React.useEffect(() => {
    if (open) {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 0);
      return () => window.clearTimeout(id);
    }
    setQuery("");
  }, [open]);

  return (
    <div ref={containerRef} className={cn("relative min-w-0", className)}>
      <div
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        tabIndex={disabled ? -1 : 0}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((prev) => !prev);
          }
        }}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground shadow-xs cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {selected ? (
            <>
              <span className="truncate font-medium text-foreground">
                {selected.name} ({selected.sku})
              </span>
              {selected.unit && (
                <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                  {selected.unit}
                </span>
              )}
            </>
          ) : (
            <span className="truncate text-muted-foreground">{placeholder}</span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {selected && !disabled && (
            <button
              type="button"
              aria-label="Hapus pilihan produk"
              onClick={(e) => {
                e.stopPropagation();
                onChange("", undefined);
              }}
              className="rounded p-0.5 text-muted-foreground hover:bg-slate-100 hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 rounded-lg border border-border bg-white shadow-lg">
          <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onKeyDown={pickFirstOnEnter}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ketik nama, kode SKU, atau satuan..."
              className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </div>
          <ul role="listbox" className="max-h-56 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <li className="px-2.5 py-3 text-center text-xs text-muted-foreground">
                Produk tidak ditemukan.
              </li>
            ) : (
              filtered.map((p) => {
                const isSelected = p.id === value;
                return (
                  <li
                    key={p.id}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(p.id, p);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs hover:bg-slate-100",
                      isSelected && "bg-brand-primary/5 font-semibold text-brand-primary"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-foreground">
                        {p.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                        <span className="font-mono font-semibold text-brand-primary">{p.sku}</span>
                        {p.unit && <span className="rounded bg-slate-100 px-1 text-slate-700">UOM: {p.unit}</span>}
                        {showPrice && p.costPrice ? (
                          <span>• Rp {p.costPrice.toLocaleString("id-ID")}</span>
                        ) : null}
                      </div>
                    </div>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-brand-primary" />}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
