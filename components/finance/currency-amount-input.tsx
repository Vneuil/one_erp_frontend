"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { currencyApi } from "@/lib/api/currency";
import { formatCurrency } from "@/lib/utils";

interface CurrencyAmountInputProps {
  currency: string;
  amount: number;
  exchangeRate: number;
  date?: string;
  onAmountChange: (amount: number) => void;
  onRateChange?: (rate: number) => void;
  disabled?: boolean;
  label?: string;
}

export function CurrencyAmountInput({
  currency,
  amount,
  exchangeRate,
  date,
  onAmountChange,
  onRateChange,
  disabled = false,
  label = "Nominal",
}: CurrencyAmountInputProps) {
  const curr = (currency || "IDR").toUpperCase();
  const isForeign = curr !== "IDR";
  const [fetching, setFetching] = React.useState(false);

  const fetchRate = React.useCallback(async () => {
    if (!isForeign || !onRateChange) return;
    setFetching(true);
    try {
      const res = await currencyApi.convert(1, curr, date);
      if (res.data?.rateToBase > 0) {
        onRateChange(res.data.rateToBase);
      }
    } catch {
      // ignore when rate not yet seeded
    } finally {
      setFetching(false);
    }
  }, [isForeign, curr, date, onRateChange]);

  React.useEffect(() => {
    if (isForeign && exchangeRate <= 1 && onRateChange) {
      fetchRate();
    }
  }, [isForeign, curr]); // eslint-disable-line react-hooks/exhaustive-deps

  const idrValue = isForeign ? amount * (exchangeRate > 0 ? exchangeRate : 0) : amount;

  return (
    <div className="space-y-2">
      <div className={`grid gap-2 ${isForeign ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            {label} ({curr})
          </label>
          <Input
            type="number"
            min={0}
            step={isForeign ? "0.01" : "1"}
            disabled={disabled}
            value={amount || ""}
            onChange={(e) => onAmountChange(parseFloat(e.target.value) || 0)}
            placeholder="0"
          />
        </div>

        {isForeign && onRateChange && (
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Kurs {curr} → IDR
            </label>
            <div className="flex gap-1.5">
              <Input
                type="number"
                min={0}
                step="0.01"
                disabled={disabled}
                value={exchangeRate || ""}
                onChange={(e) => onRateChange(parseFloat(e.target.value) || 0)}
                placeholder="Mis. 16000"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={disabled || fetching}
                title="Ambil kurs terbaru dari Master Mata Uang"
                onClick={fetchRate}
              >
                <RefreshCw className={`h-4 w-4 ${fetching ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </div>
        )}
      </div>

      {isForeign && (
        <p className="text-xs text-muted-foreground">
          Ekuivalen Buku Besar: <span className="font-semibold text-foreground">{formatCurrency(idrValue, "IDR")}</span>
        </p>
      )}
    </div>
  );
}
