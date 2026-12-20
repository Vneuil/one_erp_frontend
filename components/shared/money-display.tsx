import * as React from "react";
import { formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface MoneyDisplayProps {
  amount: number;
  currency?: string;
  className?: string;
  highlight?: boolean;
  /** Tampilkan 2 desimal bila nilainya punya sen (IDR). */
  keepCents?: boolean;
}

export function MoneyDisplay({
  amount,
  currency = "IDR",
  className,
  highlight = false,
  keepCents = false,
}: MoneyDisplayProps) {
  const formatted = formatCurrency(amount, currency, keepCents);

  return (
    <span
      className={cn(
        "font-semibold tabular-nums",
        highlight ? "text-brand-primary" : "text-foreground",
        className
      )}
    >
      {formatted}
    </span>
  );
}
