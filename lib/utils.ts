import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency: string = "IDR"): string {
  const c = (currency || "IDR").trim().toUpperCase() || "IDR";
  const safeAmount = Number.isFinite(amount) ? amount : 0;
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
