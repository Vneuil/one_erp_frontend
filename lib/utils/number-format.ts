/**
 * Indonesian digit-grouping helpers for numeric inputs:
 * - Thousands separator: `.` (e.g. `12.500.000`)
 * - Decimal separator:   `,` (e.g. `8.325,50`)
 * - Raw numeric string:  JS format (`"12500000"`, `"8325.50"`, `"8325."`, `""`, `"-"`)
 */

export function formatGroupedNumber(
  value: string | number | readonly string[] | undefined | null
): string {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    return formatGroupedRawString(String(value));
  }
  const str = Array.isArray(value) ? String(value[0] ?? "") : String(value);
  return formatGroupedRawString(str.trim());
}

function formatGroupedRawString(raw: string): string {
  if (!raw) return "";
  if (raw === "-") return "-";

  const isNegative = raw.startsWith("-");
  const unsigned = isNegative ? raw.slice(1) : raw;
  const dotIdx = unsigned.indexOf(".");
  const hasDecimal = dotIdx !== -1;
  const intPartRaw = hasDecimal ? unsigned.slice(0, dotIdx) : unsigned;
  const fracPart = hasDecimal ? unsigned.slice(dotIdx + 1) : "";

  const intDigits = intPartRaw.replace(/\D/g, "");
  const intNormalized = intDigits
    ? intDigits.replace(/^0+(?=\d)/, "")
    : hasDecimal
      ? "0"
      : "";
  const groupedInt = intNormalized.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  const sign = isNegative ? "-" : "";
  if (hasDecimal) {
    return `${sign}${groupedInt},${fracPart.replace(/\D/g, "")}`;
  }
  return `${sign}${groupedInt}`;
}

export interface ParseGroupedInputOptions {
  prevDisplay: string;
  allowNegative: boolean;
  typedDotAsDecimal?: boolean;
}

export function parseGroupedInput(
  inputText: string,
  options: ParseGroupedInputOptions
): { raw: string; display: string } {
  const { prevDisplay, allowNegative, typedDotAsDecimal = false } = options;

  // Strip whitespace and common currency symbols/codes
  let cleaned = inputText
    .replace(/\s+/g, "")
    .replace(/^(?:rp|idr|usd|eur|sgd|jpy|cny|myr|\$|€|£|¥)\.?/i, "")
    .replace(/[^0-9.,-]/g, "");

  if (!cleaned) {
    return { raw: "", display: "" };
  }

  let isNegative = false;
  if (cleaned.includes("-")) {
    if (allowNegative && cleaned.startsWith("-")) {
      isNegative = true;
    }
    cleaned = cleaned.replace(/-/g, "");
  }

  if (!cleaned) {
    return isNegative ? { raw: "-", display: "-" } : { raw: "", display: "" };
  }

  const lastDot = cleaned.lastIndexOf(".");
  const lastComma = cleaned.lastIndexOf(",");
  const dotCount = (cleaned.match(/\./g) || []).length;
  const commaCount = (cleaned.match(/,/g) || []).length;

  let intRaw = "";
  let fracRaw = "";
  let hasDecimal = false;

  if (lastDot !== -1 && lastComma !== -1) {
    // Both separators present: whichever appears last is the decimal separator.
    hasDecimal = true;
    if (lastComma > lastDot) {
      intRaw = cleaned.slice(0, lastComma).replace(/[.,]/g, "");
      fracRaw = cleaned.slice(lastComma + 1).replace(/[.,]/g, "");
    } else {
      intRaw = cleaned.slice(0, lastDot).replace(/[.,]/g, "");
      fracRaw = cleaned.slice(lastDot + 1).replace(/[.,]/g, "");
    }
  } else if (lastComma !== -1) {
    if (commaCount > 1) {
      // Multiple commas -> US-style thousands paste (e.g. 1,250,000)
      intRaw = cleaned.replace(/,/g, "");
    } else {
      hasDecimal = true;
      intRaw = cleaned.slice(0, lastComma).replace(/\D/g, "");
      fracRaw = cleaned.slice(lastComma + 1).replace(/\D/g, "");
    }
  } else if (lastDot !== -1) {
    if (typedDotAsDecimal || cleaned.endsWith(".")) {
      hasDecimal = true;
      intRaw = cleaned.slice(0, lastDot).replace(/\D/g, "");
      fracRaw = cleaned.slice(lastDot + 1).replace(/\D/g, "");
    } else if (dotCount > 1) {
      // Multiple dots -> Indonesian thousands (e.g. 1.250.000)
      intRaw = cleaned.replace(/\./g, "");
    } else {
      // Single dot: distinguish editing an already-grouped number vs fresh paste
      const left = cleaned.slice(0, lastDot).replace(/\D/g, "");
      const right = cleaned.slice(lastDot + 1).replace(/\D/g, "");
      if (prevDisplay.includes(".")) {
        intRaw = left + right;
      } else if (left && !/^0+$/.test(left) && right.length === 3) {
        intRaw = left + right;
      } else {
        hasDecimal = true;
        intRaw = left;
        fracRaw = right;
      }
    }
  } else {
    intRaw = cleaned.replace(/\D/g, "");
  }

  intRaw = intRaw.replace(/\D/g, "");
  fracRaw = fracRaw.replace(/\D/g, "");

  if (intRaw) {
    intRaw = intRaw.replace(/^0+(?=\d)/, "");
  } else if (hasDecimal) {
    intRaw = "0";
  }

  if (!intRaw && !hasDecimal) {
    return isNegative ? { raw: "-", display: "-" } : { raw: "", display: "" };
  }

  const sign = isNegative ? "-" : "";
  const raw = hasDecimal ? `${sign}${intRaw}.${fracRaw}` : `${sign}${intRaw}`;
  return { raw, display: formatGroupedRawString(raw) };
}

/**
 * Counts characters that survive grouping formatting (digits, decimal `,`, leading `-`).
 * Excludes thousands dots `.`.
 */
export function countSignificantCharsBeforeCaret(
  text: string,
  caretPos: number
): number {
  const clamped = Math.max(0, Math.min(caretPos, text.length));
  let count = 0;
  for (let i = 0; i < clamped; i++) {
    const ch = text[i];
    if ((ch >= "0" && ch <= "9") || ch === "," || ch === "-") {
      count++;
    }
  }
  return count;
}

export function findCaretPositionForSignificantCount(
  formatted: string,
  sigCount: number
): number {
  if (sigCount <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    const ch = formatted[i];
    if ((ch >= "0" && ch <= "9") || ch === "," || ch === "-") {
      seen++;
      if (seen === sigCount) {
        return i + 1;
      }
    }
  }
  return formatted.length;
}
