import ExcelJS from "exceljs";
import { getCachedDocumentCompanyHeader, getDocumentCompanyHeader } from "@/lib/utils/document-company-header";

export const FMT_IDR = '#,##0;(#,##0);"-"';
export const FMT_FC = '#,##0.00;(#,##0.00);"-"';
export const FMT_INT = "#,##0";
export const FMT_PCT = '0.00"%"';

export const HEADER_FILL = "FF0F766E";
export const SUBHEADER_FILL = "FFE2E8F0";
export const GROUP_FILL = "FFECFDF5";
export const TOTAL_FILL = "FFF1F5F9";
export const ZEBRA_FILL = "FFF8FAFC";
export const BORDER_COLOR = "FFCBD5E1";

export function createWorkbook(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const cached = getCachedDocumentCompanyHeader();
  if (!cached.companyName) {
    void getDocumentCompanyHeader().catch(() => null);
  }
  wb.creator = cached.companyName || "One ERP";
  wb.created = new Date();
  return wb;
}

export function sanitizeSheetName(raw: string, used?: Set<string>): string {
  const cleaned = (raw || "Sheet").replace(/[:\\/?*[\]]/g, " ").trim() || "Sheet";
  let candidate = cleaned.slice(0, 31).trim() || "Sheet";
  if (used) {
    let idx = 2;
    while (used.has(candidate.toLowerCase())) {
      const suffix = `_${idx}`;
      candidate = `${cleaned.slice(0, 31 - suffix.length).trim()}${suffix}`;
      idx++;
    }
    used.add(candidate.toLowerCase());
  }
  return candidate;
}

export function sanitizeFilePart(raw: string, fallback = "data"): string {
  const cleaned = (raw || fallback)
    .replace(/[/\\:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || fallback;
}

export function colLetter(colIndex1Based: number): string {
  let n = colIndex1Based;
  let result = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result || "A";
}

export function setupWorksheet(
  wb: ExcelJS.Workbook,
  name: string,
  opts?: { orientation?: "landscape" | "portrait"; usedNames?: Set<string> }
): ExcelJS.Worksheet {
  const sheetName = sanitizeSheetName(name, opts?.usedNames);
  return wb.addWorksheet(sheetName, {
    pageSetup: {
      paperSize: 9, // A4
      orientation: opts?.orientation ?? "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });
}

export function addReportBanner(
  ws: ExcelJS.Worksheet,
  colCount: number,
  title: string,
  subtitle: string
): number {
  const lastCol = colLetter(Math.max(1, colCount));
  const compName = getCachedDocumentCompanyHeader().companyName;
  ws.mergeCells(`A1:${lastCol}1`);
  const titleCell = ws.getCell("A1");
  titleCell.value = compName ? `${compName} — ${title}` : title;
  titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FF0F172A" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left" };
  ws.getRow(1).height = 24;

  ws.mergeCells(`A2:${lastCol}2`);
  const subCell = ws.getCell("A2");
  const subPrefix = subtitle ? `${subtitle} | ` : "";
  subCell.value = `${subPrefix}Dicetak: ${new Date().toLocaleString("id-ID")}`;
  subCell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF475569" } };
  subCell.alignment = { vertical: "middle", horizontal: "left" };
  ws.getRow(2).height = 16;

  return 4;
}

export function styleHeaderRow(
  row: ExcelJS.Row,
  colCount: number,
  opts?: { fillArgb?: string; textArgb?: string; height?: number }
): void {
  row.height = opts?.height ?? 24;
  const fillArgb = opts?.fillArgb ?? HEADER_FILL;
  const textArgb = opts?.textArgb ?? "FFFFFFFF";
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: "Arial", size: 9, bold: true, color: { argb: textArgb } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillArgb } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FF0F172A" } },
      bottom: { style: "thin", color: { argb: "FF0F172A" } },
      right: { style: "thin", color: { argb: "FF0F172A" } },
    };
  }
}

export function styleDataRow(
  row: ExcelJS.Row,
  colCount: number,
  opts?: {
    numericCols?: Record<number, string>;
    centerCols?: number[];
    zebra?: boolean;
    bold?: boolean;
    fillArgb?: string;
    textArgb?: string;
  }
): void {
  const numericCols = opts?.numericCols ?? {};
  const centerSet = new Set(opts?.centerCols ?? []);
  const fillArgb = opts?.fillArgb ?? (opts?.zebra ? ZEBRA_FILL : undefined);

  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = {
      name: "Arial",
      size: 9,
      bold: !!opts?.bold,
      color: opts?.textArgb ? { argb: opts.textArgb } : undefined,
    };
    if (fillArgb) {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillArgb } };
    }
    cell.border = {
      top: { style: "thin", color: { argb: BORDER_COLOR } },
      left: { style: "thin", color: { argb: BORDER_COLOR } },
      bottom: { style: "thin", color: { argb: BORDER_COLOR } },
      right: { style: "thin", color: { argb: BORDER_COLOR } },
    };
    if (numericCols[c]) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = numericCols[c];
    } else if (centerSet.has(c)) {
      cell.alignment = { vertical: "middle", horizontal: "center" };
    } else {
      cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    }
  }
}

export function styleTotalRow(
  row: ExcelJS.Row,
  colCount: number,
  numericCols: Record<number, string> = {},
  grandTotal = false
): void {
  row.height = 20;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF0F172A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TOTAL_FILL } };
    cell.border = {
      top: { style: "medium", color: { argb: "FF334155" } },
      left: { style: "thin", color: { argb: BORDER_COLOR } },
      bottom: { style: grandTotal ? "double" : "medium", color: { argb: "FF334155" } },
      right: { style: "thin", color: { argb: BORDER_COLOR } },
    };
    if (numericCols[c]) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.numFmt = numericCols[c];
    } else {
      cell.alignment = { vertical: "middle", horizontal: "left" };
    }
  }
}

export function freezeHeader(ws: ExcelJS.Worksheet, headerEndRow: number): void {
  ws.views = [{ state: "frozen", ySplit: headerEndRow }];
}

export function setColumnWidths(ws: ExcelJS.Worksheet, widths: number[]): void {
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });
}

export function todayStamp(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

export function num(val: number | null | undefined): number {
  const n = Number(val ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export async function downloadWorkbook(wb: ExcelJS.Workbook, filename: string): Promise<void> {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
