"use client";

import * as React from "react";
import { bankingApi, BankAccountOptionItem } from "@/lib/api/banking";
import { formatCurrency, cn } from "@/lib/utils";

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

  const list = React.useMemo(() => {
    const src = externalOptions || internalOptions;
    return src.filter((o) => {
      if (excludeId && o.id === excludeId) return false;
      if (filterType && o.type !== filterType) return false;
      if (filterCurrency && (o.currency || "IDR").toUpperCase() !== filterCurrency.toUpperCase()) return false;
      return true;
    });
  }, [externalOptions, internalOptions, excludeId, filterType, filterCurrency]);

  const cashOpts = list.filter((o) => o.type === "cash");
  const bankOpts = list.filter((o) => o.type === "bank");
  const ccOpts = list.filter((o) => o.type === "credit_card");

  const renderLabel = (o: BankAccountOptionItem) => {
    const prefix = o.voucherPrefix ? `[${o.voucherPrefix}] ` : "";
    const curr = o.currency || "IDR";
    const num = o.accountNumber ? ` (${o.accountNumber})` : "";
    const bal = formatCurrency(curr === "IDR" ? o.balanceIdr : o.balanceFc, curr);
    if (o.type === "credit_card" && o.creditLimit > 0) {
      const used = Math.max(0, -o.balanceIdr);
      const avail = formatCurrency(Math.max(0, o.creditLimit - used), curr);
      return `${prefix}${o.name}${num} [${curr}] — Sisa Limit: ${avail}`;
    }
    return `${prefix}${o.name}${num} [${curr}] — Saldo: ${bal}`;
  };

  return (
    <select
      value={value}
      disabled={disabled || loading}
      onChange={(e) => {
        const id = e.target.value;
        const found = list.find((o) => o.id === id);
        onChange(id, found);
      }}
      className={cn(
        "flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
    >
      <option value="">{loading ? "Memuat rekening..." : placeholder}</option>
      {cashOpts.length > 0 && (
        <optgroup label="Kas Operasional / Kas Kecil">
          {cashOpts.map((o) => (
            <option key={o.id} value={o.id}>
              {renderLabel(o)}
            </option>
          ))}
        </optgroup>
      )}
      {bankOpts.length > 0 && (
        <optgroup label="Rekening Bank">
          {bankOpts.map((o) => (
            <option key={o.id} value={o.id}>
              {renderLabel(o)}
            </option>
          ))}
        </optgroup>
      )}
      {ccOpts.length > 0 && (
        <optgroup label="Kartu Kredit / Perkiraan Bank Kecil">
          {ccOpts.map((o) => (
            <option key={o.id} value={o.id}>
              {renderLabel(o)}
            </option>
          ))}
        </optgroup>
      )}
    </select>
  );
}
