import ExcelJS from "exceljs";
import {
  AccountItem,
  AgingReport,
  BalanceSheetReport,
  CashAdvanceDifferenceReportItem,
  CashAdvanceOutstandingReportItem,
  CashBankTransferItem,
  CashFlowReport,
  CashVoucherItem,
  DebitCreditNoteItem,
  ExpenseBreakdownReport,
  GeneralLedgerReport,
  JournalEntryItem,
  NonOperatingReport,
  PartyLedgerReport,
  PayableItem,
  ProfitLossReport,
  ReceivableItem,
  TrialBalanceReport,
} from "@/lib/api/finance";
import { AccountSummaryDetail, OverviewSummaryReport } from "@/lib/api/banking";
import { PartyBalances, PartyCard } from "@/lib/api/reports";
import { SalesBook, TaxDirection, TaxInvoice, VATSummary } from "@/lib/api/tax";
import { describeSource } from "@/lib/utils/finance-source";
import {
  FMT_FC,
  FMT_IDR,
  FMT_INT,
  FMT_PCT,
  GROUP_FILL,
  SUBHEADER_FILL,
  addReportBanner,
  createWorkbook,
  downloadWorkbook,
  freezeHeader,
  num,
  sanitizeFilePart,
  setColumnWidths,
  setupWorksheet,
  styleDataRow,
  styleHeaderRow,
  styleTotalRow,
  todayStamp,
} from "@/lib/utils/excel-helpers";
import { buildProfitLossRows } from "@/lib/utils/profit-loss-rows";

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  asset: "Aset",
  liability: "Liabilitas",
  equity: "Ekuitas",
  revenue: "Pendapatan",
  expense: "Beban",
};

const CATEGORY_LABELS: Record<string, string> = {
  marketing: "Biaya Pemasaran",
  admin_general: "Biaya Administrasi & Umum",
  non_operating: "Di Luar Usaha",
  cogs: "Harga Pokok Penjualan",
};

const VOUCHER_KIND_LABELS: Record<string, string> = {
  cash_in: "Kas Masuk (BKM)",
  cash_out: "Kas Keluar (BKK)",
  bank_in: "Bank Masuk (BBM)",
  bank_out: "Bank Keluar (BBK)",
};

const TAX_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  issued: "Terbit",
  cancelled: "Batal",
  replaced: "Diganti",
};

const PARTY_TYPE_LABELS: Record<string, string> = {
  customer: "Customer",
  supplier: "Supplier",
  employee: "Karyawan",
  other: "Pihak Lain",
};

// ─────────────────────────────────────────────────────────────────────────────
// Internal Sheet Builders (shared by standalone & package exports)
// ─────────────────────────────────────────────────────────────────────────────

function journalProofLabel(je: JournalEntryItem): string {
  const parts = [je.voucherNumber?.trim(), je.referenceNo?.trim()].filter(
    (v, i, arr): v is string => Boolean(v) && arr.indexOf(v) === i
  );
  return parts.length > 0 ? parts.join(" / ") : "-";
}

