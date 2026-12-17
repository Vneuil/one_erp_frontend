/**
 * Utilities for Indonesian Taxpayer ID (NPWP 15/16 digit) and NIK (16 digit).
 */

export function stripTaxIdDigits(value?: string | null): string {
  return (value || "").replace(/\D/g, "");
}

export function validateNpwpInput(value?: string | null): string | null {
  const raw = (value || "").trim();
  if (!raw) return null;
  if (/[^0-9.\-\s]/.test(raw)) {
    return "NPWP hanya boleh berisi angka dan pemisah titik, strip, atau spasi.";
  }
  const digits = stripTaxIdDigits(raw);
  if (digits.length !== 15 && digits.length !== 16) {
    return "NPWP harus terdiri dari 15 digit (format lama) atau 16 digit (format baru/NIK).";
  }
  return null;
}

export function validateNikInput(value?: string | null): string | null {
  const raw = (value || "").trim();
  if (!raw) return null;
  if (/[^0-9\-\s]/.test(raw)) {
    return "NIK hanya boleh berisi angka dan pemisah spasi atau strip.";
  }
  const digits = stripTaxIdDigits(raw);
  if (digits.length !== 16) {
    return "NIK harus terdiri dari 16 digit angka.";
  }
  return null;
}

/**
 * Formats 15-digit NPWP as XX.XXX.XXX.X-XXX.XXX and 16-digit NPWP as XXXX XXXX XXXX XXXX.
 * Falls back to raw string if length is not 15/16.
 */
export function formatNpwp(value?: string | null): string {
  const raw = (value || "").trim();
  if (!raw) return "";
  const d = stripTaxIdDigits(raw);
  if (d.length === 15) {
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}.${d.slice(8, 9)}-${d.slice(9, 12)}.${d.slice(12, 15)}`;
  }
  if (d.length === 16) {
    return `${d.slice(0, 4)} ${d.slice(4, 8)} ${d.slice(8, 12)} ${d.slice(12, 16)}`;
  }
  return raw;
}

/** Formats 16-digit NIK as XXXX XXXX XXXX XXXX. */
export function formatNik(value?: string | null): string {
  const raw = (value || "").trim();
  if (!raw) return "";
  const d = stripTaxIdDigits(raw);
  if (d.length === 16) {
    return `${d.slice(0, 4)} ${d.slice(4, 8)} ${d.slice(8, 12)} ${d.slice(12, 16)}`;
  }
  return raw;
}
