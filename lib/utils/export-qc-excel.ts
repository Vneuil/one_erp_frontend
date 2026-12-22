import ExcelJS from "exceljs";
import {
  IncomingCheckItem,
  SievingMonitoringItem,
  MagnetTrapItem,
  MeshBoltMonitoringItem,
  OvenMonitoringItem,
  NeedleMonitoringItem,
  ScissorMonitoringItem,
  MetalCleaningItem,
  MetalVerificationItem,
  FinishedGoodsInspectionItem,
  FilterMeshMonitoringItem,
  BrontolBladeMonitoringItem,
  PersonalHygieneCheckItem,
  PreOpSanitationCheckItem,
  PackagingCheckItem,
  ArmadaCheckItem,
  BrontolReportItem,
  RejectReturnItem,
  EquipmentCleaningItem,
  QCReportSummary,
  qcApi,
} from "../api/qc";
import type { QA044LSTReport, QA044TraceDoc } from "../api/traceability";
import {
  DocumentCompanyHeader,
  getCachedDocumentCompanyHeader,
  getDocumentCompanyHeader,
} from "@/lib/utils/document-company-header";

const EXCEL_MONTHS_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function parseMonthYearParts(mLabel?: string): { monthName: string; year: string } {
  if (!mLabel || !/^\d{4}-\d{2}/.test(mLabel)) {
    return { monthName: mLabel || "-", year: "-" };
  }
  const [yr, mo] = mLabel.split("-");
  const idx = parseInt(mo, 10) - 1;
  return { monthName: EXCEL_MONTHS_ID[idx] || mo, year: yr };
}

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin" },
  left: { style: "thin" },
  bottom: { style: "thin" },
  right: { style: "thin" },
};

function applyRangeOuterBorder(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number
) {
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      const cell = ws.getRow(r).getCell(c);
      const existing = cell.border || {};
      cell.border = {
        ...existing,
        ...(r === r1 ? { top: { style: "thin" } } : {}),
        ...(r === r2 ? { bottom: { style: "thin" } } : {}),
        ...(c === c1 ? { left: { style: "thin" } } : {}),
        ...(c === c2 ? { right: { style: "thin" } } : {}),
      };
    }
  }
}