function buildJournalDetailSheet(
  wb: ExcelJS.Workbook,
  journals: JournalEntryItem[],
  opts?: { acctMap?: Map<string, AccountItem>; title?: string; subtitle?: string; sheetName?: string },
  usedNames?: Set<string>
): void {
  const ws = setupWorksheet(wb, opts?.sheetName || "Jurnal Detail", { orientation: "landscape", usedNames });
  const headers = [
    "Tanggal",
    "No. Jurnal",
    "Nomor Bukti",
    "Jenis",
    "Sumber",
    "Status",
    "Memo",
    "Kode Akun",
    "Nama Akun",
    "Pihak",
    "Keterangan Baris",
    "Valas",
    "Kurs",
    "Debit (IDR)",
    "Kredit (IDR)",
  ];
  const colCount = headers.length;
  const startRow = addReportBanner(
    ws,
    colCount,
    opts?.title || "LAPORAN JURNAL UMUM (DETAIL BARIS)",
    opts?.subtitle || `Jumlah Jurnal: ${journals.length}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = headers;
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = { 13: FMT_FC, 14: FMT_IDR, 15: FMT_IDR };
  const centerCols = [1, 2, 3, 4, 6, 8, 12];
  let grandDebit = 0;
  let grandCredit = 0;
  let rowIdx = 0;

  for (const je of journals) {
    const src = describeSource(je.sourceDoc).label;
    const jLines = je.lines || [];
    if (jLines.length === 0) {
      const r = ws.addRow([
        je.date,
        je.entryNumber,
        journalProofLabel(je),
        je.journalType || "JM",
        src,
        (je.status || "").toUpperCase(),
        je.memo || "-",
        "-",
        "-",
        "-",
        "-",
        "IDR",
        1,
        num(je.totalDebit),
        num(je.totalCredit),
      ]);
      grandDebit += num(je.totalDebit);
      grandCredit += num(je.totalCredit);
      styleDataRow(r, colCount, { numericCols, centerCols, zebra: rowIdx % 2 === 1 });
      rowIdx++;
      continue;
    }

    for (const ln of jLines) {
      const a = opts?.acctMap?.get(ln.accountId);
      const code = ln.accountCode || a?.code || "";
      const name = ln.accountName || a?.name || ln.accountId;
      const curr = (ln.currency || "IDR").toUpperCase();
      const rate = curr === "IDR" ? 1 : num(ln.exchangeRate || 1);
      const debit = num(ln.debit);
      const credit = num(ln.credit);
      grandDebit += debit;
      grandCredit += credit;

      const r = ws.addRow([
        je.date,
        je.entryNumber,
        journalProofLabel(je),
        je.journalType || "JM",
        src,
        (je.status || "").toUpperCase(),
        je.memo || "-",
        code || "-",
        name || "-",
        ln.partyName || "-",
        ln.description || "-",
        curr,
        rate,
        debit,
        credit,
      ]);
      styleDataRow(r, colCount, { numericCols, centerCols, zebra: rowIdx % 2 === 1 });
      rowIdx++;
    }
  }

  const diff = Math.abs(grandDebit - grandCredit);
  const balanceLabel = diff < 0.01 ? "BALANCE" : `SELISIH: ${diff.toLocaleString("id-ID")}`;
  const totalRow = ws.addRow([
    "TOTAL",
    `${journals.length} Jurnal`,
    "",
    "",
    "",
    balanceLabel,
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    grandDebit,
    grandCredit,
  ]);
  styleTotalRow(totalRow, colCount, { 14: FMT_IDR, 15: FMT_IDR }, true);
  setColumnWidths(ws, [12, 18, 20, 8, 22, 12, 32, 12, 26, 20, 28, 8, 12, 18, 18]);
}

function buildJournalSummarySheet(
  wb: ExcelJS.Workbook,
  journals: JournalEntryItem[],
  opts?: { title?: string; subtitle?: string; sheetName?: string },
  usedNames?: Set<string>
): void {
  const ws = setupWorksheet(wb, opts?.sheetName || "Ringkasan Jurnal", { orientation: "landscape", usedNames });
  const headers = [
    "No",
    "Tanggal",
    "No. Jurnal",
    "Nomor Bukti",
    "Jenis",
    "Sumber",
    "Memo",
    "Jml Baris",
    "Total Debit (IDR)",
    "Total Kredit (IDR)",
    "Status",
  ];
  const colCount = headers.length;
  const startRow = addReportBanner(
    ws,
    colCount,
    opts?.title || "RINGKASAN JURNAL UMUM",
    opts?.subtitle || `Jumlah Jurnal: ${journals.length}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = headers;
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = { 8: FMT_INT, 9: FMT_IDR, 10: FMT_IDR };
  const centerCols = [1, 2, 3, 5, 11];
  let totalDebit = 0;
  let totalCredit = 0;
  let totalLines = 0;

  journals.forEach((je, idx) => {
    const td = num(je.totalDebit);
    const tc = num(je.totalCredit);
    const lineCnt = (je.lines || []).length;
    totalDebit += td;
    totalCredit += tc;
    totalLines += lineCnt;

    const r = ws.addRow([
      idx + 1,
      je.date,
      je.entryNumber,
      je.referenceNo || "-",
      je.journalType || "JM",
      describeSource(je.sourceDoc).label,
      je.memo || "-",
      lineCnt,
      td,
      tc,
      (je.status || "").toUpperCase(),
    ]);
    styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
  });

  const totalRow = ws.addRow([
    "",
    "TOTAL",
    `${journals.length} Jurnal`,
    "",
    "",
    "",
    "",
    totalLines,
    totalDebit,
    totalCredit,
    Math.abs(totalDebit - totalCredit) < 0.01 ? "BALANCE" : "TIDAK SEIMBANG",
  ]);
  styleTotalRow(totalRow, colCount, numericCols, true);
  setColumnWidths(ws, [6, 12, 18, 20, 8, 24, 38, 10, 18, 18, 14]);
}

function buildTrialBalanceSheet(
  wb: ExcelJS.Workbook,
  report: TrialBalanceReport,
  opts?: { from?: string; to?: string; sheetName?: string },
  usedNames?: Set<string>
): void {
  const ws = setupWorksheet(wb, opts?.sheetName || "Neraca Saldo", { orientation: "landscape", usedNames });
  const colCount = 9;
  const from = opts?.from || report.from || report.asOf || "-";
  const to = opts?.to || report.to || report.asOf || "-";
  const startRow = addReportBanner(
    ws,
    colCount,
    "NERACA SALDO (TRIAL BALANCE 6 KOLOM)",
    `Periode: ${from} s/d ${to}`
  );

  // Two-row merged header (Rows 4 & 5)
  const r1 = ws.getRow(startRow);
  const r2 = ws.getRow(startRow + 1);
  r1.values = ["Kode Akun", "Nama Akun", "Tipe", "Saldo Awal", "", "Mutasi Periode", "", "Saldo Akhir", ""];
  r2.values = ["", "", "", "Debit", "Kredit", "Debit", "Kredit", "Debit", "Kredit"];

  styleHeaderRow(r1, colCount, { height: 22 });
  styleHeaderRow(r2, colCount, { height: 20 });

  ws.mergeCells(startRow, 1, startRow + 1, 1);
  ws.mergeCells(startRow, 2, startRow + 1, 2);
  ws.mergeCells(startRow, 3, startRow + 1, 3);
  ws.mergeCells(startRow, 4, startRow, 5);
  ws.mergeCells(startRow, 6, startRow, 7);
  ws.mergeCells(startRow, 8, startRow, 9);

  freezeHeader(ws, startRow + 1);

  const numericCols: Record<number, string> = {
    4: FMT_IDR,
    5: FMT_IDR,
    6: FMT_IDR,
    7: FMT_IDR,
    8: FMT_IDR,
    9: FMT_IDR,
  };
  const centerCols = [1, 3];

  let sumOpD = 0;
  let sumOpC = 0;
  let sumMutD = 0;
  let sumMutC = 0;
  let sumClD = 0;
  let sumClC = 0;

  (report.lines || []).forEach((l, idx) => {
    const opD = num(l.openingDebit);
    const opC = num(l.openingCredit);
    const mutD = num(l.mutationDebit);
    const mutC = num(l.mutationCredit);
    const clD = num(l.closingDebit ?? l.debit);
    const clC = num(l.closingCredit ?? l.credit);

    sumOpD += opD;
    sumOpC += opC;
    sumMutD += mutD;
    sumMutC += mutC;
    sumClD += clD;
    sumClC += clC;

    const r = ws.addRow([
      l.accountCode,
      l.accountName,
      ACCOUNT_TYPE_LABELS[l.accountType || ""] || l.accountType || "-",
      opD,
      opC,
      mutD,
      mutC,
      clD,
      clC,
    ]);
    styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
  });

  const totRow = ws.addRow([
    "TOTAL",
    `${(report.lines || []).length} Akun`,
    report.isBalanced !== false ? "BALANCE" : "TIDAK SEIMBANG",
    report.totalOpeningDebit !== undefined ? num(report.totalOpeningDebit) : sumOpD,
    report.totalOpeningCredit !== undefined ? num(report.totalOpeningCredit) : sumOpC,
    report.totalMutationDebit !== undefined ? num(report.totalMutationDebit) : sumMutD,
    report.totalMutationCredit !== undefined ? num(report.totalMutationCredit) : sumMutC,
    report.totalClosingDebit !== undefined ? num(report.totalClosingDebit) : (report.totalDebit ? num(report.totalDebit) : sumClD),
    report.totalClosingCredit !== undefined ? num(report.totalClosingCredit) : (report.totalCredit ? num(report.totalCredit) : sumClC),
  ]);
  styleTotalRow(totRow, colCount, numericCols, true);
  setColumnWidths(ws, [14, 34, 14, 18, 18, 18, 18, 18, 18]);
}

function buildProfitLossSheet(wb: ExcelJS.Workbook, pnl: ProfitLossReport, usedNames?: Set<string>): void {
  const ws = setupWorksheet(wb, "Laba Rugi", { orientation: "portrait", usedNames });
  const colCount = 3;
  const startRow = addReportBanner(
    ws,
    colCount,
    "LAPORAN LABA RUGI (INCOME STATEMENT)",
    `Periode: ${pnl.from || "-"} s/d ${pnl.to || "-"}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = ["Pos / Keterangan", "Nominal (IDR)", "Persentase (%)"];
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const normalizedPnl: ProfitLossReport =
    pnl.lines && pnl.lines.length > 0
      ? pnl
      : {
          ...pnl,
          lines: [
            ...(pnl.revenueLines || []).map((ln) => ({
              code: ln.accountCode,
              name: ln.accountName,
              section: "revenue",
              amount: num(ln.amount),
            })),
            ...(pnl.cogsLines || []).map((ln) => ({
              code: ln.accountCode,
              name: ln.accountName,
              section: "cogs",
              amount: num(ln.amount),
            })),
            ...(pnl.expenseLines || []).map((ln) => ({
              code: ln.accountCode,
              name: ln.accountName,
              section: "other",
              amount: num(ln.amount),
            })),
          ],
        };

  const numericCols: Record<number, string> = {
    2: '#,##0;(#,##0);"-"',
    3: '0.00;(0.00);0.00',
  };
  buildProfitLossRows(normalizedPnl).forEach((item) => {
    if (item.kind === "header") {
      const r = ws.addRow([item.label, "", ""]);
      styleDataRow(r, colCount, { bold: true, fillArgb: GROUP_FILL });
      return;
    }
    const r = ws.addRow([item.label, item.amount, item.pct ?? "-"]);
    if (item.kind === "line") {
      styleDataRow(r, colCount, { numericCols });
      r.getCell(1).alignment = { indent: 1, vertical: "middle" };
    } else {
      styleTotalRow(r, colCount, numericCols, item.kind === "grand");
    }
  });

  setColumnWidths(ws, [46, 22, 16]);
}

function buildBalanceSheetSheet(wb: ExcelJS.Workbook, bs: BalanceSheetReport, usedNames?: Set<string>): void {
  const ws = setupWorksheet(wb, "Neraca", { orientation: "portrait", usedNames });
  const colCount = 2;
  const startRow = addReportBanner(
    ws,
    colCount,
    "NERACA KEUANGAN (BALANCE SHEET)",
    `Per Tanggal: ${bs.asOf || todayStamp()}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = ["Komponen Neraca", "Saldo (IDR)"];
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const assets = num(bs.assets);
  const liabilities = num(bs.liabilities);
  const equity = num(bs.equity);
  const retained = num(bs.retainedEarnings);
  const totalLE = num(bs.totalLiabilitiesAndEquity);
  const diff = assets - totalLE;

  const numericCols: Record<number, string> = { 2: FMT_IDR };

  const rAssets = ws.addRow(["Total Aset (Assets)", assets]);
  styleTotalRow(rAssets, colCount, numericCols, false);

  const rLiab = ws.addRow(["Liabilitas (Liabilities)", liabilities]);
  styleDataRow(rLiab, colCount, { numericCols });

  const rEq = ws.addRow(["Ekuitas (Modal - Prive)", equity]);
  styleDataRow(rEq, colCount, { numericCols, zebra: true });

  const rRet = ws.addRow(["Laba Ditahan / Berjalan (Retained Earnings)", retained]);
  styleDataRow(rRet, colCount, { numericCols });

  const rTotLE = ws.addRow(["Total Liabilitas & Ekuitas", totalLE]);
  styleTotalRow(rTotLE, colCount, numericCols, true);

  const rCheck = ws.addRow(["Selisih (Aset - Liabilitas & Ekuitas)", diff]);
  styleDataRow(rCheck, colCount, {
    numericCols,
    bold: true,
    fillArgb: Math.abs(diff) < 1 ? GROUP_FILL : "FFFFF1F2",
  });

  setColumnWidths(ws, [46, 24]);
}

function buildCashFlowSheet(wb: ExcelJS.Workbook, cf: CashFlowReport, usedNames?: Set<string>): void {
  const ws = setupWorksheet(wb, "Arus Kas", { orientation: "portrait", usedNames });
  const colCount = 2;
  const startRow = addReportBanner(
    ws,
    colCount,
    "LAPORAN ARUS KAS (CASH FLOW STATEMENT)",
    `Periode: ${cf.from || "-"} s/d ${cf.to || "-"}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = ["Komponen Arus Kas", "Jumlah (IDR)"];
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = { 2: FMT_IDR };
  const rIn = ws.addRow(["Arus Kas Masuk (Cash Inflow)", num(cf.cashInflow)]);
  styleDataRow(rIn, colCount, { numericCols });

  const rOut = ws.addRow(["Arus Kas Keluar (Cash Outflow)", num(cf.cashOutflow)]);
  styleDataRow(rOut, colCount, { numericCols, zebra: true });

  const rNet = ws.addRow(["Arus Kas Bersih (Net Cash Flow)", num(cf.netCashFlow)]);
  styleTotalRow(rNet, colCount, numericCols, true);

  setColumnWidths(ws, [42, 24]);
}

// ─────────────────────────────────────────────────────────────────────────────
// Public Exporters
// ─────────────────────────────────────────────────────────────────────────────

export async function exportJournalEntriesToExcel(
  journals: JournalEntryItem[],
  opts?: { acctMap?: Map<string, AccountItem>; title?: string; subtitle?: string; filename?: string }
): Promise<void> {
  const wb = createWorkbook();
  const usedNames = new Set<string>();
  buildJournalDetailSheet(wb, journals, opts, usedNames);
  buildJournalSummarySheet(wb, journals, opts, usedNames);
  await downloadWorkbook(wb, opts?.filename || `Jurnal-Umum-${todayStamp()}.xlsx`);
}

export async function exportGeneralLedgerToExcel(
  report: GeneralLedgerReport,
  opts?: { subtitle?: string }
): Promise<void> {
  const wb = createWorkbook();
  const usedNames = new Set<string>();
  const periodSub = opts?.subtitle || `Periode: ${report.from} s/d ${report.to} | Jumlah Akun: ${report.accounts.length}`;

  // Sheet 1: Ringkasan Saldo per Akun
  {
    const ws = setupWorksheet(wb, "Ringkasan Buku Besar", { orientation: "landscape", usedNames });
    const headers = [
      "Kode Akun",
      "Nama Akun",
      "Tipe",
      "Valas",
      "Saldo Awal (IDR)",
      "Total Debit (IDR)",
      "Total Kredit (IDR)",
      "Saldo Akhir (IDR)",
    ];
    const colCount = headers.length;
    const startRow = addReportBanner(ws, colCount, "RINGKASAN BUKU BESAR (GENERAL LEDGER)", periodSub);
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 5: FMT_IDR, 6: FMT_IDR, 7: FMT_IDR, 8: FMT_IDR };
    const centerCols = [1, 3, 4];
    let totOpen = 0;
    let totD = 0;
    let totC = 0;
    let totClose = 0;

    report.accounts.forEach((a, idx) => {
      const op = num(a.openingBalance);
      const td = num(a.totalDebit);
      const tc = num(a.totalCredit);
      const cl = num(a.closingBalance);
      totOpen += op;
      totD += td;
      totC += tc;
      totClose += cl;

      const r = ws.addRow([
        a.code,
        a.name,
        ACCOUNT_TYPE_LABELS[a.type] || a.type || "-",
        (a.currency || "IDR").toUpperCase(),
        op,
        td,
        tc,
        cl,
      ]);
      styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
    });

    const totRow = ws.addRow(["TOTAL", `${report.accounts.length} Akun`, "", "", totOpen, totD, totC, totClose]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [14, 34, 14, 8, 20, 20, 20, 20]);
  }

  // Sheet 2: Mutasi Semua Akun
  const hasForeign = report.accounts.some((a) => (a.currency || "IDR").toUpperCase() !== "IDR");
  {
    const ws = setupWorksheet(wb, "Mutasi Semua Akun", { orientation: "landscape", usedNames });
    const headers = hasForeign
      ? [
          "Kode Akun",
          "Nama Akun",
          "Valas",
          "Tanggal",
          "No. Jurnal",
          "Pihak",
          "Keterangan",
          "Debit (Valas)",
          "Kredit (Valas)",
          "Saldo (Valas)",
          "Debit (IDR)",
          "Kredit (IDR)",
          "Saldo (IDR)",
        ]
      : [
          "Kode Akun",
          "Nama Akun",
          "Valas",
          "Tanggal",
          "No. Jurnal",
          "Pihak",
          "Keterangan",
          "Debit (IDR)",
          "Kredit (IDR)",
          "Saldo (IDR)",
        ];
    const colCount = headers.length;
    const startRow = addReportBanner(ws, colCount, "BUKU BESAR (MUTASI SEMUA AKUN)", periodSub);
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = hasForeign
      ? { 8: FMT_FC, 9: FMT_FC, 10: FMT_FC, 11: FMT_IDR, 12: FMT_IDR, 13: FMT_IDR }
      : { 8: FMT_IDR, 9: FMT_IDR, 10: FMT_IDR };
    const centerCols = [1, 3, 4, 5];

    for (const a of report.accounts) {
      const curr = (a.currency || "IDR").toUpperCase();
      const openRow = ws.addRow(
        hasForeign
          ? [
              a.code,
              a.name,
              curr,
              report.from,
              "-",
              "-",
              `Saldo awal sebelum ${report.from}`,
              0,
              0,
              num(a.openingBalanceFc),
              0,
              0,
              num(a.openingBalance),
            ]
          : [a.code, a.name, curr, report.from, "-", "-", `Saldo awal sebelum ${report.from}`, 0, 0, num(a.openingBalance)]
      );
      styleDataRow(openRow, colCount, { numericCols, centerCols, bold: true, fillArgb: SUBHEADER_FILL });

      a.lines.forEach((l, idx) => {
        const desc = l.description || l.memo || "-";
        const lineRow = ws.addRow(
          hasForeign
            ? [
                a.code,
                a.name,
                l.currency || curr,
                l.date,
                l.entryNumber,
                l.partyName || "-",
                desc,
                num(l.debitFc),
                num(l.creditFc),
                num(l.balanceFc),
                num(l.debit),
                num(l.credit),
                num(l.balance),
              ]
            : [a.code, a.name, l.currency || curr, l.date, l.entryNumber, l.partyName || "-", desc, num(l.debit), num(l.credit), num(l.balance)]
        );
        styleDataRow(lineRow, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
      });

      const closeRow = ws.addRow(
        hasForeign
          ? [
              a.code,
              a.name,
              curr,
              report.to,
              "-",
              "-",
              "Total mutasi & saldo akhir",
              num(a.totalDebitFc),
              num(a.totalCreditFc),
              num(a.closingBalanceFc),
              num(a.totalDebit),
              num(a.totalCredit),
              num(a.closingBalance),
            ]
          : [
              a.code,
              a.name,
              curr,
              report.to,
              "-",
              "-",
              "Total mutasi & saldo akhir",
              num(a.totalDebit),
              num(a.totalCredit),
              num(a.closingBalance),
            ]
      );
      styleTotalRow(closeRow, colCount, numericCols, false);
    }

    setColumnWidths(
      ws,
      hasForeign ? [12, 26, 8, 12, 18, 20, 32, 16, 16, 16, 18, 18, 18] : [12, 28, 8, 12, 18, 22, 34, 18, 18, 18]
    );
  }

  // Per-account sheets when <= 25 accounts
  if (report.accounts.length <= 25) {
    for (const a of report.accounts) {
      const curr = (a.currency || "IDR").toUpperCase();
      const showFC = curr !== "IDR";
      const ws = setupWorksheet(wb, `${a.code} ${a.name}`, { orientation: "landscape", usedNames });
      const headers = showFC
        ? [
            "Tanggal",
            "No. Jurnal",
            "Pihak",
            "Keterangan",
            `Debit (${curr})`,
            `Kredit (${curr})`,
            `Saldo (${curr})`,
            "Debit (IDR)",
            "Kredit (IDR)",
            "Saldo (IDR)",
          ]
        : ["Tanggal", "No. Jurnal", "Pihak", "Keterangan", "Debit (IDR)", "Kredit (IDR)", "Saldo (IDR)"];
      const colCount = headers.length;
      const startRow = addReportBanner(
        ws,
        colCount,
        `BUKU BESAR: ${a.code} — ${a.name}`,
        `Periode: ${report.from} s/d ${report.to} | Valas: ${curr}`
      );
      const headerRow = ws.getRow(startRow);
      headerRow.values = headers;
      styleHeaderRow(headerRow, colCount);
      freezeHeader(ws, startRow);

      const numericCols: Record<number, string> = showFC
        ? { 5: FMT_FC, 6: FMT_FC, 7: FMT_FC, 8: FMT_IDR, 9: FMT_IDR, 10: FMT_IDR }
        : { 5: FMT_IDR, 6: FMT_IDR, 7: FMT_IDR };
      const centerCols = [1, 2];

      const rOpen = ws.addRow(
        showFC
          ? [report.from, "-", "-", `Saldo awal sebelum ${report.from}`, 0, 0, num(a.openingBalanceFc), 0, 0, num(a.openingBalance)]
          : [report.from, "-", "-", `Saldo awal sebelum ${report.from}`, 0, 0, num(a.openingBalance)]
      );
      styleDataRow(rOpen, colCount, { numericCols, centerCols, bold: true, fillArgb: SUBHEADER_FILL });

      a.lines.forEach((l, idx) => {
        const desc = l.description || l.memo || "-";
        const r = ws.addRow(
          showFC
            ? [
                l.date,
                l.entryNumber,
                l.partyName || "-",
                desc,
                num(l.debitFc),
                num(l.creditFc),
                num(l.balanceFc),
                num(l.debit),
                num(l.credit),
                num(l.balance),
              ]
            : [l.date, l.entryNumber, l.partyName || "-", desc, num(l.debit), num(l.credit), num(l.balance)]
        );
        styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
      });

      const rClose = ws.addRow(
        showFC
          ? [
              report.to,
              "-",
              "-",
              "Total mutasi & saldo akhir",
              num(a.totalDebitFc),
              num(a.totalCreditFc),
              num(a.closingBalanceFc),
              num(a.totalDebit),
              num(a.totalCredit),
              num(a.closingBalance),
            ]
          : [report.to, "-", "-", "Total mutasi & saldo akhir", num(a.totalDebit), num(a.totalCredit), num(a.closingBalance)]
      );
      styleTotalRow(rClose, colCount, numericCols, true);
      setColumnWidths(ws, showFC ? [12, 18, 22, 36, 16, 16, 16, 18, 18, 18] : [12, 18, 24, 40, 18, 18, 18]);
    }
  }

  await downloadWorkbook(wb, `Buku-Besar-${report.from}-sd-${report.to}.xlsx`);
}

export async function exportTrialBalanceToExcel(
  report: TrialBalanceReport,
  opts?: { from?: string; to?: string }
): Promise<void> {
  const wb = createWorkbook();
  buildTrialBalanceSheet(wb, report, opts);
  const from = opts?.from || report.from || report.asOf || todayStamp();
  const to = opts?.to || report.to || report.asOf || todayStamp();
  await downloadWorkbook(wb, `Neraca-Saldo-${from}-sd-${to}.xlsx`);
}

export async function exportChartOfAccountsToExcel(accounts: AccountItem[]): Promise<void> {
  const wb = createWorkbook();
  const ws = setupWorksheet(wb, "Daftar Akun (COA)", { orientation: "landscape" });
  const headers = [
    "Kode Akun",
    "Nama Akun",
    "Tipe",
    "Kategori Laporan",
    "Kas/Bank",
    "Akun Header",
    "Valas",
    "Saldo Saat Ini",
    "Status",
  ];
  const colCount = headers.length;
  const startRow = addReportBanner(
    ws,
    colCount,
    "DAFTAR AKUN (CHART OF ACCOUNTS / COA)",
    `Total Akun: ${accounts.length}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = headers;
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = { 8: FMT_FC };
  const centerCols = [1, 3, 5, 6, 7, 9];
  let totalBal = 0;

  accounts.forEach((a, idx) => {
    const bal = num(a.balance);
    if (!a.isHeader) totalBal += bal;
    const r = ws.addRow([
      a.code,
      a.name,
      ACCOUNT_TYPE_LABELS[a.type] || a.type,
      CATEGORY_LABELS[a.category || ""] || a.category || "-",
      a.isCashBank ? "Ya" : "Tidak",
      a.isHeader ? "Ya" : "Tidak",
      (a.currency || "IDR").toUpperCase(),
      bal,
      a.status || (a.isActive ? "active" : "inactive"),
    ]);
    styleDataRow(r, colCount, {
      numericCols,
      centerCols,
      zebra: idx % 2 === 1,
      bold: !!a.isHeader,
      fillArgb: a.isHeader ? SUBHEADER_FILL : undefined,
    });
  });

  const totRow = ws.addRow(["TOTAL", `${accounts.length} Akun (Non-Header)`, "", "", "", "", "", totalBal, ""]);
  styleTotalRow(totRow, colCount, numericCols, true);
  setColumnWidths(ws, [14, 36, 14, 26, 10, 12, 8, 20, 12]);

  await downloadWorkbook(wb, `Daftar-Akun-COA-${todayStamp()}.xlsx`);
}

export async function exportProfitLossToExcel(pnl: ProfitLossReport): Promise<void> {
  const wb = createWorkbook();
  buildProfitLossSheet(wb, pnl);
  await downloadWorkbook(wb, `Laporan-Laba-Rugi-${pnl.from || todayStamp()}-sd-${pnl.to || todayStamp()}.xlsx`);
}

export async function exportBalanceSheetToExcel(bs: BalanceSheetReport): Promise<void> {
  const wb = createWorkbook();
  buildBalanceSheetSheet(wb, bs);
  await downloadWorkbook(wb, `Laporan-Neraca-${bs.asOf || todayStamp()}.xlsx`);
}

export async function exportCashFlowToExcel(cf: CashFlowReport): Promise<void> {
  const wb = createWorkbook();
  buildCashFlowSheet(wb, cf);
  await downloadWorkbook(wb, `Laporan-Arus-Kas-${cf.from || todayStamp()}-sd-${cf.to || todayStamp()}.xlsx`);
}

export async function exportFinancialPackageToExcel(data: {
  pnl?: ProfitLossReport | null;
  balanceSheet?: BalanceSheetReport | null;
  cashFlow?: CashFlowReport | null;
  trialBalance?: TrialBalanceReport | null;
  memorialJournals?: JournalEntryItem[] | null;
}): Promise<void> {
  const wb = createWorkbook();
  const usedNames = new Set<string>();
  if (data.pnl) buildProfitLossSheet(wb, data.pnl, usedNames);
  if (data.balanceSheet) buildBalanceSheetSheet(wb, data.balanceSheet, usedNames);
  if (data.cashFlow) buildCashFlowSheet(wb, data.cashFlow, usedNames);
  if (data.trialBalance) buildTrialBalanceSheet(wb, data.trialBalance, { sheetName: "Neraca Saldo" }, usedNames);
  if (data.memorialJournals) {
    buildJournalDetailSheet(
      wb,
      data.memorialJournals,
      { title: "LAPORAN JURNAL MEMORIAL (JM)", sheetName: "Jurnal Memorial" },
      usedNames
    );
  }
  if (wb.worksheets.length === 0) return;
  await downloadWorkbook(wb, `Paket-Laporan-Keuangan-${todayStamp()}.xlsx`);
}

export async function exportExpenseBreakdownToExcel(
  operating: ExpenseBreakdownReport | null,
  nonOp: NonOperatingReport | null,
  opts: { from: string; to: string; activeTab?: "operating" | "nonOperating" }
): Promise<void> {
  const wb = createWorkbook();
  const usedNames = new Set<string>();

  const addOperatingSheet = () => {
    if (!operating) return;
    const ws = setupWorksheet(wb, "Biaya Usaha", { orientation: "portrait", usedNames });
    const headers = ["Kelompok Biaya", "Kode Akun", "Nama Akun", "Jumlah (IDR)"];
    const colCount = headers.length;
    const startRow = addReportBanner(
      ws,
      colCount,
      "RINCIAN BIAYA USAHA",
      `Periode: ${opts.from} s/d ${opts.to}`
    );
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 4: FMT_IDR };
    const centerCols = [2];

    for (const g of operating.groups) {
      const grpRow = ws.addRow([g.label, "", "", ""]);
      styleDataRow(grpRow, colCount, { bold: true, fillArgb: GROUP_FILL });

      g.lines.forEach((l, idx) => {
        const r = ws.addRow([g.label, l.accountCode, l.accountName, num(l.amount)]);
        styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
      });

      const subRow = ws.addRow([`Subtotal ${g.label}`, "", "", num(g.total)]);
      styleTotalRow(subRow, colCount, numericCols, false);
    }

    const totRow = ws.addRow(["TOTAL BIAYA USAHA", "", "", num(operating.total)]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [30, 14, 36, 20]);
  };

  const addNonOpSheet = () => {
    if (!nonOp) return;
    const ws = setupWorksheet(wb, "Luar Usaha", { orientation: "portrait", usedNames });
    const headers = ["Jenis", "Kode Akun", "Nama Akun", "Jumlah (IDR)"];
    const colCount = headers.length;
    const startRow = addReportBanner(
      ws,
      colCount,
      "PENDAPATAN & BIAYA DI LUAR USAHA",
      `Periode: ${opts.from} s/d ${opts.to}`
    );
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 4: FMT_IDR };
    const centerCols = [2];

    const incHeader = ws.addRow(["Pendapatan di Luar Usaha", "", "", ""]);
    styleDataRow(incHeader, colCount, { bold: true, fillArgb: GROUP_FILL });
    nonOp.income.forEach((l, idx) => {
      const r = ws.addRow(["Pendapatan", l.accountCode, l.accountName, num(l.amount)]);
      styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
    });
    const totInc = ws.addRow(["Total Pendapatan di Luar Usaha", "", "", num(nonOp.totalIncome)]);
    styleTotalRow(totInc, colCount, numericCols, false);

    const expHeader = ws.addRow(["Biaya di Luar Usaha", "", "", ""]);
    styleDataRow(expHeader, colCount, { bold: true, fillArgb: GROUP_FILL });
    nonOp.expenses.forEach((l, idx) => {
      const r = ws.addRow(["Biaya", l.accountCode, l.accountName, num(l.amount)]);
      styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
    });
    const totExp = ws.addRow(["Total Biaya di Luar Usaha", "", "", num(nonOp.totalExpenses)]);
    styleTotalRow(totExp, colCount, numericCols, false);

    const netRow = ws.addRow(["PENDAPATAN (BIAYA) BERSIH DI LUAR USAHA", "", "", num(nonOp.net)]);
    styleTotalRow(netRow, colCount, numericCols, true);
    setColumnWidths(ws, [30, 14, 36, 20]);
  };

  if (opts.activeTab === "nonOperating") {
    addNonOpSheet();
    addOperatingSheet();
  } else {
    addOperatingSheet();
    addNonOpSheet();
  }

  if (wb.worksheets.length === 0) return;
  await downloadWorkbook(wb, `Rincian-Biaya-Luar-Usaha-${opts.from}-sd-${opts.to}.xlsx`);
}

export async function exportDebitCreditNotesToExcel(
  notes: DebitCreditNoteItem[],
  opts?: { subtitle?: string }
): Promise<void> {
  const wb = createWorkbook();
  const usedNames = new Set<string>();

  // Sheet 1: Daftar Nota
  {
    const ws = setupWorksheet(wb, "Daftar Nota", { orientation: "landscape", usedNames });
    const headers = [
      "No. Nota",
      "Jenis",
      "Tanggal",
      "Jatuh Tempo",
      "Jenis Pihak",
      "Nama Pihak",
      "Akun Kontrol",
      "Ref. Invoice",
      "Valas",
      "Kurs",
      "Total (Valas)",
      "Total (IDR)",
      "Keterangan",
      "Status",
    ];
    const colCount = headers.length;
    const startRow = addReportBanner(
      ws,
      colCount,
      "LAPORAN NOTA DEBIT & NOTA KREDIT",
      opts?.subtitle || `Jumlah Nota: ${notes.length}`
    );
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 10: FMT_FC, 11: FMT_FC, 12: FMT_IDR };
    const centerCols = [1, 2, 3, 4, 5, 7, 9, 14];
    let totIdr = 0;

    notes.forEach((n, idx) => {
      const idr = num(n.total);
      totIdr += idr;
      const r = ws.addRow([
        n.number,
        n.type === "debit" ? "Nota Debit (ND)" : "Nota Kredit (NK)",
        n.date,
        n.dueDate || "-",
        PARTY_TYPE_LABELS[n.partyType] || n.partyType,
        n.partyName,
        n.controlAccountCode || "-",
        n.refInvoiceNo || "-",
        (n.currency || "IDR").toUpperCase(),
        num(n.exchangeRate || 1),
        num(n.totalFc ?? n.total),
        idr,
        n.description || "-",
        n.status.toUpperCase(),
      ]);
      styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
    });

    const totRow = ws.addRow(["TOTAL", `${notes.length} Nota`, "", "", "", "", "", "", "", "", "", totIdr, "", ""]);
    styleTotalRow(totRow, colCount, { 12: FMT_IDR }, true);
    setColumnWidths(ws, [18, 16, 12, 12, 14, 24, 14, 18, 8, 12, 16, 18, 30, 12]);
  }

  // Sheet 2: Rincian Baris Nota
  {
    const ws = setupWorksheet(wb, "Rincian Baris Nota", { orientation: "landscape", usedNames });
    const headers = ["No. Nota", "Jenis", "Tanggal", "Nama Pihak", "Akun Lawan", "Keterangan Baris", "Valas", "Nominal"];
    const colCount = headers.length;
    const startRow = addReportBanner(ws, colCount, "RINCIAN BARIS NOTA DEBIT & KREDIT", `Jumlah Nota: ${notes.length}`);
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 8: FMT_FC };
    const centerCols = [1, 2, 3, 5, 7];
    let totAmt = 0;
    let rIdx = 0;

    for (const n of notes) {
      for (const ln of n.lines || []) {
        const amt = num(ln.amount);
        totAmt += amt;
        const r = ws.addRow([
          n.number,
          n.type === "debit" ? "ND" : "NK",
          n.date,
          n.partyName,
          ln.accountCode,
          ln.description || "-",
          (n.currency || "IDR").toUpperCase(),
          amt,
        ]);
        styleDataRow(r, colCount, { numericCols, centerCols, zebra: rIdx % 2 === 1 });
        rIdx++;
      }
    }

    const totRow = ws.addRow(["TOTAL", "", "", "", "", "", "", totAmt]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [18, 8, 12, 24, 14, 34, 8, 18]);
  }

  await downloadWorkbook(wb, `Nota-Debit-Kredit-${todayStamp()}.xlsx`);
}

