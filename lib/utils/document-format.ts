const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const ID_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

/** Formats YYYY-MM-DD (or ISO) into "02-Nov-26" as shown on PI/CI samples. */
export function formatDocDateShort(dateStr?: string): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const dd = String(d.getDate()).padStart(2, "0");
  const mmm = SHORT_MONTHS[d.getMonth()];
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}-${mmm}-${yy}`;
}

/** Formats YYYY-MM-DD (or ISO) into "02 November 2026". */
export function formatDocDateID(dateStr?: string): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${d.getDate()} ${ID_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Formats numbers in accounting style:
 * - Zero -> "-" (when dashZero = true)
 * - Negative -> "(565,212,000)" or "(565,212,000.00)"
 * - Positive -> "509,200,000.00"
 */
export function formatAccountingNumber(
  value: number | undefined | null,
  decimals: number = 0,
  dashZero: boolean = true
): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "-";
  if (Math.abs(n) < 1e-9) {
    return dashZero ? "-" : (0).toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }
  const formatted = Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return n < 0 ? `(${formatted})` : formatted;
}
