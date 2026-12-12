export type BagMarkingStatus = "empty" | "exact" | "excess" | "over_one_kg" | "under";

export interface BagMarkingResult {
  code: string | null;
  status: BagMarkingStatus;
  diff: number | null;
  hint: string;
}

function normalizePackageSize(packageSize: number): number {
  return Number.isFinite(packageSize) && packageSize > 0 ? packageSize : 10;
}

/**
 * Returns the default input prefix for a given target package division
 * (e.g. 25 -> "25,", 10 -> "10,", 12.5 -> "12,5").
 */
export function getTargetPrefix(packageSize: number): string {
  const safe = normalizePackageSize(packageSize);
  if (Number.isInteger(safe)) {
    return `${safe},`;
  }
  return String(safe).replace(".", ",");
}

/**
 * Formats a numeric weight for text input with comma separator and preserved trailing zeros
 * (e.g. 25.08 -> "25,08", 25.1 -> "25,10", 25 -> "25,00", 25.085 -> "25,085").
 * Unfilled values return the default target prefix (e.g. "25,").
 */
export function formatWeightForInput(weight: number | null | undefined, packageSize: number): string {
  if (weight === null || weight === undefined || !Number.isFinite(weight)) {
    return getTargetPrefix(packageSize);
  }
  const rounded3 = Math.round(weight * 1000) / 1000;
  const hasThirdDecimal = Math.round(rounded3 * 1000) % 10 !== 0;
  const fixed = hasThirdDecimal ? rounded3.toFixed(3) : rounded3.toFixed(2);
  return fixed.replace(".", ",");
}

/**
 * Cleans user input (allowing "." or "," as decimal separator) and parses the numeric weight.
 * A bare prefix like "25," (trailing comma with no decimal digits yet) counts as unfilled (null).
 * Typing "25" without comma is accepted flexibly as exact weight 25.
 */
export function parseWeightInput(
  raw: string,
  targetPrefix: string
): { cleaned: string; weight: number | null } {
  let cleaned = raw.replace(/\./g, ",").replace(/[^0-9,]/g, "");
  const firstComma = cleaned.indexOf(",");
  if (firstComma >= 0) {
    cleaned =
      cleaned.slice(0, firstComma + 1) + cleaned.slice(firstComma + 1).replace(/,/g, "");
  }

  if (cleaned === "" || cleaned === targetPrefix || cleaned.endsWith(",")) {
    return { cleaned, weight: null };
  }

  const parsed = parseFloat(cleaned.replace(",", "."));
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { cleaned, weight: null };
  }

  return { cleaned, weight: Math.round(parsed * 1000) / 1000 };
}

/**
 * Computes "Nomor Kemas" from the actual bag weight vs configured target packageSize.
 * When weight exceeds target by < 1 kg (e.g. 25,08 on 25 kg), extracts the decimal digits ("08").
 */
export function computeBagMarking(
  weightActual: number | null | undefined,
  packageSize: number,
  opts?: { exactAsBlank?: boolean }
): BagMarkingResult {
  if (weightActual === null || weightActual === undefined || !Number.isFinite(weightActual)) {
    return { code: null, status: "empty", diff: null, hint: "Belum ditimbang" };
  }

  const target = normalizePackageSize(packageSize);
  const diff = Math.round((weightActual - target) * 1000) / 1000;

  if (Math.abs(diff) < 0.001) {
    return {
      code: opts?.exactAsBlank ? "" : "00",
      status: "exact",
      diff: 0,
      hint: "Berat pas dengan target (boleh 00 atau kosong)",
    };
  }

  if (diff > 0 && diff < 1) {
    const source = Number.isInteger(target)
      ? weightActual - Math.floor(weightActual + 1e-9)
      : diff;
    const thousandths = Math.round(source * 1000);
    const code =
      thousandths % 10 !== 0
        ? String(thousandths).padStart(3, "0")
        : String(Math.round(thousandths / 10)).padStart(2, "0");

    return {
      code,
      status: "excess",
      diff,
      hint: `Kelebihan +${formatWeightForInput(diff, target)} kg dari ${getTargetPrefix(target).replace(/,$/, "")} kg`,
    };
  }

  const fullStr = formatWeightForInput(weightActual, target);
  const targetLabel = Number.isInteger(target) ? String(target) : String(target).replace(".", ",");

  if (diff >= 1) {
    return {
      code: fullStr,
      status: "over_one_kg",
      diff,
      hint: `Lebih ≥ 1 kg dari target (${targetLabel} kg) — tulis berat penuh`,
    };
  }

  return {
    code: fullStr,
    status: "under",
    diff,
    hint: `Kurang ${formatWeightForInput(Math.abs(diff), target)} kg dari target (${targetLabel} kg) — tulis berat penuh`,
  };
}