export async function exportCashBankVouchersToExcel(
  vouchers: CashVoucherItem[],
  opts?: { subtitle?: string }
): Promise<void> {
  const wb = createWorkbook();
  const usedNames = new Set<string>();

  // Sheet 1: Daftar Voucher Kas & Bank
  {
    const ws = setupWorksheet(wb, "Daftar Kas & Bank", { orientation: "landscape", usedNames });
    const headers = [
      "No. Voucher",
      "Tanggal",
      "Jenis",
      "Akun Kas/Bank",
      "Pihak",
      "Metode",
      "No. Referensi",
      "Keterangan",
      "Valas",
      "Kurs",
      "Total (Valas)",
      "Total (IDR)",
      "Status",
    ];
    const colCount = headers.length;
    const startRow = addReportBanner(
      ws,
      colCount,
      "LAPORAN KAS & BANK (BKM / BKK / BBM / BBK)",
      opts?.subtitle || `Jumlah Voucher: ${vouchers.length}`
    );
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 10: FMT_FC, 11: FMT_FC, 12: FMT_IDR };
    const centerCols = [1, 2, 3, 4, 6, 9, 13];
    let totIn = 0;
    let totOut = 0;

    vouchers.forEach((v, idx) => {
      const idr = num(v.total);
      if (v.status !== "void" && !v.voided) {
        if (v.type === "receipt") totIn += idr;
        else totOut += idr;
      }
      const statusLabel = (v.status || (v.voided ? "void" : v.posted ? "posted" : "draft")).toUpperCase();
      const kindLabel = VOUCHER_KIND_LABELS[v.kind || ""] || (v.type === "receipt" ? "Masuk" : "Keluar");
      const r = ws.addRow([
        v.number,
        v.date,
        kindLabel,
        v.cashAccountCode || "-",
        v.partyName || v.counterparty || "-",
        v.paymentMethod || "-",
        v.referenceNo || "-",
        v.description || "-",
        (v.currency || "IDR").toUpperCase(),
        num(v.exchangeRate || 1),
        num(v.totalFc ?? v.total),
        idr,
        statusLabel,
      ]);
      styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
    });

    const rIn = ws.addRow(["TOTAL MASUK (Non-Void)", "", "", "", "", "", "", "", "", "", "", totIn, ""]);
    styleTotalRow(rIn, colCount, { 12: FMT_IDR }, false);
    const rOut = ws.addRow(["TOTAL KELUAR (Non-Void)", "", "", "", "", "", "", "", "", "", "", totOut, ""]);
    styleTotalRow(rOut, colCount, { 12: FMT_IDR }, false);
    const rNet = ws.addRow(["SELISIH BERSIH (Masuk - Keluar)", "", "", "", "", "", "", "", "", "", "", totIn - totOut, ""]);
    styleTotalRow(rNet, colCount, { 12: FMT_IDR }, true);

    setColumnWidths(ws, [18, 12, 18, 14, 24, 14, 16, 30, 8, 12, 16, 18, 12]);
  }

  // Sheet 2: Rincian Baris Voucher
  {
    const ws = setupWorksheet(wb, "Rincian Baris Voucher", { orientation: "landscape", usedNames });
    const headers = ["No. Voucher", "Tanggal", "Jenis", "Akun Lawan", "Keterangan Baris", "Nominal (IDR)"];
    const colCount = headers.length;
    const startRow = addReportBanner(ws, colCount, "RINCIAN BARIS VOUCHER KAS & BANK", `Jumlah Voucher: ${vouchers.length}`);
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 6: FMT_IDR };
    const centerCols = [1, 2, 3, 4];
    let totAmt = 0;
    let rIdx = 0;

    for (const v of vouchers) {
      const kindLabel = VOUCHER_KIND_LABELS[v.kind || ""] || (v.type === "receipt" ? "Masuk" : "Keluar");
      for (const ln of v.lines || []) {
        const amt = num(ln.amount);
        totAmt += amt;
        const r = ws.addRow([v.number, v.date, kindLabel, ln.accountCode, ln.description || "-", amt]);
        styleDataRow(r, colCount, { numericCols, centerCols, zebra: rIdx % 2 === 1 });
        rIdx++;
      }
    }

    const totRow = ws.addRow(["TOTAL", "", "", "", "", totAmt]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [18, 12, 18, 14, 38, 18]);
  }

  await downloadWorkbook(wb, `Kas-dan-Bank-${todayStamp()}.xlsx`);
}

