"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";
import { bankingApi, BankAccountOptionItem } from "@/lib/api/banking";
import { formatCurrency, cn } from "@/lib/utils";
import { pickFirstOnEnter } from "@/lib/picker-keys";

interface CashBankAccountSelectProps {
  value: string;
  onChange: (id: string, option?: BankAccountOptionItem) => void;
  options?: BankAccountOptionItem[];
  filterType?: "" | "cash" | "bank" | "credit_card";
  filterCurrency?: string;
  excludeId?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

function getBalanceInfo(o: BankAccountOptionItem): {
  label: string;
  formatted: string;
  isNegative: boolean;
} {
  const curr = o.currency || "IDR";
  if (o.type === "credit_card" && o.creditLimit > 0) {
    const used = Math.max(0, -o.balanceIdr);
    const avail = Math.max(0, o.creditLimit - used);
    return {
      label: "Sisa Limit",
      formatted: formatCurrency(avail, curr),
      isNegative: false,
    };
  }
  const rawBal = curr === "IDR" ? o.balanceIdr : o.balanceFc;
  return {
    label: "Saldo",
    formatted: formatCurrency(rawBal, curr),
    isNegative: rawBal < 0,
  };
}

export function CashBankAccountSelect({
  value,
  onChange,
  options: externalOptions,
  filterType = "",
  filterCurrency = "",
  excludeId = "",
  placeholder = "-- Pilih Rekening Kas / Bank --",
  disabled = false,
  className,
}: CashBankAccountSelectProps) {
  const [internalOptions, setInternalOptions] = React.useState<BankAccountOptionItem[]>([]);
  const [loading, setLoading] = React.useState(!externalOptions);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (externalOptions) {
      setLoading(false);
      return;
    }
    let alive = true;
    bankingApi
      .listAccountOptions()
      .then((res) => {
        if (alive) setInternalOptions(res.data || []);
      })
      .catch(() => {
        if (alive) setInternalOptions([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [externalOptions]);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  const list = React.useMemo(() => {
    const src = externalOptions || internalOptions;
    return src.filter((o) => {
      if (excludeId && o.id === excludeId) return false;
      if (filterType && o.type !== filterType) return false;
      if (filterCurrency && (o.currency || "IDR").toUpperCase() !== filterCurrency.toUpperCase()) return false;
      return true;
    });
  }, [externalOptions, internalOptions, excludeId, filterType, filterCurrency]);

  const filteredList = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((o) =>
      `${o.name || ""} ${o.accountNumber || ""} ${o.voucherPrefix || ""} ${o.currency || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [list, query]);

  const cashOpts = filteredList.filter((o) => o.type === "cash");
  const bankOpts = filteredList.filter((o) => o.type === "bank");
  const ccOpts = filteredList.filter((o) => o.type === "credit_card");

  const selected = list.find((o) => o.id === value);
  const selectedBalance = selected ? getBalanceInfo(selected) : null;

  const renderGroup = (label: string, items: BankAccountOptionItem[]) => {
    if (items.length === 0) return null;
    return (
      <div className="py-1">
        <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </div>
        {items.map((o) => {
          const curr = o.currency || "IDR";
          const bal = getBalanceInfo(o);
          const isSelected = o.id === value;
          return (
            <button
              key={o.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => {
                onChange(o.id, o);
                setOpen(false);
                setQuery("");
              }}
              className={cn(
                "w-full rounded-md px-2.5 py-2 text-left transition-colors hover:bg-slate-100 cursor-pointer",
                isSelected && "bg-brand-tint/70"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs leading-snug">
                  {o.voucherPrefix && (
                    <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                      [{o.voucherPrefix}]
                    </span>
                  )}
                  <span className={cn("text-foreground break-words", isSelected ? "font-bold" : "font-semibold")}>
                    {o.name}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                    {curr}
                  </span>
                </div>
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-brand-primary mt-0.5" />}
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px]">
                <span className="font-mono text-muted-foreground">
                  {o.accountNumber || "-"}
                </span>
                <span
                  className={cn(
                    "font-semibold tabular-nums whitespace-nowrap",
                    bal.isNegative ? "text-rose-600" : "text-emerald-700"
                  )}
                >
                  {bal.label}: {bal.formatted}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        disabled={disabled || loading}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-border bg-white px-3 py-2 text-left text-xs text-foreground shadow-xs transition-colors hover:border-brand-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
      >
        <div className="min-w-0 flex-1">
          {selected && selectedBalance ? (
            <>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
                {selected.voucherPrefix && (
                  <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                    [{selected.voucherPrefix}]
                  </span>
                )}
                <span className="font-semibold text-foreground break-words">
                  {selected.name}
                </span>
                {selected.accountNumber && (
                  <span className="font-mono text-[11px] text-muted-foreground">
                    ({selected.accountNumber})
                  </span>
                )}
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                  {selected.currency || "IDR"}
                </span>
              </div>
              <div
                className={cn(
                  "mt-0.5 text-[11px] font-semibold tabular-nums",
                  selectedBalance.isNegative ? "text-rose-600" : "text-emerald-700"
                )}
              >
                {selectedBalance.label}: {selectedBalance.formatted}
              </div>
            </>
          ) : (
            <span className="text-muted-foreground">
              {loading ? "Memuat rekening..." : placeholder}
            </span>
          )}
        </div>
        <span className="flex shrink-0 items-center gap-1">
          {selected && !disabled && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Hapus pilihan rekening"
              onClick={(e) => {
                e.stopPropagation();
                onChange("", undefined);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  onChange("", undefined);
                }
              }}
              className="rounded p-0.5 text-muted-foreground hover:bg-slate-100 hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 rounded-lg border border-border bg-white shadow-xl">
          <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onKeyDown={pickFirstOnEnter}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari rekening, nomor, atau kode..."
              className="w-full bg-transparent text-xs focus:outline-none"
            />
          </div>
          <div role="listbox" className="max-h-64 overflow-y-auto p-1 divide-y divide-border/50">
            {value && (
              <button
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => {
                  onChange("", undefined);
                  setOpen(false);
                  setQuery("");
                }}
                className="w-full rounded-md px-2.5 py-2 text-left text-xs text-muted-foreground hover:bg-slate-100 cursor-pointer"
              >
                {placeholder}
              </button>
            )}
            {filteredList.length === 0 ? (
              <div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
                {loading ? "Memuat rekening..." : "Rekening tidak ditemukan."}
              </div>
            ) : (
              <>
                {renderGroup("Kas Operasional / Kas Kecil", cashOpts)}
                {renderGroup("Rekening Bank", bankOpts)}
                {renderGroup("Kartu Kredit / Perkiraan Bank Kecil", ccOpts)}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
