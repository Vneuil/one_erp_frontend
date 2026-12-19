import type { SupplierCertificateEffectiveStatus } from "@/lib/api/suppliers";

export const CERT_STATUS_LABEL: Record<SupplierCertificateEffectiveStatus, string> = {
  active: "Valid",
  expiring_soon: "Segera berakhir",
  expired: "Kedaluwarsa",
  not_yet_valid: "Belum berlaku",
  suspended: "Ditangguhkan",
  revoked: "Dicabut",
};

export const CERT_STATUS_CLASS: Record<SupplierCertificateEffectiveStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  expiring_soon: "bg-amber-50 text-amber-800 border-amber-200",
  expired: "bg-rose-50 text-rose-700 border-rose-200",
  not_yet_valid: "bg-slate-100 text-slate-700 border-slate-300",
  suspended: "bg-orange-50 text-orange-800 border-orange-200",
  revoked: "bg-rose-100 text-rose-800 border-rose-300",
};

/** Skema sertifikat yang umum dipakai; pengguna tetap boleh mengetik skema lain. */
export const CERT_SCHEME_SUGGESTIONS = ["Halal", "Organik EU", "Organik USDA (NOP)", "Organik JAS", "Kosher", "FSSC 22000", "HACCP", "ISO 22000", "SNI", "BPOM", "Fairtrade"];

export function formatCertDate(d?: string): string {
  if (!d) return "-";
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

/** Hardcoded lead time before certificate expiry to trigger reminders (in calendar months). */
export const CERT_REMINDER_MONTHS = 1;

export function getTodayJakartaIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

/** Adds calendar months to a YYYY-MM-DD date string, clamping end-of-month safely. */
export function addMonthsIso(baseIso: string, months: number): string {
  const parts = baseIso.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return baseIso;
  const [y, m, d] = parts;
  const totalMonths = y * 12 + (m - 1) + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = totalMonths % 12; // 0-indexed
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDay);
  return `${String(targetYear).padStart(4, "0")}-${String(targetMonth + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

export function computeCertDaysLeft(validUntil?: string, todayIso?: string): number | undefined {
  if (!validUntil) return undefined;
  const base = todayIso || getTodayJakartaIso();
  const end = new Date(`${validUntil}T00:00:00Z`);
  const now = new Date(`${base}T00:00:00Z`);
  if (Number.isNaN(end.getTime()) || Number.isNaN(now.getTime())) return undefined;
  return Math.round((end.getTime() - now.getTime()) / 86400000);
}

/** True when a certificate expires within the hardcoded 1-month window (or is already expired). */
export function isWithinCertReminderWindow(validUntil?: string, todayIso?: string): boolean {
  if (!validUntil) return false;
  const base = todayIso || getTodayJakartaIso();
  const threshold = addMonthsIso(base, CERT_REMINDER_MONTHS);
  return validUntil <= threshold;
}

/** "Sisa 45 hari" / "Lewat 3 hari" / "Tanpa batas". */
export function formatDaysLeft(daysLeft?: number): string {
  if (daysLeft === undefined || daysLeft === null) return "Tanpa batas";
  if (daysLeft < 0) return `Lewat ${Math.abs(daysLeft)} hari`;
  if (daysLeft === 0) return "Berakhir hari ini";
  return `Sisa ${daysLeft} hari`;
}