export async function exportCashBankTransfersToExcel(transfers: CashBankTransferItem[]): Promise<void> {
  const wb = createWorkbook();
  const ws = setupWorksheet(wb, "Transfer Kas & Bank", { orientation: "landscape" });
  const headers = [
    "No. Transfer",
    "Tanggal",
    "Dari Rekening",
    "Valas Asal",
    "Nominal Asal",
    "Kurs Asal",
    "Nominal Asal (IDR)",
    "Ke Rekening",
    "Valas Tujuan",
    "Nominal Tujuan",
    "Kurs Tujuan",
    "Nominal Tujuan (IDR)",
    "Biaya Admin (IDR)",
    "Keterangan",
    "Referensi",
    "Status",
  ];
  const colCount = headers.length;
  const startRow = addReportBanner(
    ws,
    colCount,
    "TRANSFER / MUTASI ANTAR KAS & BANK",
    `Jumlah Transaksi: ${transfers.length}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = headers;
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = {
    5: FMT_FC,
    6: FMT_FC,
    7: FMT_IDR,
    10: FMT_FC,
    11: FMT_FC,
    12: FMT_IDR,
    13: FMT_IDR,
  };
  const centerCols = [1, 2, 4, 9, 16];
  let totFromIdr = 0;
  let totToIdr = 0;
  let totFee = 0;

  transfers.forEach((t, idx) => {
    const fIdr = num(t.fromAmountIdr);
    const tIdr = num(t.toAmountIdr);
    const fee = num(t.bankFeeIdr);
    if (t.status !== "void") {
      totFromIdr += fIdr;
      totToIdr += tIdr;
      totFee += fee;
    }
    const r = ws.addRow([
      t.number,
      t.date,
      `${t.fromAccountCode ? `${t.fromAccountCode} - ` : ""}${t.fromAccountName}`,
      (t.fromCurrency || "IDR").toUpperCase(),
      num(t.fromAmountFc),
      num(t.fromRate || 1),
      fIdr,
      `${t.toAccountCode ? `${t.toAccountCode} - ` : ""}${t.toAccountName}`,
      (t.toCurrency || "IDR").toUpperCase(),
      num(t.toAmountFc),
      num(t.toRate || 1),
      tIdr,
      fee,
      t.description || "-",
      t.referenceNo || "-",
      t.status.toUpperCase(),
    ]);
    styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
  });

  const totRow = ws.addRow([
    "TOTAL (Non-Void)",
    "",
    "",
    "",
    "",
    "",
    totFromIdr,
    "",
    "",
    "",
    "",
    totToIdr,
    totFee,
    "",
    "",
    "",
  ]);
  styleTotalRow(totRow, colCount, { 7: FMT_IDR, 12: FMT_IDR, 13: FMT_IDR }, true);
  setColumnWidths(ws, [18, 12, 24, 10, 16, 12, 18, 24, 10, 16, 12, 18, 16, 26, 16, 12]);

  await downloadWorkbook(wb, `Transfer-Kas-Bank-${todayStamp()}.xlsx`);
}

export async function exportCashBankSummaryToExcel(overview: OverviewSummaryReport): Promise<void> {
  const wb = createWorkbook();
  const usedNames = new Set<string>();
  const periodSub = `Periode: ${overview.from} s/d ${overview.to}`;

  // Sheet 1: Per Rekening
  {
    const ws = setupWorksheet(wb, "Per Rekening", { orientation: "landscape", usedNames });
    const headers = [
      "Rekening / Kas",
      "Bank / Tipe",
      "Kode GL",
      "Valas",
      "Saldo Awal (Valas)",
      "Pemasukan (Valas)",
      "Pengeluaran (Valas)",
      "Saldo Akhir (Valas)",
      "Saldo Akhir (IDR)",
      "Jml Mutasi",
    ];
    const colCount = headers.length;
    const startRow = addReportBanner(ws, colCount, "REKAP KAS & BANK PER REKENING", periodSub);
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = {
      5: FMT_FC,
      6: FMT_FC,
      7: FMT_FC,
      8: FMT_FC,
      9: FMT_IDR,
      10: FMT_INT,
    };
    const centerCols = [3, 4];
    let totIdr = 0;
    let totMut = 0;

    (overview.byAccount || []).forEach((a, idx) => {
      totIdr += num(a.closingIdr);
      totMut += num(a.mutationCount);
      const r = ws.addRow([
        a.name,
        a.bankName || a.type,
        a.glAccountCode || "-",
        (a.currency || "IDR").toUpperCase(),
        num(a.openingFc),
        num(a.totalInFc),
        num(a.totalOutFc),
        num(a.closingFc),
        num(a.closingIdr),
        num(a.mutationCount),
      ]);
      styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
    });

    const totRow = ws.addRow(["TOTAL (IDR)", "", "", "", "", "", "", "", totIdr, totMut]);
    styleTotalRow(totRow, colCount, { 9: FMT_IDR, 10: FMT_INT }, true);
    setColumnWidths(ws, [28, 20, 12, 8, 18, 18, 18, 18, 20, 12]);
  }

  // Sheet 2: Per Bank
  {
    const ws = setupWorksheet(wb, "Per Bank", { orientation: "landscape", usedNames });
    const headers = [
      "Bank / Kelompok",
      "Jml Rekening",
      "Saldo Awal (IDR)",
      "Pemasukan (IDR)",
      "Pengeluaran (IDR)",
      "Saldo Akhir (IDR)",
    ];
    const colCount = headers.length;
    const startRow = addReportBanner(ws, colCount, "REKAP KAS & BANK PER BANK", periodSub);
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 2: FMT_INT, 3: FMT_IDR, 4: FMT_IDR, 5: FMT_IDR, 6: FMT_IDR };
    let totAcct = 0;
    let totOp = 0;
    let totIn = 0;
    let totOut = 0;
    let totCl = 0;

    (overview.byBank || []).forEach((b, idx) => {
      totAcct += num(b.accountCount);
      totOp += num(b.totalOpeningIdr);
      totIn += num(b.totalInIdr);
      totOut += num(b.totalOutIdr);
      totCl += num(b.totalClosingIdr);
      const r = ws.addRow([
        b.bankName,
        num(b.accountCount),
        num(b.totalOpeningIdr),
        num(b.totalInIdr),
        num(b.totalOutIdr),
        num(b.totalClosingIdr),
      ]);
      styleDataRow(r, colCount, { numericCols, zebra: idx % 2 === 1 });
    });

    const totRow = ws.addRow(["TOTAL", totAcct, totOp, totIn, totOut, totCl]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [30, 14, 20, 20, 20, 20]);
  }

  // Sheet 3: Per Tipe
  {
    const ws = setupWorksheet(wb, "Per Tipe", { orientation: "landscape", usedNames });
    const headers = [
      "Tipe Rekening",
      "Jml Rekening",
      "Saldo Awal (IDR)",
      "Pemasukan (IDR)",
      "Pengeluaran (IDR)",
      "Saldo Akhir (IDR)",
    ];
    const colCount = headers.length;
    const startRow = addReportBanner(ws, colCount, "REKAP KAS & BANK PER TIPE", periodSub);
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 2: FMT_INT, 3: FMT_IDR, 4: FMT_IDR, 5: FMT_IDR, 6: FMT_IDR };
    (overview.byType || []).forEach((t, idx) => {
      const r = ws.addRow([
        t.type.replace("_", " ").toUpperCase(),
        num(t.count),
        num(t.openingIdr),
        num(t.totalInIdr),
        num(t.totalOutIdr),
        num(t.closingIdr),
      ]);
      styleDataRow(r, colCount, { numericCols, zebra: idx % 2 === 1 });
    });

    const totRow = ws.addRow([
      "TOTAL",
      (overview.byType || []).reduce((s, t) => s + num(t.count), 0),
      num(overview.totalOpeningIdr),
      num(overview.totalInIdr),
      num(overview.totalOutIdr),
      num(overview.totalClosingIdr),
    ]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [24, 14, 20, 20, 20, 20]);
  }

  // Sheet 4: Ringkasan Valas
  {
    const ws = setupWorksheet(wb, "Ringkasan Valas", { orientation: "landscape", usedNames });
    const headers = [
      "Valas",
      "Saldo Awal (Valas)",
      "Masuk (Valas)",
      "Keluar (Valas)",
      "Saldo Akhir (Valas)",
      "Saldo Awal (IDR)",
      "Masuk (IDR)",
      "Keluar (IDR)",
      "Saldo Akhir (IDR)",
    ];
    const colCount = headers.length;
    const startRow = addReportBanner(ws, colCount, "RINGKASAN SALDO PER VALAS", periodSub);
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = {
      2: FMT_FC,
      3: FMT_FC,
      4: FMT_FC,
      5: FMT_FC,
      6: FMT_IDR,
      7: FMT_IDR,
      8: FMT_IDR,
      9: FMT_IDR,
    };
    const centerCols = [1];
    (overview.byCurrency || []).forEach((c, idx) => {
      const r = ws.addRow([
        c.currency,
        num(c.openingFc),
        num(c.totalInFc),
        num(c.totalOutFc),
        num(c.closingFc),
        num(c.openingIdr),
        num(c.totalInIdr),
        num(c.totalOutIdr),
        num(c.closingIdr),
      ]);
      styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
    });

    const totRow = ws.addRow([
      "TOTAL (IDR)",
      "",
      "",
      "",
      "",
      num(overview.totalOpeningIdr),
      num(overview.totalInIdr),
      num(overview.totalOutIdr),
      num(overview.totalClosingIdr),
    ]);
    styleTotalRow(totRow, colCount, { 6: FMT_IDR, 7: FMT_IDR, 8: FMT_IDR, 9: FMT_IDR }, true);
    setColumnWidths(ws, [10, 18, 18, 18, 18, 18, 18, 18, 18]);
  }

  await downloadWorkbook(wb, `Rekap-Kas-Bank-${overview.from}-sd-${overview.to}.xlsx`);
}

export async function exportAccountMutationsToExcel(detail: AccountSummaryDetail): Promise<void> {
  const wb = createWorkbook();
  const curr = (detail.currency || "IDR").toUpperCase();
  const ws = setupWorksheet(wb, "Mutasi Rekening", { orientation: "landscape" });
  const headers = [
    "Tanggal",
    "No. Bukti",
    "Jenis",
    "Pihak",
    "Keterangan",
    `Masuk (${curr})`,
    `Keluar (${curr})`,
    `Saldo (${curr})`,
    "Masuk (IDR)",
    "Keluar (IDR)",
    "Saldo (IDR)",
  ];
  const colCount = headers.length;
  const startRow = addReportBanner(
    ws,
    colCount,
    `MUTASI REKENING: ${detail.name} (${curr})`,
    `COA ${detail.glAccountCode || "-"} | Periode: ${detail.from} s/d ${detail.to}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = headers;
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = {
    6: FMT_FC,
    7: FMT_FC,
    8: FMT_FC,
    9: FMT_IDR,
    10: FMT_IDR,
    11: FMT_IDR,
  };
  const centerCols = [1, 2, 3];

  const openRow = ws.addRow([
    detail.from,
    "-",
    "-",
    "-",
    "Saldo awal",
    0,
    0,
    num(detail.openingFc),
    0,
    0,
    num(detail.openingIdr),
  ]);
  styleDataRow(openRow, colCount, { numericCols, centerCols, bold: true, fillArgb: SUBHEADER_FILL });

  (detail.mutations || []).forEach((m, idx) => {
    const r = ws.addRow([
      m.date,
      m.entryNumber,
      m.journalType || "-",
      m.partyName || "-",
      m.description || m.memo || "-",
      num(m.inflowFc),
      num(m.outflowFc),
      num(m.balanceFc),
      num(m.inflowIdr),
      num(m.outflowIdr),
      num(m.balanceIdr),
    ]);
    styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
  });

  const closeRow = ws.addRow([
    detail.to,
    "-",
    "-",
    "-",
    "Total mutasi & saldo akhir",
    num(detail.totalInFc),
    num(detail.totalOutFc),
    num(detail.closingFc),
    num(detail.totalInIdr),
    num(detail.totalOutIdr),
    num(detail.closingIdr),
  ]);
  styleTotalRow(closeRow, colCount, numericCols, true);
  setColumnWidths(ws, [12, 18, 8, 22, 34, 16, 16, 16, 18, 18, 18]);

  const safeCode = sanitizeFilePart(detail.code || detail.name, "rekening");
  await downloadWorkbook(wb, `Mutasi-Rekening-${safeCode}-${detail.from}-sd-${detail.to}.xlsx`);
}

export async function exportCashBookToExcel(
  report: GeneralLedgerReport,
  opts?: { subtitle?: string }
): Promise<void> {
  const wb = createWorkbook();
  const usedNames = new Set<string>();
  const periodSub = opts?.subtitle || `Periode: ${report.from} s/d ${report.to}`;

  // Sheet 1: Ringkasan Harian
  {
    const ws = setupWorksheet(wb, "Ringkasan Harian", { orientation: "portrait", usedNames });
    const headers = ["Tanggal", "Saldo Awal (IDR)", "Masuk (IDR)", "Keluar (IDR)", "Saldo Akhir (IDR)"];
    const colCount = headers.length;
    const startRow = addReportBanner(ws, colCount, "LAPORAN KAS / BANK HARIAN (RINGKASAN)", periodSub);
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 2: FMT_IDR, 3: FMT_IDR, 4: FMT_IDR, 5: FMT_IDR };
    const centerCols = [1];
    let totIn = 0;
    let totOut = 0;
    const days = report.days || [];

    days.forEach((d, idx) => {
      totIn += num(d.in);
      totOut += num(d.out);
      const r = ws.addRow([d.date, num(d.opening), num(d.in), num(d.out), num(d.closing)]);
      styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
    });

    const openTotal = report.accounts.reduce((s, a) => s + num(a.openingBalance), 0);
    const closeTotal = report.accounts.reduce((s, a) => s + num(a.closingBalance), 0);
    const totRow = ws.addRow(["TOTAL PERIODE", openTotal, totIn, totOut, closeTotal]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [14, 20, 20, 20, 20]);
  }

  // Sheet 2: Rincian Kas & Bank
  {
    const ws = setupWorksheet(wb, "Rincian Kas & Bank", { orientation: "landscape", usedNames });
    const headers = ["Kode Akun", "Nama Akun", "Tanggal", "No. Jurnal", "Keterangan", "Masuk (IDR)", "Keluar (IDR)", "Saldo (IDR)"];
    const colCount = headers.length;
    const startRow = addReportBanner(ws, colCount, "RINCIAN TRANSAKSI KAS & BANK HARIAN", periodSub);
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 6: FMT_IDR, 7: FMT_IDR, 8: FMT_IDR };
    const centerCols = [1, 3, 4];

    for (const a of report.accounts) {
      const openRow = ws.addRow([a.code, a.name, report.from, "-", "Saldo awal", 0, 0, num(a.openingBalance)]);
      styleDataRow(openRow, colCount, { numericCols, centerCols, bold: true, fillArgb: SUBHEADER_FILL });

      a.lines.forEach((l, idx) => {
        const r = ws.addRow([
          a.code,
          a.name,
          l.date,
          l.entryNumber,
          l.description || l.memo || "-",
          num(l.debit),
          num(l.credit),
          num(l.balance),
        ]);
        styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
      });

      const closeRow = ws.addRow([
        a.code,
        a.name,
        report.to,
        "-",
        "Total & saldo akhir",
        num(a.totalDebit),
        num(a.totalCredit),
        num(a.closingBalance),
      ]);
      styleTotalRow(closeRow, colCount, numericCols, false);
    }

    setColumnWidths(ws, [12, 26, 12, 18, 36, 18, 18, 18]);
  }

  await downloadWorkbook(wb, `Laporan-Kas-Bank-Harian-${report.from}-sd-${report.to}.xlsx`);
}

