"use client";

import * as React from "react";
import { FileSpreadsheet, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalModal } from "@/components/shared/global-modal";
import { PrintPortal } from "@/components/shared/print-portal";
import { useDocumentCompanyHeader } from "@/lib/utils/document-company-header";
import { createWorkbook, downloadWorkbook, sanitizeFilePart, sanitizeSheetName, todayStamp } from "@/lib/utils/excel-helpers";

export interface ReportColumn<T> {
  header: string;
  value: (row: T, index: number) => string | number;
  /** Angka: rata kanan, format ribuan, dan dijumlahkan bila `total`. */
  numeric?: boolean;
  total?: boolean;
}

interface Props<T> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  columns: ReportColumn<T>[];
  rows: T[];
  filters?: React.ReactNode;
  note?: string;
}

const fmt = (v: string | number) => (typeof v === "number" ? v.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : v);

/** Pratinjau laporan tabel yang bisa dicetak (Simpan sebagai PDF) atau diunduh sebagai Excel. */
export function TableReportDialog<T>({ open, onOpenChange, title, subtitle, columns, rows, filters, note }: Props<T>) {
  const { header } = useDocumentCompanyHeader();
  const data = rows.map((r, i) => columns.map((c) => c.value(r, i)));
  const totals = columns.some((c) => c.total)
    ? columns.map((c, i) => (c.total ? data.reduce((s, row) => s + (Number(row[i]) || 0), 0) : i === 0 ? "Total" : ""))
    : null;

  const exportExcel = async () => {
    const wb = createWorkbook();
    const ws = wb.addWorksheet(sanitizeSheetName(title), { pageSetup: { orientation: "landscape", fitToPage: true, fitToHeight: 0 } });
    for (const line of [header.companyName, title, subtitle]) if (line) ws.addRow([line]).font = { bold: true };
    ws.addRow([]);
    const head = ws.addRow(columns.map((c) => c.header));
    head.font = { bold: true };
    head.eachCell((cell) => (cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } }));
    data.forEach((row) => ws.addRow(row));
    if (totals) ws.addRow(totals).font = { bold: true };
    columns.forEach((c, i) => {
      const col = ws.getColumn(i + 1);
      col.width = Math.min(45, Math.max(c.header.length, ...data.map((r) => String(r[i]).length)) + 3);
      if (c.numeric) col.numFmt = "#,##0.##";
    });
    await downloadWorkbook(wb, `${sanitizeFilePart(title)}-${todayStamp()}.xlsx`);
  };

  const table = (
    <table className="w-full border-collapse text-[11px]">
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.header} className={`border border-slate-400 bg-slate-100 px-2 py-1 font-bold ${c.numeric ? "text-right" : "text-left"}`}>{c.header}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.length === 0 && (
          <tr><td className="border border-slate-400 px-2 py-3 text-center" colSpan={columns.length}>Tidak ada data.</td></tr>
        )}
        {data.map((row, r) => (
          <tr key={r} className="break-inside-avoid">
            {row.map((v, i) => (
              <td key={i} className={`border border-slate-400 px-2 py-1 align-top ${columns[i].numeric ? "text-right tabular-nums" : ""}`}>{fmt(v)}</td>
            ))}
          </tr>
        ))}
        {totals && data.length > 0 && (
          <tr className="font-bold">
            {totals.map((v, i) => (
              <td key={i} className={`border border-slate-400 px-2 py-1 ${columns[i].numeric ? "text-right tabular-nums" : ""}`}>{fmt(v)}</td>
            ))}
          </tr>
        )}
      </tbody>
    </table>
  );

  return (
    <>
      <GlobalModal open={open} onOpenChange={onOpenChange} size="5xl" title={title} description={subtitle} bodyClassName="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="flex flex-wrap items-end gap-2">{filters}</div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={() => void exportExcel()}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button type="button" variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-bold" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Cetak / PDF
            </Button>
          </div>
        </div>
        <div className="overflow-auto">{table}</div>
        <p className="text-[11px] text-muted-foreground">{rows.length} baris.{note ? ` ${note}` : ""}</p>
      </GlobalModal>
      <PrintPortal open={open} pageSize="A4 landscape">
        <div className="mb-3 text-black">
          <div className="text-[14px] font-bold uppercase">{header.companyName}</div>
          {header.address && <div className="text-[10px]">{header.address}</div>}
          <div className="mt-2 text-[13px] font-bold">{title}</div>
          {subtitle && <div className="text-[10px]">{subtitle}</div>}
        </div>
        {table}
        {note && <p className="mt-2 text-[10px]">{note}</p>}
      </PrintPortal>
    </>
  );
}
