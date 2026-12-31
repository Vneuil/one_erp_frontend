/**
 * Template Excel & pembaca file import master data.
 * Kolom wajib ditandai bintang (*) di header; urutan kolom di file bebas karena dicocokkan lewat nama header.
 */
import type ExcelJS from "exceljs";
import { downloadWorkbook } from "@/lib/utils/excel-helpers";

export const MAX_IMPORT_ROWS = 1000;

export interface Choice {
  /** Teks yang tampil di dropdown Excel. */
  label: string;
  /** Nilai yang dikirim ke server; default = label. */
  value?: string;
  /** Tulisan lain yang juga diterima (mis. kode saja). */
  aliases?: string[];
}

export interface ImportColumn {
  key: string;
  header: string;
  required?: boolean;
  type?: "text" | "number" | "integer" | "date" | "boolean";
  choices?: Choice[];
  /** true = `choices` hanya saran; isian bebas tetap diterima. */
  freeText?: boolean;
  note?: string;
  example?: string;
  width?: number;
}

export type ImportRow = Record<string, string | number | boolean | undefined>;

export interface ParsedRow {
  rowNumber: number;
  values: ImportRow;
  errors: string[];
}

const norm = (s: string) => s.replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();

const headerText = (c: ImportColumn) => (c.required ? `${c.header} *` : c.header);

const choicesOf = (c: ImportColumn): Choice[] | undefined =>
  c.type === "boolean" ? [{ label: "Ya" }, { label: "Tidak" }] : c.choices;