export async function exportPettyCashToExcel(
  branches: Array<{
    branchName: string;
    custodian: string;
    maxFloat: number;
    currentBalance: number;
    totalSpentThisMonth: number;
    lastReplenished: string;
    status: string;
  }>
): Promise<void> {
  const wb = createWorkbook();
  const ws = setupWorksheet(wb, "Kas Kecil Cabang", { orientation: "landscape" });
  const headers = [
    "Nama Cabang",
    "Pemegang Kas",
    "Plafon Maksimum (IDR)",
    "Sisa Saldo Fisik (IDR)",
    "Pengeluaran Bulan Ini (IDR)",
    "Pengisian Terakhir",
    "Status",
  ];
  const colCount = headers.length;
  const startRow = addReportBanner(ws, colCount, "KAS KECIL CABANG (PETTY CASH)", `Jumlah Cabang: ${branches.length}`);
  const headerRow = ws.getRow(startRow);
  headerRow.values = headers;
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = { 3: FMT_IDR, 4: FMT_IDR, 5: FMT_IDR };
  const centerCols = [6, 7];
  let totMax = 0;
  let totCur = 0;
  let totSpent = 0;

  branches.forEach((b, idx) => {
    totMax += num(b.maxFloat);
    totCur += num(b.currentBalance);
    totSpent += num(b.totalSpentThisMonth);
    const r = ws.addRow([
      b.branchName,
      b.custodian || "-",
      num(b.maxFloat),
      num(b.currentBalance),
      num(b.totalSpentThisMonth),
      b.lastReplenished || "-",
      b.status,
    ]);
    styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
  });

  const totRow = ws.addRow(["TOTAL", `${branches.length} Cabang`, totMax, totCur, totSpent, "", ""]);
  styleTotalRow(totRow, colCount, numericCols, true);
  setColumnWidths(ws, [26, 22, 22, 22, 24, 18, 18]);

  await downloadWorkbook(wb, `Kas-Kecil-${todayStamp()}.xlsx`);
}

