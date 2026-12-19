import ExcelJS from "exceljs";
import { MaterialRequisitionItem, LBBReportItem } from "../api/manufacturing";
import { getDocumentCompanyHeader } from "@/lib/utils/document-company-header";

export async function exportBPBExcel(req: MaterialRequisitionItem): Promise<void> {
  const comp = await getDocumentCompanyHeader().catch(() => null);
  const companyName = comp?.companyName || "";
  const certLine = comp?.certificationCodes || comp?.certificationLine || "";
  const docCode = req.documentCode || "GDG-011-BPB";
  const revCode = req.revisionCode || "00";

  const workbook = new ExcelJS.Workbook();
  workbook.creator = companyName || "One ERP";
  workbook.created = new Date();

  const lines = req.lines || [];
  const isLiquid =
    (req.materialCategory || "").toUpperCase().includes("VCO") ||
    (req.materialCategory || "").toUpperCase().includes("CAIR") ||
    lines.some((l) => ["l", "liter", "ltr"].includes((l.uom || "").toLowerCase()));
  const qtyColHeader = isLiquid ? "Jumlah (Liter)" : "Jumlah (KG)";

  const ws = workbook.addWorksheet("BPB", {
    pageSetup: {
      paperSize: 9,
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
    headerFooter: {
      oddHeader: `&L${[companyName, certLine].filter(Boolean).join("\n")}&R${docCode}\nFAIRTRADE / NON FAIRTRADE*`,
      oddFooter: `&LRevisi : ${revCode}`,
    },
  });

  // Kop Surat (rows 1-2)
  ws.mergeCells("A1:C1");
  ws.getCell("A1").value = companyName;
  ws.getCell("A1").font = { name: "Arial", size: 11, bold: true };
  ws.mergeCells("D1:E1");
  ws.getCell("D1").value = docCode;
  ws.getCell("D1").font = { name: "Arial", size: 10, bold: true };
  ws.getCell("D1").alignment = { horizontal: "right", vertical: "middle" };

  ws.mergeCells("A2:C2");
  ws.getCell("A2").value = certLine;
  ws.getCell("A2").font = { name: "Arial", size: 8, italic: true };
  ws.mergeCells("D2:E2");
  ws.getCell("D2").value = req.fairtradeStatus
    ? `${req.fairtradeStatus} (FAIRTRADE / NON FAIRTRADE*)`
    : "FAIRTRADE / NON FAIRTRADE*";
  ws.getCell("D2").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("D2").alignment = { horizontal: "right", vertical: "middle" };

  // Title (rows 4-5)
  ws.mergeCells("A4:E4");
  const titleCell = ws.getCell("A4");
  titleCell.value = "Bon Permintaan Bahan Baku";
  titleCell.font = { name: "Arial", size: 13, bold: true };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A5:E5");
  const subCell = ws.getCell("A5");
  subCell.value = "(BPB)";
  subCell.font = { name: "Arial", size: 11, bold: true };
  subCell.alignment = { horizontal: "center", vertical: "middle" };

  // Meta
  ws.getCell("A7").value = "No. Dokumen";
  ws.getCell("B7").value = `: ${req.requestNo}`;
  ws.getCell("D7").value = "Tanggal";
  ws.getCell("E7").value = `: ${req.requestDate || "-"}`;

  ws.getCell("A8").value = "Departemen / Kategori";
  ws.getCell("B8").value = `: ${req.department || "-"} / ${req.materialCategory || "-"}`;
  ws.getCell("D8").value = "Order / SPK";
  ws.getCell("E8").value = `: ${req.orderNumber || "-"}`;

  for (let r = 7; r <= 8; r++) {
    ws.getRow(r).font = { name: "Arial", size: 9 };
  }

  // Table header (Row 10): 5 Official Columns
  const headers = ["No", "Nama barang", "Kode Bahan", "Jumlah (Pcs)", qtyColHeader];
  const headerRow = ws.getRow(10);
  headerRow.values = headers;
  headerRow.height = 24;
  headerRow.font = { name: "Arial", size: 9, bold: true };
  headerRow.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F0F0" } };
    cell.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });

  let curRow = 11;
  let totalPcs = 0;
  let totalQty = 0;

  lines.forEach((line, idx) => {
    const qty = line.quantityIssued > 0 ? line.quantityIssued : line.quantityRequested;
    const pkgs =
      line.packageCountIssued && line.packageCountIssued > 0
        ? line.packageCountIssued
        : line.packageCountRequested || 0;
    const code = line.materialCode || line.batchNo || line.productSku || "-";

    totalPcs += Number(pkgs) || 0;
    totalQty += Number(qty) || 0;

    const r = ws.getRow(curRow);
    r.values = [idx + 1, line.productName, code, pkgs || 0, qty || 0];
    r.font = { name: "Arial", size: 9 };
    r.eachCell((cell, colNum) => {
      cell.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
      if (colNum === 1 || colNum === 3) {
        cell.alignment = { horizontal: "center", vertical: "middle" };
      } else if (colNum === 4 || colNum === 5) {
        cell.alignment = { horizontal: "right", vertical: "middle" };
        cell.numFmt = colNum === 4 ? "#,##0" : "#,##0.##";
      } else {
        cell.alignment = { horizontal: "left", vertical: "middle" };
      }
    });
    curRow++;
  });

  // Total row
  const totalRow = ws.getRow(curRow);
  totalRow.values = ["", "Total", "", totalPcs, totalQty];
  totalRow.font = { name: "Arial", size: 9, bold: true };
  totalRow.eachCell((cell, colNum) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
    cell.border = { top: { style: "medium" }, left: { style: "thin" }, bottom: { style: "medium" }, right: { style: "thin" } };
    if (colNum === 2) cell.alignment = { horizontal: "center", vertical: "middle" };
    if (colNum === 4) {
      cell.alignment = { horizontal: "right", vertical: "middle" };
      cell.numFmt = "#,##0";
    }
    if (colNum === 5) {
      cell.alignment = { horizontal: "right", vertical: "middle" };
      cell.numFmt = "#,##0.##";
    }
  });

  curRow += 2;
  ws.getCell(`A${curRow}`).value = "Dibuat 2 rangkap: 1. Gudang Asli, 2. Produksi Copy 1";
  ws.getCell(`A${curRow}`).font = { name: "Arial", size: 8, italic: true };
  curRow++;
  ws.getCell(`A${curRow}`).value = "*pilih salah satu yang sesuai";
  ws.getCell(`A${curRow}`).font = { name: "Arial", size: 8, italic: true };

  // 2 Signatures: Diketahui Oleh (Admin Gudang) | Dibuat Oleh (Produksi)
  curRow += 2;
  ws.mergeCells(`A${curRow}:B${curRow}`);
  ws.getCell(`A${curRow}`).value = "Diketahui Oleh";
  ws.getCell(`A${curRow}`).font = { name: "Arial", size: 9, bold: true };
  ws.getCell(`A${curRow}`).alignment = { horizontal: "center" };

  ws.mergeCells(`D${curRow}:E${curRow}`);
  ws.getCell(`D${curRow}`).value = "Dibuat Oleh";
  ws.getCell(`D${curRow}`).font = { name: "Arial", size: 9, bold: true };
  ws.getCell(`D${curRow}`).alignment = { horizontal: "center" };

  const approvedDate = req.warehouseApprovedAt ? req.warehouseApprovedAt.slice(0, 10) : "..................";
  curRow++;
  ws.mergeCells(`A${curRow}:B${curRow}`);
  ws.getCell(`A${curRow}`).value = `Tgl. ${approvedDate}`;
  ws.getCell(`A${curRow}`).font = { name: "Arial", size: 8 };
  ws.getCell(`A${curRow}`).alignment = { horizontal: "center" };

  ws.mergeCells(`D${curRow}:E${curRow}`);
  ws.getCell(`D${curRow}`).value = `Tgl. ${req.requestDate || ".................."}`;
  ws.getCell(`D${curRow}`).font = { name: "Arial", size: 8 };
  ws.getCell(`D${curRow}`).alignment = { horizontal: "center" };

  curRow += 3;
  ws.mergeCells(`A${curRow}:B${curRow}`);
  ws.getCell(`A${curRow}`).value = req.warehouseApprovedBy || "...........................";
  ws.getCell(`A${curRow}`).font = { name: "Arial", size: 9, underline: true };
  ws.getCell(`A${curRow}`).alignment = { horizontal: "center" };

  ws.mergeCells(`D${curRow}:E${curRow}`);
  ws.getCell(`D${curRow}`).value = req.requestedBy || "...........................";
  ws.getCell(`D${curRow}`).font = { name: "Arial", size: 9, underline: true };
  ws.getCell(`D${curRow}`).alignment = { horizontal: "center" };

  curRow++;
  ws.mergeCells(`A${curRow}:B${curRow}`);
  ws.getCell(`A${curRow}`).value = "Admin Gudang";
  ws.getCell(`A${curRow}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`A${curRow}`).alignment = { horizontal: "center" };

  ws.mergeCells(`D${curRow}:E${curRow}`);
  ws.getCell(`D${curRow}`).value = "Produksi";
  ws.getCell(`D${curRow}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`D${curRow}`).alignment = { horizontal: "center" };

  curRow += 2;
  ws.getCell(`A${curRow}`).value = `Revisi : ${revCode}`;
  ws.getCell(`A${curRow}`).font = { name: "Arial", size: 8, italic: true };

  // Column widths
  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 36;
  ws.getColumn(3).width = 24;
  ws.getColumn(4).width = 16;
  ws.getColumn(5).width = 18;

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `BPB-${req.requestNo}-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportLBBExcel(lbb: LBBReportItem): Promise<void> {
  const comp = await getDocumentCompanyHeader().catch(() => null);
  const companyName = comp?.companyName || "";
  const certLine = comp?.certificationCodes || comp?.certificationLine || "";
  const docCode = lbb.documentCode === "GDG-013-LBB" || !lbb.documentCode ? "GDG-007-LBB" : lbb.documentCode;
  const revCode = lbb.revisionCode || "00";

  const workbook = new ExcelJS.Workbook();
  workbook.creator = companyName || "One ERP";
  workbook.created = new Date();

  const isVCO = (lbb.variantType || "").toUpperCase() === "VCO";
  const uomLabel = lbb.uom || (isVCO ? "L" : "kg");

  const ws = workbook.addWorksheet(lbb.variantType || "LBB", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
    headerFooter: {
      oddHeader: `&L${[companyName, certLine].filter(Boolean).join("\n")}&R${docCode}\nFAIRTRADE/NON FAIRTRADE*`,
      oddFooter: `&L*Pilih salah satu yang sesuai   |   Revisi ${revCode}`,
    },
  });

  // Kop Surat
  ws.mergeCells("A1:H1");
  ws.getCell("A1").value = companyName;
  ws.getCell("A1").font = { name: "Arial", size: 11, bold: true };
  ws.mergeCells("I1:L1");
  ws.getCell("I1").value = docCode;
  ws.getCell("I1").font = { name: "Arial", size: 10, bold: true };
  ws.getCell("I1").alignment = { horizontal: "right" };

  ws.mergeCells("A2:H2");
  ws.getCell("A2").value = certLine;
  ws.getCell("A2").font = { name: "Arial", size: 8, italic: true };
  ws.mergeCells("I2:L2");
  ws.getCell("I2").value = lbb.fairtradeStatus
    ? `${lbb.fairtradeStatus} (FAIRTRADE/NON FAIRTRADE*)`
    : "FAIRTRADE/NON FAIRTRADE*";
  ws.getCell("I2").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("I2").alignment = { horizontal: "right" };

  // Title
  ws.mergeCells("A3:L3");
  const titleCell = ws.getCell("A3");
  titleCell.value = "Laporan Permintaan Bahan Baku";
  titleCell.font = { name: "Arial", size: 12, bold: true };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A4:L4");
  const subTitleCell = ws.getCell("A4");
  subTitleCell.value = "(LBB)";
  subTitleCell.font = { name: "Arial", size: 10, bold: true };
  subTitleCell.alignment = { horizontal: "center", vertical: "middle" };

  // Metadata Block (Rows 5-7)
  ws.getCell("A5").value = "Tanggal";
  ws.getCell("B5").value = `: ${lbb.reportDate}`;
  ws.getCell("G5").value = `No.Mesin : ${lbb.machineNo || "-"}   Mesh : ${lbb.meshSize || "-"}`;

  ws.getCell("A6").value = "Kode Bahan";
  ws.getCell("B6").value = `: ${lbb.materialCode}`;
  ws.getCell("G6").value = `Customer : ${lbb.customerName || "-"}`;

  ws.getCell("A7").value = "Nama Barang";
  ws.getCell("B7").value = `: ${lbb.productName}`;
  ws.getCell("G7").value = `Suplier : ${lbb.supplierName || "-"}`;

  for (let r = 5; r <= 7; r++) {
    ws.getRow(r).font = { name: "Arial", size: 9 };
  }

  // Group lotCode per column group
  const groupLotCode = new Map<number, string>();
  (lbb.bagEntries || []).forEach((e) => {
    const grpIdx = e.columnGroup && e.columnGroup >= 1 ? e.columnGroup - 1 : Math.floor((e.rowNumber - 1) / 50);
    if (e.lotCode && !groupLotCode.has(grpIdx)) {
      groupLotCode.set(grpIdx, e.lotCode);
    }
  });

  // Row 8: Kode header per pair
  for (let c = 0; c < 6; c++) {
    const colStart = c * 2 + 1;
    ws.mergeCells(8, colStart, 8, colStart + 1);
    const cell = ws.getCell(8, colStart);
    cell.value = `Kode : ${groupLotCode.get(c) || lbb.materialCode || ""}`;
    cell.font = { name: "Arial", size: 8, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
    cell.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
  }

  // Row 9: Subheaders No | Berat ( kg ) / ( L )
  const row9 = ws.getRow(9);
  const row9Values: (string | number)[] = [];
  for (let c = 0; c < 6; c++) {
    row9Values.push("No", `Berat ( ${uomLabel} )`);
  }
  row9.values = row9Values;
  row9.font = { name: "Arial", size: 8, bold: true };
  row9.eachCell((cell) => {
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  });

  const entryMap = new Map<number, number>();
  (lbb.bagEntries || []).forEach((e) => {
    if (e.weightValue != null && e.weightValue > 0) {
      entryMap.set(e.rowNumber, e.weightValue);
    }
  });

  // 50 rows (Row 10 to 59)
  for (let i = 0; i < 50; i++) {
    const rNum = 10 + i;
    const r = ws.getRow(rNum);
    const rowVals: (string | number)[] = [];
    for (let c = 0; c < 6; c++) {
      const bagNum = c * 50 + (i + 1);
      const val = entryMap.get(bagNum);
      rowVals.push(bagNum, val != null ? val : "");
    }
    r.values = rowVals;
    r.font = { name: "Arial", size: 8 };
    r.eachCell((cell, colNum) => {
      cell.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
      if (colNum % 2 === 1) {
        cell.alignment = { horizontal: "center" };
      } else {
        cell.alignment = { horizontal: "right" };
        if (typeof cell.value === "number") cell.numFmt = "#,##0.00";
      }
    });
  }

  // Row 60: Total per pair
  const row60 = ws.getRow(60);
  const row60Values: (string | number)[] = [];
  for (let c = 0; c < 6; c++) {
    let subTot = 0;
    for (let i = 1; i <= 50; i++) {
      subTot += entryMap.get(c * 50 + i) || 0;
    }
    row60Values.push("Total", subTot > 0 ? subTot : 0);
  }
  row60.values = row60Values;
  row60.font = { name: "Arial", size: 8, bold: true };
  row60.eachCell((cell, colNum) => {
    cell.border = { top: { style: "medium" }, left: { style: "thin" }, bottom: { style: "medium" }, right: { style: "thin" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
    if (colNum % 2 === 1) {
      cell.alignment = { horizontal: "center" };
    } else {
      cell.alignment = { horizontal: "right" };
      if (typeof cell.value === "number") cell.numFmt = "#,##0.00";
    }
  });

  // Footer Summary & Signatures
  if (!isVCO) {
    ws.getCell("A62").value = `Berat Plastik : ${lbb.plasticTarePerBag.toFixed(3)} kg/sak (Total Tara: ${lbb.totalPlasticTare.toFixed(3)} kg)`;
    ws.getCell("A62").font = { name: "Arial", size: 8 };
    ws.getCell("A63").value = `∑ = ${lbb.totalNetWeight.toFixed(2)} ${uomLabel} (Bruto: ${lbb.totalGrossWeight.toFixed(2)} ${uomLabel} | ${lbb.totalBags} Kemasan)`;
    ws.getCell("A63").font = { name: "Arial", size: 10, bold: true, color: { argb: "FF0F766E" } };
  } else {
    ws.getCell("A62").value = `∑ = ${lbb.totalNetWeight.toFixed(2)} ${uomLabel} (${lbb.totalBags} Kemasan)`;
    ws.getCell("A62").font = { name: "Arial", size: 10, bold: true, color: { argb: "FF0F766E" } };
  }

  ws.getCell("A66").value = `*Pilih salah satu yang sesuai   |   Revisi ${revCode}`;
  ws.getCell("A66").font = { name: "Arial", size: 8, italic: true };

  // Signatures with Tgl. & exact role labels
  ws.mergeCells("I62:J62");
  ws.getCell("I62").value = "Dibuat Oleh";
  ws.getCell("I62").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("I62").alignment = { horizontal: "center" };

  ws.mergeCells("K62:L62");
  ws.getCell("K62").value = "Diketahui oleh";
  ws.getCell("K62").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("K62").alignment = { horizontal: "center" };

  ws.mergeCells("I63:J63");
  ws.getCell("I63").value = `Tgl. ${lbb.preparedDate || lbb.reportDate || "................"}`;
  ws.getCell("I63").font = { name: "Arial", size: 8 };
  ws.getCell("I63").alignment = { horizontal: "center" };

  ws.mergeCells("K63:L63");
  ws.getCell("K63").value = `Tgl. ${lbb.acknowledgedDate || "................"}`;
  ws.getCell("K63").font = { name: "Arial", size: 8 };
  ws.getCell("K63").alignment = { horizontal: "center" };

  ws.mergeCells("I66:J66");
  ws.getCell("I66").value = lbb.preparedBy || "...........................";
  ws.getCell("I66").font = { name: "Arial", size: 9, underline: true };
  ws.getCell("I66").alignment = { horizontal: "center" };

  ws.mergeCells("K66:L66");
  ws.getCell("K66").value = lbb.acknowledgedBy || "...........................";
  ws.getCell("K66").font = { name: "Arial", size: 9, underline: true };
  ws.getCell("K66").alignment = { horizontal: "center" };

  ws.mergeCells("I67:J67");
  ws.getCell("I67").value = lbb.operatorRole || (isVCO ? "Operator Filling" : "Operator Ayak");
  ws.getCell("I67").font = { name: "Arial", size: 8, bold: true };
  ws.getCell("I67").alignment = { horizontal: "center" };

  ws.mergeCells("K67:L67");
  ws.getCell("K67").value = "Admin Produksi";
  ws.getCell("K67").font = { name: "Arial", size: 8, bold: true };
  ws.getCell("K67").alignment = { horizontal: "center" };

  for (let c = 1; c <= 12; c++) {
    ws.getColumn(c).width = c % 2 === 1 ? 6 : 11;
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `LBB-${lbb.reportNo}-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