function colName(n: number): string {
  let s = "";
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

export async function buildTemplate(title: string, columns: ImportColumn[]): Promise<ExcelJS.Workbook> {
  const Excel = (await import("exceljs")).default;
  const wb = new Excel.Workbook();
  const data = wb.addWorksheet("Data", { views: [{ state: "frozen", ySplit: 1 }] });
  const guide = wb.addWorksheet("Petunjuk");
  const lists = wb.addWorksheet("Pilihan", { state: "hidden" });

  const header = data.getRow(1);
  header.height = 30;
  let listCol = 0;

  columns.forEach((c, i) => {
    const col = data.getColumn(i + 1);
    col.width = c.width ?? Math.min(34, Math.max(16, headerText(c).length + 4));
    // Teks: nol di depan (NIK, No. HP, kode) tidak boleh hilang.
    if (!c.type || c.type === "text" || c.type === "boolean") col.numFmt = "@";
    else if (c.type === "date") col.numFmt = "yyyy-mm-dd";

    const cell = header.getCell(i + 1);
    cell.value = headerText(c);
    cell.font = { bold: true, color: { argb: c.required ? "FFFFFFFF" : "FF0F172A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: c.required ? "FF0F766E" : "FFE2E8F0" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = { bottom: { style: "thin", color: { argb: "FF334155" } } };

    const choices = choicesOf(c);
    if (choices?.length) {
      listCol += 1;
      lists.getCell(1, listCol).value = c.header;
      choices.forEach((ch, r) => {
        lists.getCell(r + 2, listCol).value = ch.label;
      });
      const ref = `Pilihan!$${colName(listCol)}$2:$${colName(listCol)}$${choices.length + 1}`;
      for (let r = 2; r <= MAX_IMPORT_ROWS + 1; r++) {
        data.getCell(r, i + 1).dataValidation = {
          type: "list",
          allowBlank: true,
          formulae: [ref],
          showErrorMessage: !c.freeText,
          errorTitle: "Pilihan tidak dikenal",
          error: `Pilih ${c.header} dari daftar.`,
        };
      }
    }
  });

  guide.columns = [{ width: 30 }, { width: 14 }, { width: 70 }, { width: 30 }];
  guide.addRow([`Petunjuk import: ${title}`]).font = { bold: true, size: 13 };
  guide.addRow(["Isi data di sheet \"Data\" mulai baris 2. Kolom bertanda bintang (*) wajib diisi, kolom lainnya boleh dikosongkan."]);
  guide.addRow([`Jangan mengubah nama header. Maksimal ${MAX_IMPORT_ROWS} baris per file. Baris yang sama dengan data yang sudah ada akan dilewati, kecuali Anda memilih mode import yang memperbarui data.`]);
  guide.addRow([]);
  guide.addRow(["Kolom", "Wajib?", "Keterangan", "Contoh"]).font = { bold: true };
  for (const c of columns) {
    const hints = [
      c.note,
      c.type === "date" ? "Tanggal, format YYYY-MM-DD atau DD/MM/YYYY." : undefined,
      c.type === "number" || c.type === "integer" ? "Angka tanpa simbol mata uang." : undefined,
      choicesOf(c)?.length ? (c.freeText ? "Ada dropdown saran; boleh isi lain." : "Pilih dari dropdown.") : undefined,
    ].filter(Boolean);
    const row = guide.addRow([headerText(c), c.required ? "Wajib" : "Opsional", hints.join(" "), c.example ?? ""]);
    row.alignment = { vertical: "top", wrapText: true };
  }
  return wb;
}

export async function downloadTemplate(title: string, fileName: string, columns: ImportColumn[]): Promise<void> {
  await downloadWorkbook(await buildTemplate(title, columns), fileName);
}

/** Isi sel apa pun (rich text, hyperlink email, formula) menjadi nilai sederhana. */
function plain(v: unknown): string | number | boolean | Date {
  if (v === null || v === undefined) return "";
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean" || v instanceof Date) return v;
  const o = v as { richText?: { text: string }[]; text?: unknown; result?: unknown };
  if (o.richText) return o.richText.map((t) => t.text).join("");
  if (o.text !== undefined) return plain(o.text);
  if (o.result !== undefined) return plain(o.result);
  return "";
}

/** "1.500.000,50" (Indonesia) maupun "1500000.5". */
export function parseNumber(s: string): number | undefined {
  let t = s.replace(/\s/g, "");
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d+,\d+$/.test(t)) t = t.replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : undefined;
}

export function parseDate(v: unknown): string | undefined {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? undefined : v.toISOString().slice(0, 10);
  const s = String(v).trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const local = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  const parts = iso ? [iso[1], iso[2], iso[3]] : local ? [local[3], local[2], local[1]] : null;
  if (!parts) return undefined;
  const [y, m, d] = parts.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : undefined;
}

function convert(c: ImportColumn, raw: string | number | boolean | Date): { value?: string | number | boolean; error?: string } {
  if (c.type === "date") {
    const value = parseDate(raw);
    return value ? { value } : { error: `${c.header}: tanggal tidak valid` };
  }
  const text = (raw instanceof Date ? raw.toISOString().slice(0, 10) : String(raw)).trim();
  if (c.type === "number" || c.type === "integer") {
    const n = typeof raw === "number" ? raw : parseNumber(text);
    if (n === undefined || !Number.isFinite(n)) return { error: `${c.header}: harus berupa angka` };
    if (c.type === "integer" && !Number.isInteger(n)) return { error: `${c.header}: harus bilangan bulat` };
    return { value: n };
  }
  if (c.type === "boolean") {
    const t = text.toLowerCase();
    if (["ya", "y", "yes", "true", "1"].includes(t)) return { value: true };
    if (["tidak", "t", "no", "false", "0"].includes(t)) return { value: false };
    return { error: `${c.header}: isi Ya atau Tidak` };
  }
  // Angka panjang yang diketik sebagai angka sudah dibulatkan Excel.
  if (typeof raw === "number" && Math.abs(raw) >= 1e15) return { error: `${c.header}: format sel sebagai Teks agar digit tidak berubah` };
  if (c.choices) {
    const t = text.toLowerCase();
    const hit = c.choices.find((ch) => [ch.label, ch.value, ...(ch.aliases ?? [])].some((x) => x?.trim().toLowerCase() === t));
    if (hit) return { value: hit.value ?? hit.label };
    if (!c.freeText) return { error: `${c.header}: "${text}" tidak ada di daftar pilihan` };
  }
  return { value: text };
}

export async function parseWorkbook(buffer: ArrayBuffer, columns: ImportColumn[]): Promise<ParsedRow[]> {
  const Excel = (await import("exceljs")).default;
  const wb = new Excel.Workbook();
  try {
    await wb.xlsx.load(buffer);
  } catch {
    throw new Error("File tidak dapat dibaca. Gunakan file .xlsx dari template.");
  }
  const ws = wb.getWorksheet("Data") ?? wb.worksheets[0];
  if (!ws) throw new Error("Sheet Excel kosong.");

  const at = new Map<string, number>();
  ws.getRow(1).eachCell((cell, i) => at.set(norm(String(plain(cell.value))), i));
  const missing = columns.filter((c) => c.required && !at.has(norm(c.header)));
  if (missing.length) {
    throw new Error(`Kolom wajib tidak ditemukan di baris header: ${missing.map((c) => c.header).join(", ")}. Gunakan template terbaru.`);
  }

  const rows: ParsedRow[] = [];
  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const values: ImportRow = {};
    const errors: string[] = [];
    let filled = false;
    for (const c of columns) {
      const i = at.get(norm(c.header));
      const raw = i ? plain(row.getCell(i).value) : "";
      if (String(raw).trim() === "") {
        if (c.required) errors.push(`${c.header} wajib diisi`);
        continue;
      }
      filled = true;
      const { value, error } = convert(c, raw);
      if (error) errors.push(error);
      else values[c.key] = value;
    }
    if (filled) rows.push({ rowNumber, values, errors });
  });
  if (!rows.length) throw new Error("Tidak ada data. Isi sheet \"Data\" mulai baris 2.");
  if (rows.length > MAX_IMPORT_ROWS) throw new Error(`Maksimal ${MAX_IMPORT_ROWS} baris per file (file berisi ${rows.length}).`);
  return rows;
}