export async function exportCashAdvancesOutstandingToExcel(
  items: CashAdvanceOutstandingReportItem[]
): Promise<void> {
  const wb = createWorkbook();
  const ws = setupWorksheet(wb, "KBS Terbuka", { orientation: "landscape" });
  const headers = [
    "No. KBS / CR",
    "Pemohon",
    "Departemen",
    "Keperluan",
    "Tgl Pengajuan",
    "Tgl Pencairan",
    "Jatuh Tempo",
    "Umur (Hari)",
    "Tahapan",
    "Akun Kas/Bank",
    "Nilai Terbuka (IDR)",
  ];
  const colCount = headers.length;
  const startRow = addReportBanner(
    ws,
    colCount,
    "LAPORAN KAS BON SEMENTARA (KBS) TERBUKA",
    `Jumlah KBS Terbuka: ${items.length}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = headers;
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = { 8: FMT_INT, 11: FMT_IDR };
  const centerCols = [1, 5, 6, 7, 9, 10];
  let total = 0;

  items.forEach((o, idx) => {
    total += num(o.kbsAmount);
    const r = ws.addRow([
      o.kbsNumber || o.crNumber,
      o.employeeName,
      o.department || "-",
      o.purpose,
      o.crDate || "-",
      o.disburseDate || "-",
      o.kbsDueDate || "-",
      num(o.agingDays),
      o.status,
      o.disburseCashAccountCode || "-",
      num(o.kbsAmount),
    ]);
    styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
  });

  const totRow = ws.addRow(["TOTAL KBS TERBUKA", `${items.length} Dokumen`, "", "", "", "", "", "", "", "", total]);
  styleTotalRow(totRow, colCount, { 11: FMT_IDR }, true);
  setColumnWidths(ws, [18, 22, 16, 32, 14, 14, 14, 12, 16, 14, 20]);

  await downloadWorkbook(wb, `Laporan-KBS-Terbuka-${todayStamp()}.xlsx`);
}

export async function exportCashAdvancesDifferenceToExcel(
  items: CashAdvanceDifferenceReportItem[]
): Promise<void> {
  const wb = createWorkbook();
  const ws = setupWorksheet(wb, "Selisih KBS", { orientation: "landscape" });
  const headers = [
    "No. KBS",
    "No. CR",
    "No. BKK",
    "Pemohon",
    "Departemen",
    "Keperluan",
    "Dana Dicairkan (IDR)",
    "Realisasi Riil (IDR)",
    "Selisih (IDR)",
    "Tindakan Selisih",
    "Akun Kas/Bank",
    "Status PJ",
    "Tgl Selesai",
  ];
  const colCount = headers.length;
  const startRow = addReportBanner(
    ws,
    colCount,
    "LAPORAN SELISIH PERTANGGUNGJAWABAN KBS",
    `Jumlah Data: ${items.length}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = headers;
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = { 7: FMT_IDR, 8: FMT_IDR, 9: FMT_IDR };
  const centerCols = [1, 2, 3, 10, 11, 12, 13];
  let totKbs = 0;
  let totReal = 0;
  let totDiff = 0;

  items.forEach((d, idx) => {
    totKbs += num(d.kbsAmount);
    totReal += num(d.pjTotalRealized);
    totDiff += num(d.balanceAmount);
    const r = ws.addRow([
      d.kbsNumber,
      d.crNumber,
      d.bkkNumber || "-",
      d.employeeName,
      d.department || "-",
      d.purpose,
      num(d.kbsAmount),
      num(d.pjTotalRealized),
      num(d.balanceAmount),
      d.settlementAction || "-",
      d.settlementAccountCode || "-",
      d.pjStatus,
      d.settledDate || "-",
    ]);
    styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
  });

  const totRow = ws.addRow(["TOTAL", `${items.length} Dokumen`, "", "", "", "", totKbs, totReal, totDiff, "", "", "", ""]);
  styleTotalRow(totRow, colCount, numericCols, true);
  setColumnWidths(ws, [16, 16, 16, 20, 16, 28, 18, 18, 18, 18, 14, 12, 12]);

  await downloadWorkbook(wb, `Laporan-Selisih-KBS-${todayStamp()}.xlsx`);
}

export async function exportReceivablesToExcel(
  receivables: ReceivableItem[],
  agingReport?: AgingReport | null
): Promise<void> {
  const wb = createWorkbook();
  const usedNames = new Set<string>();

  // Sheet 1: Daftar Piutang (AR)
  {
    const ws = setupWorksheet(wb, "Daftar Piutang (AR)", { orientation: "landscape", usedNames });
    const headers = [
      "Customer",
      "No. Invoice",
      "Sumber",
      "Tgl Terbit",
      "Jatuh Tempo",
      "Aging",
      "Total Invoice (IDR)",
      "Sudah Dibayar (IDR)",
      "Sisa Piutang (IDR)",
      "Status",
    ];
    const colCount = headers.length;
    const startRow = addReportBanner(
      ws,
      colCount,
      "LAPORAN PIUTANG USAHA (ACCOUNTS RECEIVABLE)",
      `Jumlah Tagihan: ${receivables.length}`
    );
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 7: FMT_IDR, 8: FMT_IDR, 9: FMT_IDR };
    const centerCols = [2, 4, 5, 10];
    let totInv = 0;
    let totPaid = 0;
    let totOut = 0;

    receivables.forEach((r, idx) => {
      totInv += num(r.totalInvoice);
      totPaid += num(r.paidAmount);
      totOut += num(r.outstanding);
      const row = ws.addRow([
        r.customerName,
        r.invoiceNo,
        describeSource(r.sourceDoc).label,
        r.issueDate || "-",
        r.dueDate || "-",
        r.aging || "-",
        num(r.totalInvoice),
        num(r.paidAmount),
        num(r.outstanding),
        r.status,
      ]);
      styleDataRow(row, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
    });

    const totRow = ws.addRow(["TOTAL", `${receivables.length} Invoice`, "", "", "", "", totInv, totPaid, totOut, ""]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [28, 18, 22, 12, 12, 18, 20, 20, 20, 14]);
  }

  // Sheet 2: Ringkasan Aging AR
  if (agingReport && (agingReport.buckets || []).length > 0) {
    const ws = setupWorksheet(wb, "Ringkasan Aging AR", { orientation: "portrait", usedNames });
    const headers = ["Kategori Aging", "Jumlah (IDR)"];
    const colCount = headers.length;
    const startRow = addReportBanner(ws, colCount, "RINGKASAN UMUR PIUTANG (AR AGING)", `Per Tanggal: ${agingReport.asOf || todayStamp()}`);
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 2: FMT_IDR };
    agingReport.buckets.forEach((b, idx) => {
      const r = ws.addRow([b.bucket, num(b.amount)]);
      styleDataRow(r, colCount, { numericCols, zebra: idx % 2 === 1 });
    });

    const totRow = ws.addRow(["TOTAL", num(agingReport.total)]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [32, 22]);
  }

  await downloadWorkbook(wb, `Laporan-Piutang-AR-${todayStamp()}.xlsx`);
}

