import ExcelJS from "exceljs";
import {
  SterilizationTempItem,
  LiquidPackagingVisualItem,
  MetalVerificationItem,
  LiquidSugarProcessingItem,
  LiquidSugarFinishedGoodsItem,
  LiquidSugarWashVerificationItem,
  LiquidSugarCoolingItem,
  DrumClosureMonitoringItem,
} from "../api/qc";
import {
  DocumentCompanyHeader,
  getCachedDocumentCompanyHeader,
  getDocumentCompanyHeader,
} from "@/lib/utils/document-company-header";

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin" },
  left: { style: "thin" },
  bottom: { style: "thin" },
  right: { style: "thin" },
};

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

const MONTHS_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function fmtMonthYear(monthStr?: string): string {
  if (!monthStr || !/^\d{4}-\d{2}/.test(monthStr)) return monthStr || "-";
  const [yr, mo] = monthStr.split("-");
  const idx = parseInt(mo, 10) - 1;
  return `${MONTHS_ID[idx] || mo} / ${yr}`;
}

function splitMonthYear(monthStr?: string): { monthName: string; year: string } {
  if (!monthStr || !/^\d{4}-\d{2}/.test(monthStr)) {
    return { monthName: monthStr || "-", year: "-" };
  }
  const [yr, mo] = monthStr.split("-");
  const idx = parseInt(mo, 10) - 1;
  return { monthName: MONTHS_ID[idx] || mo, year: yr };
}

function styleHeaderRange(ws: ExcelJS.Worksheet, startRow: number, endRow: number, colCount: number, fillHex = "FFEFEFEF") {
  for (let r = startRow; r <= endRow; r++) {
    const row = ws.getRow(r);
    row.font = { name: "Arial", size: 9, bold: true };
    row.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let c = 1; c <= colCount; c++) {
      const cell = row.getCell(c);
      cell.border = thinBorder;
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillHex } };
    }
  }
}

