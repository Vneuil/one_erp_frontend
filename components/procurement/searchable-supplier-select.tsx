"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";
import { SupplierItem } from "@/lib/api/suppliers";
import { cn } from "@/lib/utils";
import { pickFirstOnEnter } from "@/lib/picker-keys";

interface SearchableSupplierSelectProps {
  suppliers: SupplierItem[];
  value: string;
  onChange: (supplier: SupplierItem | null) => void;
  loading?: boolean;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function SearchableSupplierSelect({
  suppliers,
  value,
  onChange,
  loading = false,
  placeholder = "Pilih / cari supplier (PT)...",
  disabled = false,
  className,
}: SearchableSupplierSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const containerRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const selected = React.useMemo(
    () => suppliers.find((s) => s.id === value) || null,
    [suppliers, value]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) => {
      const codesText = (s.codes || []).map((c) => c.code).join(" ");
      const haystack = `${s.name} ${s.code || ""} ${s.batchCode || ""} ${s.category || ""} ${codesText}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [suppliers, query]);

  React.useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  React.useEffect(() => {
    if (open) {
      const id = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 0);
      return () => window.clearTimeout(id);
    } else {
      setQuery("");
    }
  }, [open]);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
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
          "flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground shadow-xs transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {selected ? (
            <>
              <span className="truncate font-medium text-foreground">{selected.name}</span>
              {selected.code && (
                <span className="shrink-0 rounded bg-brand-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand-primary">
                  {selected.code}
                </span>
              )}
            </>
          ) : (
            <span className="truncate text-muted-foreground">
              {loading ? "Memuat daftar supplier..." : placeholder}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {selected && !disabled && (
            <button
              type="button"
              aria-label="Hapus pilihan supplier"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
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
              placeholder="Cari nama PT atau kode vendor..."
              className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </div>
          <ul role="listbox" className="max-h-56 overflow-y-auto p-1">
            {loading ? (
              <li className="px-2.5 py-3 text-center text-xs text-muted-foreground">
                Memuat supplier...
              </li>
            ) : filtered.length === 0 ? (
              <li className="px-2.5 py-3 text-center text-xs text-muted-foreground">
                Supplier tidak ditemukan.
              </li>
            ) : (
              filtered.map((s) => {
                const isSelected = s.id === value;
                return (
                  <li
                    key={s.id}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(s);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs transition-colors hover:bg-slate-100",
                      isSelected && "bg-brand-primary/5 font-semibold text-brand-primary"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-foreground">{s.name}</div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                        {s.code && <span className="font-mono font-semibold text-brand-primary">{s.code}</span>}
                        {s.batchCode && <span>• {s.batchCode}</span>}
                        {s.category && <span>• {s.category}</span>}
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