export async function exportPayablesToExcel(
  payables: PayableItem[],
  agingReport?: AgingReport | null
): Promise<void> {
  const wb = createWorkbook();
  const usedNames = new Set<string>();

  // Sheet 1: Daftar Hutang (AP)
  {
    const ws = setupWorksheet(wb, "Daftar Hutang (AP)", { orientation: "landscape", usedNames });
    const headers = [
      "Supplier",
      "No. Invoice",
      "Sumber",
      "Tgl Terbit",
      "Jatuh Tempo",
      "Termin",
      "Total Invoice (IDR)",
      "Sudah Dibayar (IDR)",
      "Sisa Hutang (IDR)",
      "Status",
    ];
    const colCount = headers.length;
    const startRow = addReportBanner(
      ws,
      colCount,
      "LAPORAN HUTANG USAHA (ACCOUNTS PAYABLE)",
      `Jumlah Tagihan: ${payables.length}`
    );
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 7: FMT_IDR, 8: FMT_IDR, 9: FMT_IDR };
    const centerCols = [2, 4, 5, 6, 10];
    let totInv = 0;
    let totPaid = 0;
    let totOut = 0;

    payables.forEach((p, idx) => {
      totInv += num(p.totalInvoice);
      totPaid += num(p.paidAmount);
      totOut += num(p.outstanding);
      const row = ws.addRow([
        p.vendorName,
        p.invoiceNo,
        describeSource(p.sourceDoc).label,
        p.issueDate || "-",
        p.dueDate || "-",
        p.paymentTerms || "-",
        num(p.totalInvoice),
        num(p.paidAmount),
        num(p.outstanding),
        p.status,
      ]);
      styleDataRow(row, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
    });

    const totRow = ws.addRow(["TOTAL", `${payables.length} Invoice`, "", "", "", "", totInv, totPaid, totOut, ""]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [28, 18, 22, 12, 12, 14, 20, 20, 20, 14]);
  }

  // Sheet 2: Ringkasan Aging AP
  if (agingReport && (agingReport.buckets || []).length > 0) {
    const ws = setupWorksheet(wb, "Ringkasan Aging AP", { orientation: "portrait", usedNames });
    const headers = ["Kategori Aging", "Jumlah (IDR)"];
    const colCount = headers.length;
    const startRow = addReportBanner(ws, colCount, "RINGKASAN UMUR HUTANG (AP AGING)", `Per Tanggal: ${agingReport.asOf || todayStamp()}`);
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = { 2: FMT_IDR };
    agingReport.buckets.forEach((b, idx) => {
      const r = ws.addRow([b.bucket, num(b.amount)]);
      styleDataRow(r, colCount, { numericCols, zebra: idx % 2 === 1 });
    });

    const totRow = ws.addRow(["TOTAL", num(agingReport.total)]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [32, 22]);
  }

  await downloadWorkbook(wb, `Laporan-Hutang-AP-${todayStamp()}.xlsx`);
}

