import type { ParsedRow } from "./excel-template";
import type { ImportContext } from "./types";

/** Tandai baris yang sudah ada di sistem, ganda di file, atau melanggar aturan antar kolom. */
export function classifyRows(ctx: ImportContext, rows: ParsedRow[]) {
  const existing = new Set((ctx.existing ?? []).map((k) => k.trim().toLowerCase()));
  const inFile = new Map<string, number>();
  const ready: ParsedRow[] = [];
  const invalid: ParsedRow[] = [];
  const skipped: ParsedRow[] = [];
  for (const row of rows) {
    if (row.errors.length) {
      invalid.push(row);
      continue;
    }
    const keys = [ctx.keyOf?.(row.values) ?? []].flat().filter(Boolean).map((k) => k.trim().toLowerCase());
    if (keys.some((k) => existing.has(k))) {
      skipped.push(row);
      continue;
    }
    const twin = keys.map((k) => inFile.get(k)).find((n) => n !== undefined);
    const problem = twin !== undefined ? `Sama dengan baris ${twin}` : ctx.check?.(row.values, ready.map((r) => r.values));
    if (problem) {
      invalid.push({ ...row, errors: [problem] });
      continue;
    }
    keys.forEach((k) => inFile.set(k, row.rowNumber));
    ready.push(row);
  }
  return { ready, invalid, skipped };
}
