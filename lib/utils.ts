import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency: string = "IDR", keepCents: boolean = false): string {
  const c = (currency || "IDR").trim().toUpperCase() || "IDR";
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  // keepCents: tampilkan 2 desimal hanya bila nilainya memang punya sen,
  // agar angka seperti 8324,01 tidak terlihat sebagai 8.324 / 8.325.
  if (keepCents && c === "IDR" && Math.round(safeAmount * 100) % 100 !== 0) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: c,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount);
  }
  try {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: c,
      maximumFractionDigits: c === "IDR" ? 0 : 2,
    }).format(safeAmount);
  } catch {
    const formattedNumber = new Intl.NumberFormat("id-ID", {
      maximumFractionDigits: c === "IDR" ? 0 : 2,
    }).format(safeAmount);
    return `${c} ${formattedNumber}`;
  }
}

export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat("id-ID").format(num);
}