export async function exportSubLedgerBalancesToExcel(kind: "ar" | "ap", data: PartyBalances): Promise<void> {
  const isAr = kind === "ar";
  const label = isAr ? "Piutang" : "Hutang";
  const partyLabel = isAr ? "Customer" : "Supplier";
  const wb = createWorkbook();
  const ws = setupWorksheet(wb, `Saldo Akhir ${label}`, { orientation: "landscape" });
  const headers = [partyLabel, "Total Invoice (IDR)", "Total Dibayar (IDR)", "Saldo (IDR)", "Dokumen Terbuka", "Jatuh Tempo Tertua"];
  const colCount = headers.length;
  const startRow = addReportBanner(ws, colCount, `SALDO AKHIR ${label.toUpperCase()} PER ${partyLabel.toUpperCase()}`, `Per Tanggal: ${data.asOf}`);
  const headerRow = ws.getRow(startRow);
  headerRow.values = headers;
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = { 2: FMT_IDR, 3: FMT_IDR, 4: FMT_IDR, 5: FMT_INT };
  const centerCols = [6];

  (data.rows || []).forEach((r, idx) => {
    const row = ws.addRow([
      r.party,
      num(r.invoiced),
      num(r.paid),
      num(r.balance),
      num(r.openDocuments),
      r.oldestDue || "-",
    ]);
    styleDataRow(row, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
  });

  const totRow = ws.addRow([
    "TOTAL",
    num(data.totalInvoiced),
    num(data.totalPaid),
    num(data.totalBalance),
    (data.rows || []).reduce((s, r) => s + num(r.openDocuments), 0),
    "",
  ]);
  styleTotalRow(totRow, colCount, numericCols, true);
  setColumnWidths(ws, [32, 20, 20, 20, 16, 18]);

  await downloadWorkbook(wb, `Saldo-Akhir-${label}-${data.asOf || todayStamp()}.xlsx`);
}

export async function exportSubLedgerCardToExcel(kind: "ar" | "ap", data: PartyCard): Promise<void> {
  const isAr = kind === "ar";
  const label = isAr ? "Piutang" : "Hutang";
  const chargeLabel = isAr ? "Invoice (IDR)" : "Tagihan (IDR)";
  const payLabel = isAr ? "Pembayaran Diterima (IDR)" : "Pembayaran (IDR)";

  const wb = createWorkbook();
  const ws = setupWorksheet(wb, `Kartu ${label}`, { orientation: "landscape" });
  const headers = ["Tanggal", "Jenis", "Referensi", "Keterangan", "Jatuh Tempo", chargeLabel, payLabel, "Saldo (IDR)"];
  const colCount = headers.length;
  const startRow = addReportBanner(
    ws,
    colCount,
    `KARTU ${label.toUpperCase()}: ${data.party}`,
    `Periode: ${data.from} s/d ${data.to}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = headers;
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = { 6: FMT_IDR, 7: FMT_IDR, 8: FMT_IDR };
  const centerCols = [1, 2, 3, 5];

  const openRow = ws.addRow([data.from, "-", "-", "Saldo awal", "-", 0, 0, num(data.openingBalance)]);
  styleDataRow(openRow, colCount, { numericCols, centerCols, bold: true, fillArgb: SUBHEADER_FILL });

  (data.entries || []).forEach((e, idx) => {
    const r = ws.addRow([
      e.date,
      e.type === "invoice" ? "Invoice" : "Pembayaran",
      e.reference || "-",
      e.description || "-",
      e.dueDate || "-",
      num(e.charge),
      num(e.payment),
      num(e.balance),
    ]);
    styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
  });

  const totRow = ws.addRow([
    "TOTAL / SALDO AKHIR",
    "",
    "",
    "",
    "",
    num(data.totalCharges),
    num(data.totalPayments),
    num(data.closingBalance),
  ]);
  styleTotalRow(totRow, colCount, numericCols, true);
  setColumnWidths(ws, [12, 14, 18, 34, 14, 20, 22, 20]);

  const safeParty = sanitizeFilePart(data.party, "pihak");
  await downloadWorkbook(wb, `Kartu-${label}-${safeParty}-${data.from}-sd-${data.to}.xlsx`);
}

export async function exportPartyLedgerToExcel(report: PartyLedgerReport): Promise<void> {
  const wb = createWorkbook();
  const ws = setupWorksheet(wb, "Kartu Pihak", { orientation: "landscape" });
  const headers = [
    "Tanggal",
    "No. Jurnal",
    "Jenis",
    "Kode Akun",
    "Nama Akun",
    "Keterangan",
    "Debit (IDR)",
    "Kredit (IDR)",
    "Saldo Berjalan (IDR)",
  ];
  const colCount = headers.length;
  const startRow = addReportBanner(
    ws,
    colCount,
    `KARTU PIHAK: ${report.partyName || "-"}`,
    `Tipe: ${PARTY_TYPE_LABELS[report.partyType] || report.partyType} | Periode: ${report.from} s/d ${report.to}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = headers;
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = { 7: FMT_IDR, 8: FMT_IDR, 9: FMT_IDR };
  const centerCols = [1, 2, 3, 4];

  const openRow = ws.addRow([report.from, "-", "-", "-", "-", "Saldo awal", 0, 0, num(report.openingBalance)]);
  styleDataRow(openRow, colCount, { numericCols, centerCols, bold: true, fillArgb: SUBHEADER_FILL });

  (report.lines || []).forEach((l, idx) => {
    const r = ws.addRow([
      l.date,
      l.entryNumber,
      l.journalType || "-",
      l.accountCode,
      l.accountName,
      l.description || l.memo || "-",
      num(l.debit),
      num(l.credit),
      num(l.runningBalance),
    ]);
    styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
  });

  const totRow = ws.addRow([
    "TOTAL / SALDO AKHIR",
    "",
    "",
    "",
    "",
    "",
    num(report.totalDebit),
    num(report.totalCredit),
    num(report.closingBalance),
  ]);
  styleTotalRow(totRow, colCount, numericCols, true);
  setColumnWidths(ws, [12, 18, 8, 12, 24, 34, 18, 18, 20]);

  const safeParty = sanitizeFilePart(report.partyName, "pihak");
  await downloadWorkbook(wb, `Kartu-Pihak-${safeParty}-${report.from}-sd-${report.to}.xlsx`);
}

export async function exportTaxReportsToExcel(opts: {
  book?: SalesBook | null;
  vat?: VATSummary | null;
  from: string;
  to: string;
}): Promise<void> {
  const wb = createWorkbook();
  const usedNames = new Set<string>();

  if (opts.book) {
    const book = opts.book;
    const ws = setupWorksheet(wb, "Buku Penjualan", { orientation: "landscape", usedNames });
    const headers = [
      "Tanggal",
      "No. Invoice",
      "Customer",
      "NPWP",
      "NIK",
      "Penjualan Bruto (IDR)",
      "Diskon (IDR)",
      "DPP (IDR)",
      "PPN (IDR)",
      "Total (IDR)",
      "No. Faktur Pajak",
      "Status Faktur",
    ];
    const colCount = headers.length;
    const startRow = addReportBanner(
      ws,
      colCount,
      "BUKU PENJUALAN & PPN KELUARAN",
      `Periode: ${opts.from} s/d ${opts.to} | Jumlah Invoice: ${book.count}`
    );
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = {
      6: FMT_IDR,
      7: FMT_IDR,
      8: FMT_IDR,
      9: FMT_IDR,
      10: FMT_IDR,
    };
    const centerCols = [1, 2, 4, 5, 11, 12];

    (book.rows || []).forEach((r, idx) => {
      const row = ws.addRow([
        r.date,
        r.invoiceNumber,
        r.customerName,
        r.customerNpwp || "-",
        r.customerNik || "-",
        num(r.gross),
        num(r.discount),
        num(r.taxBase),
        num(r.vatAmount),
        num(r.total),
        r.taxNumber || r.taxInvoiceNumber || "-",
        r.taxInvoiceStatus ? TAX_STATUS_LABELS[r.taxInvoiceStatus] || r.taxInvoiceStatus : "-",
      ]);
      styleDataRow(row, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
    });

    const totRow = ws.addRow([
      "TOTAL",
      `${book.count} Invoice`,
      "",
      "",
      "",
      num(book.gross),
      num(book.discount),
      num(book.taxBase),
      num(book.vatAmount),
      num(book.total),
      "",
      "",
    ]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [12, 18, 26, 18, 18, 18, 16, 18, 16, 18, 20, 14]);
  }

  if (opts.vat) {
    const vat = opts.vat;
    const ws = setupWorksheet(wb, "Ringkasan PPN", { orientation: "landscape", usedNames });
    const headers = [
      "Masa Pajak",
      "PPN Keluaran (IDR)",
      "Retur Penjualan (IDR)",
      "PPN Masukan (IDR)",
      "Retur Pembelian (IDR)",
      "Kurang / (Lebih) Bayar (IDR)",
      "Keluaran Tanpa Faktur",
      "Masukan Tanpa Faktur",
    ];
    const colCount = headers.length;
    const startRow = addReportBanner(
      ws,
      colCount,
      "RINGKASAN PPN KELUARAN & MASUKAN",
      `Periode: ${vat.from} s/d ${vat.to}`
    );
    const headerRow = ws.getRow(startRow);
    headerRow.values = headers;
    styleHeaderRow(headerRow, colCount);
    freezeHeader(ws, startRow);

    const numericCols: Record<number, string> = {
      2: FMT_IDR,
      3: FMT_IDR,
      4: FMT_IDR,
      5: FMT_IDR,
      6: FMT_IDR,
      7: FMT_IDR,
      8: FMT_IDR,
    };
    const centerCols = [1];

    (vat.periods || []).forEach((p, idx) => {
      const r = ws.addRow([
        p.period,
        num(p.outputVat),
        num(p.outputReturnVat),
        num(p.inputVat),
        num(p.inputReturnVat),
        num(p.net),
        num(p.outputWithoutFaktur),
        num(p.inputWithoutFaktur),
      ]);
      styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
    });

    const t = vat.total;
    const totRow = ws.addRow([
      "TOTAL",
      num(t.outputVat),
      num(t.outputReturnVat),
      num(t.inputVat),
      num(t.inputReturnVat),
      num(t.net),
      num(t.outputWithoutFaktur),
      num(t.inputWithoutFaktur),
    ]);
    styleTotalRow(totRow, colCount, numericCols, true);
    setColumnWidths(ws, [14, 18, 18, 18, 18, 22, 20, 20]);
  }

  if (wb.worksheets.length === 0) return;
  await downloadWorkbook(wb, `Laporan-Pajak-${opts.from}-sd-${opts.to}.xlsx`);
}

export async function exportTaxInvoicesToExcel(
  invoices: TaxInvoice[],
  direction: TaxDirection
): Promise<void> {
  const wb = createWorkbook();
  const label = direction === "output" ? "Keluaran" : "Masukan";
  const ws = setupWorksheet(wb, `Faktur Pajak ${label}`, { orientation: "landscape" });
  const headers = [
    "No. Internal",
    "Nomor Faktur Pajak",
    "Tanggal",
    "Masa",
    direction === "output" ? "Pembeli" : "Penjual",
    "NPWP / NIK",
    "Referensi Sumber",
    "DPP (IDR)",
    "DPP Nilai Lain (IDR)",
    "Tarif PPN (%)",
    "PPN (IDR)",
    "Status",
  ];
  const colCount = headers.length;
  const startRow = addReportBanner(
    ws,
    colCount,
    `DAFTAR FAKTUR PAJAK ${label.toUpperCase()}`,
    `Jumlah Faktur: ${invoices.length}`
  );
  const headerRow = ws.getRow(startRow);
  headerRow.values = headers;
  styleHeaderRow(headerRow, colCount);
  freezeHeader(ws, startRow);

  const numericCols: Record<number, string> = { 8: FMT_IDR, 9: FMT_IDR, 10: FMT_PCT, 11: FMT_IDR };
  const centerCols = [1, 2, 3, 4, 6, 12];
  let totDpp = 0;
  let totDppLain = 0;
  let totVat = 0;

  invoices.forEach((t, idx) => {
    totDpp += num(t.taxBase);
    totDppLain += num(t.dppOtherValue);
    totVat += num(t.vatAmount);
    const r = ws.addRow([
      t.number,
      t.taxNumber || "-",
      t.date,
      t.period,
      t.counterpartyName,
      t.counterpartyNpwp || t.counterpartyNik || "-",
      t.sourceReference || "-",
      num(t.taxBase),
      num(t.dppOtherValue),
      num(t.vatRate),
      num(t.vatAmount),
      TAX_STATUS_LABELS[t.status] || t.status,
    ]);
    styleDataRow(r, colCount, { numericCols, centerCols, zebra: idx % 2 === 1 });
  });

  const totRow = ws.addRow(["TOTAL", `${invoices.length} Faktur`, "", "", "", "", "", totDpp, totDppLain, "", totVat, ""]);
  styleTotalRow(totRow, colCount, { 8: FMT_IDR, 9: FMT_IDR, 11: FMT_IDR }, true);
  setColumnWidths(ws, [18, 22, 12, 10, 26, 20, 18, 18, 18, 12, 18, 12]);

  await downloadWorkbook(wb, `Faktur-Pajak-${label}-${todayStamp()}.xlsx`);
}
