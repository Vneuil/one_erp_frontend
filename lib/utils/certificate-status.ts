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

/** "Sisa 45 hari" / "Lewat 3 hari" / "Tanpa batas". */
export function formatDaysLeft(daysLeft?: number): string {
  if (daysLeft === undefined || daysLeft === null) return "Tanpa batas";
  if (daysLeft < 0) return `Lewat ${Math.abs(daysLeft)} hari`;
  if (daysLeft === 0) return "Berakhir hari ini";
  return `Sisa ${daysLeft} hari`;
}