function applyCompanyExcelHeaderFooter(
  ws: ExcelJS.Worksheet,
  opts: {
    docCode: string;
    revision: string;
    fairtradeStatus?: string;
    certifications?: string;
    company?: DocumentCompanyHeader | null;
  }
) {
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

function appendSignatureBox(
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
) {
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

function appendQASignatureBlock(
  ws: ExcelJS.Worksheet,
  startRow: number,
  colStartLetter: string,
  colEndLetter: string,
  colStartIdx: number,
  colEndIdx: number,
  qaName?: string,
  qaDate?: string
) {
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

// 1. Export Form QC-057-MSS (Monitoring Suhu Sterilisasi)
export async function exportMSSExcel(
  data: SterilizationTempItem[],
  stage: "tahap_1" | "tahap_2" | "all" = "all",
  filterMonth?: string
): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const companyName = company?.companyName || "";
  const certLine = company?.certificationCodes || company?.certificationLine || "";
  const docCode = data[0]?.documentCode || "QC-057-MSS";
  const revCode = data[0]?.revisionCode || "00";
  const ftStatus = data[0]?.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE";
  const minTemp = data[0]?.minTempThreshold && data[0].minTempThreshold > 0 ? data[0].minTempThreshold : 70;
  const minDur = data[0]?.minDurationThreshold && data[0].minDurationThreshold > 0 ? data[0].minDurationThreshold : 45;

  const wb = new ExcelJS.Workbook();
  wb.creator = companyName || "One ERP";
  const ws = wb.addWorksheet("Monitoring Suhu Sterilisasi", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyCompanyExcelHeaderFooter(ws, { docCode, revision: revCode, fairtradeStatus: ftStatus, company });

  ws.mergeCells("A1:H1");
  ws.getCell("A1").value = companyName;
  ws.getCell("A1").font = { name: "Arial", size: 10, bold: true };
  ws.mergeCells("I1:K1");
  ws.getCell("I1").value = `${docCode} | ${ftStatus}`;
  ws.getCell("I1").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("I1").alignment = { horizontal: "right" };

  ws.mergeCells("A2:H2");
  ws.getCell("A2").value = certLine;
  ws.getCell("A2").font = { name: "Arial", size: 8, italic: true };

  ws.mergeCells("A3:K3");
  ws.getCell("A3").value = "MONITORING SUHU STERILISASI";
  ws.getCell("A3").font = { name: "Arial", size: 14, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A4:K4");
  ws.getCell("A4").value = `(MSS)${stage !== "all" ? ` — ${stage === "tahap_2" ? "Tahap 2" : "Tahap 1"}` : ""}`;
  ws.getCell("A4").font = { name: "Arial", size: 11, bold: true };
  ws.getCell("A4").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A6").value = `Bulan / Tahun : ${fmtMonthYear(filterMonth || data[0]?.checkMonth)}`;
  ws.getCell("A6").font = { name: "Arial", size: 10, bold: true };

  ws.mergeCells("A7:A8"); ws.getCell("A7").value = "HARI/ TANGGAL";
  ws.mergeCells("B7:B8"); ws.getCell("B7").value = "KEMASAN";
  ws.mergeCells("C7:D7"); ws.getCell("C7").value = "AWAL";
  ws.getCell("C8").value = "WAKTU (WIB)";
  ws.getCell("D8").value = "SUHU (°C)";
  ws.mergeCells("E7:F7"); ws.getCell("E7").value = "HEATING";
  ws.getCell("E8").value = "WAKTU (WIB)";
  ws.getCell("F8").value = "SUHU (°C)";
  ws.mergeCells("G7:H7"); ws.getCell("G7").value = "AKHIR";
  ws.getCell("G8").value = "WAKTU (WIB)";
  ws.getCell("H8").value = "SUHU (°C)";
  ws.mergeCells("I7:I8"); ws.getCell("I7").value = "PERMASALAHAN";
  ws.mergeCells("J7:J8"); ws.getCell("J7").value = "TINDAKAN";
  ws.mergeCells("K7:K8"); ws.getCell("K7").value = "Paraf QC";

  styleHeaderRange(ws, 7, 8, 11);

  let rowIdx = 9;
  for (const item of data) {
    const row = ws.getRow(rowIdx);
    row.values = [
      item.checkDate,
      item.packagingType,
      item.initialTime,
      item.initialTemp,
      item.heatingTime,
      item.heatingTemp,
      item.finalTime,
      item.finalTemp,
      item.issues || "-",
      item.actionTaken || "-",
      item.qcName || "-",
    ];
    row.font = { name: "Arial", size: 9 };
    for (let c = 1; c <= 11; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { horizontal: c <= 8 || c === 11 ? "center" : "left", vertical: "middle" };
    }
    rowIdx++;
  }

  rowIdx += 2;
  ws.getCell(`A${rowIdx}`).value = "Keterangan : - Awal yaitu ketika mesin sterilisasi dinyalakan";
  ws.getCell(`A${rowIdx + 1}`).value = `- Heating yaitu ketika suhu telah mencapai ${minTemp}°C, minimal ${minDur} menit`;
  ws.getCell(`A${rowIdx + 2}`).value = `- Akhir yaitu ketika mencapai ${minDur} menit`;
  for (let i = 0; i < 3; i++) ws.getCell(`A${rowIdx + i}`).font = { name: "Arial", size: 8, italic: true };
  ws.getCell(`K${rowIdx + 3}`).value = `Revisi ${revCode}`;
  ws.getCell(`K${rowIdx + 3}`).font = { name: "Arial", size: 8, italic: true };
  ws.getCell(`K${rowIdx + 3}`).alignment = { horizontal: "right" };

  ws.columns = [
    { width: 14 }, { width: 22 }, { width: 12 }, { width: 11 },
    { width: 12 }, { width: 11 }, { width: 12 }, { width: 11 },
    { width: 22 }, { width: 22 }, { width: 14 },
  ];

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-${docCode}-${stage}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// 2. Export Form QC-041-PVK Rev. 01 (Pengecekan Visual Kemasan Primer Gula Cair)
export async function exportPVKExcel(data: LiquidPackagingVisualItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const companyName = company?.companyName || "";
  const certLine = company?.certificationCodes || company?.certificationLine || "";
  const docCode = data[0]?.documentCode || "QC-041-PVK";
  const revCode = data[0]?.revisionCode || "01";
  const { monthName, year } = splitMonthYear(filterMonth || data[0]?.checkMonth);

  const wb = new ExcelJS.Workbook();
  wb.creator = companyName || "One ERP";
  const ws = wb.addWorksheet("QC-041-PVK", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyCompanyExcelHeaderFooter(ws, { docCode, revision: revCode, fairtradeStatus: data[0]?.fairtradeStatus, company });

  ws.mergeCells("A1:H1");
  ws.getCell("A1").value = companyName;
  ws.getCell("A1").font = { name: "Arial", size: 9, bold: true };
  ws.mergeCells("I1:J1");
  ws.getCell("I1").value = docCode;
  ws.getCell("I1").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("I1").alignment = { horizontal: "right" };

  ws.mergeCells("A2:H2");
  ws.getCell("A2").value = certLine;
  ws.getCell("A2").font = { name: "Arial", size: 8, italic: true };

  ws.mergeCells("A3:J3");
  ws.getCell("A3").value = "PENGECEKAN VISUAL KEMASAN PRIMER GULA CAIR (PVK)";
  ws.getCell("A3").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A5").value = `Penanggung jawab : ${data[0]?.picResponsible || "-"}`;
  ws.getCell("A6").value = `Bulan : ${monthName}`;
  ws.getCell("A7").value = `Tahun : ${year}`;
  for (const addr of ["A5", "A6", "A7"]) {
    ws.getCell(addr).font = { name: "Arial", size: 10, bold: true };
  }

  const headers = [
    "HARI/ TANGGAL", "JENIS KEMASAN", "JUMLAH", "NAMA BUYER", "STERILISASI",
    "KONDISI KEMASAN (B/K)", "TEMUAN", "TINDAKAN", "NAMA/ PARAF PIC", "PARAF QC",
  ];
  ws.getRow(8).values = headers;
  styleHeaderRange(ws, 8, 8, 10, "FFD9E1F2");

  let rowIdx = 9;
  for (const it of data) {
    const row = ws.getRow(rowIdx);
    row.values = [
      it.checkDate,
      it.packagingType,
      it.quantity,
      it.buyerName || "-",
      it.sterilizationInfo || "-",
      it.packagingCondition,
      it.findings || "-",
      it.actionTaken || "-",
      it.picName,
      it.qcName || "-",
    ];
    row.font = { name: "Arial", size: 9 };
    for (let c = 1; c <= 10; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { horizontal: [1, 3, 6, 9, 10].includes(c) ? "center" : "left", vertical: "middle" };
    }
    rowIdx++;
  }

  rowIdx += 2;
  ws.getCell(`A${rowIdx}`).value = "* Kondisi : B (Bersih), K(Kotor)";
  ws.getCell(`A${rowIdx}`).font = { name: "Arial", size: 8, italic: true };

  // Bordered signatures: Diketahui Oleh (QC) | Diverifikasi Oleh (QA)
  appendSignatureBox(
    ws,
    rowIdx,
    "G",
    "H",
    7,
    8,
    "Diketahui Oleh :",
    "QC",
    data[0]?.qcKnownBy || data[0]?.qcName,
    data[0]?.qcKnownDate
  );
  appendSignatureBox(
    ws,
    rowIdx,
    "I",
    "J",
    9,
    10,
    "Diverifikasi Oleh :",
    "QA",
    data[0]?.qaVerifiedBy,
    data[0]?.qaVerifiedDate
  );

  ws.getCell(`A${rowIdx + 6}`).value = `Revisi ${revCode}`;
  ws.getCell(`A${rowIdx + 6}`).font = { name: "Arial", size: 8, italic: true };

  ws.columns = [
    { width: 14 }, { width: 20 }, { width: 10 }, { width: 18 }, { width: 18 },
    { width: 16 }, { width: 20 }, { width: 20 }, { width: 16 }, { width: 14 },
  ];

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-${docCode}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// 3. Export Form QC-017-VMD Rev. 01 Gula Cair
export async function exportVMDGulaCairExcel(data: MetalVerificationItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const companyName = company?.companyName || "";
  const certLine = company?.certificationCodes || company?.certificationLine || "";
  const docCode = data[0]?.documentCode || "QC-017-VMD";
  const revCode = data[0]?.revisionCode || "01";
  const ftStatus = data[0]?.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE";

  const wb = new ExcelJS.Workbook();
  wb.creator = companyName || "One ERP";
  const ws = wb.addWorksheet("Revisi 01 GULA CAIR (OK)", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyCompanyExcelHeaderFooter(ws, { docCode, revision: revCode, fairtradeStatus: ftStatus, company });

  ws.mergeCells("A1:F1");
  ws.getCell("A1").value = companyName;
  ws.getCell("A1").font = { name: "Arial", size: 10, bold: true };
  ws.mergeCells("G1:H1");
  ws.getCell("G1").value = `${docCode} | ${ftStatus}`;
  ws.getCell("G1").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("G1").alignment = { horizontal: "right" };
  ws.getCell("I1").value = "CCP";
  ws.getCell("I1").font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFF0000" } };
  ws.getCell("I1").alignment = { horizontal: "center" };

  ws.mergeCells("A2:F2");
  ws.getCell("A2").value = certLine;
  ws.getCell("A2").font = { name: "Arial", size: 8, italic: true };

  ws.mergeCells("A3:I3");
  ws.getCell("A3").value = "CATATAN VERIFIKASI METAL DETECTOR (VMD) — GULA CAIR";
  ws.getCell("A3").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A5").value = `Lokasi : ${data[0]?.location || "Gula Cair"}`;
  ws.getCell("E5").value = `Bulan/Tahun : ${fmtMonthYear(filterMonth || data[0]?.checkMonth)}`;
  ws.getCell("A5").font = { name: "Arial", size: 10, bold: true };
  ws.getCell("E5").font = { name: "Arial", size: 10, bold: true };

  ws.getRow(7).values = [
    "Monitoring ke (1/2/3 jam...)", "Tes piece (Fe/Non Fe/SS)", "Tgl:", "Jam",
    "Ket (Alarm)", "Ket (Conveyor)", "Tindakan Perbaikan", "Paraf PIC", "Paraf QC",
  ];
  styleHeaderRange(ws, 7, 7, 9);

  const formatPieceLabel = (prefix: "Fe" | "Non-Fe" | "SS", val: string | undefined, fallback: string) => {
    const raw = (val || fallback).trim();
    if (/^(?:fe|non[\s-]?fe|sus\s*304|ss)\b/i.test(raw)) return raw;
    return `${prefix} : ${raw}`;
  };

  let rowIdx = 8;
  for (const it of data) {
    const pieces = [
      { label: formatPieceLabel("Fe", it.feTestPieceSize, "Fe"), alarm: it.feAlarmTriggered, conv: it.feConveyorStopped },
      { label: formatPieceLabel("Non-Fe", it.nonFeTestPieceSize, "Non Fe"), alarm: it.nonFeAlarmTriggered, conv: it.nonFeConveyorStopped },
      { label: formatPieceLabel("SS", it.ssTestPieceSize, "SS"), alarm: it.ssAlarmTriggered, conv: it.ssConveyorStopped },
    ];
    for (const p of pieces) {
      const row = ws.getRow(rowIdx);
      row.values = [
        `Monitoring ke-${it.monitoringRound}`,
        p.label,
        it.checkDate,
        it.checkTime,
        p.alarm ? "Bunyi (√)" : "Tidak Bunyi (X)",
        p.conv ? "Berhenti (√)" : "Tidak Berhenti (X)",
        it.correctiveAction || "-",
        it.picName,
        it.qcVerifierName || "-",
      ];
      row.font = { name: "Arial", size: 9 };
      for (let c = 1; c <= 9; c++) {
        row.getCell(c).border = thinBorder;
        row.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
      }
      rowIdx++;
    }
  }

  // Paraf QC summary row & Note & QA Signature matching template
  const qcRow = ws.getRow(rowIdx);
  qcRow.getCell(1).value = "Paraf QC";
  qcRow.getCell(1).font = { name: "Arial", size: 9, bold: true };
  qcRow.getCell(9).value = data[0]?.qcVerifierName || "-";
  qcRow.getCell(9).alignment = { horizontal: "center" };
  for (let c = 1; c <= 9; c++) {
    qcRow.getCell(c).border = thinBorder;
  }
  rowIdx += 2;

  const sampleFe = data[0]?.feTestPieceSize || "Fe";
  const sampleNonFe = data[0]?.nonFeTestPieceSize || "Non Fe";
  const sampleSs = data[0]?.ssTestPieceSize || "SS";
  ws.getCell(`A${rowIdx}`).value = `Catatan : Ukuran Test Piece Gula Cair : ${sampleFe}, ${sampleNonFe}, dan ${sampleSs}. Monitoring dilakukan setiap 4 jam sekali / awal & akhir.`;
  ws.getCell(`A${rowIdx}`).font = { name: "Arial", size: 8, italic: true };
  ws.getCell(`A${rowIdx + 2}`).value = `Revisi ${revCode}`;
  ws.getCell(`A${rowIdx + 2}`).font = { name: "Arial", size: 8, italic: true };

  appendSignatureBox(
    ws,
    rowIdx,
    "G",
    "I",
    7,
    9,
    "Diketahui oleh",
    "QA",
    data[0]?.qaVerifiedBy,
    data[0]?.qaVerifiedDate
  );

  ws.columns = [
    { width: 20 }, { width: 20 }, { width: 12 }, { width: 10 },
    { width: 16 }, { width: 18 }, { width: 22 }, { width: 14 }, { width: 14 },
  ];

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-${docCode}-GulaCair-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// 4. Export Form QC-014-MNC (Monitoring Proses Pengolahan Gula Cair)
export async function exportMNCExcel(data: LiquidSugarProcessingItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const wb = new ExcelJS.Workbook();
  wb.creator = company?.companyName || "One ERP";
  const ws = wb.addWorksheet("Monitoring Pengolahan MNC", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyCompanyExcelHeaderFooter(ws, { docCode: "QC-014-MNC", revision: "00", company });

  ws.mergeCells("A1:R1");
  ws.getCell("A1").value = "MONITORING PROSES PENGOLAHAN GULA CAIR (MNC)";
  ws.getCell("A1").font = { name: "Arial", size: 14, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A3").value = `Bulan / Tahun : ${fmtMonthYear(filterMonth || data[0]?.checkMonth)}`;
  ws.getCell("A3").font = { name: "Arial", size: 10, bold: true };

  ws.mergeCells("A5:A6"); ws.getCell("A5").value = "HARI/ TANGGAL";
  ws.mergeCells("B5:B6"); ws.getCell("B5").value = "KODE PRODUK";
  ws.mergeCells("C5:G5"); ws.getCell("C5").value = "AWAL";
  ws.getCell("C6").value = "WAKTU (WIB)";
  ws.getCell("D6").value = "SUHU (°C)";
  ws.getCell("E6").value = "KADAR AIR (%)";
  ws.getCell("F6").value = "Brix";
  ws.getCell("G6").value = "pH";
  ws.mergeCells("H5:I5"); ws.getCell("H5").value = "HEATING (CCP 90-95°C)";
  ws.getCell("H6").value = "WAKTU (WIB)";
  ws.getCell("I6").value = "SUHU (°C)";
  ws.mergeCells("J5:N5"); ws.getCell("J5").value = "AKHIR";
  ws.getCell("J6").value = "WAKTU (WIB)";
  ws.getCell("K6").value = "SUHU PRODUK (°C)";
  ws.getCell("L6").value = "KADAR AIR (%)";
  ws.getCell("M6").value = "Brix";
  ws.getCell("N6").value = "pH";
  ws.mergeCells("O5:O6"); ws.getCell("O5").value = "PERMASALAHAN";
  ws.mergeCells("P5:P6"); ws.getCell("P5").value = "TINDAKAN";
  ws.mergeCells("Q5:Q6"); ws.getCell("Q5").value = "PIC / Paraf";
  ws.mergeCells("R5:R6"); ws.getCell("R5").value = "Paraf QC";

  styleHeaderRange(ws, 5, 6, 18);

  let rowIdx = 7;
  for (const it of data) {
    const row = ws.getRow(rowIdx);
    row.values = [
      it.checkDate,
      it.productCode,
      it.initialTime,
      it.initialTemp,
      it.initialMoisture,
      it.initialBrix,
      it.initialPh,
      it.heatingTime,
      it.heatingTemp,
      it.finalTime,
      it.finalProductTemp,
      it.finalMoisture,
      it.finalBrix,
      it.finalPh,
      it.issues || "-",
      it.actionTaken || "-",
      it.picName,
      it.qcName || "-",
    ];
    row.font = { name: "Arial", size: 9 };
    for (let c = 1; c <= 18; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { horizontal: c <= 14 || c >= 17 ? "center" : "left", vertical: "middle" };
    }
    rowIdx++;
  }

  rowIdx += 2;
  ws.getCell(`A${rowIdx}`).value = "Keterangan : - Awal yaitu ketika api mulai dinyalakan";
  ws.getCell(`A${rowIdx + 1}`).value = "- Heating yaitu ketika suhu telah mencapai CCP (90-95°C, minimal 10 menit)";
  ws.getCell(`A${rowIdx + 2}`).value = "- Akhir yaitu ketika produk sudah siap untuk diturunkan (telah melewati batas kritis)";
  for (let i = 0; i < 3; i++) ws.getCell(`A${rowIdx + i}`).font = { name: "Arial", size: 8, italic: true };

  ws.columns = [
    { width: 13 }, { width: 14 },
    { width: 11 }, { width: 10 }, { width: 12 }, { width: 9 }, { width: 8 },
    { width: 11 }, { width: 10 },
    { width: 11 }, { width: 13 }, { width: 12 }, { width: 9 }, { width: 8 },
    { width: 20 }, { width: 20 }, { width: 14 }, { width: 12 },
  ];

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-014-MNC-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// 5. Export Form QC-015-PJC Rev. 02 (Pemeriksaan Kualitas Produk Jadi Gula Cair)
export async function exportPJCExcel(data: LiquidSugarFinishedGoodsItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const companyName = company?.companyName || "";
  const certLine = company?.certificationCodes || company?.certificationLine || "";

  const wb = new ExcelJS.Workbook();
  wb.creator = companyName || "One ERP";
  const ws = wb.addWorksheet("QC-015-PJC", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyCompanyExcelHeaderFooter(ws, { docCode: "QC-015-PJC", revision: "02", company });

  ws.getCell("A1").value = [companyName, certLine].filter(Boolean).join("\n");
  ws.getCell("R1").value = "QC-015-PJC";
  ws.getCell("R1").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("R1").alignment = { horizontal: "right" };

  ws.mergeCells("A2:R2");
  ws.getCell("A2").value = "Pemeriksaan Kualitas Produk Jadi Gula Cair (PJC)";
  ws.getCell("A2").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A4").value = `Bulan/ Tahun : ${fmtMonthYear(filterMonth || data[0]?.checkMonth)}`;
  ws.getCell("A4").font = { name: "Arial", size: 10, bold: true };

  ws.mergeCells("A5:A6"); ws.getCell("A5").value = "Tgl";
  ws.mergeCells("B5:B6"); ws.getCell("B5").value = "Nama Produk";
  ws.mergeCells("C5:C6"); ws.getCell("C5").value = "Kode Barang / Produk";
  ws.mergeCells("D5:D6"); ws.getCell("D5").value = "Kode Bahan";
  ws.mergeCells("E5:O5"); ws.getCell("E5").value = "Pengecekan";
  ws.getCell("E6").value = "Kemasan";
  ws.getCell("F6").value = "Berat";
  ws.getCell("G6").value = "Bentuk";
  ws.getCell("H6").value = "Aroma";
  ws.getCell("I6").value = "Warna*";
  ws.getCell("J6").value = "Rasa";
  ws.getCell("K6").value = "Bebas Benda Asing";
  ws.getCell("L6").value = "Kelarutan";
  ws.getCell("M6").value = "Kadar Air (%)";
  ws.getCell("N6").value = "pH";
  ws.getCell("O6").value = "Brix";
  ws.mergeCells("P5:P6"); ws.getCell("P5").value = "Lolos/ditolak";
  ws.mergeCells("Q5:Q6"); ws.getCell("Q5").value = "Keterangan";
  ws.mergeCells("R5:R6"); ws.getCell("R5").value = "Paraf QC";

  styleHeaderRange(ws, 5, 6, 18);

  const chk = (v: boolean) => (v ? "✓" : "✗");
  let rowIdx = 7;
  for (const it of data) {
    const row = ws.getRow(rowIdx);
    row.values = [
      it.checkDate,
      it.productName,
      it.batchNo,
      it.rawMaterialCode || "-",
      chk(it.checkPackaging),
      it.weightValue !== undefined ? `${chk(it.checkWeight)} (${it.weightValue})` : chk(it.checkWeight),
      chk(it.checkShape),
      chk(it.checkAroma),
      `${it.colorScore} (${it.colorDescription || "Normal"})`,
      chk(it.checkTaste),
      chk(it.checkFreeForeignMatter),
      chk(it.checkSolubility),
      it.moistureContent,
      it.phValue,
      it.brixValue,
      it.inspectionDecision,
      it.notes || "-",
      it.qcPersonnelName,
    ];
    row.font = { name: "Arial", size: 9 };
    for (let c = 1; c <= 18; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { horizontal: [2, 17].includes(c) ? "left" : "center", vertical: "middle" };
    }
    rowIdx++;
  }

  rowIdx += 2;
  ws.getCell(`A${rowIdx}`).value = "• Ceklis apabila dalam keadaan baik pada kolom pengecekan";
  ws.getCell(`A${rowIdx + 1}`).value = "• Bandingkan hasil yang diperoleh dengan Spesifikasi Produk Jadi";
  ws.getCell(`A${rowIdx + 2}`).value = "• Beri label LOLOS / DITOLAK berdasarkan hasil pemeriksaan produk jadi";
  ws.getCell(`A${rowIdx + 3}`).value = "• Warna, beri angka 1 (light brown), 2 (normal), 3 (dark brown)";
  ws.getCell(`P${rowIdx}`).value = `Diverifikasi Oleh QA: ${data[0]?.qaVerifiedBy || "-"}`;
  ws.getCell(`I${rowIdx + 5}`).value = "Rev 02";

  ws.columns = [
    { width: 12 }, { width: 22 }, { width: 15 }, { width: 13 },
    { width: 9 }, { width: 11 }, { width: 9 }, { width: 9 },
    { width: 13 }, { width: 9 }, { width: 14 }, { width: 10 },
    { width: 12 }, { width: 8 }, { width: 8 },
    { width: 13 }, { width: 22 }, { width: 13 },
  ];

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-015-PJC-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// 6. Export Form QC-055-VHC1 Rev. 00 (Verifikasi Hasil Cuci - Ruang Gula Cair)
export async function exportVHCExcel(data: LiquidSugarWashVerificationItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const wb = new ExcelJS.Workbook();
  wb.creator = company?.companyName || "One ERP";
  const ws = wb.addWorksheet("QC-055-VHC1", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyCompanyExcelHeaderFooter(ws, { docCode: "QC-055-VHC1", revision: data[0]?.revisionCode || "00", company });

  ws.mergeCells("A1:K1");
  ws.getCell("A1").value = "Verifikasi Hasil Cuci (VHC) — Ruang Gula Cair (QC-055-VHC1 Rev. 00)";
  ws.getCell("A1").font = { name: "Arial", size: 14, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A3").value = `Penanggung Jawab : ${data[0]?.picResponsible || "-"}`;
  ws.getCell("E3").value = `Bulan : ${fmtMonthYear(filterMonth || data[0]?.checkMonth)}`;
  ws.getCell("I3").value = `Lokasi : ${data[0]?.location || "Gula Cair"}`;
  ["A3", "E3", "I3"].forEach((c) => { ws.getCell(c).font = { name: "Arial", size: 10, bold: true }; });

  ws.getRow(5).values = [
    "Tanggal Pencucian",
    "Kode Barang",
    "1. Suhu Air Tangki (Min 75°C)",
    "2. Sirkulasi Pipa Mulai",
    "2. Sirkulasi Pipa Selesai",
    "Durasi (Min 10 mnt)",
    "3. Bilas Warna (Bening)",
    "3. Bilas Aroma (Normal)",
    "3. Bilas Kotoran (Bebas)",
    "Verifikasi QC",
    "Status / QA",
  ];
  styleHeaderRange(ws, 5, 5, 11);

  let rowIdx = 6;
  for (const it of data) {
    const row = ws.getRow(rowIdx);
    row.values = [
      it.checkDate,
      it.batchNo || "-",
      `${it.waterTempActual} °C (${it.isTempStandardMet ? "OK" : "<75°C"})`,
      it.circulationStartTime,
      it.circulationEndTime,
      `${it.circulationDurationMin} mnt (${it.isCirculationStandardMet ? "OK" : "<10m"})`,
      it.rinseColor,
      it.rinseAroma,
      it.rinseDirt,
      it.qcVerifierName,
      `${it.overallStatus === "passed" ? "LULUS" : "CUCI ULANG"} / ${it.qaVerifiedBy || "-"}`,
    ];
    row.font = { name: "Arial", size: 9 };
    for (let c = 1; c <= 11; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
    }
    rowIdx++;
  }

  rowIdx += 2;
  const notes = [
    "Keterangan :",
    "1. Cek kondisi alat sesuai jenis alat (tidak berkarat, tidak rapuh, tidak retak, kawat mesh tidak sobek/patah)",
    "3. Pembersihan dilakukan setelah alat digunakan dan 1 hari sebelum alat digunakan setelah idle time",
    "4. Apabila mesin tidak dipakai dalam periode 2 minggu, maka mesin wajib dibersihkan dan disanitasi",
    "5. Apabila hasil verifikasi suhu tidak sesuai maka suhu ditingkatkan; bila waktu kontak < 10 menit maka dilanjutkan",
    "6. Apabila hasil pemantauan warna, aroma, dan kotoran belum memenuhi standard maka pembersihan diulangi",
  ];
  notes.forEach((n, idx) => {
    ws.getCell(`A${rowIdx + idx}`).value = n;
    ws.getCell(`A${rowIdx + idx}`).font = { name: "Arial", size: 8, italic: idx > 0, bold: idx === 0 };
  });
  appendQASignatureBlock(ws, rowIdx, "I", "K", 9, 11, data[0]?.qaVerifiedBy);

  ws.columns = [
    { width: 15 }, { width: 14 }, { width: 22 }, { width: 16 }, { width: 16 },
    { width: 16 }, { width: 16 }, { width: 18 }, { width: 20 }, { width: 16 }, { width: 20 },
  ];

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-055-VHC1-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// 7. Export Form QC-051-MPN Rev. 00 (Monitoring Pendinginan Nectar Syrup)
export async function exportMPNExcel(data: LiquidSugarCoolingItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const wb = new ExcelJS.Workbook();
  wb.creator = company?.companyName || "One ERP";
  const ws = wb.addWorksheet("QC-051-MPN", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyCompanyExcelHeaderFooter(ws, { docCode: "QC-051-MPN", revision: data[0]?.revisionCode || "00", company });

  ws.mergeCells("A1:L1");
  ws.getCell("A1").value = "MONITORING PENDINGINAN NECTAR SYRUP / GULA CAIR (QC-051-MPN Rev. 00)";
  ws.getCell("A1").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A3").value = `Bulan : ${fmtMonthYear(filterMonth || data[0]?.checkMonth)}`;
  ws.getCell("A3").font = { name: "Arial", size: 10, bold: true };

  ws.getRow(5).values = [
    "No", "Tanggal", "Kode Barang", "Produk", "Jam Mulai", "Jam Selesai",
    "Suhu Awal (°C)", "Suhu Akhir (°C)", "Suhu Ruang (°C)", "Target Maks (°C)", "Status", "PIC / Verifikator",
  ];
  styleHeaderRange(ws, 5, 5, 12);

  let rowIdx = 6;
  data.forEach((it, idx) => {
    const row = ws.getRow(rowIdx);
    row.values = [
      idx + 1, it.checkDate, it.batchNo, it.productName, it.coolingStartTime, it.coolingEndTime,
      it.initialTemp, it.finalTemp, it.ambientTemp, it.targetTempMax,
      it.isTempStandardMet ? "LOLOS" : "DI ATAS TARGET",
      `${it.picName} / ${it.qcVerifierName || "-"}`,
    ];
    row.font = { name: "Arial", size: 9 };
    for (let c = 1; c <= 12; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { horizontal: c === 4 || c === 12 ? "left" : "center", vertical: "middle" };
    }
    rowIdx++;
  });

  appendQASignatureBlock(ws, rowIdx + 1, "J", "L", 10, 12, data[0]?.qaVerifiedBy, data[0]?.qaVerifiedDate);
  ws.columns = [
    { width: 5 }, { width: 12 }, { width: 15 }, { width: 22 }, { width: 11 }, { width: 11 },
    { width: 13 }, { width: 13 }, { width: 13 }, { width: 13 }, { width: 15 }, { width: 22 },
  ];

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-051-MPN-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// 8. Export Form QC-052-MPD Rev. 00 (Monitoring Penutupan Drum)
export async function exportDrumClosureExcel(data: DrumClosureMonitoringItem[], filterMonth?: string): Promise<void> {
  const company = await getDocumentCompanyHeader().catch(() => null);
  const wb = new ExcelJS.Workbook();
  wb.creator = company?.companyName || "One ERP";
  const ws = wb.addWorksheet("QC-052-MPD", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 },
  });
  applyCompanyExcelHeaderFooter(ws, { docCode: "QC-052-MPD", revision: data[0]?.revisionCode || "00", company });

  ws.mergeCells("A1:L1");
  ws.getCell("A1").value = "MONITORING PENUTUPAN DRUM GULA CAIR (QC-052-MPD Rev. 00)";
  ws.getCell("A1").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A3").value = `Bulan : ${fmtMonthYear(filterMonth || data[0]?.checkMonth)}`;
  ws.getCell("A3").font = { name: "Arial", size: 10, bold: true };

  ws.getRow(5).values = [
    "No", "Tanggal", "Kode Barang", "No. Drum", "Kemasan", "Jam Tutup",
    "No. Segel", "Suhu Tutup (°C)", "Segel Utuh", "Bersih/Kering", "Label Sesuai", "Status / PIC",
  ];
  styleHeaderRange(ws, 5, 5, 12);

  let rowIdx = 6;
  const ck = (v: boolean) => (v ? "✓" : "✗");
  data.forEach((it, idx) => {
    const row = ws.getRow(rowIdx);
    row.values = [
      idx + 1, it.checkDate, it.batchNo, it.drumNo, it.packagingType, it.closureTime,
      it.sealNo || "-", it.tempAtClosure, ck(it.isSealIntact), ck(it.isCleanDry), ck(it.isLabelMatched),
      `${it.overallStatus.toUpperCase()} (${it.picName})`,
    ];
    row.font = { name: "Arial", size: 9 };
    for (let c = 1; c <= 12; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { horizontal: c === 5 || c === 12 ? "left" : "center", vertical: "middle" };
    }
    rowIdx++;
  });

  appendQASignatureBlock(ws, rowIdx + 1, "J", "L", 10, 12, data[0]?.qaVerifiedBy, data[0]?.qaVerifiedDate);
  ws.columns = [
    { width: 5 }, { width: 12 }, { width: 15 }, { width: 12 }, { width: 18 }, { width: 11 },
    { width: 13 }, { width: 13 }, { width: 11 }, { width: 12 }, { width: 12 }, { width: 22 },
  ];

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-052-MPD-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