function triggerDownload(buffer: ExcelJS.Buffer, filename: string) {
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function applyMannaExcelHeaderFooter(
  ws: ExcelJS.Worksheet,
  opts: {
    docCode: string;
    revision: string;
    fairtradeStatus?: string;
    certifications?: string;
    company?: DocumentCompanyHeader | null;
  }
): void {
  const comp = opts.company || getCachedDocumentCompanyHeader();
  const compName = comp.companyName || "";
  const compCert = comp.certificationCodes || comp.certificationLine || "";
  const leftText = [compName, compCert].filter(Boolean).join("\n");
  const ft = opts.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE";
  const cert = opts.certifications ? `\n${opts.certifications}` : "";
  ws.headerFooter = {
    oddHeader: `&L${leftText}&R${opts.docCode}\n${ft}${cert}`,
    oddFooter: `&CRevisi ${opts.revision}`,
  };
}

export function appendSignatureBox(
  ws: ExcelJS.Worksheet,
  startRow: number,
  colStartLetter: string,
  colEndLetter: string,
  colStartIdx: number,
  colEndIdx: number,
  headerLabel: string,
  roleLabel: string,
  signerName?: string,
  signDate?: string
): void {
  ws.mergeCells(`${colStartLetter}${startRow}:${colEndLetter}${startRow}`);
  ws.getCell(`${colStartLetter}${startRow}`).value = headerLabel;
  ws.getCell(`${colStartLetter}${startRow}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`${colStartLetter}${startRow}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`${colStartLetter}${startRow + 1}:${colEndLetter}${startRow + 3}`);
  ws.getCell(`${colStartLetter}${startRow + 1}`).value = `Tgl. ${signDate ? signDate.slice(0, 10) : ""}\n\n${signerName || ""}`;
  ws.getCell(`${colStartLetter}${startRow + 1}`).font = { name: "Arial", size: 8 };
  ws.getCell(`${colStartLetter}${startRow + 1}`).alignment = { horizontal: "left", vertical: "top", wrapText: true };

  ws.mergeCells(`${colStartLetter}${startRow + 4}:${colEndLetter}${startRow + 4}`);
  ws.getCell(`${colStartLetter}${startRow + 4}`).value = roleLabel;
  ws.getCell(`${colStartLetter}${startRow + 4}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`${colStartLetter}${startRow + 4}`).alignment = { horizontal: "center", vertical: "middle" };

  for (let r = startRow; r <= startRow + 4; r++) {
    for (let c = colStartIdx; c <= colEndIdx; c++) {
      ws.getRow(r).getCell(c).border = thinBorder;
    }
  }
}

export function appendQASignatureBlock(
  ws: ExcelJS.Worksheet,
  startRow: number,
  colStartLetter: string,
  colEndLetter: string,
  colStartIdx: number,
  colEndIdx: number,
  qaName?: string,
  qaDate?: string
): void {
  appendSignatureBox(
    ws,
    startRow,
    colStartLetter,
    colEndLetter,
    colStartIdx,
    colEndIdx,
    "Diverifikasi Oleh :",
    "QA",
    qaName,
    qaDate
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Export Form QC-009-MNA.01 (Monitoring Proses Ayak)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportMNAExcel(data: SievingMonitoringItem[]): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const sample = data[0];
  const revCode = sample?.revisionCode || "01";
  const ftStatus = sample?.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE";
  const { monthName, year } = parseMonthYearParts(sample?.checkMonth);

  const ws = workbook.addWorksheet("Rev NC BRC", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-009-MNA", revision: revCode, fairtradeStatus: ftStatus, company });

  ws.mergeCells("A1:K1");
  ws.getCell("A1").value = [company?.companyName, company?.certificationCodes || company?.certificationLine].filter(Boolean).join(" | ");
  ws.getCell("A1").font = { name: "Arial", size: 8, bold: true };
  ws.mergeCells("L1:P1");
  ws.getCell("L1").value = `QC-009-MNA | ${ftStatus}`;
  ws.getCell("L1").font = { name: "Arial", size: 8, bold: true };
  ws.getCell("L1").alignment = { horizontal: "right" };

  // Header Title
  ws.mergeCells("A2:P2");
  ws.getCell("A2").value = "MONITORING PROSES AYAK";
  ws.getCell("A2").font = { name: "Arial", size: 14, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A3:P3");
  ws.getCell("A3").value = "(MNA)";
  ws.getCell("A3").font = { name: "Arial", size: 11, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  // Metadata Row 5
  ws.getCell("A5").value = `No Mesin : ${sample?.machineNo || "-"}`;
  ws.getCell("A5").font = { name: "Arial", size: 10, bold: true };

  ws.getCell("H5").value = `Bulan : ${monthName}`;
  ws.getCell("H5").font = { name: "Arial", size: 10, bold: true };

  ws.getCell("M5").value = `Tahun : ${year}`;
  ws.getCell("M5").font = { name: "Arial", size: 10, bold: true };

  // 16-column Table Header (Rev NC BRC)
  ws.mergeCells("A6:A7");
  ws.getCell("A6").value = "HARI/ TANGGAL";
  ws.mergeCells("B6:B7");
  ws.getCell("B6").value = "PRODUK";
  ws.mergeCells("C6:C7");
  ws.getCell("C6").value = "KODE PRODUK";
  ws.mergeCells("D6:D7");
  ws.getCell("D6").value = "Oven/ Mentah";
  ws.mergeCells("E6:E7");
  ws.getCell("E6").value = "Tgl. Oven";
  ws.mergeCells("F6:F7");
  ws.getCell("F6").value = "MESH";

  ws.mergeCells("G6:I6");
  ws.getCell("G6").value = "AWAL";
  ws.getCell("G7").value = "KONDISI*";
  ws.getCell("H7").value = "TEMUAN";
  ws.getCell("I7").value = "TINDAKAN";
  ws.mergeCells("J6:J7");
  ws.getCell("J6").value = "Nama / Paraf PIC";
  ws.mergeCells("K6:K7");
  ws.getCell("K6").value = "Paraf QC";

  ws.mergeCells("L6:N6");
  ws.getCell("L6").value = "AKHIR";
  ws.getCell("L7").value = "KONDISI*";
  ws.getCell("M7").value = "TEMUAN";
  ws.getCell("N7").value = "TINDAKAN";
  ws.mergeCells("O6:O7");
  ws.getCell("O6").value = "Nama / Paraf PIC";
  ws.mergeCells("P6:P7");
  ws.getCell("P6").value = "Paraf QC";

  for (let r = 6; r <= 7; r++) {
    const row = ws.getRow(r);
    row.font = { name: "Arial", size: 9, bold: true };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= 16; c++) {
      const cell = row.getCell(c);
      cell.border = thinBorder;
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFEFEF" } };
    }
  }

  let rowIdx = 8;
  for (const item of data) {
    const row = ws.getRow(rowIdx);
    row.getCell(1).value = item.checkDate;
    row.getCell(2).value = item.productName;
    row.getCell(3).value = item.batchNo;
    row.getCell(4).value = item.category;
    row.getCell(5).value = item.ovenDate || "-";
    row.getCell(6).value = item.meshSize;

    row.getCell(7).value = item.initialCondition;
    row.getCell(8).value = item.initialFindings || "-";
    row.getCell(9).value = item.initialAction || "-";
    row.getCell(10).value = item.initialPicName || "-";
    row.getCell(11).value = item.initialQcName || "-";

    row.getCell(12).value = item.finalCondition || "-";
    row.getCell(13).value = item.finalFindings || "-";
    row.getCell(14).value = item.finalAction || "-";
    row.getCell(15).value = item.finalPicName || "-";
    row.getCell(16).value = item.finalQcName || "-";

    row.font = { name: "Arial", size: 9 };
    for (let c = 1; c <= 16; c++) {
      row.getCell(c).border = thinBorder;
    }
    rowIdx++;
  }

  rowIdx += 2;
  ws.getCell(`A${rowIdx}`).value =
    "Keterangan : - Pengecekan dilakukan setiap awal dan akhir proses ayak dan setiap pergantian kode bahan";
  ws.getCell(`A${rowIdx + 1}`).value =
    " - Catat kondisi alat dan mesh ayakan sesuai keadaan sebenarnya";
  ws.getCell(`A${rowIdx + 2}`).value =
    " - Tulis tindakan yang dilakukan jika terdapat temuan dan kondisi yang tidak sesuai";
  ws.getCell(`A${rowIdx + 3}`).value =
    " - Tulis nama PIC beserta paraf proses ayak dan diverifikasi oleh QC/QA";

  for (let i = 0; i < 4; i++) {
    ws.getCell(`A${rowIdx + i}`).font = { name: "Arial", size: 8, italic: true };
  }
  ws.getCell(`P${rowIdx + 4}`).value = `Revisi ${revCode}`;
  ws.getCell(`P${rowIdx + 4}`).font = { name: "Arial", size: 8, italic: true };
  ws.getCell(`P${rowIdx + 4}`).alignment = { horizontal: "right" };

  [13, 22, 15, 12, 12, 9, 12, 15, 15, 14, 10, 12, 15, 15, 14, 10].forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-009-MNA-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Export Form QC-038-CMT (Catatan Pemakaian Magnet Trap)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportCMTExcel(data: MagnetTrapItem[]): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("Catatan Magnet Trap", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  const sample = data[0];
  const revCode = sample?.revisionCode || "00";
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-038-CMT", revision: revCode, company });

  const getPoints = (item: MagnetTrapItem): number[] =>
    item.gaussPoints && item.gaussPoints.length > 0
      ? item.gaussPoints
      : [item.gaussPoint1, item.gaussPoint2, item.gaussPoint3];

  const maxPoints =
    data.length === 0 ? 3 : Math.max(1, ...data.map((item) => getPoints(item).length));
  const avgCol = 3 + maxPoints;
  const trailingHeaders = [
    "Benda asing yang menempel",
    "PERMASALAHAN",
    "TINDAKAN",
    "NAMA/ PARAF PIC",
    "PARAF QC",
  ];
  const finalCols = avgCol + trailingHeaders.length;

  // Header Title (single merge using finalCols — no double merge!)
  ws.mergeCells(1, 1, 1, finalCols);
  ws.getCell("A1").value = "CATATAN PEMAKAIAN MAGNET TRAP";
  ws.getCell("A1").font = { name: "Arial", size: 14, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(2, 1, 2, finalCols);
  ws.getCell("A2").value = "(CMT)";
  ws.getCell("A2").font = { name: "Arial", size: 11, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  const unitLabel = sample?.unitOfMeasure || "mT";
  const minThreshold = sample?.minGaussThreshold && sample.minGaussThreshold > 0 ? sample.minGaussThreshold : 700;
  ws.getCell("A3").value = `Bulan/Tahun : ${sample?.checkMonth || "-"}`;
  ws.getCell("D3").value = `Ruangan : ${sample?.room || "-"}`;
  ws.getCell("G3").value = `No Mesin : ${sample?.machineNo || "-"}`;
  ws.getCell("A4").value = `Penanggung Jawab : ${sample?.picResponsible || "-"}`;

  for (let r = 3; r <= 4; r++) {
    ws.getRow(r).font = { name: "Arial", size: 9, bold: true };
  }

  // Headers (Row 5 & 6)
  ws.mergeCells(5, 1, 6, 1);
  ws.getCell(5, 1).value = "HARI/ TANGGAL";
  ws.mergeCells(5, 2, 6, 2);
  ws.getCell(5, 2).value = "KONDISI";

  ws.mergeCells(5, 3, 5, avgCol);
  ws.getCell(5, 3).value = `HASIL TEST GAUSS METER (${unitLabel})`;
  for (let i = 0; i < maxPoints; i++) {
    ws.getCell(6, 3 + i).value = `${i + 1}`;
  }
  ws.getCell(6, avgCol).value = "Rata-rata";

  trailingHeaders.forEach((label, idx) => {
    const col = avgCol + 1 + idx;
    ws.mergeCells(5, col, 6, col);
    ws.getCell(5, col).value = label;
  });

  for (let r = 5; r <= 6; r++) {
    const row = ws.getRow(r);
    row.font = { name: "Arial", size: 9, bold: true };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= finalCols; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFEFEF" } };
    }
  }

  let rowIdx = 7;
  for (const item of data) {
    const row = ws.getRow(rowIdx);
    const points = getPoints(item);
    row.getCell(1).value = item.checkDate;
    row.getCell(2).value = item.isClean ? "√" : "x";
    for (let i = 0; i < maxPoints; i++) {
      row.getCell(3 + i).value = points[i] !== undefined ? points[i] : "-";
    }
    row.getCell(avgCol).value = item.gaussAverage;
    row.getCell(avgCol + 1).value = item.foreignMatterFound || "-";
    row.getCell(avgCol + 2).value = item.issues || "-";
    row.getCell(avgCol + 3).value = item.actionTaken || "-";
    row.getCell(avgCol + 4).value = item.picName;
    row.getCell(avgCol + 5).value = item.qcName || "-";

    row.font = { name: "Arial", size: 9 };
    for (let c = 1; c <= finalCols; c++) {
      row.getCell(c).border = thinBorder;
    }
    rowIdx++;
  }

  // SOP Notes + QA Verification signature block
  rowIdx += 2;
  ws.getCell(`A${rowIdx}`).value =
    "Keterangan : - Pengecekan dilakukan setiap hari sebelum alat digunakan";
  ws.getCell(`A${rowIdx + 1}`).value =
    "- Kondisi magnet trap beri tanda (√) jika bersih dan tanda (x) jika kotor";
  ws.getCell(`A${rowIdx + 2}`).value =
    "- Catat jumlah temuan benda yang menempel";
  ws.getCell(`A${rowIdx + 3}`).value =
    `- Jika kekuatan magnet < ${Math.round(minThreshold * 10)} Gauss atau < ${minThreshold} ${unitLabel} maka laporkan ke QC untuk mengganti magnet`;
  ws.getCell(`A${rowIdx + 4}`).value = "- 1 mT = 1x10 Gauss";

  for (let i = 0; i < 5; i++) {
    ws.getCell(`A${rowIdx + i}`).font = { name: "Arial", size: 8, italic: true };
  }

  const qaStartCol = Math.max(avgCol + 3, finalCols - 2);
  appendSignatureBox(
    ws,
    rowIdx,
    String.fromCharCode(64 + qaStartCol),
    String.fromCharCode(64 + finalCols),
    qaStartCol,
    finalCols,
    "Diverifikasi oleh :",
    "QA",
    sample?.qaVerifiedBy,
    sample?.qaVerifiedAt
  );
  ws.getCell(`A${rowIdx + 6}`).value = `Revisi ${revCode}`;
  ws.getCell(`A${rowIdx + 6}`).font = { name: "Arial", size: 8, italic: true };

  ws.getColumn(1).width = 14;
  ws.getColumn(2).width = 11;
  for (let i = 0; i < maxPoints; i++) {
    ws.getColumn(3 + i).width = 10;
  }
  ws.getColumn(avgCol).width = 11;
  ws.getColumn(avgCol + 1).width = 24;
  ws.getColumn(avgCol + 2).width = 20;
  ws.getColumn(avgCol + 3).width = 20;
  ws.getColumn(avgCol + 4).width = 16;
  ws.getColumn(avgCol + 5).width = 16;

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-038-CMT-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/** Export dedicated Rekap Bulanan CMT (separate from daily log export and QC-011 Master Suite). */
export async function exportCMTMonthlyRecapExcel(
  month: string,
  verifications: Array<{
    documentNo: string;
    room?: string;
    totalLogs: number;
    monitoredLogs: number;
    pendingLogs: number;
    rejectedLogs: number;
    warningLogs: number;
    minGauss: number;
    avgGauss: number;
    maxGauss: number;
    approvalStatus?: string;
    preparedBy?: string;
    verifiedBy?: string;
    verifiedAt?: string;
    notes?: string;
  }>,
  logs: MagnetTrapItem[],
  unit = "mT"
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const wsSummary = workbook.addWorksheet(`Rekap Bulanan ${month}`);
  wsSummary.mergeCells("A1:K1");
  wsSummary.getCell("A1").value = `REKAP BULANAN PEMAKAIAN MAGNET TRAP (QC-038-CMT) — PERIODE ${month}`;
  wsSummary.getCell("A1").font = { name: "Arial", size: 12, bold: true };
  wsSummary.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  const headers = [
    "No. Rekap",
    "Cakupan / Ruangan",
    "Total Log",
    "Sudah Dimonitor",
    "Pending",
    "Ditolak",
    "Alert < Standar",
    `Min / Avg / Max (${unit})`,
    "Status",
    "Disiapkan Oleh",
    "Diverifikasi QA",
  ];
  const hr = wsSummary.addRow(headers);
  hr.eachCell((cell) => {
    cell.font = { bold: true, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
    cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } };
  });
  for (const v of verifications) {
    const r = wsSummary.addRow([
      v.documentNo,
      v.room || "Semua Ruangan",
      v.totalLogs,
      v.monitoredLogs,
      v.pendingLogs,
      v.rejectedLogs,
      v.warningLogs,
      `${v.minGauss} / ${v.avgGauss} / ${v.maxGauss}`,
      v.approvalStatus || "draft",
      v.preparedBy || "-",
      v.verifiedBy ? `${v.verifiedBy}${v.verifiedAt ? ` (${v.verifiedAt.slice(0, 10)})` : ""}` : "-",
    ]);
    r.eachCell((cell) => {
      cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } };
    });
  }
  headers.forEach((_, idx) => { wsSummary.getColumn(idx + 1).width = idx === 1 ? 22 : idx === 7 ? 22 : 16; });

  const wsLogs = workbook.addWorksheet(`Detail Log ${month}`);
  wsLogs.addRow(["No. Dokumen", "Tanggal", "Ruangan", "Mesin", `Rata-rata (${unit})`, "Standar Min", "Operator", "Monitoring QC", "Verifikasi QA", "Status"]);
  for (const l of logs) {
    wsLogs.addRow([
      l.documentNo,
      l.checkDate,
      l.room,
      l.machineNo,
      l.gaussAverage,
      l.minGaussThreshold || "-",
      l.picName || "-",
      l.qcName ? `${l.qcName}${l.qcMonitoredAt ? ` (${l.qcMonitoredAt.slice(0, 16)})` : ""}` : "-",
      l.qaVerifiedBy ? `${l.qaVerifiedBy}${l.qaVerifiedAt ? ` (${l.qaVerifiedAt.slice(0, 16)})` : ""}` : "-",
      l.approvalStatus || l.documentStatus || "draft",
    ]);
  }
  for (let i = 1; i <= 10; i++) wsLogs.getColumn(i).width = 18;

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Rekap-Bulanan-CMT-${month}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Form-QC-011 Multi-Form Suite Exporters (MNM, MNB, MBB, MPB, MNP, MMV, MNJ, MNG)
// ─────────────────────────────────────────────────────────────────────────────

export function populateMNJSheet(ws: ExcelJS.Worksheet, data: NeedleMonitoringItem[], month?: string): void {
  ws.views = [{ showGridLines: true }];
  const sample = data[0];
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-011-MNJ", revision: sample?.revisionCode || "01", fairtradeStatus: sample?.fairtradeStatus });
  ws.mergeCells("A2:L2");
  ws.getCell("A2").value = "Monitoring Kondisi Jarum";
  ws.getCell("A2").font = { name: "Calibri", size: 14, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A3:L3");
  ws.getCell("A3").value = "(MNJ)";
  ws.getCell("A3").font = { name: "Calibri", size: 11, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  const { monthName, year } = parseMonthYearParts(month || sample?.checkMonth);

  ws.getCell("A4").value = `Bulan : ${monthName}`;
  ws.getCell("D4").value = `Tahun : ${year}`;
  ws.getCell("I4").value = `Penanggung Jawab : ${sample?.picResponsible || "-"}`;
  ws.getRow(4).font = { name: "Calibri", size: 10, bold: true };

  ws.mergeCells("A5:A6");
  ws.getCell("A5").value = "Tanggal Periksa";
  ws.mergeCells("B5:B6");
  ws.getCell("B5").value = "No Mesin Jahit";

  ws.mergeCells("C5:F5");
  ws.getCell("C5").value = "Pengecekan Awal";
  ws.getCell("C6").value = "Ada/ Tidak";
  ws.getCell("D6").value = "Baik/ Rusak/ Patah";
  ws.getCell("E6").value = "Hasil Analisa";
  ws.getCell("F6").value = "Tindakan Perbaikan";

  ws.mergeCells("G5:J5");
  ws.getCell("G5").value = "Pengecekan Akhir";
  ws.getCell("G6").value = "Ada/ Tidak";
  ws.getCell("H6").value = "Baik/ Rusak/ Patah";
  ws.getCell("I6").value = "Hasil Analisa";
  ws.getCell("J6").value = "Tindakan Perbaikan";

  ws.mergeCells("K5:K6");
  ws.getCell("K5").value = " Jarum di R. Packing";
  ws.mergeCells("L5:L6");
  ws.getCell("L5").value = "Nama / Paraf PIC";

  for (let r = 5; r <= 6; r++) {
    const row = ws.getRow(r);
    row.font = { name: "Calibri", size: 9, bold: true };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= 12; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
    }
  }

  let rowIdx = 7;
  for (const item of data) {
    const row = ws.getRow(rowIdx);
    row.getCell(1).value = item.checkDate;
    row.getCell(2).value = item.sewingMachineNo;
    row.getCell(3).value = item.initialIsPresent ? "Ada" : "Tidak";
    row.getCell(4).value = item.initialCondition;
    row.getCell(5).value = item.initialAnalysis || "-";
    row.getCell(6).value = item.initialAction || "-";
    row.getCell(7).value = item.finalIsPresent ? "Ada" : "Tidak";
    row.getCell(8).value = item.finalCondition;
    row.getCell(9).value = item.finalAnalysis || "-";
    row.getCell(10).value = item.finalAction || "-";
    row.getCell(11).value = item.needleStockInRoom;
    row.getCell(12).value = item.picName;

    row.font = { name: "Calibri", size: 9 };
    for (let c = 1; c <= 12; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { vertical: "middle" };
      if ([1, 2, 3, 4, 7, 8, 11, 12].includes(c)) {
        row.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
      }
    }
    rowIdx++;
  }

  rowIdx += 1;
  ws.getCell(`A${rowIdx}`).value = "Catatan: • Pengecekan dilakukan sebelum dan setelah proses penjahitan";
  ws.getCell(`A${rowIdx + 1}`).value = "• Pengecekan kondisi dilakukan secara visual dan pengecekan jumlah jarum yang ada di ruang packing";
  ws.getCell(`A${rowIdx + 2}`).value = "• Catat hasil analisa dan tindakan perbaikan jika jarum tidak ada, rusak atau patah.";
  for (let i = 0; i < 3; i++) {
    ws.getCell(`A${rowIdx + i}`).font = { name: "Calibri", size: 8, italic: true };
  }

  const widths = [12, 14, 10, 14, 18, 18, 10, 14, 18, 18, 14, 16];
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });
}

export function populateMNGSheet(ws: ExcelJS.Worksheet, data: ScissorMonitoringItem[], month?: string): void {
  ws.views = [{ showGridLines: true }];
  const sample = data[0];
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-039-MNG", revision: sample?.revisionCode || "00", fairtradeStatus: sample?.fairtradeStatus });
  ws.mergeCells("A1:J1");
  ws.getCell("A1").value = "Monitoring Kondisi Gunting";
  ws.getCell("A1").font = { name: "Calibri", size: 14, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A2:J2");
  ws.getCell("A2").value = "(MNG)";
  ws.getCell("A2").font = { name: "Calibri", size: 11, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A3").value = "Lokasi";
  ws.getCell("B3").value = `: ${sample?.location || "Ruang Packing"}`;
  ws.getCell("E3").value = `Bulan/Tahun :`;
  ws.getCell("F3").value = month || sample?.checkMonth || "-";
  ws.getCell("I3").value = `Penanggung Jawab : ${sample?.picResponsible || "-"}`;
  ws.getRow(3).font = { name: "Calibri", size: 10, bold: true };

  ws.mergeCells("A4:A5");
  ws.getCell("A4").value = "Tanggal Periksa";

  ws.mergeCells("B4:E4");
  ws.getCell("B4").value = "Pengecekan Awal";
  ws.getCell("B5").value = "Jumlah Gunting";
  ws.getCell("C5").value = "Baik/ Rusak/ Patah";
  ws.getCell("D5").value = "Hasil Analisa";
  ws.getCell("E5").value = "Tindakan Perbaikan";

  ws.mergeCells("F4:I4");
  ws.getCell("F4").value = "Pengecekan Akhir";
  ws.getCell("F5").value = "Jumlah Gunting";
  ws.getCell("G5").value = "Baik/ Rusak/ Patah";
  ws.getCell("H5").value = "Hasil Analisa";
  ws.getCell("I5").value = "Tindakan Perbaikan";

  ws.mergeCells("J4:J5");
  ws.getCell("J4").value = "Nama / Paraf PIC";

  for (let r = 4; r <= 5; r++) {
    const row = ws.getRow(r);
    row.font = { name: "Calibri", size: 9, bold: true };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= 10; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
    }
  }

  let rowIdx = 6;
  for (const item of data) {
    const row = ws.getRow(rowIdx);
    row.getCell(1).value = item.checkDate;
    row.getCell(2).value = item.initialCount;
    row.getCell(3).value = item.initialCondition;
    row.getCell(4).value = item.initialAnalysis || "-";
    row.getCell(5).value = item.initialAction || "-";
    row.getCell(6).value = item.finalCount;
    row.getCell(7).value = item.finalCondition;
    row.getCell(8).value = item.finalAnalysis || "-";
    row.getCell(9).value = item.finalAction || "-";
    row.getCell(10).value = item.picName;

    row.font = { name: "Calibri", size: 9 };
    for (let c = 1; c <= 10; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { vertical: "middle" };
      if ([1, 2, 3, 6, 7, 10].includes(c)) {
        row.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
      }
    }
    rowIdx++;
  }

  rowIdx += 1;
  ws.getCell(`A${rowIdx}`).value = "Catatan: • Pengecekan dilakukan setiap hari pagi (awal) dan sore hari (akhir)";
  ws.getCell(`A${rowIdx + 1}`).value = "• Pengecekan kondisi dilakukan secara visual dan pengecekan jumlah gunting yang ada di area kerja/lokasi";
  ws.getCell(`A${rowIdx + 2}`).value = "• Catat hasil analisa dan tindakan perbaikan jika gunting tidak ada, rusak atau patah.";
  for (let i = 0; i < 3; i++) {
    ws.getCell(`A${rowIdx + i}`).font = { name: "Calibri", size: 8, italic: true };
  }

  const widths = [14, 12, 14, 18, 18, 12, 14, 18, 18, 16];
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });
}

export function populateMNPSheet(ws: ExcelJS.Worksheet, data: FilterMeshMonitoringItem[], month?: string): void {
  ws.views = [{ showGridLines: true }];
  const sample = data[0];
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-045-MNP", revision: sample?.revisionCode || "00", fairtradeStatus: sample?.fairtradeStatus });
  ws.mergeCells("A1:N1");
  ws.getCell("A1").value = "Monitoring Proses Penyaringan";
  ws.getCell("A1").font = { name: "Calibri", size: 14, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A2:N2");
  ws.getCell("A2").value = "(MNP)";
  ws.getCell("A2").font = { name: "Calibri", size: 11, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  const { monthName, year } = parseMonthYearParts(month || sample?.checkMonth);

  ws.getCell("A3").value = `Bulan : ${monthName}`;
  ws.getCell("D3").value = `Tahun : ${year}`;
  ws.getCell("G3").value = `Lokasi : ${sample?.location || "Ruang Gula Cair"}`;
  ws.getCell("L3").value = `PIC: ${sample?.picResponsible || "-"}`;
  ws.getRow(3).font = { name: "Calibri", size: 10, bold: true };

  ws.mergeCells("A4:A5");
  ws.getCell("A4").value = "Hari/Tanggal";
  ws.mergeCells("B4:D4");
  ws.getCell("B4").value = "Produk";
  ws.getCell("B5").value = "Produk";
  ws.getCell("C5").value = "Kode Produk";
  ws.getCell("D5").value = "Mesh";

  ws.mergeCells("E4:G4");
  ws.getCell("E4").value = "Pengecekan Awal";
  ws.getCell("E5").value = "Kondisi";
  ws.getCell("F5").value = "Temuan";
  ws.getCell("G5").value = "Tindakan Perbaikan";

  ws.mergeCells("H4:H5");
  ws.getCell("H4").value = "Nama/Paraf PIC";
  ws.mergeCells("I4:I5");
  ws.getCell("I4").value = "Paraf QC";

  ws.mergeCells("J4:L4");
  ws.getCell("J4").value = "Pengecekan Akhir";
  ws.getCell("J5").value = "Kondisi";
  ws.getCell("K5").value = "Temuan";
  ws.getCell("L5").value = "Tindakan Perbaikan";

  ws.mergeCells("M4:M5");
  ws.getCell("M4").value = "Nama/Paraf PIC";
  ws.mergeCells("N4:N5");
  ws.getCell("N4").value = "Paraf QC";

  for (let r = 4; r <= 5; r++) {
    const row = ws.getRow(r);
    row.font = { name: "Calibri", size: 9, bold: true };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= 14; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
    }
  }

  let rowIdx = 6;
  for (const item of data) {
    const row = ws.getRow(rowIdx);
    row.getCell(1).value = item.checkDate;
    row.getCell(2).value = item.productName;
    row.getCell(3).value = item.productCode || "-";
    row.getCell(4).value = item.meshSize;
    row.getCell(5).value = item.initialCondition;
    row.getCell(6).value = item.initialFindings || "-";
    row.getCell(7).value = item.initialAction || "-";
    row.getCell(8).value = item.initialPicName;
    row.getCell(9).value = item.initialQcName || "QC";
    row.getCell(10).value = item.finalCondition;
    row.getCell(11).value = item.finalFindings || "-";
    row.getCell(12).value = item.finalAction || "-";
    row.getCell(13).value = item.finalPicName;
    row.getCell(14).value = item.finalQcName || "QC";

    row.font = { name: "Calibri", size: 9 };
    for (let c = 1; c <= 14; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { vertical: "middle" };
      if ([1, 4, 5, 8, 9, 10, 13, 14].includes(c)) {
        row.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
      }
    }
    rowIdx++;
  }

  rowIdx += 1;
  ws.getCell(`A${rowIdx}`).value = "Catatan: • Pengecekan dilakukan setiap awal dan akhir proses penyaringan dan setiap pergantian kode bahan";
  ws.getCell(`A${rowIdx + 1}`).value = "• Catat kondisi alat dan mesh penyaringan sesuai dengan keadaan sebenarnya";
  ws.getCell(`A${rowIdx + 2}`).value = "• Tulis tindakan yang dilakukan jika terdapat temuan dan kondisi yang tidak sesuai";
  for (let i = 0; i < 3; i++) {
    ws.getCell(`A${rowIdx + i}`).font = { name: "Calibri", size: 8, italic: true };
  }

  const widths = [14, 18, 14, 10, 12, 16, 18, 14, 12, 12, 16, 18, 14, 12];
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });
}

export function populateMNBSheet(ws: ExcelJS.Worksheet, data: MeshBoltMonitoringItem[], month?: string): void {
  ws.views = [{ showGridLines: true }];
  const sample = data[0];
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-044-MNB", revision: sample?.revisionCode || "00", fairtradeStatus: sample?.fairtradeStatus });
  ws.mergeCells("A3:K3");
  ws.getCell("A3").value = "Monitoring Kondisi Mur Baut & Ring Pada Tangki Gula Cair";
  ws.getCell("A3").font = { name: "Calibri", size: 14, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A4:K4");
  ws.getCell("A4").value = "(MNB)";
  ws.getCell("A4").font = { name: "Calibri", size: 11, bold: true };
  ws.getCell("A4").alignment = { horizontal: "center", vertical: "middle" };

  const { monthName, year } = parseMonthYearParts(month || sample?.checkMonth);

  ws.getCell("A5").value = `Bulan : ${monthName}`;
  ws.getCell("D5").value = `Tahun : ${year}`;
  ws.getCell("F5").value = `Lokasi : ${sample?.room || "Tangki Gula Cair"}`;
  ws.getCell("I5").value = `PIC: ${sample?.picResponsible || "-"}`;
  ws.getRow(5).font = { name: "Calibri", size: 10, bold: true };

  ws.mergeCells("A6:A7");
  ws.getCell("A6").value = "Tanggal Periksa";

  ws.mergeCells("B6:E6");
  ws.getCell("B6").value = "Pengecekan Awal";
  ws.getCell("B7").value = "Jumlah";
  ws.getCell("C7").value = "Baik/Jumlah lengkap";
  ws.getCell("D7").value = "Hasil Analisa";
  ws.getCell("E7").value = "Tindakan Perbaikan";

  ws.mergeCells("F6:I6");
  ws.getCell("F6").value = "Pengecekan Akhir";
  ws.getCell("F7").value = "Jumlah";
  ws.getCell("G7").value = "Baik/Jumlah lengkap";
  ws.getCell("H7").value = "Hasil Analisa";
  ws.getCell("I7").value = "Tindakan Perbaikan";

  ws.mergeCells("J6:J7");
  ws.getCell("J6").value = "Nama / Paraf PIC";
  ws.mergeCells("K6:K7");
  ws.getCell("K6").value = "Paraf QC";

  for (let r = 6; r <= 7; r++) {
    const row = ws.getRow(r);
    row.font = { name: "Calibri", size: 9, bold: true };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= 11; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
    }
  }

  let rowIdx = 8;
  for (const item of data) {
    const row = ws.getRow(rowIdx);
    row.getCell(1).value = item.checkDate;
    row.getCell(2).value = item.initialBoltCount;
    row.getCell(3).value = item.initialIsComplete ? "Lengkap" : "Kurang";
    row.getCell(4).value = item.initialFindings || "-";
    row.getCell(5).value = item.initialAction || "-";
    row.getCell(6).value = item.finalBoltCount;
    row.getCell(7).value = item.finalIsComplete ? "Lengkap" : "Kurang";
    row.getCell(8).value = item.finalFindings || "-";
    row.getCell(9).value = item.finalAction || "-";
    row.getCell(10).value = item.finalPicName || item.initialPicName;
    row.getCell(11).value = item.finalQcName || item.initialQcName || "QC";

    row.font = { name: "Calibri", size: 9 };
    for (let c = 1; c <= 11; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { vertical: "middle" };
      if ([1, 2, 3, 6, 7, 10, 11].includes(c)) {
        row.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
      }
    }
    rowIdx++;
  }

  rowIdx += 1;
  ws.getCell(`A${rowIdx}`).value = "Catatan: • Pengecekan dilakukan sebelum dan setelah proses memasak gula cair";
  ws.getCell(`A${rowIdx + 1}`).value = "• Pengecekan kondisi dilakukan secara visual dan pengecekan jumlah mur baut & ring yang ada di ruang gula cair";
  ws.getCell(`A${rowIdx + 2}`).value = "• Catat hasil analisa dan laporkan ke QC jika mur baut & ring tidak ada, rusak atau patah.";
  ws.getCell(`A${rowIdx + 3}`).value = `Keterangan lokasi baut : ${sample?.boltLocationNotes || "-"}`;
  for (let i = 0; i < 4; i++) {
    ws.getCell(`A${rowIdx + i}`).font = { name: "Calibri", size: 8, italic: true };
  }

  const widths = [14, 10, 16, 18, 18, 10, 16, 18, 18, 16, 12];
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });
}

export function populateMNMSheet(ws: ExcelJS.Worksheet, data: MeshBoltMonitoringItem[], stage: "mentah" | "matang", month?: string): void {
  ws.views = [{ showGridLines: true }];
  const sample = data[0];
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-049-MNM", revision: sample?.revisionCode || "01", fairtradeStatus: sample?.fairtradeStatus });
  ws.mergeCells("A3:N3");
  ws.getCell("A3").value = "Monitoring Kondisi Mur & Baut Pada Mesh Ayakan";
  ws.getCell("A3").font = { name: "Calibri", size: 14, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A4:N4");
  ws.getCell("A4").value = "(MNM)";
  ws.getCell("A4").font = { name: "Calibri", size: 11, bold: true };
  ws.getCell("A4").alignment = { horizontal: "center", vertical: "middle" };

  const { monthName, year } = parseMonthYearParts(month || sample?.checkMonth);

  const locLabel = stage === "matang" ? "Mesh ayakan matang" : "Mesh Ayakan Mentah";

  ws.getCell("A5").value = `Bulan : ${monthName}`;
  ws.getCell("D5").value = `Tahun : ${year}`;
  ws.getCell("G5").value = `Lokasi : ${sample?.room || locLabel}`;
  ws.getCell("L5").value = `PIC: ${sample?.picResponsible || "-"}`;
  ws.getRow(5).font = { name: "Calibri", size: 10, bold: true };

  ws.mergeCells("A6:A7");
  ws.getCell("A6").value = "Tanggal Periksa";
  ws.mergeCells("B6:B7");
  ws.getCell("B6").value = "Mesh";

  ws.mergeCells("C6:F6");
  ws.getCell("C6").value = "Pengecekan Awal";
  ws.getCell("C7").value = "Jumlah";
  ws.getCell("D7").value = "Baik/Jumlah lengkap";
  ws.getCell("E7").value = "Hasil Analisa";
  ws.getCell("F7").value = "Tindakan Perbaikan";

  ws.mergeCells("G6:G7");
  ws.getCell("G6").value = "Nama / Paraf PIC";
  ws.mergeCells("H6:H7");
  ws.getCell("H6").value = "Paraf QC";

  ws.mergeCells("I6:L6");
  ws.getCell("I6").value = "Pengecekan Akhir";
  ws.getCell("I7").value = "Jumlah";
  ws.getCell("J7").value = "Baik/Jumlah lengkap";
  ws.getCell("K7").value = "Hasil Analisa";
  ws.getCell("L7").value = "Tindakan Perbaikan";

  ws.mergeCells("M6:M7");
  ws.getCell("M6").value = "Nama / Paraf PIC";
  ws.mergeCells("N6:N7");
  ws.getCell("N6").value = "Paraf QC";

  for (let r = 6; r <= 7; r++) {
    const row = ws.getRow(r);
    row.font = { name: "Calibri", size: 9, bold: true };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= 14; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
    }
  }

  let rowIdx = 8;
  for (const item of data) {
    const row = ws.getRow(rowIdx);
    row.getCell(1).value = item.checkDate;
    row.getCell(2).value = item.meshSize || "Mesh 18";
    row.getCell(3).value = item.initialBoltCount;
    row.getCell(4).value = item.initialIsComplete ? "Lengkap" : "Kurang";
    row.getCell(5).value = item.initialFindings || "-";
    row.getCell(6).value = item.initialAction || "-";
    row.getCell(7).value = item.initialPicName;
    row.getCell(8).value = item.initialQcName || "QC";
    row.getCell(9).value = item.finalBoltCount;
    row.getCell(10).value = item.finalIsComplete ? "Lengkap" : "Kurang";
    row.getCell(11).value = item.finalFindings || "-";
    row.getCell(12).value = item.finalAction || "-";
    row.getCell(13).value = item.finalPicName;
    row.getCell(14).value = item.finalQcName || "QC";

    row.font = { name: "Calibri", size: 9 };
    for (let c = 1; c <= 14; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { vertical: "middle" };
      if ([1, 2, 3, 4, 7, 8, 9, 10, 13, 14].includes(c)) {
        row.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
      }
    }
    rowIdx++;
  }

  rowIdx += 1;
  ws.getCell(`A${rowIdx}`).value = "Catatan: • Pengecekan dilakukan sebelum dan setelah proses pengayakan gula semut";
  ws.getCell(`A${rowIdx + 1}`).value = "• Pengecekan kondisi dilakukan secara visual dan pengecekan jumlah mur baut & ring pada mesh ayakan";
  ws.getCell(`A${rowIdx + 2}`).value = "• Catat hasil analisa dan laporkan ke QC jika mur & baut tidak ada, rusak atau patah.";
  ws.getCell(`A${rowIdx + 3}`).value = `Keterangan lokasi baut : ${sample?.boltLocationNotes || "-"}`;
  for (let i = 0; i < 4; i++) {
    ws.getCell(`A${rowIdx + i}`).font = { name: "Calibri", size: 8, italic: true };
  }

  const widths = [14, 10, 10, 16, 18, 18, 14, 12, 10, 16, 18, 18, 14, 12];
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });
}

export function populateMMVSheet(ws: ExcelJS.Worksheet, data: FilterMeshMonitoringItem[], month?: string): void {
  ws.views = [{ showGridLines: true }];
  const sample = data[0];
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-045-MMV", revision: sample?.revisionCode || "00", fairtradeStatus: sample?.fairtradeStatus });
  ws.mergeCells("A1:N1");
  ws.getCell("A1").value = "Monitoring Kondisi Mesh VCO";
  ws.getCell("A1").font = { name: "Calibri", size: 14, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A2:N2");
  ws.getCell("A2").value = "(MMV)";
  ws.getCell("A2").font = { name: "Calibri", size: 11, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  const { monthName, year } = parseMonthYearParts(month || sample?.checkMonth);

  ws.getCell("A3").value = `Bulan : ${monthName}`;
  ws.getCell("D3").value = `Tahun : ${year}`;
  ws.getCell("G3").value = `Lokasi : ${sample?.location || "Ruang VCO"}`;
  ws.getCell("L3").value = `PIC: ${sample?.picResponsible || "-"}`;
  ws.getRow(3).font = { name: "Calibri", size: 10, bold: true };

  ws.mergeCells("A4:A5");
  ws.getCell("A4").value = "Hari/Tanggal";
  ws.mergeCells("B4:B5");
  ws.getCell("B4").value = "Produk";
  ws.mergeCells("C4:C5");
  ws.getCell("C4").value = "Kode Produk";
  ws.mergeCells("D4:D5");
  ws.getCell("D4").value = "Mesh";

  ws.mergeCells("E4:G4");
  ws.getCell("E4").value = "Pengecekan Awal";
  ws.getCell("E5").value = "Kondisi";
  ws.getCell("F5").value = "Temuan";
  ws.getCell("G5").value = "Tindakan Perbaikan";

  ws.mergeCells("H4:H5");
  ws.getCell("H4").value = "Nama/Paraf PIC";
  ws.mergeCells("I4:I5");
  ws.getCell("I4").value = "Paraf QC";

  ws.mergeCells("J4:L4");
  ws.getCell("J4").value = "Pengecekan Akhir";
  ws.getCell("J5").value = "Kondisi";
  ws.getCell("K5").value = "Temuan";
  ws.getCell("L5").value = "Tindakan Perbaikan";

  ws.mergeCells("M4:M5");
  ws.getCell("M4").value = "Nama/Paraf PIC";
  ws.mergeCells("N4:N5");
  ws.getCell("N4").value = "Paraf QC";

  for (let r = 4; r <= 5; r++) {
    const row = ws.getRow(r);
    row.font = { name: "Calibri", size: 9, bold: true };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= 14; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
    }
  }

  let rowIdx = 6;
  for (const item of data) {
    const row = ws.getRow(rowIdx);
    row.getCell(1).value = item.checkDate;
    row.getCell(2).value = item.productName;
    row.getCell(3).value = item.productCode || "-";
    row.getCell(4).value = item.meshSize;
    row.getCell(5).value = item.initialCondition;
    row.getCell(6).value = item.initialFindings || "-";
    row.getCell(7).value = item.initialAction || "-";
    row.getCell(8).value = item.initialPicName;
    row.getCell(9).value = item.initialQcName || "QC";
    row.getCell(10).value = item.finalCondition;
    row.getCell(11).value = item.finalFindings || "-";
    row.getCell(12).value = item.finalAction || "-";
    row.getCell(13).value = item.finalPicName;
    row.getCell(14).value = item.finalQcName || "QC";

    row.font = { name: "Calibri", size: 9 };
    for (let c = 1; c <= 14; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { vertical: "middle" };
      if ([1, 4, 5, 8, 9, 10, 13, 14].includes(c)) {
        row.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
      }
    }
    rowIdx++;
  }

  rowIdx += 1;
  ws.getCell(`A${rowIdx}`).value = "Catatan: • Pengecekan dilakukan setiap awal dan akhir proses penyaringan dan setiap pergantian kode bahan";
  ws.getCell(`A${rowIdx + 1}`).value = "• Catat kondisi alat dan mesh penyaringan sesuai dengan keadaan sebenarnya";
  ws.getCell(`A${rowIdx + 2}`).value = "• Tulis tindakan yang dilakukan jika terdapat temuan dan kondisi yang tidak sesuai";
  for (let i = 0; i < 3; i++) {
    ws.getCell(`A${rowIdx + i}`).font = { name: "Calibri", size: 8, italic: true };
  }

  const widths = [14, 18, 14, 10, 12, 16, 18, 14, 12, 12, 16, 18, 14, 12];
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });
}

export function populateMBBSheet(ws: ExcelJS.Worksheet, data: MeshBoltMonitoringItem[], month?: string): void {
  ws.views = [{ showGridLines: true }];
  const sample = data[0];
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-054-MBB", revision: sample?.revisionCode || "00", fairtradeStatus: sample?.fairtradeStatus });
  ws.mergeCells("A3:M3");
  ws.getCell("A3").value = "Monitoring Kondisi Mur & Baut Pada Mesin Brontol";
  ws.getCell("A3").font = { name: "Calibri", size: 14, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A4:M4");
  ws.getCell("A4").value = "(MBB)";
  ws.getCell("A4").font = { name: "Calibri", size: 11, bold: true };
  ws.getCell("A4").alignment = { horizontal: "center", vertical: "middle" };

  const { monthName, year } = parseMonthYearParts(month || sample?.checkMonth);

  ws.getCell("A5").value = `Bulan : ${monthName}`;
  ws.getCell("C5").value = `Tahun : ${year}`;
  ws.getCell("F5").value = `Lokasi : ${sample?.room || "Mesin Brontol"}`;
  ws.getCell("K5").value = `PIC: ${sample?.picResponsible || "-"}`;
  ws.getRow(5).font = { name: "Calibri", size: 10, bold: true };

  ws.mergeCells("A6:A7");
  ws.getCell("A6").value = "Tanggal Periksa";

  ws.mergeCells("B6:E6");
  ws.getCell("B6").value = "Pengecekan Awal";
  ws.getCell("B7").value = "Jumlah";
  ws.getCell("C7").value = "Baik/Jumlah lengkap";
  ws.getCell("D7").value = "Hasil Analisa";
  ws.getCell("E7").value = "Tindakan Perbaikan";

  ws.mergeCells("F6:F7");
  ws.getCell("F6").value = "Nama / Paraf PIC";
  ws.mergeCells("G6:G7");
  ws.getCell("G6").value = "Paraf QC";

  ws.mergeCells("H6:K6");
  ws.getCell("H6").value = "Pengecekan Akhir";
  ws.getCell("H7").value = "Jumlah";
  ws.getCell("I7").value = "Baik/Jumlah lengkap";
  ws.getCell("J7").value = "Hasil Analisa";
  ws.getCell("K7").value = "Tindakan Perbaikan";

  ws.mergeCells("L6:L7");
  ws.getCell("L6").value = "Nama / Paraf PIC";
  ws.mergeCells("M6:M7");
  ws.getCell("M6").value = "Paraf QC";

  for (let r = 6; r <= 7; r++) {
    const row = ws.getRow(r);
    row.font = { name: "Calibri", size: 9, bold: true };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= 13; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
    }
  }

  let rowIdx = 8;
  for (const item of data) {
    const row = ws.getRow(rowIdx);
    row.getCell(1).value = item.checkDate;
    row.getCell(2).value = item.initialBoltCount;
    row.getCell(3).value = item.initialIsComplete ? "Lengkap" : "Kurang";
    row.getCell(4).value = item.initialFindings || "-";
    row.getCell(5).value = item.initialAction || "-";
    row.getCell(6).value = item.initialPicName;
    row.getCell(7).value = item.initialQcName || "QC";
    row.getCell(8).value = item.finalBoltCount;
    row.getCell(9).value = item.finalIsComplete ? "Lengkap" : "Kurang";
    row.getCell(10).value = item.finalFindings || "-";
    row.getCell(11).value = item.finalAction || "-";
    row.getCell(12).value = item.finalPicName;
    row.getCell(13).value = item.finalQcName || "QC";

    row.font = { name: "Calibri", size: 9 };
    for (let c = 1; c <= 13; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { vertical: "middle" };
      if ([1, 2, 3, 6, 7, 8, 9, 12, 13].includes(c)) {
        row.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
      }
    }
    rowIdx++;
  }

  rowIdx += 1;
  ws.getCell(`A${rowIdx}`).value = "Catatan: • Pengecekan dilakukan sebelum dan setelah proses produksi";
  ws.getCell(`A${rowIdx + 1}`).value = "• Pengecekan kondisi dilakukan secara visual dan pengecekan jumlah mur baut & ring pada mesin brontol";
  ws.getCell(`A${rowIdx + 2}`).value = "• Catat hasil analisa dan laporkan ke QC jika mur & baut tidak ada, rusak atau patah.";
  for (let i = 0; i < 3; i++) {
    ws.getCell(`A${rowIdx + i}`).font = { name: "Calibri", size: 8, italic: true };
  }

  const widths = [16, 10, 16, 18, 18, 14, 12, 10, 16, 18, 18, 14, 12];
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });
}

export function populateMPBSheet(ws: ExcelJS.Worksheet, data: BrontolBladeMonitoringItem[], month?: string): void {
  ws.views = [{ showGridLines: true }];
  const sample = data[0];
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-055-MPB", revision: sample?.revisionCode || "00", fairtradeStatus: sample?.fairtradeStatus });
  ws.mergeCells("A3:M3");
  ws.getCell("A3").value = "Monitoring Bilah Pisau Mesin Brontol";
  ws.getCell("A3").font = { name: "Calibri", size: 14, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A4:M4");
  ws.getCell("A4").value = "(MPB)";
  ws.getCell("A4").font = { name: "Calibri", size: 11, bold: true };
  ws.getCell("A4").alignment = { horizontal: "center", vertical: "middle" };

  const { monthName, year } = parseMonthYearParts(month || sample?.checkMonth);

  ws.getCell("A5").value = `Bulan : ${monthName}`;
  ws.getCell("C5").value = `Tahun: ${year}`;
  ws.getCell("F5").value = `Lokasi : ${sample?.location || "Ruang ayak matang"}`;
  ws.getCell("K5").value = `PIC: ${sample?.picResponsible || "-"}`;
  ws.getRow(5).font = { name: "Calibri", size: 10, bold: true };

  ws.mergeCells("A6:A7");
  ws.getCell("A6").value = "Hari/Tanggal";
  ws.mergeCells("B6:B7");
  ws.getCell("B6").value = "Produk";
  ws.mergeCells("C6:C7");
  ws.getCell("C6").value = "Kode Produk";

  ws.mergeCells("D6:F6");
  ws.getCell("D6").value = "Pengecekan Awal";
  ws.getCell("D7").value = "Kondisi";
  ws.getCell("E7").value = "Temuan";
  ws.getCell("F7").value = "Tindakan Perbaikan";

  ws.mergeCells("G6:G7");
  ws.getCell("G6").value = "Nama/Paraf PIC";
  ws.mergeCells("H6:H7");
  ws.getCell("H6").value = "Paraf QC";

  ws.mergeCells("I6:K6");
  ws.getCell("I6").value = "Pengecekan Akhir";
  ws.getCell("I7").value = "Kondisi";
  ws.getCell("J7").value = "Temuan";
  ws.getCell("K7").value = "Tindakan Perbaikan";

  ws.mergeCells("L6:L7");
  ws.getCell("L6").value = "Nama/Paraf PIC";
  ws.mergeCells("M6:M7");
  ws.getCell("M6").value = "Paraf QC";

  for (let r = 6; r <= 7; r++) {
    const row = ws.getRow(r);
    row.font = { name: "Calibri", size: 9, bold: true };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= 13; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
    }
  }

  let rowIdx = 8;
  for (const item of data) {
    const row = ws.getRow(rowIdx);
    row.getCell(1).value = item.checkDate;
    row.getCell(2).value = item.productName;
    row.getCell(3).value = item.productCode || "-";
    row.getCell(4).value = item.initialCondition;
    row.getCell(5).value = item.initialFindings || "-";
    row.getCell(6).value = item.initialAction || "-";
    row.getCell(7).value = item.initialPicName;
    row.getCell(8).value = item.initialQcName || "QC";
    row.getCell(9).value = item.finalCondition;
    row.getCell(10).value = item.finalFindings || "-";
    row.getCell(11).value = item.finalAction || "-";
    row.getCell(12).value = item.finalPicName;
    row.getCell(13).value = item.finalQcName || "QC";

    row.font = { name: "Calibri", size: 9 };
    for (let c = 1; c <= 13; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { vertical: "middle" };
      if ([1, 4, 7, 8, 9, 12, 13].includes(c)) {
        row.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
      }
    }
    rowIdx++;
  }

  rowIdx += 1;
  ws.getCell(`A${rowIdx}`).value = "Catatan: • Pengecekan dilakukan setiap awal dan akhir proses dan setiap pergantian kode bahan";
  ws.getCell(`A${rowIdx + 1}`).value = "• Catat kondisi bilah pisau mesin brontol sesuai dengan keadaan sebenarnya";
  ws.getCell(`A${rowIdx + 2}`).value = "• Tulis tindakan yang dilakukan jika terdapat temuan dan kondisi yang tidak sesuai";
  for (let i = 0; i < 3; i++) {
    ws.getCell(`A${rowIdx + i}`).font = { name: "Calibri", size: 8, italic: true };
  }

  const widths = [14, 18, 14, 12, 16, 18, 14, 12, 12, 16, 18, 14, 12];
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });
}

// ─── Export Functions ────────────────────────────────────────────────────────

export async function exportMNMExcel(
  data: MeshBoltMonitoringItem[],
  stage: "mentah" | "matang" | "all" = "all",
  filterMonth?: string
): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  if (stage === "mentah" || stage === "all") {
    const wsMentah = workbook.addWorksheet("MNM mentah", {
      pageSetup: { paperSize: 9, orientation: "landscape" },
    });
    const mentahData = data.filter((d) => d.stageCategory === "mentah" || d.room === "Ayak Mentah" || !d.stageCategory);
    populateMNMSheet(wsMentah, mentahData, "mentah", filterMonth);
  }

  if (stage === "matang" || stage === "all") {
    const wsMatang = workbook.addWorksheet("MNM matang", {
      pageSetup: { paperSize: 9, orientation: "landscape" },
    });
    const matangData = data.filter((d) => d.stageCategory === "matang" || d.room === "Ayak Matang");
    populateMNMSheet(wsMatang, matangData, "matang", filterMonth);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-049-MNM-${stage}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function exportMNBExcel(data: MeshBoltMonitoringItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("MNB", {
    pageSetup: { paperSize: 9, orientation: "landscape" },
  });
  populateMNBSheet(ws, data, filterMonth);

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-044-MNB-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function exportMBBExcel(data: MeshBoltMonitoringItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("MBB Brontol", {
    pageSetup: { paperSize: 9, orientation: "landscape" },
  });
  populateMBBSheet(ws, data, filterMonth);

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-054-MBB-Brontol-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function exportMPBExcel(data: BrontolBladeMonitoringItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("MPB Brontol", {
    pageSetup: { paperSize: 9, orientation: "landscape" },
  });
  populateMPBSheet(ws, data, filterMonth);

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-055-MPB-Brontol-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function exportMNPExcel(data: FilterMeshMonitoringItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("MNP", {
    pageSetup: { paperSize: 9, orientation: "landscape" },
  });
  populateMNPSheet(ws, data, filterMonth);

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-045-MNP-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function exportMMVExcel(data: FilterMeshMonitoringItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("MMV", {
    pageSetup: { paperSize: 9, orientation: "landscape" },
  });
  populateMMVSheet(ws, data, filterMonth);

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-045-MMV-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function exportMasterQC011Excel(datasets: {
  mnj?: NeedleMonitoringItem[];
  mng?: ScissorMonitoringItem[];
  mnp?: FilterMeshMonitoringItem[];
  mnb?: MeshBoltMonitoringItem[];
  mnmMentah?: MeshBoltMonitoringItem[];
  mnmMatang?: MeshBoltMonitoringItem[];
  mmv?: FilterMeshMonitoringItem[];
  mbb?: MeshBoltMonitoringItem[];
  mpb?: BrontolBladeMonitoringItem[];
  filterMonth?: string;
} = {}): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  // 1. MNJ
  const wsMNJ = workbook.addWorksheet("MNJ", { pageSetup: { paperSize: 9, orientation: "landscape" } });
  populateMNJSheet(wsMNJ, datasets.mnj || [], datasets.filterMonth);

  // 2. MNG
  const wsMNG = workbook.addWorksheet("MNG", { pageSetup: { paperSize: 9, orientation: "landscape" } });
  populateMNGSheet(wsMNG, datasets.mng || [], datasets.filterMonth);

  // 3. MNP
  const wsMNP = workbook.addWorksheet("MNP", { pageSetup: { paperSize: 9, orientation: "landscape" } });
  populateMNPSheet(wsMNP, datasets.mnp || [], datasets.filterMonth);

  // 4. MNB
  const wsMNB = workbook.addWorksheet("MNB", { pageSetup: { paperSize: 9, orientation: "landscape" } });
  populateMNBSheet(wsMNB, datasets.mnb || [], datasets.filterMonth);

  // 5. MNM mentah
  const wsMNMMentah = workbook.addWorksheet("MNM mentah", { pageSetup: { paperSize: 9, orientation: "landscape" } });
  populateMNMSheet(wsMNMMentah, datasets.mnmMentah || [], "mentah", datasets.filterMonth);

  // 6. MNM matang
  const wsMNMMatang = workbook.addWorksheet("MNM matang", { pageSetup: { paperSize: 9, orientation: "landscape" } });
  populateMNMSheet(wsMNMMatang, datasets.mnmMatang || [], "matang", datasets.filterMonth);

  // 7. MMV
  const wsMMV = workbook.addWorksheet("MMV", { pageSetup: { paperSize: 9, orientation: "landscape" } });
  populateMMVSheet(wsMMV, datasets.mmv || [], datasets.filterMonth);

  // 8. MBB Brontol
  const wsMBB = workbook.addWorksheet("MBB Brontol", { pageSetup: { paperSize: 9, orientation: "landscape" } });
  populateMBBSheet(wsMBB, datasets.mbb || [], datasets.filterMonth);

  // 9. MPB Brontol
  const wsMPB = workbook.addWorksheet("MPB Brontol", { pageSetup: { paperSize: 9, orientation: "landscape" } });
  populateMPBSheet(wsMPB, datasets.mpb || [], datasets.filterMonth);

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-011-MASTER-SUITE-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function exportAllQC011MasterSuite(filterMonth?: string): Promise<void> {
  const month = filterMonth || new Date().toISOString().slice(0, 7);
  const [mnjRes, mngRes, mnpRes, mnbRes, mnmRes, mmvRes, mbbRes, mpbRes] = await Promise.all([
    qcApi.listNeedleLogs({ month }),
    qcApi.listScissorLogs({ month }),
    qcApi.listFilterMeshLogs({ month, formType: "MNP" }),
    qcApi.listMeshBoltLogs({ month, formType: "MNB" }),
    qcApi.listMeshBoltLogs({ month, formType: "MNM" }),
    qcApi.listFilterMeshLogs({ month, formType: "MMV" }),
    qcApi.listMeshBoltLogs({ month, formType: "MBB" }),
    qcApi.listBrontolBladeLogs({ month }),
  ]);

  const mnmAll = mnmRes.data || [];
  const mnmMentah = mnmAll.filter((d) => d.stageCategory === "mentah" || d.room === "Ayak Mentah");
  const mnmMatang = mnmAll.filter((d) => d.stageCategory === "matang" || d.room === "Ayak Matang");

  await exportMasterQC011Excel({
    mnj: (mnjRes.data || []).filter((d) => !month || d.checkMonth === month),
    mng: (mngRes.data || []).filter((d) => !month || d.checkMonth === month),
    mnp: mnpRes.data || [],
    mnb: mnbRes.data || [],
    mnmMentah,
    mnmMatang,
    mmv: mmvRes.data || [],
    mbb: mbbRes.data || [],
    mpb: mpbRes.data || [],
    filterMonth: month,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Export Form QC-012-MNO.05 (Monitoring Proses Oven)
// ─────────────────────────────────────────────────────────────────────────────

const LEGACY_MNO_PIC_PLACEHOLDER = "operator oven";
const LEGACY_MNO_QC_PLACEHOLDER = "staff qc";

/**
 * Resolves display PIC and QC verifier names for an MNO record, falling back
 * from legacy hardcoded placeholders ("Operator Oven" / "Staff QC") to the
 * actual creator (`createdBy`) and poster (`postedBy`) when available.
 */
export function resolveMnoPicAndQc(
  item: Pick<OvenMonitoringItem, "picName" | "qcVerifierName" | "createdBy" | "postedBy">
): { pic: string; qc: string; combined: string } {
  const rawPic = (item.picName || "").trim();
  const creator = (item.createdBy || "").trim();
  const poster = (item.postedBy || "").trim();
  const rawQc = (item.qcVerifierName || "").trim();

  const pic =
    rawPic && rawPic.toLowerCase() !== LEGACY_MNO_PIC_PLACEHOLDER
      ? rawPic
      : creator || poster || "-";

  const qc =
    rawQc && rawQc.toLowerCase() !== LEGACY_MNO_QC_PLACEHOLDER
      ? rawQc
      : poster;

  const combined = qc && qc.toLowerCase() !== pic.toLowerCase() ? `${pic} / ${qc}` : pic;
  return { pic, qc, combined };
}

export async function exportMNOExcel(data: OvenMonitoringItem[]): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("Monitoring Proses Oven", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-012-MNO", revision: "05", company });

  // Title & CCP badge
  ws.mergeCells("A2:M2");
  ws.getCell("A2").value = "Monitoring Proses Oven";
  ws.getCell("A2").font = { name: "Arial", size: 14, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A3:M3");
  ws.getCell("A3").value = "(MNO) • Form-QC-012-MNO. 05";
  ws.getCell("A3").font = { name: "Arial", size: 11, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("N2:N3");
  const ccpCell = ws.getCell("N2");
  ccpCell.value = "CCP";
  ccpCell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF000000" } };
  ccpCell.alignment = { horizontal: "center", vertical: "middle" };
  for (const addr of ["N2", "N3"]) {
    ws.getCell(addr).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFF0000" } };
    ws.getCell(addr).border = thinBorder;
  }
  ws.getRow(2).height = 20;
  ws.getRow(3).height = 18;

  const sample = data[0];
  ws.getCell("A5").value = `Bulan/Tahun : ${sample?.checkMonth || new Date().toISOString().slice(0, 7)}`;
  ws.getCell("G5").value = `No Oven : ${sample?.ovenNo || "Semua Oven"}`;

  for (let r = 5; r <= 5; r++) {
    ws.getRow(r).font = { name: "Arial", size: 10, bold: true };
  }

  // Headers (Row 6, 7, 8)
  ws.mergeCells("A6:A8");
  ws.getCell("A6").value = "HARI/ TANGGAL";
  ws.mergeCells("B6:B8");
  ws.getCell("B6").value = "KODE PRODUK";

  // AWAL
  ws.mergeCells("C6:E6");
  ws.getCell("C6").value = "AWAL";
  ws.mergeCells("C7:C8");
  ws.getCell("C7").value = "SUHU (°C)";
  ws.mergeCells("D7:D8");
  ws.getCell("D7").value = "Waktu (WIB)";
  ws.mergeCells("E7:E8");
  ws.getCell("E7").value = "Kadar Air (%)";

  // STABIL
  ws.mergeCells("F6:F8");
  ws.getCell("F6").value = "STABIL (100°C)\nWaktu (WIB)";

  // PROSES
  ws.mergeCells("G6:J6");
  ws.getCell("G6").value = "PROSES (±1 Jam Setelah Stabil)";
  ws.mergeCells("G7:G8");
  ws.getCell("G7").value = "SUHU (°C)";
  ws.mergeCells("H7:J7");
  ws.getCell("H7").value = "Kadar Air (%) Berkala";
  ws.getCell("H8").value = "Pengamatan 1";
  ws.getCell("I8").value = "Pengamatan 2";
  ws.getCell("J8").value = "Pengamatan 3";

  // AKHIR
  ws.mergeCells("K6:M6");
  ws.getCell("K6").value = "AKHIR (Siap Turun)";
  ws.mergeCells("K7:K8");
  ws.getCell("K7").value = "SUHU (°C)";
  ws.mergeCells("L7:L8");
  ws.getCell("L7").value = "Waktu Selesai";
  ws.mergeCells("M7:M8");
  ws.getCell("M7").value = "Kadar Air (%)";

  // PIC & QC
  ws.mergeCells("N6:N8");
  ws.getCell("N6").value = "PIC / QC";

  for (let r = 6; r <= 8; r++) {
    const row = ws.getRow(r);
    row.font = { name: "Arial", size: 8, bold: true };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= 14; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFEFEF" } };
    }
  }

  let rowIdx = 9;
  let maxPicQcLen = 18;
  for (const item of data) {
    const row = ws.getRow(rowIdx);
    const { combined: picQcLabel } = resolveMnoPicAndQc(item);
    maxPicQcLen = Math.max(maxPicQcLen, picQcLabel.length);

    row.getCell(1).value = item.checkDate;
    row.getCell(2).value = item.batchNo;
    row.getCell(3).value = item.initialTemperature;
    row.getCell(4).value = item.initialTime;
    row.getCell(5).value = `${item.initialMoisture}%`;
    row.getCell(6).value = item.stabilizedTime;
    row.getCell(7).value = item.processTemperature;
    row.getCell(8).value = item.processMoisture1 != null ? `${item.processMoisture1}%` : "-";
    row.getCell(9).value = item.processMoisture2 != null ? `${item.processMoisture2}%` : "-";
    row.getCell(10).value = item.processMoisture3 != null ? `${item.processMoisture3}%` : "-";
    row.getCell(11).value = item.finalTemperature;
    row.getCell(12).value = item.finalTime;
    row.getCell(13).value = `${item.finalMoisture}%`;
    row.getCell(14).value = picQcLabel;

    row.font = { name: "Arial", size: 9 };
    for (let c = 1; c <= 14; c++) {
      row.getCell(c).border = thinBorder;
    }
    row.getCell(14).alignment = { vertical: "middle", wrapText: true };
    rowIdx++;
  }

  // SOP Notes, Revisi 05 & Signature Boxes (Dibuat Oleh / Diverifikasi Oleh)
  const footerStart = rowIdx + 2;
  ws.getCell(`A${footerStart}`).value =
    "Keterangan : - Awal yaitu ketika bahan baku mulai dimasukkan dalam oven";
  ws.getCell(`A${footerStart + 1}`).value =
    "             - Stabil yaitu ketika suhu telah tercapai 100°C";
  ws.getCell(`A${footerStart + 2}`).value =
    "             - Proses yaitu ketika bahan baku telah berproses ± 1 jam setelah stabil";
  ws.getCell(`A${footerStart + 3}`).value =
    "             - Akhir yaitu ketika produk sudah siap untuk diturunkan (Target Kadar Air <= 1.5%)";

  for (let i = 0; i < 4; i++) {
    ws.getCell(`A${footerStart + i}`).font = { name: "Arial", size: 8, italic: true };
  }

  // Signature block: Dibuat Oleh (QC) [L..M] & Diverifikasi Oleh (QA) [N]
  ws.mergeCells(`L${footerStart}:M${footerStart}`);
  ws.getCell(`L${footerStart}`).value = "Dibuat Oleh";
  ws.getCell(`L${footerStart}`).font = { name: "Arial", size: 8 };
  ws.getCell(`L${footerStart}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell(`N${footerStart}`).value = "Diverifikasi Oleh";
  ws.getCell(`N${footerStart}`).font = { name: "Arial", size: 8 };
  ws.getCell(`N${footerStart}`).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(footerStart).height = 18;

  ws.mergeCells(`L${footerStart + 1}:M${footerStart + 3}`);
  ws.getCell(`L${footerStart + 1}`).value = "Tgl.";
  ws.getCell(`L${footerStart + 1}`).font = { name: "Arial", size: 8 };
  ws.getCell(`L${footerStart + 1}`).alignment = { horizontal: "left", vertical: "top" };

  ws.mergeCells(`N${footerStart + 1}:N${footerStart + 3}`);
  ws.getCell(`N${footerStart + 1}`).value = "Tgl.";
  ws.getCell(`N${footerStart + 1}`).font = { name: "Arial", size: 8 };
  ws.getCell(`N${footerStart + 1}`).alignment = { horizontal: "left", vertical: "top" };
  for (let r = footerStart + 1; r <= footerStart + 3; r++) {
    ws.getRow(r).height = 16;
  }

  ws.mergeCells(`L${footerStart + 4}:M${footerStart + 4}`);
  ws.getCell(`L${footerStart + 4}`).value = "QC";
  ws.getCell(`L${footerStart + 4}`).font = { name: "Arial", size: 8 };
  ws.getCell(`L${footerStart + 4}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell(`N${footerStart + 4}`).value = "QA";
  ws.getCell(`N${footerStart + 4}`).font = { name: "Arial", size: 8 };
  ws.getCell(`N${footerStart + 4}`).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(footerStart + 4).height = 18;

  applyRangeOuterBorder(ws, footerStart, 12, footerStart, 13);
  applyRangeOuterBorder(ws, footerStart + 1, 12, footerStart + 3, 13);
  applyRangeOuterBorder(ws, footerStart + 4, 12, footerStart + 4, 13);
  applyRangeOuterBorder(ws, footerStart, 14, footerStart, 14);
  applyRangeOuterBorder(ws, footerStart + 1, 14, footerStart + 3, 14);
  applyRangeOuterBorder(ws, footerStart + 4, 14, footerStart + 4, 14);

  // Revisi 05 centered at the bottom row aligned with QC | QA
  ws.mergeCells(`G${footerStart + 4}:I${footerStart + 4}`);
  ws.getCell(`G${footerStart + 4}`).value = "Revisi 05";
  ws.getCell(`G${footerStart + 4}`).font = { name: "Arial", size: 9 };
  ws.getCell(`G${footerStart + 4}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.getColumn(1).width = 14;
  ws.getColumn(2).width = 18;
  ws.getColumn(3).width = 10;
  ws.getColumn(4).width = 12;
  ws.getColumn(5).width = 12;
  ws.getColumn(6).width = 14;
  ws.getColumn(7).width = 10;
  ws.getColumn(8).width = 14;
  ws.getColumn(9).width = 14;
  ws.getColumn(10).width = 14;
  ws.getColumn(11).width = 10;
  ws.getColumn(12).width = 12;
  ws.getColumn(13).width = 14;
  ws.getColumn(14).width = Math.max(22, Math.min(36, maxPicQcLen + 4));

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-012-MNO-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function escapePrintHtml(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatMnoDateID(d?: string): string {
  if (!d || d.length < 10) return d || "-";
  const [yr, mo, day] = d.slice(0, 10).split("-");
  return `${day}/${mo}/${yr}`;
}

export async function printMNODocument(
  input: OvenMonitoringItem | OvenMonitoringItem[]
): Promise<void> {
  const win = window.open("", "_blank");
  if (!win) {
    return;
  }

  const comp = await getDocumentCompanyHeader().catch(() => null);
  const rows = Array.isArray(input) ? input : [input];
  const sample = rows[0];
  const isSingle = !Array.isArray(input) || rows.length === 1;
  const revCode = sample?.revisionCode || "05";

  const logoHtml = comp?.logoDataUrl
    ? `<img src="${comp.logoDataUrl}" alt="" style="max-height:46px;max-width:120px;object-fit:contain;flex-shrink:0;" />`
    : "";
  const compNameHtml = comp?.companyName
    ? `<div style="font-weight:700;font-size:10.5pt;">${escapePrintHtml(comp.companyName)}</div>`
    : "";
  const compCertHtml = (comp?.certificationCodes || comp?.certificationLine || "")
    .split(/\r?\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(escapePrintHtml)
    .join("<br/>");

  const ft = (sample?.fairtradeStatus || "").trim().toUpperCase();
  const ftHeader =
    ft === "FAIRTRADE"
      ? `FAIRTRADE / <span style="text-decoration:line-through;color:#666;">NON FAIRTRADE</span>`
      : ft === "NON FAIRTRADE"
        ? `<span style="text-decoration:line-through;color:#666;">FAIRTRADE</span> / NON FAIRTRADE`
        : `FAIRTRADE / NON FAIRTRADE`;

  const periodSrc = sample?.checkMonth || sample?.checkDate?.slice(0, 7) || "";
  const { monthName, year } = parseMonthYearParts(periodSrc);

  const allCerts = rows
    .map((r) => (r.certifications || "").toUpperCase())
    .join(",");
  const certCheckbox = (label: string) => {
    const checked = allCerts.includes(label);
    return `<span style="display:inline-flex;align-items:center;gap:3px;margin-left:10px;"><span style="display:inline-block;width:10px;height:10px;border:1px solid #000;text-align:center;line-height:9px;font-size:7.5pt;font-weight:bold;">${checked ? "&#10003;" : ""}</span>${escapePrintHtml(label)}</span>`;
  };

  const renderPairRow = (item?: OvenMonitoringItem) => {
    if (!item) {
      return `
        <tr>
          <td rowspan="2" style="height:28px;">&nbsp;</td>
          <td rowspan="2">&nbsp;</td>
          <td rowspan="2">&nbsp;</td>
          <td style="height:14px;">&nbsp;</td>
          <td rowspan="2">&nbsp;</td>
          <td rowspan="2">&nbsp;</td>
          <td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>
          <td rowspan="2">&nbsp;</td>
          <td>&nbsp;</td>
          <td rowspan="2">&nbsp;</td>
          <td rowspan="2">&nbsp;</td>
          <td rowspan="2">&nbsp;</td>
          <td rowspan="2">&nbsp;</td>
        </tr>
        <tr>
          <td style="height:14px;">&nbsp;</td>
          <td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>
          <td>&nbsp;</td>
        </tr>
      `;
    }
    const { pic, qc } = resolveMnoPicAndQc(item);
    const procMoist = [
      item.processMoisture1,
      item.processMoisture2,
      item.processMoisture3,
      item.processMoisture4,
    ].map((m) => (m !== undefined && m !== null ? `${m}%` : "-"));
    const prodLines = [item.productName, item.batchNo].filter(Boolean).map(escapePrintHtml);
    const statusBadge = item.isTargetMoistureReached
      ? `<span style="color:#065f46;font-weight:700;">${item.finalMoisture}%</span>`
      : `<span style="color:#991b1b;font-weight:700;">${item.finalMoisture}%</span>`;

    return `
      <tr>
        <td rowspan="2">${escapePrintHtml(formatMnoDateID(item.checkDate))}</td>
        <td rowspan="2" style="text-align:left;padding:3px 4px;font-size:7pt;line-height:1.25;">${prodLines.length ? prodLines.join("<br/>") : "-"}</td>
        <td rowspan="2">${item.initialTemperature}°C</td>
        <td style="font-size:7pt;">${escapePrintHtml(item.initialTime || "-")}</td>
        <td rowspan="2" style="font-weight:600;">${escapePrintHtml(item.stabilizedTime || "-")}</td>
        <td rowspan="2">${item.processTemperature}°C</td>
        <td colspan="4" style="font-size:6.6pt;color:#475569;">± 1 jam setelah stabil</td>
        <td rowspan="2">${item.finalTemperature}°C</td>
        <td style="font-size:7pt;">${escapePrintHtml(item.finalTime || "-")}</td>
        <td rowspan="2" style="text-align:left;padding:3px 4px;">${escapePrintHtml(item.issues || "-")}</td>
        <td rowspan="2" style="text-align:left;padding:3px 4px;">${escapePrintHtml(item.actionTaken || "-")}</td>
        <td rowspan="2" style="font-size:7pt;">${escapePrintHtml(pic)}</td>
        <td rowspan="2" style="font-size:7pt;">${escapePrintHtml(qc || "-")}</td>
      </tr>
      <tr>
        <td style="font-weight:600;font-size:7pt;">${item.initialMoisture}%</td>
        <td style="font-size:7pt;">${escapePrintHtml(procMoist[0])}</td>
        <td style="font-size:7pt;">${escapePrintHtml(procMoist[1])}</td>
        <td style="font-size:7pt;">${escapePrintHtml(procMoist[2])}</td>
        <td style="font-size:7pt;">${escapePrintHtml(procMoist[3])}</td>
        <td style="font-size:7.5pt;">${statusBadge}</td>
      </tr>
    `;
  };

  const minRows = isSingle ? Math.max(4, rows.length) : Math.max(10, rows.length);
  const bodyHtml = Array.from({ length: minRows }, (_, idx) => renderPairRow(rows[idx])).join("");

  const titleDocNo = isSingle && sample?.documentNo ? ` — ${sample.documentNo}` : "";

  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>QC-012-MNO - Monitoring Proses Oven${escapePrintHtml(titleDocNo)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 8pt; color: #000; margin: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px; }
    .hdr-left { display: flex; align-items: center; gap: 10px; line-height: 1.3; }
    .hdr-right { text-align: right; display: flex; align-items: flex-start; gap: 8px; }
    .doc-meta { line-height: 1.35; font-size: 8pt; font-weight: 700; }
    .ccp-box {
      border: 2px solid #991b1b;
      background-color: #dc2626 !important;
      color: #fff !important;
      font-weight: 800;
      font-size: 10pt;
      padding: 6px 10px;
      letter-spacing: 0.5px;
      line-height: 1;
      text-align: center;
      display: flex;
      align-items: center;
      justify-content: center;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .title-block { text-align: center; margin: 4px 0 6px; }
    .title-block h1 { font-size: 13pt; margin: 0; font-weight: 700; }
    .title-block .sub { font-size: 10pt; font-weight: 700; }
    .meta-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px; font-size: 8pt; }
    .meta-left { display: flex; flex-wrap: wrap; gap: 14px; font-weight: 700; }
    .meta-certs { font-size: 7.5pt; font-weight: 600; white-space: nowrap; }
    table.grid {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      border-top: 1px solid #000;
      border-left: 1px solid #000;
      table-layout: fixed;
    }
    table.grid th,
    table.grid td {
      border-right: 1px solid #000;
      border-bottom: 1px solid #000;
      padding: 3px 3px;
      text-align: center;
      vertical-align: middle;
      font-size: 7.2pt;
      word-wrap: break-word;
    }
    table.grid thead th { font-weight: 700; background-color: #f8fafc; font-size: 6.8pt; }
    .footer-row { display: flex; justify-content: space-between; align-items: flex-start; margin-top: 10px; gap: 16px; }
    .notes { font-size: 7.5pt; line-height: 1.5; font-style: italic; flex: 1; }
    .sign-boxes {
      display: flex;
      border-top: 1px solid #000;
      border-left: 1px solid #000;
      flex-shrink: 0;
    }
    .sign-col { width: 120px; text-align: center; border-right: 1px solid #000; }
    .sign-head { border-bottom: 1px solid #000; padding: 3px 4px; font-size: 7.5pt; font-weight: 700; }
    .sign-body { height: 48px; padding: 3px 5px; text-align: left; font-size: 7pt; border-bottom: 1px solid #000; }
    .sign-foot { border-bottom: 1px solid #000; padding: 3px 4px; font-size: 7.5pt; font-weight: 700; }
    .rev { text-align: center; margin-top: 8px; font-size: 7.5pt; font-style: italic; }
  </style>
</head>
<body>
  <div class="hdr">
    <div class="hdr-left">
      ${logoHtml}
      <div>
        ${compNameHtml}
        ${compCertHtml ? `<div style="font-size:7.5pt;color:#1f2937;">${compCertHtml}</div>` : ""}
      </div>
    </div>
    <div class="hdr-right">
      <div class="doc-meta">
        <div>QC-012-MNO</div>
        <div>${ftHeader}</div>
      </div>
      <div class="ccp-box">CCP</div>
    </div>
  </div>

  <div class="title-block">
    <h1>Monitoring Proses Oven</h1>
    <div class="sub">(MNO)</div>
  </div>

  <div class="meta-row">
    <div class="meta-left">
      <span>Bulan : ${escapePrintHtml(monthName)}</span>
      <span>Tahun : ${escapePrintHtml(year)}</span>
      <span>No. Oven : ${escapePrintHtml(sample?.ovenNo || "Semua Oven")}</span>
      ${isSingle && sample?.documentNo ? `<span>No. Dokumen : ${escapePrintHtml(sample.documentNo)}</span>` : ""}
    </div>
    <div class="meta-certs">
      ${certCheckbox("NATURAL")}
      ${certCheckbox("ORGANIC EU")}
      ${certCheckbox("ORGANIC USDA")}
      ${certCheckbox("ORGANIC JAS")}
    </div>
  </div>

  <table class="grid">
    <colgroup>
      <col style="width:6.5%;" />
      <col style="width:11.5%;" />
      <col style="width:4.8%;" />
      <col style="width:6.0%;" />
      <col style="width:5.8%;" />
      <col style="width:4.8%;" />
      <col style="width:4.3%;" />
      <col style="width:4.3%;" />
      <col style="width:4.3%;" />
      <col style="width:4.3%;" />
      <col style="width:4.8%;" />
      <col style="width:6.6%;" />
      <col style="width:9.5%;" />
      <col style="width:9.5%;" />
      <col style="width:6.5%;" />
      <col style="width:6.5%;" />
    </colgroup>
    <thead>
      <tr>
        <th rowspan="3">HARI/<br/>TANGGAL</th>
        <th rowspan="3">KODE PRODUK /<br/>BARANG</th>
        <th colspan="2">AWAL</th>
        <th rowspan="3">STABIL<br/>WAKTU<br/>(WIB)</th>
        <th colspan="5">PROSES</th>
        <th colspan="2">AKHIR</th>
        <th rowspan="3">PERMASALAHAN</th>
        <th rowspan="3">TINDAKAN</th>
        <th rowspan="3">Nama/<br/>Paraf PIC</th>
        <th rowspan="3">Verifikasi<br/>Paraf QC</th>
      </tr>
      <tr>
        <th rowspan="2">SUHU<br/>(°C)</th>
        <th>Waktu</th>
        <th rowspan="2">SUHU<br/>(°C)</th>
        <th colspan="4">Waktu</th>
        <th rowspan="2">SUHU<br/>(°C)</th>
        <th>Waktu</th>
      </tr>
      <tr>
        <th>Kadar Air<br/>(%)</th>
        <th>Kadar Air<br/>(%)</th>
        <th>Kadar Air<br/>(%)</th>
        <th>Kadar Air<br/>(%)</th>
        <th>Kadar Air<br/>(%)</th>
        <th>Kadar Air<br/>(%)</th>
      </tr>
    </thead>
    <tbody>
      ${bodyHtml}
    </tbody>
  </table>

  <div class="footer-row">
    <div class="notes">
      <div><strong>Keterangan :</strong> - Awal yaitu ketika bahan baku mulai dimasukkan dalam oven</div>
      <div style="padding-left:66px;">- Stabil yaitu ketika suhu telah tercapai 100 °C</div>
      <div style="padding-left:66px;">- Proses yaitu ketika bahan baku telah berproses ± 1 jam setelah stabil</div>
      <div style="padding-left:66px;">- Akhir yaitu ketika produk sudah siap untuk diturunkan</div>
    </div>
    <div class="sign-boxes">
      <div class="sign-col">
        <div class="sign-head">Dibuat Oleh</div>
        <div class="sign-body">Tgl.</div>
        <div class="sign-foot">QC</div>
      </div>
      <div class="sign-col">
        <div class="sign-head">Diverifikasi Oleh</div>
        <div class="sign-body">Tgl.</div>
        <div class="sign-foot">QA</div>
      </div>
    </div>
  </div>

  <div class="rev">Revisi ${escapePrintHtml(revCode)}</div>
  <script>window.onload = function () { window.focus(); window.print(); };</script>
</body>
</html>`);
  win.document.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. Export Form QC-011-MNJ.01 (Monitoring Jarum)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportNeedleToExcel(data: NeedleMonitoringItem[]): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("MNJ", {
    pageSetup: { paperSize: 9, orientation: "landscape" },
  });
  populateMNJSheet(ws, data);

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-011-MNJ-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. Export Form QC-039-MNG (Monitoring Gunting)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportScissorToExcel(data: ScissorMonitoringItem[]): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("MNG", {
    pageSetup: { paperSize: 9, orientation: "landscape" },
  });
  populateMNGSheet(ws, data);

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-039-MNG-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. Export Form PRO-007-CPP Revisi 01 (Catatan Pemakaian dan Pembersihan Alat)
//    Satu sheet per kombinasi Alat + Lokasi: "MD" (Metal Detector – R. Packing),
//    "MD GC" (Metal Detector – R. Gula Cair), "X-Ray" (X-Ray – R. Packing).
// ─────────────────────────────────────────────────────────────────────────────

const CPP_MONTHS_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function cppIsGulaCair(location?: string): boolean {
  const l = (location || "").toLowerCase();
  return l.includes("cair") || l.includes("gc");
}

export function cppEquipmentLabel(item: Pick<MetalCleaningItem, "equipmentName" | "machineNo">): string {
  const raw = `${item.equipmentName || ""} ${item.machineNo || ""}`.toLowerCase();
  return raw.includes("x-ray") || raw.includes("xray") ? "X-Ray" : "Metal Detector";
}

export function cppSheetKey(item: MetalCleaningItem): "MD" | "MD GC" | "X-Ray" {
  if (cppEquipmentLabel(item) === "X-Ray") return "X-Ray";
  return cppIsGulaCair(item.location) ? "MD GC" : "MD";
}

export function cppLocationLabel(key: "MD" | "MD GC" | "X-Ray"): string {
  return key === "MD GC" ? "R. Gula Cair" : "R. Packing";
}

export function cppMonthLabel(month?: string): string {
  if (!month || month.length < 7) return "";
  const [y, m] = month.split("-");
  const idx = parseInt(m, 10) - 1;
  return `${CPP_MONTHS_ID[idx] || m}/${y}`;
}

function cppFormatDate(d?: string): string {
  if (!d || d.length < 10) return d || "";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day}/${m}/${y}`;
}

export async function exportCPPExcel(data: MetalCleaningItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const month = filterMonth || data[0]?.checkMonth || "";
  const sorted = [...data].sort((a, b) =>
    `${a.checkDate} ${a.startTime}`.localeCompare(`${b.checkDate} ${b.startTime}`)
  );

  const groups = new Map<"MD" | "MD GC" | "X-Ray", MetalCleaningItem[]>();
  for (const it of sorted) {
    const k = cppSheetKey(it);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(it);
  }
  if (groups.size === 0) groups.set("MD", []);
  const order: ("MD GC" | "X-Ray" | "MD")[] = ["MD GC", "X-Ray", "MD"];

  const font = (size: number, bold = false): Partial<ExcelJS.Font> => ({ name: "Arial", size, bold });
  const center: Partial<ExcelJS.Alignment> = { horizontal: "center", vertical: "middle", wrapText: true };

  for (const key of order) {
    const rows = groups.get(key);
    if (!rows) continue;

    const sampleRow = rows[0];
    const ws = workbook.addWorksheet(key, {
      pageSetup: {
        paperSize: 9,
        orientation: "landscape",
        scale: 86,
        margins: { left: 0.15, right: 0.13, top: 0.56, bottom: 0.45, header: 0.17, footer: 0.3 },
      },
    });
    applyMannaExcelHeaderFooter(ws, {
      docCode: sampleRow?.documentCode || "PRO-007-CPP",
      revision: sampleRow?.revisionCode || "01",
      fairtradeStatus: sampleRow?.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE",
      company,
    });

    ws.columns = [3.57, 12.43, 7.86, 15, 11.14, 5.14, 8, 8.43, 14.14, 22.86, 19, 8.43, 7.57, 5.29].map((w) => ({ width: w }));

    // Judul
    ws.mergeCells("A1:N1");
    ws.getCell("A1").value = "Catatan Pemakaian dan Pembersihan Alat";
    ws.getCell("A1").font = font(14, true);
    ws.getCell("A1").alignment = center;
    ws.getRow(1).height = 23.2;
    ws.mergeCells("A2:N2");
    ws.getCell("A2").value = "(CPP)";
    ws.getCell("A2").font = font(14, true);
    ws.getCell("A2").alignment = center;
    ws.getRow(2).height = 23.2;

    // Info
    const equipment = key === "X-Ray" ? "X-Ray" : "Metal Detector";
    ws.getCell("A3").value = "Lokasi";
    ws.getCell("C3").value = `: ${cppLocationLabel(key)}`;
    ws.getCell("A4").value = "Nama Alat";
    ws.getCell("C4").value = `: ${equipment}`;
    ws.getCell("A5").value = "Bulan/Tahun";
    ws.getCell("C5").value = `: ${cppMonthLabel(month)}`;
    ["A3", "C3", "A4", "C4", "A5", "C5"].forEach((a) => (ws.getCell(a).font = font(10, a.startsWith("A"))));
    ws.getRow(5).height = 21.75;

    // Header tabel (baris 6–8)
    const merges = [
      "A6:A8", "B6:B8", "C6:C8", "D6:D8", "E6:E8", "F6:F8",
      "G6:K6", "G7:H7", "I7:I8", "J7:J8", "K7:K8",
      "L6:M6", "L7:M7", "N6:N8",
    ];
    merges.forEach((m) => ws.mergeCells(m));
    const headers: Record<string, string> = {
      A6: "No", B6: "Tanggal", C6: "Nama Produk", D6: "Kode Barang", E6: "Customer", F6: "Jumlah",
      G6: "Pemakaian", G7: "Jam (WIB)", G8: "Mulai", H8: "Selesai",
      I7: "Temuan", J7: "Hasil Analisa", K7: "Tindakan Perbaikan",
      L6: "Pembersihan ", L7: "Jam (WIB)", L8: "Mulai", M8: "Selesai", N6: "PIC",
    };
    for (let r = 6; r <= 8; r++) {
      for (let c = 1; c <= 14; c++) {
        const cell = ws.getRow(r).getCell(c);
        cell.border = thinBorder;
        cell.font = font(9, true);
        cell.alignment = center;
      }
    }
    Object.entries(headers).forEach(([addr, v]) => (ws.getCell(addr).value = v));
    ws.getRow(8).height = 21.75;

    // Data (minimal 12 baris: 9–20 seperti template)
    const minRows = 12;
    const totalRows = Math.max(minRows, rows.length);
    for (let i = 0; i < totalRows; i++) {
      const r = 9 + i;
      const it = rows[i];
      const row = ws.getRow(r);
      if (it) {
        const values = [
          i + 1,
          cppFormatDate(it.checkDate),
          it.productName || "",
          it.batchNo || "",
          it.customerName || "",
          it.quantity || "",
          it.startTime || "",
          it.endTime || "",
          it.finding || "-",
          it.analysisResult || "-",
          it.correctiveAction || "-",
          it.cleaningStartTime || "",
          it.cleaningEndTime || "",
          it.operatorName || "",
        ];
        values.forEach((v, idx) => (row.getCell(idx + 1).value = v));
      }
      for (let c = 1; c <= 14; c++) {
        const cell = row.getCell(c);
        cell.border = thinBorder;
        cell.font = font(8);
        cell.alignment = [3, 9, 10, 11].includes(c)
          ? { vertical: "middle", wrapText: true }
          : center;
      }
      row.height = 20;
    }

    // Footer catatan & tanda tangan
    const f = 9 + totalRows; // = 21 bila 12 baris
    ws.getCell(`A${f}`).value = "Catatan :";
    ws.getCell(`A${f}`).font = font(9, true);
    ws.getCell(`A${f + 1}`).value = " - Isi sebelum dan sesudah penggunaan alat";
    ws.mergeCells(`A${f + 2}:I${f + 2}`);
    ws.getCell(`A${f + 2}`).value =
      " - Bersihkan alat setiap selesai penggunaan\n - Jika ada temuan, catat hasil temuan, hasil analisa, dan tindakan yang dilakukan";
    ws.getCell(`A${f + 2}`).alignment = { vertical: "top", wrapText: true };
    ws.getRow(f + 2).height = 24.75;
    [f + 1, f + 2].forEach((r) => (ws.getCell(`A${r}`).font = font(8)));

    const lastQA = [...rows].reverse().find((x) => x.qaVerifiedBy || x.qcInspectorName);
    appendSignatureBox(
      ws,
      f,
      "L",
      "N",
      12,
      14,
      "Diketahui Oleh:",
      "QA",
      lastQA?.qaVerifiedBy || lastQA?.qcInspectorName,
      lastQA?.qaVerifiedDate
    );
  }

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-PRO-007-CPP-${month || "export"}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. Export Form QC-017-VMD (Verifikasi Metal Detector CCP)
// ─────────────────────────────────────────────────────────────────────────────

function formatVMDTestPieceLine(
  prefix: "Fe" | "Non-Fe" | "SUS 304",
  value?: string,
  fallback?: string
): string {
  const raw = (value || fallback || "").trim();
  if (!raw) return `${prefix} : -`;

  const colonMatch = raw.match(/^(?:fe|non[\s-]?fe|sus\s*304|ss)\s*[:=]\s*(.+)$/i);
  if (colonMatch) {
    return `${prefix} : ${colonMatch[1].trim()}`;
  }

  if (/^(?:fe|non[\s-]?fe|sus\s*304|ss)\s*(?:>=|<=|≥|≤|>|<)/i.test(raw)) {
    if (prefix === "SUS 304") {
      return raw.replace(/^ss\b/i, "SUS 304");
    }
    return raw;
  }

  return `${prefix} : ${raw}`;
}

export async function exportVMDExcel(data: MetalVerificationItem[]): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const sample = data[0];
  const docCode = sample?.documentCode || "QC-017-VMD";
  const revCode = sample?.revisionCode || "03";
  const ftStatus = sample?.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE";
  const certLine = company?.certificationCodes || company?.certificationLine || "";

  const ws = workbook.addWorksheet("Revisi 03 gula semut 2026 (OK)", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyMannaExcelHeaderFooter(ws, { docCode, revision: revCode, fairtradeStatus: ftStatus, company });

  ws.mergeCells("A1:K1");
  ws.getCell("A1").value = [company?.companyName, certLine].filter(Boolean).join(" | ");
  ws.getCell("A1").font = { name: "Arial", size: 8, bold: true };

  ws.mergeCells("L1:P1");
  ws.getCell("L1").value = `${docCode} | ${ftStatus}`;
  ws.getCell("L1").font = { name: "Arial", size: 8, bold: true };
  ws.getCell("L1").alignment = { horizontal: "right" };

  ws.mergeCells("Q1:Q2");
  const ccpCell = ws.getCell("Q1");
  ccpCell.value = "CCP";
  ccpCell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
  ccpCell.alignment = { horizontal: "center", vertical: "middle" };
  ["Q1", "Q2"].forEach((a) => {
    ws.getCell(a).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDC2626" } };
    ws.getCell(a).border = thinBorder;
  });

  ws.mergeCells("A2:P2");
  ws.getCell("A2").value = "Catatan Verifikasi Metal Detector (VMD)";
  ws.getCell("A2").font = { name: "Arial", size: 14, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A4").value = `Lokasi : ${sample?.location || "R. Packing"}`;
  ws.getCell("F4").value = `Bulan/Tahun : ${sample?.checkMonth || "-"}`;
  ws.getRow(4).font = { name: "Arial", size: 10, bold: true };

  ws.mergeCells("A5:A6");
  ws.getCell("A5").value = "Tgl.";
  ws.mergeCells("B5:B6");
  ws.getCell("B5").value = "Monitoring ke (1/2/3 jam...)";
  ws.mergeCells("C5:C6");
  ws.getCell("C5").value = "Jam";
  ws.mergeCells("D5:D6");
  ws.getCell("D5").value = "Tes piece (Ukuran Kemasan & Spec)";

  ws.mergeCells("E5:G5");
  ws.getCell("E5").value = "Fe";
  ws.getCell("E6").value = "Alarm (Bunyi/Tidak Bunyi)";
  ws.getCell("F6").value = "Conveyor (Berhenti/Tidak Berhenti)";
  ws.getCell("G6").value = "Status";

  ws.mergeCells("H5:J5");
  ws.getCell("H5").value = "Non Fe";
  ws.getCell("H6").value = "Alarm (Bunyi/Tidak Bunyi)";
  ws.getCell("I6").value = "Conveyor (Berhenti/Tidak Berhenti)";
  ws.getCell("J6").value = "Status";

  ws.mergeCells("K5:M5");
  ws.getCell("K5").value = "SS";
  ws.getCell("K6").value = "Alarm (Bunyi/Tidak Bunyi)";
  ws.getCell("L6").value = "Conveyor (Berhenti/Tidak Berhenti)";
  ws.getCell("M6").value = "Status";

  ws.mergeCells("N5:N6");
  ws.getCell("N5").value = "Tindakan Perbaikan";
  ws.mergeCells("O5:O6");
  ws.getCell("O5").value = "Paraf PIC";
  ws.mergeCells("P5:P6");
  ws.getCell("P5").value = "Paraf QC";
  ws.mergeCells("Q5:Q6");
  ws.getCell("Q5").value = "Keputusan";

  for (let r = 5; r <= 6; r++) {
    for (let c = 1; c <= 17; c++) {
      const cell = ws.getRow(r).getCell(c);
      cell.font = { name: "Arial", size: 8, bold: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F2F2" } };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = thinBorder;
    }
  }

  let rowIdx = 7;
  for (const item of data) {
    ws.getCell(`A${rowIdx}`).value = item.checkDate;
    ws.getCell(`B${rowIdx}`).value = `Monitoring ke-${item.monitoringRound}`;
    ws.getCell(`C${rowIdx}`).value = item.checkTime;
    ws.getCell(`D${rowIdx}`).value = [
      `Ukuran Kemasan: ${item.packageCategory || "-"}`,
      formatVMDTestPieceLine("Fe", item.feTestPieceSize),
      formatVMDTestPieceLine("Non-Fe", item.nonFeTestPieceSize),
      formatVMDTestPieceLine("SUS 304", item.ssTestPieceSize).replace("SUS 304", "SS"),
    ].join("\n");

    ws.getCell(`E${rowIdx}`).value = item.feAlarmTriggered ? "Bunyi (√)" : "Tidak Bunyi (X)";
    ws.getCell(`F${rowIdx}`).value = item.feConveyorStopped ? "Berhenti (√)" : "Tidak Berhenti (X)";
    ws.getCell(`G${rowIdx}`).value = item.fePassed ? "PASS" : "FAIL";

    ws.getCell(`H${rowIdx}`).value = item.nonFeAlarmTriggered ? "Bunyi (√)" : "Tidak Bunyi (X)";
    ws.getCell(`I${rowIdx}`).value = item.nonFeConveyorStopped ? "Berhenti (√)" : "Tidak Berhenti (X)";
    ws.getCell(`J${rowIdx}`).value = item.nonFePassed ? "PASS" : "FAIL";

    ws.getCell(`K${rowIdx}`).value = item.ssAlarmTriggered ? "Bunyi (√)" : "Tidak Bunyi (X)";
    ws.getCell(`L${rowIdx}`).value = item.ssConveyorStopped ? "Berhenti (√)" : "Tidak Berhenti (X)";
    ws.getCell(`M${rowIdx}`).value = item.ssPassed ? "PASS" : "FAIL";

    ws.getCell(`N${rowIdx}`).value = item.correctiveAction || "-";
    ws.getCell(`O${rowIdx}`).value = item.picName;
    ws.getCell(`P${rowIdx}`).value = item.qcVerifierName || "-";
    ws.getCell(`Q${rowIdx}`).value = item.isAllPiecesPassed ? "LOLOS" : "HOLD";

    ws.getRow(rowIdx).height = 46;
    for (let c = 1; c <= 17; c++) {
      const cell = ws.getRow(rowIdx).getCell(c);
      cell.border = thinBorder;
      cell.font = { name: "Arial", size: 8 };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    }
    rowIdx++;
  }

  // Paraf QC row matching official sheet
  ws.getCell(`A${rowIdx}`).value = "Paraf QC";
  ws.getCell(`A${rowIdx}`).font = { name: "Arial", size: 9, bold: true };
  ws.getCell(`P${rowIdx}`).value = sample?.qcVerifierName || "-";
  ws.getCell(`P${rowIdx}`).alignment = { horizontal: "center", vertical: "middle" };
  for (let c = 1; c <= 17; c++) {
    ws.getRow(rowIdx).getCell(c).border = thinBorder;
  }
  rowIdx += 2;

  ws.getCell(`A${rowIdx}`).value =
    "Catatan : Beri tanda centang (√) sesuai kondisi alarm (bunyi/tidak bunyi) dan conveyor (berhenti/tidak berhenti).";
  ws.getCell(`A${rowIdx + 1}`).value =
    `          Spec Test Piece digunakan: ${sample?.feTestPieceSize || "Fe"}, ${sample?.nonFeTestPieceSize || "Non-Fe"}, ${sample?.ssTestPieceSize || "SS"}. Monitoring per 4 jam / awal & akhir.`;

  for (let i = 0; i < 2; i++) {
    ws.getCell(`A${rowIdx + i}`).font = { name: "Arial", size: 8, italic: true };
  }
  appendSignatureBox(ws, rowIdx, "O", "Q", 15, 17, "Diketahui oleh", "QA", sample?.qaVerifiedBy, sample?.qaVerifiedDate);
  ws.getCell(`A${rowIdx + 5}`).value = `Revisi ${revCode}`;
  ws.getCell(`A${rowIdx + 5}`).font = { name: "Arial", size: 8, italic: true };

  ws.columns = [
    { width: 12 }, { width: 16 }, { width: 9 }, { width: 26 },
    { width: 15 }, { width: 16 }, { width: 8 },
    { width: 15 }, { width: 16 }, { width: 8 },
    { width: 15 }, { width: 16 }, { width: 8 },
    { width: 20 }, { width: 14 }, { width: 14 }, { width: 11 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-${docCode}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. Export Form QC-004-PJD.05 (Pemeriksaan Kualitas Produk Jadi)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportFinishedGoodsToExcel(data: FinishedGoodsInspectionItem[]): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const sample = data[0];
  const docCode = sample?.documentCode || "QC-004-PJD";
  const revCode = sample?.revisionCode || "04";
  const ftStatus = sample?.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE";
  const certLine = company?.certificationCodes || company?.certificationLine || "";

  const ws = workbook.addWorksheet("REv 05", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyMannaExcelHeaderFooter(ws, { docCode, revision: revCode, fairtradeStatus: ftStatus, company });

  ws.mergeCells("A1:L1");
  ws.getCell("A1").value = [company?.companyName, certLine].filter(Boolean).join(" | ");
  ws.getCell("A1").font = { name: "Arial", size: 8, bold: true };
  ws.mergeCells("M1:Q1");
  ws.getCell("M1").value = `${docCode} | ${ftStatus}`;
  ws.getCell("M1").font = { name: "Arial", size: 8, bold: true };
  ws.getCell("M1").alignment = { horizontal: "right" };

  ws.mergeCells("A2:Q2");
  ws.getCell("A2").value = "Pemeriksaan Kualitas Produk Jadi";
  ws.getCell("A2").font = { name: "Arial", size: 14, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A3:Q3");
  ws.getCell("A3").value = "(PJD)";
  ws.getCell("A3").font = { name: "Arial", size: 11, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  const { monthName, year } = parseMonthYearParts(sample?.checkMonth);
  ws.getCell("A4").value = `Bulan/ Tahun : ${monthName !== "-" ? `${monthName} / ${year}` : "-"}`;
  ws.getCell("A4").font = { name: "Arial", size: 10, bold: true };

  ws.mergeCells("A5:A6");
  ws.getCell("A5").value = "Tgl";
  ws.mergeCells("B5:B6");
  ws.getCell("B5").value = "Nama Produk";
  ws.mergeCells("C5:C6");
  ws.getCell("C5").value = "Kode Barang / Produk";
  ws.mergeCells("D5:D6");
  ws.getCell("D5").value = "Kode Bahan";

  ws.mergeCells("E5:N5");
  ws.getCell("E5").value = "Pengecekan*";
  ws.getCell("E6").value = "Kemasan primer";
  ws.getCell("F6").value = "Kemasan Sekunder";
  ws.getCell("G6").value = "Berat bersih";
  ws.getCell("H6").value = "Berat kotor**";
  ws.getCell("I6").value = "Bentuk";
  ws.getCell("J6").value = "Aroma";
  ws.getCell("K6").value = "Warna*";
  ws.getCell("L6").value = "Rasa";
  ws.getCell("M6").value = "Bebas Benda asing";
  ws.getCell("N6").value = "Kadar air (%)";

  ws.mergeCells("O5:O6");
  ws.getCell("O5").value = "lolos/ ditolak";
  ws.mergeCells("P5:P6");
  ws.getCell("P5").value = "Keterangan";
  ws.mergeCells("Q5:Q6");
  ws.getCell("Q5").value = "Paraf QC";

  const headerCells = [
    "A5", "B5", "C5", "D5", "E5", "O5", "P5", "Q5",
    "E6", "F6", "G6", "H6", "I6", "J6", "K6", "L6", "M6", "N6",
  ];
  headerCells.forEach((addr) => {
    const c = ws.getCell(addr);
    c.font = { name: "Arial", size: 9, bold: true };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFCE4D6" } };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    c.border = thinBorder;
  });

  let rowIdx = 7;
  for (const item of data) {
    ws.getCell(`A${rowIdx}`).value = item.checkDate;
    ws.getCell(`B${rowIdx}`).value = item.productName;
    ws.getCell(`C${rowIdx}`).value = item.batchNo;
    ws.getCell(`D${rowIdx}`).value = item.rawMaterialCode || "-";
    ws.getCell(`E${rowIdx}`).value = item.primaryPackaging;
    ws.getCell(`F${rowIdx}`).value = item.secondaryPackaging;
    ws.getCell(`G${rowIdx}`).value = item.netWeight;
    ws.getCell(`H${rowIdx}`).value = item.grossWeight;
    ws.getCell(`I${rowIdx}`).value = item.appearanceShape;
    ws.getCell(`J${rowIdx}`).value = item.aroma;
    ws.getCell(`K${rowIdx}`).value = `${item.colorScore} (${item.colorDescription || "Normal"})`;
    ws.getCell(`L${rowIdx}`).value = item.taste;
    ws.getCell(`M${rowIdx}`).value = item.isFreeForeignMatter ? "✓" : "✗";
    ws.getCell(`N${rowIdx}`).value = item.moistureContent;
    ws.getCell(`O${rowIdx}`).value = item.inspectionDecision.toUpperCase();
    ws.getCell(`P${rowIdx}`).value = item.notes || "-";
    ws.getCell(`Q${rowIdx}`).value = item.qcPersonnelName || "-";

    for (let c = 1; c <= 17; c++) {
      const cell = ws.getRow(rowIdx).getCell(c);
      cell.border = thinBorder;
      cell.font = { name: "Arial", size: 8 };
      cell.alignment = { vertical: "middle" };
      if ([1, 3, 4, 5, 6, 7, 8, 11, 13, 14, 15, 17].includes(c)) {
        cell.alignment = { horizontal: "center", vertical: "middle" };
      }
    }
    rowIdx++;
  }

  // Keterangan 5 poin resmi + Diverifikasi oleh QA
  rowIdx += 2;
  ws.getCell(`A${rowIdx}`).value = "Keterangan : • (*) Ceklis apabila dalam keadaan baik pada kolom pengecekan";
  ws.getCell(`A${rowIdx + 1}`).value = "             • Bandingkan hasil yang diperoleh dengan Spesifikasi Produk Jadi";
  ws.getCell(`A${rowIdx + 2}`).value = "             • Beri label LOLOS / DITOLAK berdasarkan hasil pemeriksaan produk jadi";
  ws.getCell(`A${rowIdx + 3}`).value = "             • * Warna, beri angka 1 (light brown), 2 (normal), 3 (dark brown)";
  ws.getCell(`A${rowIdx + 4}`).value = "             • ** Berat kotor meliputi berat gula, kemasan primer, dan kemasan sekunder";

  for (let i = 0; i < 5; i++) {
    ws.getCell(`A${rowIdx + i}`).font = { name: "Arial", size: 8, italic: true };
  }
  appendSignatureBox(
    ws,
    rowIdx,
    "O",
    "Q",
    15,
    17,
    "Diverifikasi oleh,",
    "QA",
    sample?.qaVerifiedBy,
    sample?.qaVerifiedDate
  );
  ws.getCell(`A${rowIdx + 6}`).value = `Revisi ${revCode}`;
  ws.getCell(`A${rowIdx + 6}`).font = { name: "Arial", size: 8, italic: true };

  ws.columns = [
    { width: 14 }, { width: 22 }, { width: 16 }, { width: 14 },
    { width: 14 }, { width: 14 }, { width: 13 }, { width: 13 },
    { width: 16 }, { width: 15 }, { width: 14 }, { width: 15 },
    { width: 14 }, { width: 13 }, { width: 14 }, { width: 18 }, { width: 16 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-${docCode}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 10. Export Form QC-002-PBD Rev. 05 (Pemeriksaan Kualitas Barang Datang)
// ─────────────────────────────────────────────────────────────────────────────

const MONTH_NAMES_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function formatMonthYearID(monthStr?: string): { monthLabel: string; yearLabel: string } {
  if (!monthStr || !/^\d{4}-\d{2}/.test(monthStr)) {
    return { monthLabel: "", yearLabel: "" };
  }
  const [yr, mo] = monthStr.split("-");
  const idx = parseInt(mo, 10) - 1;
  return {
    monthLabel: MONTH_NAMES_ID[idx] || mo,
    yearLabel: yr,
  };
}

export async function exportPBDExcel(data: IncomingCheckItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("QC-002-PBD", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });

  const sample = data[0];
  const periodSource = filterMonth || sample?.checkMonth || "";
  const { monthLabel, yearLabel } = formatMonthYearID(periodSource);
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-002-PBD", revision: "05", fairtradeStatus: sample?.fairtradeStatus, company });

  const certTokens = (company?.certificationCodes || "")
    .split(/\r?\n|•|\//)
    .map((s) => s.trim())
    .filter(Boolean);
  ws.getCell("A1").value = company?.companyName || "";
  ws.getCell("A1").font = { name: "Arial", size: 9, bold: true };
  certTokens.slice(0, 3).forEach((tok, idx) => {
    ws.getCell(`A${idx + 2}`).value = tok;
    ws.getCell(`A${idx + 2}`).font = { name: "Arial", size: 8 };
  });

  // Kop Kanan (Baris 1-2)
  ws.mergeCells("Q1:T1");
  ws.getCell("Q1").value = "QC-002-PBD";
  ws.getCell("Q1").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("Q1").alignment = { horizontal: "right", vertical: "middle" };

  ws.mergeCells("Q2:T2");
  const ft = sample?.fairtradeStatus || "";
  ws.getCell("Q2").value =
    ft === "FAIRTRADE"
      ? "FAIRTRADE / [NON FAIRTRADE]"
      : ft === "NON FAIRTRADE"
        ? "[FAIRTRADE] / NON FAIRTRADE"
        : "FAIRTRADE / NON FAIRTRADE";
  ws.getCell("Q2").font = { name: "Arial", size: 8, bold: true };
  ws.getCell("Q2").alignment = { horizontal: "right", vertical: "middle" };

  // Judul Tengah (Baris 5-6)
  ws.mergeCells("A5:T5");
  ws.getCell("A5").value = "Pemeriksaan Kualitas Barang Datang";
  ws.getCell("A5").font = { name: "Arial", size: 12, bold: true };
  ws.getCell("A5").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A6:T6");
  ws.getCell("A6").value = "(PBD)";
  ws.getCell("A6").font = { name: "Arial", size: 11, bold: true };
  ws.getCell("A6").alignment = { horizontal: "center", vertical: "middle" };

  // Baris 7: Bulan, Tahun & 4 Checkbox Sertifikasi
  ws.mergeCells("A7:C7");
  ws.getCell("A7").value = `Bulan : ${monthLabel}`;
  ws.getCell("A7").font = { name: "Arial", size: 9, bold: true };

  ws.mergeCells("D7:F7");
  ws.getCell("D7").value = `Tahun : ${yearLabel}`;
  ws.getCell("D7").font = { name: "Arial", size: 9, bold: true };

  const allCerts = data.map((d) => (d.certifications || "").toUpperCase()).join(",");
  const hasCert = (c: string) => (allCerts.includes(c) ? "☑" : "☐");

  ws.mergeCells("M7:N7");
  ws.getCell("M7").value = `${hasCert("NATURAL")} NATURAL`;
  ws.mergeCells("O7:P7");
  ws.getCell("O7").value = `${hasCert("ORGANIC EU")} ORGANIC EU`;
  ws.mergeCells("Q7:R7");
  ws.getCell("Q7").value = `${hasCert("ORGANIC USDA")} ORGANIC USDA`;
  ws.mergeCells("S7:T7");
  ws.getCell("S7").value = `${hasCert("ORGANIC JAS")} ORGANIC JAS`;
  for (const addr of ["M7", "O7", "Q7", "S7"]) {
    ws.getCell(addr).font = { name: "Arial", size: 8, bold: true };
    ws.getCell(addr).alignment = { horizontal: "center", vertical: "middle" };
  }

  // Header Tabel 2 Baris (Baris 8-9, Kolom A..T = 20 kolom)
  const singleHeaders: [string, string][] = [
    ["A", "No"],
    ["B", "Tgl/Bulan"],
    ["C", "Supplier"],
    ["D", "Nama Barang"],
    ["E", "Kode Barang"],
    ["F", "Jenis Barang"],
    ["Q", "Tingkat lolos (%)"],
    ["R", "Jumlah Sampling"],
    ["S", "Ket"],
    ["T", "Paraf"],
  ];
  for (const [col, label] of singleHeaders) {
    ws.mergeCells(`${col}8:${col}9`);
    ws.getCell(`${col}8`).value = label;
  }

  ws.mergeCells("G8:P8");
  ws.getCell("G8").value = "Pengecekan";

  const subHeaders: [string, string][] = [
    ["G", "Kemasan"],
    ["H", "Bentuk"],
    ["I", "Rasa"],
    ["J", "Aroma"],
    ["K", "Warna*"],
    ["L", "Kadar air (%)"],
    ["M", "Brix"],
    ["N", "Kelarutan"],
    ["O", "pH"],
    ["P", "Label Kemasan"],
  ];
  for (const [col, label] of subHeaders) {
    ws.getCell(`${col}9`).value = label;
  }

  for (let r = 8; r <= 9; r++) {
    const row = ws.getRow(r);
    row.height = 22;
    for (let c = 1; c <= 20; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Arial", size: 8, bold: true };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = thinBorder;
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF3F4F6" },
      };
    }
  }

  // Data Rows (min 15 rows like physical sheet)
  const totalRows = Math.max(15, data.length);
  let rowIdx = 10;
  for (let i = 0; i < totalRows; i++) {
    const item = data[i];
    const row = ws.getRow(rowIdx);
    row.height = 19;

    if (item) {
      const checkMark = (ok: boolean) => (ok ? "✓" : "✗");
      const ketParts = [item.inspectionDecision || (item.overallStatus === "rejected" ? "DITOLAK" : "LOLOS")];
      if (item.notes) ketParts.push(item.notes);

      row.getCell(1).value = i + 1;
      row.getCell(2).value = item.checkDate;
      row.getCell(3).value = item.supplierName;
      row.getCell(4).value = item.productName;
      row.getCell(5).value = item.itemCode || item.batchNo || "-";
      row.getCell(6).value = item.itemType || "Barang Mentah";
      row.getCell(7).value = checkMark(item.checkPackaging ?? true);
      row.getCell(8).value = checkMark(item.checkShape ?? true);
      row.getCell(9).value = checkMark(item.checkTaste ?? true);
      row.getCell(10).value = checkMark(item.checkAroma ?? true);
      row.getCell(11).value = item.colorScore || 2;
      row.getCell(12).value = item.moistureContent ?? "-";
      row.getCell(13).value = item.brixValue ?? "-";
      row.getCell(14).value = checkMark(item.checkSolubility ?? true);
      row.getCell(15).value = item.phValue ?? "-";
      row.getCell(16).value = checkMark(item.checkPackageLabel ?? true);
      row.getCell(17).value = item.passRatePercent ?? 100;
      row.getCell(18).value = item.sampleBags || 0;
      row.getCell(19).value = ketParts.join(" — ");
      row.getCell(20).value = item.qcName || "-";
    } else {
      row.getCell(1).value = "";
    }

    for (let c = 1; c <= 20; c++) {
      const cell = row.getCell(c);
      cell.border = thinBorder;
      cell.font = { name: "Arial", size: 8 };
      const isLeft = c === 3 || c === 4 || c === 6 || c === 19;
      cell.alignment = {
        horizontal: isLeft ? "left" : "center",
        vertical: "middle",
        wrapText: true,
      };
    }
    rowIdx++;
  }

  // Footer Catatan (Kiri) & Kotak Diverifikasi Oleh QA (Kanan)
  const footerStart = rowIdx + 1;
  const notesLines = [
    "Catatan :",
    "• Ceklis apabila dalam keadaan baik",
    "• Bandingkan hasil yang diperoleh dengan Spesifikasi bahan baku dan barang jadi sesuai jenis barang",
    "• Beri label LOLOS / DITOLAK berdasarkan hasil pemeriksaan pada tiap barang datang",
    "* Warna, beri angka 1 (light brown), 2 (normal), 3 (dark brown)",
    "* Metode sampling dilakukan menggunakan military standard dengan AQL (Acceptable Quality Level ) 0,1 dan 2,5",
  ];
  notesLines.forEach((line, idx) => {
    const r = footerStart + idx;
    ws.getCell(`A${r}`).value = line;
    ws.getCell(`A${r}`).font = { name: "Arial", size: 8, bold: idx === 0 };
  });

  // Kotak Diverifikasi Oleh : / Tgl. / QA di kolom R..T
  ws.mergeCells(`R${footerStart}:T${footerStart}`);
  ws.getCell(`R${footerStart}`).value = "Diverifikasi Oleh :";
  ws.getCell(`R${footerStart}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`R${footerStart}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`R${footerStart + 1}:T${footerStart + 3}`);
  const qaDateText = sample?.qaDate ? sample.qaDate.slice(0, 10) : "";
  ws.getCell(`R${footerStart + 1}`).value = `Tgl. ${qaDateText}\n\n${sample?.qaName || ""}`;
  ws.getCell(`R${footerStart + 1}`).font = { name: "Arial", size: 8 };
  ws.getCell(`R${footerStart + 1}`).alignment = { horizontal: "left", vertical: "top", wrapText: true };

  ws.mergeCells(`R${footerStart + 4}:T${footerStart + 4}`);
  ws.getCell(`R${footerStart + 4}`).value = "QA";
  ws.getCell(`R${footerStart + 4}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`R${footerStart + 4}`).alignment = { horizontal: "center", vertical: "middle" };

  for (let r = footerStart; r <= footerStart + 4; r++) {
    for (let c = 18; c <= 20; c++) {
      ws.getRow(r).getCell(c).border = thinBorder;
    }
  }

  // Rev. 05 di tengah bawah
  const revRow = footerStart + 6;
  ws.mergeCells(`A${revRow}:T${revRow}`);
  ws.getCell(`A${revRow}`).value = "Rev. 05";
  ws.getCell(`A${revRow}`).font = { name: "Arial", size: 8 };
  ws.getCell(`A${revRow}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.columns = [
    { width: 5 },  // A: No
    { width: 12 }, // B: Tgl/Bulan
    { width: 18 }, // C: Supplier
    { width: 22 }, // D: Nama Barang
    { width: 14 }, // E: Kode Barang
    { width: 13 }, // F: Jenis Barang
    { width: 9 },  // G: Kemasan
    { width: 8 },  // H: Bentuk
    { width: 8 },  // I: Rasa
    { width: 8 },  // J: Aroma
    { width: 8 },  // K: Warna*
    { width: 10 }, // L: Kadar air (%)
    { width: 8 },  // M: Brix
    { width: 9 },  // N: Kelarutan
    { width: 7 },  // O: pH
    { width: 11 }, // P: Label Kemasan
    { width: 11 }, // Q: Tingkat lolos (%)
    { width: 11 }, // R: Jumlah Sampling
    { width: 22 }, // S: Ket
    { width: 12 }, // T: Paraf
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-002-PBD-${periodSource}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 11. Export Form QC-027-CPH Rev. 01 (Catatan Personal Hygiene)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportCPHExcel(
  data: PersonalHygieneCheckItem[],
  filterMonth?: string
): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("QC-027-CPH Rev 01", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyMannaExcelHeaderFooter(ws, { docCode: "QC-027-CPH", revision: "01", company });

  const compPrefix = company?.companyName ? `${company.companyName.toUpperCase()} — ` : "";
  ws.mergeCells("A1:O1");
  ws.getCell("A1").value = `${compPrefix}CATATAN PERSONAL HYGIENE (QC-027-CPH Rev. 01)`;
  ws.getCell("A1").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  const sample = data[0];
  ws.getCell("A2").value = company?.certificationCodes || company?.certificationLine || "";
  ws.getCell("G2").value = `Periode: ${filterMonth || sample?.checkDate?.slice(0, 7) || "-"}`;
  ws.getCell("K2").value = `PJ: ${sample?.picResponsible || sample?.line || "-"}`;
  ws.getRow(2).font = { name: "Arial", size: 9, bold: true };

  ws.getRow(4).values = [
    "No",
    "Tanggal",
    "Shift",
    "Ruang / Lini",
    "Nama Karyawan",
    "1. Kesehatan",
    "2. Baju Kerja",
    "3. Sepatu Kerja",
    "4. Penutup Rambut",
    "5. Masker",
    "6. Kuku/Tangan",
    "7. Sarung Tangan",
    "8. Tanpa Aksesoris",
    "Status",
    "Tindakan / Paraf",
  ];
  const hdr = ws.getRow(4);
  hdr.font = { name: "Arial", size: 9, bold: true };
  hdr.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  for (let c = 1; c <= 15; c++) {
    hdr.getCell(c).border = thinBorder;
    hdr.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9E1F2" } };
  }

  let rowIdx = 5;
  const ck = (v?: boolean) => (v === false ? "✗" : "✓");
  data.forEach((item, idx) => {
    const row = ws.getRow(rowIdx);
    row.values = [
      idx + 1,
      item.checkDate,
      item.shift,
      item.line,
      item.employeeName,
      ck(item.healthFit),
      ck(item.workWearClean),
      ck(item.workShoesClean),
      ck(item.hairNet),
      ck(item.maskClean),
      ck(item.nailsClean),
      ck(item.glovesClean),
      ck(item.noJewelry),
      item.isPassed ? "LOLOS" : "TINDAKAN",
      `${item.actionTaken || "-"} / Mon: ${item.monitorName || item.inspectorName || "-"}`,
    ];
    row.font = { name: "Arial", size: 8 };
    for (let c = 1; c <= 15; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = {
        horizontal: c === 5 || c === 15 ? "left" : "center",
        vertical: "middle",
        wrapText: true,
      };
    }
    rowIdx++;
  });

  const signRow = rowIdx + 1;
  ws.getCell(`A${signRow}`).value = `Paraf Pelaksana: ${sample?.picResponsible || "-"}`;
  ws.getCell(`F${signRow}`).value = `Paraf Monitoring QC: ${sample?.monitorName || sample?.inspectorName || "-"}`;
  ws.getCell(`A${signRow}`).font = { name: "Arial", size: 9, bold: true };
  ws.getCell(`F${signRow}`).font = { name: "Arial", size: 9, bold: true };
  appendQASignatureBlock(ws, signRow, "M", "O", 13, 15, sample?.qaVerifiedBy, sample?.qaVerifiedDate);

  ws.columns = [
    { width: 5 }, { width: 12 }, { width: 9 }, { width: 16 }, { width: 22 },
    { width: 10 }, { width: 10 }, { width: 11 }, { width: 12 }, { width: 9 },
    { width: 11 }, { width: 12 }, { width: 12 }, { width: 11 }, { width: 26 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-027-CPH-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 12. Export Form PRO-006-SSO Rev. 00 (Sarana Sebelum Operasional)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportSSOExcel(
  data: PreOpSanitationCheckItem[],
  filterMonth?: string
): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("PRO-006-SSO Rev 00", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  const sample = data[0];
  applyMannaExcelHeaderFooter(ws, {
    docCode: "PRO-006-SSO",
    revision: "00",
    fairtradeStatus: sample?.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE",
    company,
  });

  ws.mergeCells("A1:N1");
  ws.getCell("A1").value = "CHECKLIST SARANA PRODUKSI SEBELUM OPERASIONAL (PRO-006-SSO Rev. 00)";
  ws.getCell("A1").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  const compPrefix = company?.companyName ? `${company.companyName} | ` : "";
  ws.getCell("A2").value = `${compPrefix}Fairtrade: ${sample?.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE"}`;
  ws.getCell("J2").value = `Periode: ${filterMonth || sample?.checkDate?.slice(0, 7) || "-"}`;
  ws.getRow(2).font = { name: "Arial", size: 9, bold: true };

  ws.getRow(4).values = [
    "No", "Tanggal", "Jam", "Shift", "Ruangan", "Lantai", "Dinding/Atap",
    "Alat Sanitasi", "Tempat Sampah", "Lampu", "Pest Control", "Gauss (>=7000)",
    "Status", "Pemeriksa QC / Catatan",
  ];
  const hdr = ws.getRow(4);
  hdr.font = { name: "Arial", size: 9, bold: true };
  hdr.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  for (let c = 1; c <= 14; c++) {
    hdr.getCell(c).border = thinBorder;
    hdr.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2EFDA" } };
  }

  let rowIdx = 5;
  const ck = (v?: boolean) => (v ? "✓" : "✗");
  data.forEach((item, idx) => {
    const row = ws.getRow(rowIdx);
    row.values = [
      idx + 1, item.checkDate, item.checkTime, item.shift, item.room,
      ck(item.floorClean), ck(item.wallCeilingClean), ck(item.equipmentSanitized),
      ck(item.trashBinClosed), ck(item.lightingProtected), ck(item.pestControlIntact),
      item.gaussReading != null ? `${item.gaussReading} G` : "-",
      item.status.toUpperCase(),
      `${item.inspectorName}${item.notes ? ` — ${item.notes}` : ""}`,
    ];
    row.font = { name: "Arial", size: 8 };
    for (let c = 1; c <= 14; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = {
        horizontal: c === 5 || c === 14 ? "left" : "center",
        vertical: "middle",
        wrapText: true,
      };
    }
    rowIdx++;
  });

  appendQASignatureBlock(ws, rowIdx + 1, "L", "N", 12, 14, sample?.qaVerifiedBy || sample?.supervisorName, sample?.qaVerifiedDate);
  ws.columns = [
    { width: 5 }, { width: 12 }, { width: 8 }, { width: 9 }, { width: 18 },
    { width: 8 }, { width: 10 }, { width: 10 }, { width: 10 }, { width: 8 },
    { width: 10 }, { width: 13 }, { width: 14 }, { width: 28 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-PRO-006-SSO-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 13. Export Form QC-003-PBK (Kualitas Bahan Kemas) & QC-007-CAS (Armada)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportPBKExcel(
  data: PackagingCheckItem[],
  filterMonth?: string
): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const sample = data[0];
  const docCode = sample?.documentCode && sample.documentCode !== "QC-006-PBK" ? sample.documentCode : "QC-003-PBK";
  const revCode = sample?.revisionCode || "03";
  const ftStatus = sample?.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE";
  const certLine = company?.certificationCodes || company?.certificationLine || "";
  const { monthName, year } = parseMonthYearParts(filterMonth || sample?.checkMonth);

  const ws = workbook.addWorksheet("QC-003-PBK", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyMannaExcelHeaderFooter(ws, { docCode, revision: revCode, fairtradeStatus: ftStatus, company });

  // Kop Surat Left & Right
  ws.mergeCells("A1:K1");
  ws.getCell("A1").value = [company?.companyName, certLine].filter(Boolean).join(" | ");
  ws.getCell("A1").font = { name: "Arial", size: 8, bold: true };
  ws.mergeCells("L1:O1");
  ws.getCell("L1").value = docCode;
  ws.getCell("L1").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("L1").alignment = { horizontal: "right" };
  ws.mergeCells("L2:O2");
  ws.getCell("L2").value = ftStatus;
  ws.getCell("L2").font = { name: "Arial", size: 8, bold: true };
  ws.getCell("L2").alignment = { horizontal: "right" };

  ws.mergeCells("A2:K2");
  ws.getCell("A2").value = "";

  ws.mergeCells("A3:O3");
  ws.getCell("A3").value = "Pemeriksaan Kualitas Bahan Kemas";
  ws.getCell("A3").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A4:O4");
  ws.getCell("A4").value = "(PBK)";
  ws.getCell("A4").font = { name: "Arial", size: 11, bold: true };
  ws.getCell("A4").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A5").value = `Bulan : ${monthName}`;
  ws.getCell("D5").value = `Tahun : ${year}`;
  ws.getRow(5).font = { name: "Arial", size: 9, bold: true };

  // 15 Official Two-Tier Columns (Rows 6-7)
  const singles: [string, string][] = [
    ["A", "No"],
    ["B", "Tgl/Bln"],
    ["C", "Supplier"],
    ["D", "Nama Barang"],
    ["E", "Kode Bahan Kemas"],
    ["F", "Bahan"],
    ["G", "Warna dasar"],
    ["H", "Dimensi"],
  ];
  for (const [col, label] of singles) {
    ws.mergeCells(`${col}6:${col}7`);
    ws.getCell(`${col}6`).value = label;
  }
  ws.mergeCells("I6:J6");
  ws.getCell("I6").value = "Jumlah";
  ws.getCell("I7").value = "Kemasan";
  ws.getCell("J7").value = "Sampel";

  ws.mergeCells("K6:M6");
  ws.getCell("K6").value = "Lolos";
  ws.getCell("K7").value = "Jumlah";
  ws.getCell("L7").value = "Kondisi";
  ws.getCell("M7").value = "Spek";

  ws.mergeCells("N6:O6");
  ws.getCell("N6").value = "Tidak Lolos";
  ws.getCell("N7").value = "Jumlah";
  ws.getCell("O7").value = "Kondisi";

  ws.mergeCells("P6:P7");
  ws.getCell("P6").value = "No. LBM/LBK";
  ws.mergeCells("Q6:Q7");
  ws.getCell("Q6").value = "Keterangan";

  for (let r = 6; r <= 7; r++) {
    const hdr = ws.getRow(r);
    hdr.font = { name: "Arial", size: 8, bold: true };
    hdr.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= 17; c++) {
      hdr.getCell(c).border = thinBorder;
      hdr.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF2CC" } };
    }
  }

  let rowIdx = 8;
  data.forEach((item, idx) => {
    const row = ws.getRow(rowIdx);
    row.values = [
      idx + 1,
      item.checkDate,
      item.supplierName,
      item.itemName,
      item.itemCode || "-",
      item.materialType,
      item.baseColor || "-",
      item.dimension || "-",
      item.totalQty,
      item.sampleQty,
      item.passedQty,
      item.passedCondition || "-",
      item.passedSpec || "-",
      item.failedQty,
      item.failedCondition || "-",
      item.lbmNo || "-",
      item.notes || "-",
    ];
    row.font = { name: "Arial", size: 8 };
    for (let c = 1; c <= 17; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = {
        horizontal: [3, 4, 6, 17].includes(c) ? "left" : "center",
        vertical: "middle",
        wrapText: true,
      };
    }
    rowIdx++;
  });

  rowIdx += 1;
  ws.getCell(`A${rowIdx}`).value = "Keterangan : Kondisi baik (plastik / kardus / jerigen / pallet tidak sobek, bersih, kering, tidak bau, sesuai spesifikasi)";
  ws.getCell(`A${rowIdx}`).font = { name: "Arial", size: 8, italic: true };

  appendSignatureBox(ws, rowIdx + 2, "K", "L", 11, 12, "Diketahui Oleh,", "QC", sample?.qcName, sample?.qcDate);
  appendSignatureBox(ws, rowIdx + 2, "N", "O", 14, 15, "Diverifikasi Oleh,", "QA", sample?.qaName, sample?.qaDate);

  ws.getCell(`A${rowIdx + 7}`).value = `Revisi ${revCode}`;
  ws.getCell(`A${rowIdx + 7}`).font = { name: "Arial", size: 8, italic: true };

  ws.columns = [
    { width: 5 }, { width: 11 }, { width: 18 }, { width: 20 }, { width: 15 },
    { width: 14 }, { width: 12 }, { width: 13 }, { width: 10 }, { width: 9 },
    { width: 10 }, { width: 13 }, { width: 13 }, { width: 10 }, { width: 13 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-${docCode}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function exportCASExcel(
  data: ArmadaCheckItem[],
  filterMonth?: string
): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const sample = data[0];
  const docCode = sample?.documentCode || "QC-007-CAS";
  const revCode = sample?.revisionCode || "02";
  const certLine = company?.certificationCodes || company?.certificationLine || "";

  const ws = workbook.addWorksheet("QC-007-CAS", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyMannaExcelHeaderFooter(ws, { docCode, revision: revCode, company });

  ws.mergeCells("A1:K1");
  ws.getCell("A1").value = [company?.companyName, certLine].filter(Boolean).join(" | ");
  ws.getCell("A1").font = { name: "Arial", size: 8, bold: true };
  ws.mergeCells("L1:O1");
  ws.getCell("L1").value = docCode;
  ws.getCell("L1").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("L1").alignment = { horizontal: "right" };

  ws.mergeCells("A2:O2");
  ws.getCell("A2").value = "Checklist Armada Supplier";
  ws.getCell("A2").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A3:O3");
  ws.getCell("A3").value = "(CAS)";
  ws.getCell("A3").font = { name: "Arial", size: 11, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A4").value = `Periode: ${filterMonth || sample?.checkDate?.slice(0, 7) || "-"}`;
  ws.getRow(4).font = { name: "Arial", size: 9, bold: true };

  // Tabel lengkap mencakup Identitas Pengemudi (8 field), Armada, Barang Mencurigakan (3), Kebersihan (5 item, tanpa Terpal)
  ws.getRow(6).values = [
    "No", "Tanggal", "KTP/SIM & No. Identitas", "Nama Lengkap", "TTL",
    "Jenis Kelamin / Agama / Status", "Alamat & Masa Berlaku",
    "Asal Perusahaan", "Barang yang dibawa", "Nomor Polisi & Jenis Armada",
    "Ruang Kemudi", "Bagian bawah kendaraan", "Bagian dalam kendaraan",
    "Kebersihan (Lantai/Dinding Ka-Ki/Atap/Pintu)", "Status / Keterangan",
  ];
  const hdr = ws.getRow(6);
  hdr.font = { name: "Arial", size: 8, bold: true };
  hdr.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  for (let c = 1; c <= 15; c++) {
    hdr.getCell(c).border = thinBorder;
    hdr.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9E1F2" } };
  }

  let rowIdx = 7;
  const ck = (v?: boolean) => (v ? "✓" : "✗");
  data.forEach((item, idx) => {
    const ttl = [item.birthPlace, item.birthDate].filter(Boolean).join(", ") || "-";
    const personal = [item.gender, item.religion, item.maritalStatus].filter(Boolean).join(" / ") || "-";
    const addrExp = `${item.address || "-"} (Berlaku: ${item.idExpiry || "-"})`;
    const vehInfo = `${item.licensePlate || "-"} / ${item.vehicleType || "-"}`;
    const cleanStr = `L:${ck(item.floorClean)} Ka:${ck(item.wallRightClean)} Ki:${ck(item.wallLeftClean)} A:${ck(item.ceilingClean)} P:${ck(item.doorClean)}`;

    const row = ws.getRow(rowIdx);
    row.values = [
      idx + 1,
      item.checkDate,
      `${item.idType || "KTP/SIM"}: ${item.idNumber || "-"}`,
      item.driverName,
      ttl,
      personal,
      addrExp,
      item.companyOrigin || "-",
      item.cargoDesc || "-",
      vehInfo,
      item.cabinSafe ? "Aman" : "Temuan",
      item.undercarriageSafe ? "Aman" : "Temuan",
      item.cargoAreaSafe ? "Aman" : "Temuan",
      cleanStr,
      (() => {
        let remarksText = item.notes || "";
        if (!remarksText && item.rowRemarks) {
          try {
            const parsed = JSON.parse(item.rowRemarks) as Record<string, string>;
            remarksText = Object.values(parsed).filter((v) => String(v || "").trim()).join("; ");
          } catch {
            remarksText = item.rowRemarks;
          }
        }
        return `${item.overallStatus.toUpperCase()}${remarksText ? ` (${remarksText})` : ""}`;
      })(),
    ];
    row.font = { name: "Arial", size: 8 };
    for (let c = 1; c <= 15; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = {
        horizontal: [3, 4, 7, 8, 9, 15].includes(c) ? "left" : "center",
        vertical: "middle",
        wrapText: true,
      };
    }
    rowIdx++;
  });

  rowIdx += 1;
  ws.getCell(`A${rowIdx}`).value = "Catatan:";
  ws.getCell(`A${rowIdx}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`A${rowIdx + 1}`).value = "- Jika ditemukan barang / bahan mencurigakan selama pemeriksaan armada segera laporkan ke QA untuk tindakan lebih lanjut.";
  ws.getCell(`A${rowIdx + 2}`).value = "- Jika kebersihan kendaraan (Lantai, Dinding Kanan, Dinding Kiri, Atap, Pintu) tidak sesuai standar, lakukan pembersihan atau penolakan armada sesuai prosedur.";
  ws.getCell(`A${rowIdx + 1}`).font = { name: "Arial", size: 8, italic: true };
  ws.getCell(`A${rowIdx + 2}`).font = { name: "Arial", size: 8, italic: true };

  appendSignatureBox(ws, rowIdx + 4, "K", "L", 11, 12, "Dibuat Oleh,", "QC", sample?.qcName, sample?.qcDate);
  appendSignatureBox(ws, rowIdx + 4, "N", "O", 14, 15, "Diverifikasi Oleh,", "QA", sample?.qaName, sample?.qaDate);

  ws.getCell(`A${rowIdx + 9}`).value = `Revisi ${revCode}`;
  ws.getCell(`A${rowIdx + 9}`).font = { name: "Arial", size: 8, italic: true };

  ws.columns = [
    { width: 5 }, { width: 11 }, { width: 18 }, { width: 16 }, { width: 16 },
    { width: 18 }, { width: 22 }, { width: 16 }, { width: 16 }, { width: 16 },
    { width: 11 }, { width: 12 }, { width: 12 }, { width: 24 }, { width: 20 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-${docCode}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 14. Export Laporan Brontol (KSB) & Retur Supplier
// ─────────────────────────────────────────────────────────────────────────────

export async function exportBrontolExcel(
  data: BrontolReportItem[],
  returnsData: RejectReturnItem[] = [],
  filterMonth?: string
): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws1 = workbook.addWorksheet("Laporan Brontol", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyMannaExcelHeaderFooter(ws1, { docCode: "KSB-BRT", revision: "00", company });

  ws1.mergeCells("A1:L1");
  ws1.getCell("A1").value = "LAPORAN PRODUK REJECT / BRONTOL & DISPOSISI";
  ws1.getCell("A1").font = { name: "Arial", size: 13, bold: true };
  ws1.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws1.getCell("A2").value = `${company?.companyName ? `${company.companyName} | ` : ""}Periode: ${filterMonth || "-"}`;
  ws1.getRow(2).font = { name: "Arial", size: 9, bold: true };

  ws1.getRow(4).values = [
    "No", "No. Laporan", "Tanggal", "Sumber Stage", "Produk", "Batch",
    "Jenis Bahan", "Qty", "Satuan", "Alasan Defect", "Disposisi", "Status / QC",
  ];
  const hdr1 = ws1.getRow(4);
  hdr1.font = { name: "Arial", size: 9, bold: true };
  hdr1.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  for (let c = 1; c <= 12; c++) {
    hdr1.getCell(c).border = thinBorder;
    hdr1.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFCE4D6" } };
  }

  let r1 = 5;
  data.forEach((item, idx) => {
    const row = ws1.getRow(r1);
    row.values = [
      idx + 1, item.reportNo, item.reportDate, item.sourceStage,
      item.productName, item.batchNo, item.materialType, item.quantity,
      item.unit, item.defectReason, item.actionDisposition,
      `${item.status.toUpperCase()} (${item.qcInspectorName || "-"})`,
    ];
    row.font = { name: "Arial", size: 8 };
    for (let c = 1; c <= 12; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = {
        horizontal: [5, 10, 12].includes(c) ? "left" : "center",
        vertical: "middle",
        wrapText: true,
      };
    }
    r1++;
  });
  appendQASignatureBlock(ws1, r1 + 1, "J", "L", 10, 12);
  ws1.columns = [
    { width: 5 }, { width: 16 }, { width: 12 }, { width: 18 }, { width: 22 }, { width: 15 },
    { width: 11 }, { width: 10 }, { width: 9 }, { width: 26 }, { width: 16 }, { width: 20 },
  ];

  const ws2 = workbook.addWorksheet("Retur Supplier", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyMannaExcelHeaderFooter(ws2, { docCode: "RTR-SUP", revision: "00", company });

  ws2.mergeCells("A1:K1");
  ws2.getCell("A1").value = "LAPORAN RETUR BARANG REJECT KE SUPPLIER";
  ws2.getCell("A1").font = { name: "Arial", size: 13, bold: true };
  ws2.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws2.getRow(3).values = [
    "No", "No. Retur", "Tanggal", "Supplier", "Produk", "Batch",
    "Qty Retur", "Satuan", "Alasan Retur", "Armada / Driver", "Status / Approved",
  ];
  const hdr2 = ws2.getRow(3);
  hdr2.font = { name: "Arial", size: 9, bold: true };
  hdr2.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  for (let c = 1; c <= 11; c++) {
    hdr2.getCell(c).border = thinBorder;
    hdr2.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9E1F2" } };
  }

  let r2 = 4;
  returnsData.forEach((ret, idx) => {
    const row = ws2.getRow(r2);
    row.values = [
      idx + 1, ret.returnNo, ret.returnDate, ret.supplierName, ret.productName,
      ret.batchNo, ret.returnQuantity, ret.unit, ret.returnReason,
      `${ret.vehicleNumber || "-"} / ${ret.driverName || "-"}`,
      `${ret.status.toUpperCase()} (${ret.approvedBy || ret.preparedBy || "-"})`,
    ];
    row.font = { name: "Arial", size: 8 };
    for (let c = 1; c <= 11; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = {
        horizontal: [4, 5, 9, 11].includes(c) ? "left" : "center",
        vertical: "middle",
        wrapText: true,
      };
    }
    r2++;
  });
  appendQASignatureBlock(ws2, r2 + 1, "I", "K", 9, 11, returnsData[0]?.approvedBy);
  ws2.columns = [
    { width: 5 }, { width: 16 }, { width: 12 }, { width: 20 }, { width: 22 }, { width: 15 },
    { width: 11 }, { width: 9 }, { width: 26 }, { width: 20 }, { width: 22 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Laporan-Brontol-Retur-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 15. Export Form PRO-008-CPA Rev. 00 (Catatan Pembersihan Alat)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportCPAExcel(
  data: EquipmentCleaningItem[],
  filterMonth?: string
): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("PRO-008-CPA", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  const sample = data[0];
  applyMannaExcelHeaderFooter(ws, { docCode: "PRO-008-CPA", revision: sample?.revisionCode || "00", company });

  ws.mergeCells("A1:M1");
  ws.getCell("A1").value = "CATATAN PEMBERSIHAN ALAT PRODUKSI (PRO-008-CPA Rev. 00)";
  ws.getCell("A1").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A2").value = `${company?.companyName ? `${company.companyName} | ` : ""}Periode: ${filterMonth || sample?.checkMonth || "-"}`;
  ws.getRow(2).font = { name: "Arial", size: 9, bold: true };

  ws.getRow(4).values = [
    "No", "Tanggal", "Ruangan", "Nama Alat / Mesin", "Jenis Pembersihan",
    "Metode", "Sanitizer", "Jam", "Kondisi Sebelum", "Kondisi Sesudah",
    "Terverifikasi", "Operator / QC", "Status",
  ];
  const hdr = ws.getRow(4);
  hdr.font = { name: "Arial", size: 9, bold: true };
  hdr.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  for (let c = 1; c <= 13; c++) {
    hdr.getCell(c).border = thinBorder;
    hdr.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2EFDA" } };
  }

  let rowIdx = 5;
  data.forEach((it, idx) => {
    const row = ws.getRow(rowIdx);
    row.values = [
      idx + 1, it.checkDate, it.room, `${it.equipmentName}${it.machineNo ? ` (${it.machineNo})` : ""}`,
      it.cleaningType, it.cleaningMethod || "-", it.sanitizerUsed || "-",
      `${it.startTime}-${it.endTime}`, it.preCleanCondition || "-", it.postCleanCondition || "-",
      it.isCleanVerified ? "YA" : "TIDAK", `${it.operatorName} / ${it.qcVerifierName || "-"}`,
      it.overallStatus === "passed" ? "LOLOS" : "CUCI ULANG",
    ];
    row.font = { name: "Arial", size: 8 };
    for (let c = 1; c <= 13; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = {
        horizontal: [3, 4, 6, 9, 10, 12].includes(c) ? "left" : "center",
        vertical: "middle",
        wrapText: true,
      };
    }
    rowIdx++;
  });

  appendQASignatureBlock(ws, rowIdx + 1, "K", "M", 11, 13, sample?.qaVerifiedBy, sample?.qaVerifiedDate);
  ws.columns = [
    { width: 5 }, { width: 12 }, { width: 15 }, { width: 22 }, { width: 16 },
    { width: 18 }, { width: 16 }, { width: 13 }, { width: 18 }, { width: 18 },
    { width: 11 }, { width: 22 }, { width: 13 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-PRO-008-CPA-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 16. Export Form QA-044-LST Rev. 00 (Traceability Report C.1–C.6)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportQA044LSTExcel(report: QA044LSTReport): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("QA-044-LST", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyMannaExcelHeaderFooter(ws, { docCode: "QA-044-LST", revision: report.revisionCode || "00", company });

  ws.mergeCells("A1:I1");
  ws.getCell("A1").value = `LAPORAN TRACEABILITY KODE BARANG (${report.documentCode} Rev. ${report.revisionCode})`;
  ws.getCell("A1").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A2").value = `Lot/Batch: ${report.lotOrBatch} | Arah: ${report.direction.toUpperCase()} | Total Record: ${report.summary.totalRecords}`;
  ws.getRow(2).font = { name: "Arial", size: 9, bold: true };

  ws.getRow(4).values = ["Tahap", "Kode Form", "No. Dokumen", "Tanggal", "Batch", "Produk / Item", "Pihak Terkait", "Status / Keputusan", "Ringkasan Hasil"];
  const hdr = ws.getRow(4);
  hdr.font = { name: "Arial", size: 9, bold: true };
  hdr.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  for (let c = 1; c <= 9; c++) {
    hdr.getCell(c).border = thinBorder;
    hdr.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9E1F2" } };
  }

  const sections: { label: string; rows: QA044TraceDoc[] }[] = [
    { label: "C.1 Incoming (PBD/CAS/PBK)", rows: report.c1Incoming || [] },
    { label: "C.2 Produksi (MNA/MNO/MNC/MPN/LHP)", rows: report.c2Production || [] },
    { label: "C.3 Kemas & Metal (PLK/PJD/PJC/VMD/MPD)", rows: report.c3PackagingMetal || [] },
    { label: "C.4 Serah Terima (LST)", rows: report.c4Handover || [] },
    { label: "C.5 Ekspor / DO & CCO", rows: report.c5Delivery || [] },
    { label: "C.6 Deviasi / Brontol & Retur", rows: report.c6Deviations || [] },
  ];

  let r = 5;
  sections.forEach((sec) => {
    sec.rows.forEach((doc) => {
      const row = ws.getRow(r);
      row.values = [
        sec.label,
        doc.documentCode,
        doc.documentNo,
        doc.date,
        doc.batchNo || "-",
        doc.productName || "-",
        doc.party || "-",
        [doc.status, doc.decision].filter(Boolean).join(" / ") || "-",
        doc.resultSummary || "-",
      ];
      row.font = { name: "Arial", size: 8 };
      for (let c = 1; c <= 9; c++) {
        row.getCell(c).border = thinBorder;
        row.getCell(c).alignment = { horizontal: c === 1 || c === 6 || c === 9 ? "left" : "center", vertical: "middle", wrapText: true };
      }
      r++;
    });
  });

  appendQASignatureBlock(ws, r + 1, "G", "I", 7, 9);
  ws.columns = [
    { width: 28 }, { width: 14 }, { width: 18 }, { width: 12 }, { width: 15 },
    { width: 22 }, { width: 20 }, { width: 18 }, { width: 32 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `QA-044-LST-${report.lotOrBatch}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 17. Export QC Multi-Form Summary Report
// ─────────────────────────────────────────────────────────────────────────────

export async function exportQCSummaryExcel(summary: QCReportSummary): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company?.companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("Ringkasan Mutu QC", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyMannaExcelHeaderFooter(ws, { docCode: "QA-SUM-QC", revision: "00", company });

  const compSuffix = company?.companyName ? ` (${company.companyName.toUpperCase()})` : "";
  ws.mergeCells("A1:H1");
  ws.getCell("A1").value = `LAPORAN RINGKASAN MUTU MULTI-FORM QC${compSuffix}`;
  ws.getCell("A1").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A2").value = `Periode: ${summary.periodFrom || "Semua"} s/d ${summary.periodTo || "Semua"} | Total Record: ${summary.totalRecords} | Overall Pass Rate: ${summary.overallPassRate.toFixed(1)}%`;
  ws.getRow(2).font = { name: "Arial", size: 9, bold: true };

  ws.getRow(4).values = ["No", "Kode Form", "Nama Form", "Kategori", "Total", "Lolos", "Gagal / Tindakan", "Pass Rate (%)"];
  const hdr = ws.getRow(4);
  hdr.font = { name: "Arial", size: 9, bold: true };
  hdr.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  for (let c = 1; c <= 8; c++) {
    hdr.getCell(c).border = thinBorder;
    hdr.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2EFDA" } };
  }

  let r = 5;
  summary.forms.forEach((f, idx) => {
    const row = ws.getRow(r);
    row.values = [
      idx + 1, f.formCode, f.formName, f.category,
      f.totalCount, f.passedCount, f.failedCount, `${f.passRatePercent.toFixed(1)}%`,
    ];
    row.font = { name: "Arial", size: 9 };
    for (let c = 1; c <= 8; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { horizontal: c === 3 || c === 4 ? "left" : "center", vertical: "middle" };
    }
    r++;
  });

  appendQASignatureBlock(ws, r + 1, "F", "H", 6, 8);
  ws.columns = [
    { width: 5 }, { width: 15 }, { width: 32 }, { width: 22 },
    { width: 11 }, { width: 11 }, { width: 16 }, { width: 14 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `QC-Summary-Report-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
