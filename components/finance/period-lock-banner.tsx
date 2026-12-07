"use client";

import * as React from "react";
import { Lock } from "lucide-react";
import { financeApi, AccountingPeriodItem } from "@/lib/api/finance";

interface PeriodLockBannerProps {
  date?: string;
  period?: string;
}

export function PeriodLockBanner({ date, period }: PeriodLockBannerProps) {
  const targetPeriod = React.useMemo(() => {
    if (period && /^\d{4}-\d{2}$/.test(period)) return period;
    if (date && date.length >= 7 && /^\d{4}-\d{2}/.test(date)) return date.slice(0, 7);
    return "";
  }, [date, period]);

  const year = targetPeriod ? Number(targetPeriod.slice(0, 4)) : 0;
  const [periods, setPeriods] = React.useState<AccountingPeriodItem[]>([]);

  React.useEffect(() => {
    if (!year || Number.isNaN(year)) return;
    let alive = true;
    financeApi
      .listPeriods(year)
      .then((res) => {
        if (alive) setPeriods(res.data || []);
      })
      .catch(() => {
        if (alive) setPeriods([]);
      });
    return () => {
      alive = false;
    };
  }, [year]);

  if (!targetPeriod) return null;

  const matched = periods.find((p) => p.period === targetPeriod);
  const cutoff = periods.find((p) => p.isCutoffStart);

  if (matched?.status === "closed") {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div>
          <span className="font-semibold">Periode {targetPeriod} sudah Tutup Buku (Closed).</span>{" "}
          Posting atau perubahan transaksi pada periode ini akan ditolak kecuali periode dibuka kembali oleh Owner/Admin/Accounting/Finance.
        </div>
      </div>
    );
  }

  if (cutoff && targetPeriod < cutoff.period) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
        <div>
          <span className="font-semibold">Tanggal sebelum Cut-Off ({cutoff.period}-01).</span>{" "}
          Transaksi sebelum periode cut-off tidak dapat diposting ke Buku Besar.
        </div>
      </div>
    );
  }

  return null;
}
