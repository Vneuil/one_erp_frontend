import ExcelJS from "exceljs";
import { ProductionOutputReportItem, HandoverReportItem } from "@/lib/api/manufacturing";
import { PackagingLabelCheckItem, ContainerChecklistItem } from "@/lib/api/qc";
import { formatHtmlHeaderLeft, getDocumentCompanyHeader } from "@/lib/utils/document-company-header";
import { alertModal } from "@/components/shared/global-modal";

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin" },
  left: { style: "thin" },
  bottom: { style: "thin" },
  right: { style: "thin" },
};

const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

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

// ─────────────────────────────────────────────────────────────────────────────
// 1. Export & Print Form PRO-002-LHP (Laporan Hasil Produksi)
// ─────────────────────────────────────────────────────────────────────────────

function formatCertCheckboxes(certRaw?: string): string {
  const tokens = (certRaw || "")
    .toUpperCase()
    .split(/[,|/;]+/)
    .map((s) => s.trim());
  const has = (needle: string) => tokens.some((t) => t.includes(needle));
  const box = (checked: boolean, label: string) => `${checked ? "☑" : "☐"} ${label}`;
  return [
    box(has("NATURAL"), "NATURAL"),
    box(has("ORGANIC EU") || has("EU"), "ORGANIC EU"),
    box(has("USDA") || has("COR-NOP") || has("NOP"), "ORGANIC USDA / COR-NOP"),
    box(has("JAS"), "ORGANIC JAS"),
  ].join("     ");
}

export async function exportLHPExcel(report: ProductionOutputReportItem): Promise<void> {
  const comp = await getDocumentCompanyHeader().catch(() => null);
  const companyName = comp?.companyName || "";
  const certLine = comp?.certificationCodes || comp?.certificationLine || "";
  const docCode = report.documentCode || "PRO-002-LHP";
  const revCode = report.revisionCode || "00";

  const workbook = new ExcelJS.Workbook();
  workbook.creator = companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("Laporan Hasil Produksi", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    headerFooter: {
      oddHeader: `&L${[companyName, certLine].filter(Boolean).join("\n")}&R${docCode}`,
      oddFooter: `&L*pilih salah satu yang sesuai&RRevisi ${revCode}`,
    },
  });

  // Header
  ws.mergeCells("A1:E1");
  ws.getCell("A1").value = companyName;
  ws.getCell("A1").font = { name: "Arial", size: 10, bold: true };

  ws.mergeCells("A2:E2");
  ws.getCell("A2").value = certLine;
  ws.getCell("A2").font = { name: "Arial", size: 8 };

  ws.mergeCells("M1:O1");
  ws.getCell("M1").value = docCode;
  ws.getCell("M1").font = { name: "Arial", size: 10, bold: true };
  ws.getCell("M1").alignment = { horizontal: "right" };

  // Title
  ws.mergeCells("A4:O4");
  ws.getCell("A4").value = "LAPORAN HASIL PRODUKSI ( LHP )";
  ws.getCell("A4").font = { name: "Arial", size: 14, bold: true };
  ws.getCell("A4").alignment = { horizontal: "center", vertical: "middle" };

  // Sub: FAIRTRADE / NON FAIRTRADE* + 4 certification checkboxes
  ws.mergeCells("A5:O5");
  const ftDisplay = report.fairtradeStatus
    ? `${report.fairtradeStatus.toUpperCase()} (FAIRTRADE / NON FAIRTRADE*)`
    : "FAIRTRADE / NON FAIRTRADE*";
  ws.getCell("A5").value = `${ftDisplay}     |     ${formatCertCheckboxes(report.certifications)}`;
  ws.getCell("A5").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("A5").alignment = { horizontal: "center", vertical: "middle" };

  // Table Headers (Rows 7-8, 15 Columns)
  ws.mergeCells("A7:A8");
  ws.getCell("A7").value = "NO";
  ws.mergeCells("B7:B8");
  ws.getCell("B7").value = "KODE BAHAN";
  ws.mergeCells("C7:C8");
  ws.getCell("C7").value = "NAMA PRODUK";
  ws.mergeCells("D7:D8");
  ws.getCell("D7").value = "KODE BARANG";
  ws.mergeCells("E7:E8");
  ws.getCell("E7").value = "UNIT (PCS)";

  ws.mergeCells("F7:G7");
  ws.getCell("F7").value = "KEMASAN PRIMER";
  ws.getCell("F8").value = "JENIS";
  ws.getCell("G8").value = "KODE";

  ws.mergeCells("H7:I7");
  ws.getCell("H7").value = "KEMASAN SEKUNDER";
  ws.getCell("H8").value = "JENIS";
  ws.getCell("I8").value = "KODE";

  ws.mergeCells("J7:K7");
  ws.getCell("J7").value = "BERAT (KG)";
  ws.getCell("J8").value = "PER KEMASAN";
  ws.getCell("K8").value = "TOTAL (KG)";

  ws.mergeCells("L7:L8");
  ws.getCell("L7").value = "NOMOR STIKER";
  ws.mergeCells("M7:M8");
  ws.getCell("M7").value = "SISA (KG)";
  ws.mergeCells("N7:N8");
  ws.getCell("N7").value = "NAMA BUYER";
  ws.mergeCells("O7:O8");
  ws.getCell("O7").value = "KETERANGAN";

  for (let r = 7; r <= 8; r++) {
    ws.getRow(r).height = 20;
    for (let c = 1; c <= 15; c++) {
      const cell = ws.getRow(r).getCell(c);
      cell.font = { name: "Arial", size: 8, bold: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F2F2" } };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = thinBorder;
    }
  }

  let rowIdx = 9;
  const items = report.items || [];
  for (const it of items) {
    ws.getCell(`A${rowIdx}`).value = it.itemNo;
    ws.getCell(`B${rowIdx}`).value = it.rawMaterialCode;
    ws.getCell(`C${rowIdx}`).value = it.productName;
    ws.getCell(`D${rowIdx}`).value = it.batchNo;
    ws.getCell(`E${rowIdx}`).value = it.unitPcs;
    ws.getCell(`F${rowIdx}`).value = it.primaryPackagingType || "-";
    ws.getCell(`G${rowIdx}`).value = it.primaryPackagingCode || "-";
    ws.getCell(`H${rowIdx}`).value = it.secondaryPackagingType || "-";
    ws.getCell(`I${rowIdx}`).value = it.secondaryPackagingCode || "-";
    ws.getCell(`J${rowIdx}`).value = it.weightPerPackKg;
    ws.getCell(`K${rowIdx}`).value = it.totalWeightKg;
    ws.getCell(`L${rowIdx}`).value = it.stickerNo || "-";
    ws.getCell(`M${rowIdx}`).value = it.remainingStockKg || 0;
    ws.getCell(`N${rowIdx}`).value = it.buyerName || "-";
    ws.getCell(`O${rowIdx}`).value = it.notes || "-";

    for (let c = 1; c <= 15; c++) {
      const cell = ws.getRow(rowIdx).getCell(c);
      cell.border = thinBorder;
      cell.font = { name: "Arial", size: 8 };
      cell.alignment = {
        horizontal: [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].includes(c) ? "center" : "left",
        vertical: "middle",
        wrapText: true,
      };
    }
    rowIdx++;
  }

  // Summary Row
  ws.mergeCells(`A${rowIdx}:D${rowIdx}`);
  ws.getCell(`A${rowIdx}`).value = "TOTAL REALISASI PACKING";
  ws.getCell(`A${rowIdx}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`A${rowIdx}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell(`E${rowIdx}`).value = report.totalQuantityPcs;
  ws.getCell(`E${rowIdx}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`E${rowIdx}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell(`K${rowIdx}`).value = report.totalWeightKg;
  ws.getCell(`K${rowIdx}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`K${rowIdx}`).alignment = { horizontal: "center", vertical: "middle" };

  for (let c = 1; c <= 15; c++) {
    const cell = ws.getRow(rowIdx).getCell(c);
    cell.border = thinBorder;
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF9F9F9" } };
  }
  rowIdx += 2;

  // Bottom section below table (exact match to official LHP.docx)
  ws.mergeCells(`A${rowIdx}:E${rowIdx}`);
  ws.getCell(`A${rowIdx}`).value = `TANGGAL PACKING : ${report.packingDate || "-"}`;
  ws.getCell(`A${rowIdx}`).font = { name: "Arial", size: 9, bold: true };

  ws.mergeCells(`F${rowIdx}:J${rowIdx}`);
  ws.getCell(`F${rowIdx}`).value = `MULAI : ${report.packingStartTime || "-"}      SELESAI : ${report.packingEndTime || "-"}`;
  ws.getCell(`F${rowIdx}`).font = { name: "Arial", size: 9, bold: true };
  rowIdx++;

  ws.mergeCells(`A${rowIdx}:O${rowIdx}`);
  ws.getCell(`A${rowIdx}`).value = `Bila hasil realisasi kurang dari batas minimal maka catat evaluasinya. ${report.evaluationNotes ? `(${report.evaluationNotes})` : ""}`;
  ws.getCell(`A${rowIdx}`).font = { name: "Arial", size: 8, italic: true };
  rowIdx++;

  ws.mergeCells(`A${rowIdx}:O${rowIdx}`);
  ws.getCell(`A${rowIdx}`).value = `Catatan : ${report.notes || ""}`;
  ws.getCell(`A${rowIdx}`).font = { name: "Arial", size: 8 };
  rowIdx += 2;

  // Signatures: Dibuat Oleh (Produksi) | Diketahui Oleh (Admin Produksi)
  ws.mergeCells(`B${rowIdx}:D${rowIdx}`);
  ws.getCell(`B${rowIdx}`).value = "Dibuat Oleh";
  ws.getCell(`B${rowIdx}`).font = { name: "Arial", size: 9, bold: true };
  ws.getCell(`B${rowIdx}`).alignment = { horizontal: "center" };

  ws.mergeCells(`L${rowIdx}:N${rowIdx}`);
  ws.getCell(`L${rowIdx}`).value = "Diketahui Oleh";
  ws.getCell(`L${rowIdx}`).font = { name: "Arial", size: 9, bold: true };
  ws.getCell(`L${rowIdx}`).alignment = { horizontal: "center" };
  rowIdx++;

  ws.mergeCells(`B${rowIdx}:D${rowIdx}`);
  ws.getCell(`B${rowIdx}`).value = `Tgl. ${report.productionSignDate || report.packingDate || "................"}`;
  ws.getCell(`B${rowIdx}`).font = { name: "Arial", size: 8 };
  ws.getCell(`B${rowIdx}`).alignment = { horizontal: "center" };

  ws.mergeCells(`L${rowIdx}:N${rowIdx}`);
  ws.getCell(`L${rowIdx}`).value = `Tgl. ${report.adminSignDate || "................"}`;
  ws.getCell(`L${rowIdx}`).font = { name: "Arial", size: 8 };
  ws.getCell(`L${rowIdx}`).alignment = { horizontal: "center" };
  rowIdx += 3;

  ws.mergeCells(`B${rowIdx}:D${rowIdx}`);
  ws.getCell(`B${rowIdx}`).value = report.productionPic || "...........................";
  ws.getCell(`B${rowIdx}`).font = { name: "Arial", size: 9, underline: true };
  ws.getCell(`B${rowIdx}`).alignment = { horizontal: "center" };

  ws.mergeCells(`L${rowIdx}:N${rowIdx}`);
  ws.getCell(`L${rowIdx}`).value = report.adminPic || "...........................";
  ws.getCell(`L${rowIdx}`).font = { name: "Arial", size: 9, underline: true };
  ws.getCell(`L${rowIdx}`).alignment = { horizontal: "center" };
  rowIdx++;

  ws.mergeCells(`B${rowIdx}:D${rowIdx}`);
  ws.getCell(`B${rowIdx}`).value = "Produksi";
  ws.getCell(`B${rowIdx}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`B${rowIdx}`).alignment = { horizontal: "center" };

  ws.mergeCells(`L${rowIdx}:N${rowIdx}`);
  ws.getCell(`L${rowIdx}`).value = "Admin Produksi";
  ws.getCell(`L${rowIdx}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`L${rowIdx}`).alignment = { horizontal: "center" };

  rowIdx += 2;
  ws.getCell(`A${rowIdx}`).value = `*pilih salah satu yang sesuai   |   Revisi ${revCode}`;
  ws.getCell(`A${rowIdx}`).font = { name: "Arial", size: 8, italic: true };

  ws.columns = [
    { width: 5 }, { width: 14 }, { width: 22 }, { width: 18 }, { width: 11 },
    { width: 14 }, { width: 12 }, { width: 16 }, { width: 12 }, { width: 13 },
    { width: 13 }, { width: 16 }, { width: 11 }, { width: 18 }, { width: 16 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `${docCode}-${report.reportNo}.xlsx`);
}

export async function printLHPDocument(report: ProductionOutputReportItem): Promise<void> {
  const win = window.open("", "_blank");
  if (!win) {
    void alertModal("Gagal membuka jendela cetak. Izinkan popup browser.");
    return;
  }
  const comp = await getDocumentCompanyHeader().catch(() => null);
  const kopLeftHtml = comp ? formatHtmlHeaderLeft(comp) : "";
  const docCode = report.documentCode || "PRO-002-LHP";
  const revCode = report.revisionCode || "00";
  const ftDisplay = report.fairtradeStatus
    ? `${report.fairtradeStatus.toUpperCase()} (FAIRTRADE / NON FAIRTRADE*)`
    : "FAIRTRADE / NON FAIRTRADE*";

  const rowsHtml = (report.items || [])
    .map(
      (it) => `
      <tr>
        <td style="text-align:center;">${it.itemNo}</td>
        <td style="text-align:center;font-family:monospace;">${esc(it.rawMaterialCode)}</td>
        <td>${esc(it.productName)}</td>
        <td style="text-align:center;font-family:monospace;">${esc(it.batchNo)}</td>
        <td style="text-align:right;">${it.unitPcs}</td>
        <td style="text-align:center;">${esc(it.primaryPackagingType || "-")}</td>
        <td style="text-align:center;">${esc(it.primaryPackagingCode || "-")}</td>
        <td style="text-align:center;">${esc(it.secondaryPackagingType || "-")}</td>
        <td style="text-align:center;">${esc(it.secondaryPackagingCode || "-")}</td>
        <td style="text-align:right;">${it.weightPerPackKg}</td>
        <td style="text-align:right;font-weight:bold;">${it.totalWeightKg}</td>
        <td style="text-align:center;">${esc(it.stickerNo || "-")}</td>
        <td style="text-align:right;">${it.remainingStockKg || 0}</td>
        <td>${esc(it.buyerName || "-")}</td>
        <td>${esc(it.notes || "-")}</td>
      </tr>`
    )
    .join("");

  win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(docCode)} - ${esc(report.reportNo)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    body { font-family: Arial, sans-serif; font-size: 9.5px; color: #000; margin: 0; }
    .kop { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px; }
    .kop-left strong { font-size: 12px; display: block; }
    .kop-left span { font-size: 8.5px; color: #333; display: block; }
    .title { text-align: center; font-size: 14px; font-weight: bold; margin: 6px 0 3px; }
    .sub { text-align: center; font-size: 9.5px; font-weight: bold; margin-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
    th, td { border: 1px solid #000; padding: 3px 4px; }
    th { background: #f2f2f2; text-align: center; font-size: 8.5px; }
    .bottom-notes { font-size: 9px; line-height: 1.5; margin-bottom: 10px; }
    .sigs { display: flex; justify-content: space-between; margin-top: 12px; }
    .sig-box { width: 220px; text-align: center; border: 1px solid #000; padding: 6px; }
    .sig-name { margin-top: 34px; font-weight: bold; text-decoration: underline; }
    .footer-line { display: flex; justify-content: space-between; font-size: 8.5px; font-style: italic; margin-top: 10px; }
  </style></head><body>
    <div class="kop">
      <div class="kop-left">${kopLeftHtml}<div>No: <strong>${esc(report.reportNo)}</strong></div></div>
      <div style="text-align:right;font-weight:bold;font-size:10px;">${esc(docCode)}</div>
    </div>
    <div class="title">LAPORAN HASIL PRODUKSI ( LHP )</div>
    <div class="sub">${esc(ftDisplay)} &nbsp;|&nbsp; ${esc(formatCertCheckboxes(report.certifications))}</div>
    <table>
      <thead>
        <tr>
          <th rowspan="2">NO</th><th rowspan="2">KODE BAHAN</th><th rowspan="2">NAMA PRODUK</th><th rowspan="2">KODE BARANG</th><th rowspan="2">UNIT (PCS)</th>
          <th colspan="2">KEMASAN PRIMER</th><th colspan="2">KEMASAN SEKUNDER</th><th colspan="2">BERAT (KG)</th>
          <th rowspan="2">NOMOR STIKER</th><th rowspan="2">SISA (KG)</th><th rowspan="2">NAMA BUYER</th><th rowspan="2">KETERANGAN</th>
        </tr>
        <tr>
          <th>JENIS</th><th>KODE</th><th>JENIS</th><th>KODE</th><th>PER KEMASAN</th><th>TOTAL (KG)</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || "<tr><td colspan='15' style='text-align:center;'>Tidak ada rincian produk</td></tr>"}
        <tr style="background:#f9f9f9;font-weight:bold;">
          <td colspan="4" style="text-align:center;">TOTAL REALISASI PACKING</td>
          <td style="text-align:right;">${report.totalQuantityPcs}</td>
          <td colspan="5"></td>
          <td style="text-align:right;">${report.totalWeightKg}</td>
          <td colspan="4"></td>
        </tr>
      </tbody>
    </table>
    <div class="bottom-notes">
      <div><strong>TANGGAL PACKING :</strong> ${esc(report.packingDate || "-")} &nbsp;&nbsp;&nbsp; <strong>MULAI :</strong> ${esc(report.packingStartTime || "-")} &nbsp;&nbsp;&nbsp; <strong>SELESAI :</strong> ${esc(report.packingEndTime || "-")}</div>
      <div><em>Bila hasil realisasi kurang dari batas minimal maka catat evaluasinya.</em> ${esc(report.evaluationNotes || "")}</div>
      <div><strong>Catatan :</strong> ${esc(report.notes || "")}</div>
    </div>
    <div class="sigs">
      <div class="sig-box">
        <div><strong>Dibuat Oleh</strong><br/>Tgl. ${esc(report.productionSignDate || report.packingDate || "................")}</div>
        <div class="sig-name">${esc(report.productionPic || "........................... ")}</div>
        <div><strong>Produksi</strong></div>
      </div>
      <div class="sig-box">
        <div><strong>Diketahui Oleh</strong><br/>Tgl. ${esc(report.adminSignDate || "................")}</div>
        <div class="sig-name">${esc(report.adminPic || "........................... ")}</div>
        <div><strong>Admin Produksi</strong></div>
      </div>
    </div>
    <div class="footer-line"><span>*pilih salah satu yang sesuai</span><span>Revisi ${esc(revCode)}</span></div>
    <script>window.onload = function () { window.print(); };</script>
  </body></html>`);
  win.document.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Export & Print Form GDG-009-LST (Laporan Serah Terima)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportLSTExcel(report: HandoverReportItem): Promise<void> {
  const comp = await getDocumentCompanyHeader().catch(() => null);
  const companyName = comp?.companyName || "";
  const certLine = comp?.certificationCodes || comp?.certificationLine || "";
  const docCode = report.documentCode || "GDG-009-LST";
  const revCode = report.revisionCode || "00";

  const workbook = new ExcelJS.Workbook();
  workbook.creator = companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("Laporan Serah Terima", {
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    headerFooter: {
      oddHeader: `&L${[companyName, certLine].filter(Boolean).join("\n")}&R${docCode}`,
      oddFooter: `&L*pilih salah satu yang sesuai&RRevisi ${revCode}`,
    },
  });

  // Header
  ws.mergeCells("A1:D1");
  ws.getCell("A1").value = companyName;
  ws.getCell("A1").font = { name: "Arial", size: 11, bold: true };

  ws.mergeCells("A2:D2");
  ws.getCell("A2").value = certLine;
  ws.getCell("A2").font = { name: "Arial", size: 8 };

  ws.mergeCells("H1:J1");
  ws.getCell("H1").value = docCode;
  ws.getCell("H1").font = { name: "Arial", size: 10, bold: true };
  ws.getCell("H1").alignment = { horizontal: "right" };

  // Title
  ws.mergeCells("A4:J4");
  ws.getCell("A4").value = "Laporan Serah Terima";
  ws.getCell("A4").font = { name: "Arial", size: 13, bold: true };
  ws.getCell("A4").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A5:J5");
  ws.getCell("A5").value = "(LST)";
  ws.getCell("A5").font = { name: "Arial", size: 11, bold: true };
  ws.getCell("A5").alignment = { horizontal: "center", vertical: "middle" };

  ws.getCell("A7").value = report.fairtradeStatus
    ? `${report.fairtradeStatus.toUpperCase()} (FAIRTRADE/NON FAIRTRADE*)`
    : "FAIRTRADE/NON FAIRTRADE*";
  ws.getCell("A7").font = { name: "Arial", size: 9, bold: true };

  ws.getCell("A8").value = "Dari";
  ws.getCell("B8").value = `: ${report.fromDepartment}`;
  ws.getCell("G8").value = "Kepada";
  ws.getCell("H8").value = `: ${report.toDepartment}`;
  ws.getCell("A8").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("G8").font = { name: "Arial", size: 9, bold: true };

  // Table Headers (8 Official Columns across A..J)
  const headers = [
    { col: 1, label: "No" },
    { col: 2, label: "Nama Barang" },
    { col: 4, label: "Kode Barang" },
    { col: 6, label: "Nomor Batch" },
    { col: 7, label: "Unit (Kg)" },
    { col: 8, label: "Kemasan" },
    { col: 9, label: "Buyer" },
    { col: 10, label: "Jumlah (Pcs)" },
  ];

  ws.getRow(10).height = 24;
  ws.mergeCells("B10:C10");
  ws.mergeCells("D10:E10");

  for (const h of headers) {
    const c = ws.getRow(10).getCell(h.col);
    c.value = h.label;
    c.font = { name: "Arial", size: 8, bold: true };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F2F2" } };
    c.alignment = { horizontal: "center", vertical: "middle" };
    c.border = thinBorder;
  }
  ws.getRow(10).getCell(3).border = thinBorder;
  ws.getRow(10).getCell(5).border = thinBorder;

  let rowIdx = 11;
  const items = report.items || [];
  for (const it of items) {
    ws.mergeCells(`B${rowIdx}:C${rowIdx}`);
    ws.mergeCells(`D${rowIdx}:E${rowIdx}`);

    ws.getCell(`A${rowIdx}`).value = it.itemNo;
    ws.getCell(`B${rowIdx}`).value = it.itemName;
    ws.getCell(`D${rowIdx}`).value = it.itemCode;
    ws.getCell(`F${rowIdx}`).value = it.batchNo;
    ws.getCell(`G${rowIdx}`).value = it.unitKg;
    ws.getCell(`H${rowIdx}`).value = it.packaging;
    ws.getCell(`I${rowIdx}`).value = it.buyerName || "-";
    ws.getCell(`J${rowIdx}`).value = it.quantityPcs;

    for (let c = 1; c <= 10; c++) {
      const cell = ws.getRow(rowIdx).getCell(c);
      cell.border = thinBorder;
      cell.font = { name: "Arial", size: 8 };
      cell.alignment = { vertical: "middle" };
      if ([1, 4, 6, 7, 8, 10].includes(c)) {
        cell.alignment = { horizontal: "center", vertical: "middle" };
      }
    }
    rowIdx++;
  }

  rowIdx++;
  ws.mergeCells(`A${rowIdx}:J${rowIdx}`);
  ws.getCell(`A${rowIdx}`).value = `Catatan : ${report.notes || "-"}`;
  ws.getCell(`A${rowIdx}`).font = { name: "Arial", size: 8, italic: true };
  rowIdx += 2;

  ws.mergeCells(`A${rowIdx}:C${rowIdx}`);
  ws.getCell(`A${rowIdx}`).value = "Diserahkan Oleh";
  ws.mergeCells(`E${rowIdx}:G${rowIdx}`);
  ws.getCell(`E${rowIdx}`).value = "Diverifikasi Oleh";
  ws.mergeCells(`I${rowIdx}:J${rowIdx}`);
  ws.getCell(`I${rowIdx}`).value = "Diterima Oleh";

  for (const c of [1, 5, 9]) {
    ws.getRow(rowIdx).getCell(c).font = { name: "Arial", size: 8, bold: true };
    ws.getRow(rowIdx).getCell(c).alignment = { horizontal: "center" };
  }

  rowIdx++;
  ws.mergeCells(`A${rowIdx}:C${rowIdx}`);
  ws.getCell(`A${rowIdx}`).value = `Tgl: ${report.handedOverSignDate || report.handoverDate || "-"}`;
  ws.mergeCells(`E${rowIdx}:G${rowIdx}`);
  ws.getCell(`E${rowIdx}`).value = `Tgl: ${report.verifiedSignDate || "-"}`;
  ws.mergeCells(`I${rowIdx}:J${rowIdx}`);
  ws.getCell(`I${rowIdx}`).value = `Tgl: ${report.receivedSignDate || "-"}`;

  for (const c of [1, 5, 9]) {
    ws.getRow(rowIdx).getCell(c).font = { name: "Arial", size: 7 };
    ws.getRow(rowIdx).getCell(c).alignment = { horizontal: "center" };
  }

  rowIdx += 3;
  const fromLabel = report.fromDepartment || "Produksi";
  const toLabel = report.toDepartment || "Gudang";
  ws.mergeCells(`A${rowIdx}:C${rowIdx}`);
  ws.getCell(`A${rowIdx}`).value = `${report.handedOverBy || "................"}\n(${fromLabel})`;
  ws.mergeCells(`E${rowIdx}:G${rowIdx}`);
  ws.getCell(`E${rowIdx}`).value = `${report.verifiedByQc || "................"}\n(QC)`;
  ws.mergeCells(`I${rowIdx}:J${rowIdx}`);
  ws.getCell(`I${rowIdx}`).value = `${report.receivedByWarehouse || "................"}\n(${toLabel})`;

  for (const c of [1, 5, 9]) {
    ws.getRow(rowIdx).getCell(c).font = { name: "Arial", size: 8, bold: true };
    ws.getRow(rowIdx).getCell(c).alignment = { horizontal: "center", wrapText: true };
  }

  rowIdx += 2;
  ws.getCell(`A${rowIdx}`).value = "*pilih salah satu yang sesuai";
  ws.getCell(`A${rowIdx}`).font = { name: "Arial", size: 7, italic: true };
  ws.getCell(`J${rowIdx}`).value = `Revisi ${revCode}`;
  ws.getCell(`J${rowIdx}`).font = { name: "Arial", size: 7, italic: true };
  ws.getCell(`J${rowIdx}`).alignment = { horizontal: "right" };

  ws.columns = [
    { width: 5 }, { width: 16 }, { width: 14 }, { width: 12 }, { width: 10 },
    { width: 18 }, { width: 12 }, { width: 16 }, { width: 16 }, { width: 12 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `${docCode}-${report.reportNo}.xlsx`);
}

export async function printLSTDocument(report: HandoverReportItem): Promise<void> {
  const win = window.open("", "_blank");
  if (!win) {
    void alertModal("Gagal membuka jendela cetak. Izinkan popup browser.");
    return;
  }
  const comp = await getDocumentCompanyHeader().catch(() => null);
  const kopLeftHtml = comp ? formatHtmlHeaderLeft(comp) : "";
  const docCode = report.documentCode || "GDG-009-LST";
  const revCode = report.revisionCode || "00";
  const fromLabel = report.fromDepartment || "Produksi";
  const toLabel = report.toDepartment || "Gudang";

  const rowsHtml = (report.items || [])
    .map(
      (it) => `
      <tr>
        <td style="text-align:center;">${it.itemNo}</td>
        <td>${esc(it.itemName)}</td>
        <td style="text-align:center;font-family:monospace;">${esc(it.itemCode)}</td>
        <td style="text-align:center;font-family:monospace;">${esc(it.batchNo)}</td>
        <td style="text-align:right;">${it.unitKg}</td>
        <td style="text-align:center;">${esc(it.packaging)}</td>
        <td>${esc(it.buyerName || "-")}</td>
        <td style="text-align:right;">${it.quantityPcs}</td>
      </tr>`
    )
    .join("");

  win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(docCode)} - ${esc(report.reportNo)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: Arial, sans-serif; font-size: 10.5px; color: #000; margin: 0; }
    .kop { display: flex; justify-content: space-between; margin-bottom: 8px; }
    .kop-left strong { font-size: 12.5px; display: block; }
    .kop-left span { font-size: 9px; color: #333; display: block; }
    .title { text-align: center; font-size: 14px; font-weight: bold; }
    .sub { text-align: center; font-size: 11px; font-weight: bold; margin-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0; }
    th, td { border: 1px solid #000; padding: 4px 6px; }
    th { background: #f2f2f2; text-align: center; font-size: 9.5px; }
    .sigs { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; margin-top: 20px; text-align: center; }
    .sig-box { border: 1px solid #000; padding: 6px; }
    .sig-name { margin-top: 38px; font-weight: bold; text-decoration: underline; }
    .footer-line { display: flex; justify-content: space-between; font-size: 9px; font-style: italic; margin-top: 12px; }
  </style></head><body>
    <div class="kop">
      <div class="kop-left">${kopLeftHtml}<div>No: <strong>${esc(report.reportNo)}</strong></div></div>
      <div style="text-align:right;font-weight:bold;">${esc(docCode)}</div>
    </div>
    <div class="title">Laporan Serah Terima</div>
    <div class="sub">(LST)</div>
    <div style="font-weight:bold;margin-bottom:4px;">${esc(report.fairtradeStatus ? `${report.fairtradeStatus.toUpperCase()} (FAIRTRADE/NON FAIRTRADE*)` : "FAIRTRADE/NON FAIRTRADE*")}</div>
    <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
      <div><strong>Dari :</strong> ${esc(fromLabel)}</div>
      <div><strong>Kepada :</strong> ${esc(toLabel)}</div>
    </div>
    <table>
      <thead>
        <tr>
          <th>No</th><th>Nama Barang</th><th>Kode Barang</th><th>Nomor Batch</th>
          <th>Unit (Kg)</th><th>Kemasan</th><th>Buyer</th><th>Jumlah (Pcs)</th>
        </tr>
      </thead>
      <tbody>${rowsHtml || "<tr><td colspan='8' style='text-align:center;'>Tidak ada item serah terima</td></tr>"}</tbody>
    </table>
    <div style="margin-top:8px;"><strong>Catatan :</strong> ${esc(report.notes || "-")}</div>
    <div class="sigs">
      <div class="sig-box">
        <div><strong>Diserahkan Oleh</strong><br/>Tgl: ${esc(report.handedOverSignDate || report.handoverDate || "-")}</div>
        <div class="sig-name">${esc(report.handedOverBy || "................")}</div>
        <div>(${esc(fromLabel)})</div>
      </div>
      <div class="sig-box">
        <div><strong>Diverifikasi Oleh</strong><br/>Tgl: ${esc(report.verifiedSignDate || "-")}</div>
        <div class="sig-name">${esc(report.verifiedByQc || "................")}</div>
        <div>(QC)</div>
      </div>
      <div class="sig-box">
        <div><strong>Diterima Oleh</strong><br/>Tgl: ${esc(report.receivedSignDate || "-")}</div>
        <div class="sig-name">${esc(report.receivedByWarehouse || "................")}</div>
        <div>(${esc(toLabel)})</div>
      </div>
    </div>
    <div class="footer-line"><span>*pilih salah satu yang sesuai</span><span>Revisi ${esc(revCode)}</span></div>
    <script>window.onload = function () { window.print(); };</script>
  </body></html>`);
  win.document.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Export Form QC-016-PLK. 01 (Pemeriksaan Label Kemasan - Rev 01 Line Check)
// ─────────────────────────────────────────────────────────────────────────────

const PLK_MONTH_NAMES_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function formatPLKMonthYear(monthStr?: string): string {
  if (!monthStr || !/^\d{4}-\d{2}/.test(monthStr)) return monthStr || "";
  const [yr, mo] = monthStr.split("-");
  const idx = parseInt(mo, 10) - 1;
  return `${PLK_MONTH_NAMES_ID[idx] || mo} ${yr}`;
}

export async function exportPLKExcel(
  input: PackagingLabelCheckItem | PackagingLabelCheckItem[],
  filterMonth?: string
): Promise<void> {
  const reports = Array.isArray(input) ? input : [input];
  const sample = reports[0];
  const comp = await getDocumentCompanyHeader().catch(() => null);
  const companyName = comp?.companyName || "";
  const certLine = comp?.certificationCodes || comp?.certificationLine || "";
  const docCode = sample?.documentCode || "QC-016-PLK";
  const revCode = sample?.revisionCode || "01";

  const workbook = new ExcelJS.Workbook();
  workbook.creator = companyName || "One ERP";
  workbook.created = new Date();

  const ft = sample?.fairtradeStatus || "";
  const ftHeaderText =
    ft === "FAIRTRADE"
      ? "FAIRTRADE / [NON FAIRTRADE]"
      : ft === "NON FAIRTRADE"
        ? "[FAIRTRADE] / NON FAIRTRADE"
        : "FAIRTRADE / NON FAIRTRADE";

  const ws = workbook.addWorksheet("rev-01 penambahan line check", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
    },
    headerFooter: {
      oddHeader: `&L${[companyName, certLine].filter(Boolean).join("\n")}&R${docCode}\n${ftHeaderText}`,
      oddFooter: `&CRevisi ${revCode}`,
    },
  });

  ws.getCell("A1").value = companyName;
  ws.getCell("A1").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("A2").value = certLine;
  ws.getCell("A2").font = { name: "Arial", size: 8 };

  ws.mergeCells("Q1:S1");
  ws.getCell("Q1").value = docCode;
  ws.getCell("Q1").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("Q1").alignment = { horizontal: "right", vertical: "middle" };

  ws.mergeCells("Q2:S2");
  ws.getCell("Q2").value = ftHeaderText;
  ws.getCell("Q2").font = { name: "Arial", size: 8, bold: true };
  ws.getCell("Q2").alignment = { horizontal: "right", vertical: "middle" };

  ws.mergeCells("A3:S3");
  ws.getCell("A3").value = "Pemeriksaan Label Kemasan";
  ws.getCell("A3").font = { name: "Arial", size: 12, bold: true };
  ws.getCell("A3").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("A4:S4");
  ws.getCell("A4").value = "(PLK)";
  ws.getCell("A4").font = { name: "Arial", size: 11, bold: true };
  ws.getCell("A4").alignment = { horizontal: "center", vertical: "middle" };

  const periodSource = filterMonth || sample?.checkMonth || "";
  ws.mergeCells("A6:F6");
  ws.getCell("A6").value = `Bulan / Tahun : ${formatPLKMonthYear(periodSource)}`;
  ws.getCell("A6").font = { name: "Arial", size: 9, bold: true };

  const mergedSingleCols: [string, string][] = [
    ["A", "Tanggal"],
    ["B", "Customer"],
    ["C", "Nama Produk"],
    ["D", "Kode Barang / Produk"],
    ["E", "Production Date"],
    ["F", "Expired Date"],
    ["P", "Line Check"],
    ["Q", "Lolos/ Tidak"],
    ["R", "Keterangan"],
    ["S", "Paraf QC"],
  ];
  for (const [col, label] of mergedSingleCols) {
    ws.mergeCells(`${col}7:${col}8`);
    ws.getCell(`${col}7`).value = label;
  }

  ws.mergeCells("G7:O7");
  ws.getCell("G7").value = "Kesesuaian Label & Kemasan*";

  const subCheckCols: [string, string][] = [
    ["G", "Nama Produk"],
    ["H", "Kode Barang / Produk"],
    ["I", "Production Date"],
    ["J", "Best Before Date"],
    ["K", "Negara Asal"],
    ["L", "Berat"],
    ["M", "Kemasan"],
    ["N", "No Sticker"],
    ["O", "Allergen Information"],
  ];
  for (const [col, label] of subCheckCols) {
    ws.getCell(`${col}8`).value = label;
  }

  ws.getRow(7).height = 22;
  ws.getRow(8).height = 78;
  for (let r = 7; r <= 8; r++) {
    for (let c = 1; c <= 19; c++) {
      const cell = ws.getRow(r).getCell(c);
      cell.font = { name: "Arial", size: 8, bold: true };
      cell.border = thinBorder;
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F2F2" } };
      const isVertical = (r === 8 && c >= 7 && c <= 15) || (r === 7 && c === 16);
      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
        textRotation: isVertical ? 90 : 0,
      };
    }
  }

  const flatRows = reports.flatMap((rep) => {
    const items = rep.items && rep.items.length > 0 ? rep.items : [];
    return items.map((it) => ({ rep, it }));
  });

  const totalRows = Math.max(14, flatRows.length);
  let rowIdx = 9;
  for (let i = 0; i < totalRows; i++) {
    const entry = flatRows[i];
    const row = ws.getRow(rowIdx);
    row.height = 19;

    if (entry) {
      const { rep, it } = entry;
      const ck = (v?: boolean) => (v !== false ? "✓" : "✗");
      const decisionLabel =
        it.itemDecision === "ditolak" || rep.overallDecision === "ditolak" ? "Tidak" : "Lolos";

      row.getCell(1).value = it.itemCheckDate || rep.checkDate;
      row.getCell(2).value = it.buyerName || "-";
      row.getCell(3).value = it.itemName;
      row.getCell(4).value = it.batchNo || rep.batchNo || "-";
      row.getCell(5).value = it.productionDate || "-";
      row.getCell(6).value = it.expiredDate || "-";
      row.getCell(7).value = ck(it.isProductNameMatch);
      row.getCell(8).value = ck(it.isBatchMatch);
      row.getCell(9).value = ck(it.isProductionDateMatch);
      row.getCell(10).value = ck(it.isExpiryMatch);
      row.getCell(11).value = ck(it.isOriginCountryMatch);
      row.getCell(12).value = ck(it.isWeightMatch);
      row.getCell(13).value = ck(it.isPackagingMatch);
      row.getCell(14).value = ck(it.isStickerNoMatch);
      row.getCell(15).value = ck(it.isAllergenInfoMatch);
      row.getCell(16).value = ck(it.isLineCheckPassed);
      row.getCell(17).value = decisionLabel;
      row.getCell(18).value = it.notes || rep.notes || "-";
      row.getCell(19).value = it.qcPicName || rep.qcInspectorName || "-";
    }

    for (let c = 1; c <= 19; c++) {
      const cell = row.getCell(c);
      cell.border = thinBorder;
      cell.font = { name: "Arial", size: 8 };
      const isLeft = c === 2 || c === 3 || c === 18;
      cell.alignment = {
        horizontal: isLeft ? "left" : "center",
        vertical: "middle",
        wrapText: true,
      };
    }
    rowIdx++;
  }

  const noteStart = rowIdx + 1;
  const noteLines = [
    "Keterangan : - (*) Ceklis apabila sesuai dengan ketentuan",
    "                        - Pemeriksaan dilakukan sebelum produk memasuki area penyimpanan produk jadi",
    "                        - Jika pada saat proses produksi label belum tersedia, pemeriksaan dilakukan setelah tersedianya label",
    "                        - Tempel label karantina jika produk belum dilakukan pemeriksaan dan label lolos jika produk telah sesuai standar",
  ];
  noteLines.forEach((txt, idx) => {
    const r = noteStart + idx;
    ws.getCell(`A${r}`).value = txt;
    ws.getCell(`A${r}`).font = { name: "Arial", size: 8 };
  });

  ws.mergeCells(`Q${noteStart}:S${noteStart}`);
  ws.getCell(`Q${noteStart}`).value = "Diverifikasi Oleh :";
  ws.getCell(`Q${noteStart}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`Q${noteStart}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells(`Q${noteStart + 1}:S${noteStart + 3}`);
  ws.getCell(`Q${noteStart + 1}`).value = `Tgl. ${sample?.qcSupervisorSignDate ? sample.qcSupervisorSignDate.slice(0, 10) : ""}\n\n${sample?.qcSupervisorName || ""}`;
  ws.getCell(`Q${noteStart + 1}`).font = { name: "Arial", size: 8 };
  ws.getCell(`Q${noteStart + 1}`).alignment = { horizontal: "left", vertical: "top", wrapText: true };

  ws.mergeCells(`Q${noteStart + 4}:S${noteStart + 4}`);
  ws.getCell(`Q${noteStart + 4}`).value = "QA";
  ws.getCell(`Q${noteStart + 4}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`Q${noteStart + 4}`).alignment = { horizontal: "center", vertical: "middle" };

  for (let r = noteStart; r <= noteStart + 4; r++) {
    for (let c = 17; c <= 19; c++) {
      ws.getRow(r).getCell(c).border = thinBorder;
    }
  }

  const revRow = noteStart + 5;
  ws.mergeCells(`A${revRow}:S${revRow}`);
  ws.getCell(`A${revRow}`).value = `Revisi ${revCode}`;
  ws.getCell(`A${revRow}`).font = { name: "Arial", size: 8 };
  ws.getCell(`A${revRow}`).alignment = { horizontal: "center", vertical: "middle" };

  ws.columns = [
    { width: 12 }, { width: 16 }, { width: 20 }, { width: 16 }, { width: 13 }, { width: 13 },
    { width: 4.5 }, { width: 4.5 }, { width: 4.5 }, { width: 4.5 }, { width: 4.5 }, { width: 4.5 },
    { width: 4.5 }, { width: 4.5 }, { width: 4.5 }, { width: 5.5 }, { width: 10 }, { width: 22 }, { width: 11 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  const filename =
    reports.length === 1 && sample?.documentNo
      ? `${docCode}-${sample.documentNo}.xlsx`
      : `${docCode}-${periodSource || "export"}.xlsx`;
  triggerDownload(buffer, filename);
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Export Form QC-008-CCO.02 (Checklist Container)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportCCOExcel(report: ContainerChecklistItem): Promise<void> {
  const comp = await getDocumentCompanyHeader().catch(() => null);
  const companyName = comp?.companyName || "";
  const certTokens = (comp?.certificationCodes || "")
    .split(/\r?\n|•|\//)
    .map((s) => s.trim())
    .filter(Boolean);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = companyName || "One ERP";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("Checklist Container", {
    pageSetup: { paperSize: 9, orientation: "portrait" },
  });

  const leftHeaderLines = [companyName, ...certTokens].filter(Boolean);
  leftHeaderLines.forEach((line, idx) => {
    ws.mergeCells(`A${idx + 1}:B${idx + 1}`);
    ws.getCell(`A${idx + 1}`).value = line;
    ws.getCell(`A${idx + 1}`).font = { name: "Arial", size: idx === 0 ? 10 : 9, bold: idx === 0 };
  });

  ws.mergeCells("E1:F1");
  ws.getCell("E1").value = "QC-008-CCO";
  ws.getCell("E1").font = { name: "Arial", size: 9, bold: true };
  ws.getCell("E1").alignment = { horizontal: "right" };

  ws.mergeCells("A6:F6");
  ws.getCell("A6").value = "Checklist Container (CCO)";
  ws.getCell("A6").font = { name: "Arial", size: 14, bold: true };
  ws.getCell("A6").alignment = { horizontal: "center", vertical: "middle" };

  let r = 8;
  const sectionHeader = (title: string) => {
    ws.mergeCells(`A${r}:F${r}`);
    const c = ws.getCell(`A${r}`);
    c.value = title;
    c.font = { name: "Arial", size: 9, bold: true };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F4F8" } };
    c.border = thinBorder;
    r++;
  };

  const addRow = (label1: string, val1: string, label2?: string, val2?: string) => {
    ws.getCell(`A${r}`).value = label1;
    ws.getCell(`A${r}`).font = { name: "Arial", size: 8, bold: true };
    ws.mergeCells(`B${r}:C${r}`);
    ws.getCell(`B${r}`).value = `: ${val1}`;
    ws.getCell(`B${r}`).font = { name: "Arial", size: 8 };

    if (label2) {
      ws.getCell(`D${r}`).value = label2;
      ws.getCell(`D${r}`).font = { name: "Arial", size: 8, bold: true };
      ws.mergeCells(`E${r}:F${r}`);
      ws.getCell(`E${r}`).value = `: ${val2 || "-"}`;
      ws.getCell(`E${r}`).font = { name: "Arial", size: 8 };
    }
    r++;
  };

  sectionHeader("1. Identitas Pengemudi & Kendaraan");
  addRow("No. Dokumen CCO", report.documentNo, "Tanggal Periksa", report.checkDate);
  addRow("Nama Pengemudi", report.driverName, "KTP / SIM", `${report.idCardType} - ${report.idCardNumber}`);
  addRow("Nopol Truk", report.vehicleLicensePlate, "Perusahaan Ekspedisi", report.transporterCompany);
  addRow("Tempat/Tgl Lahir", report.birthDetails || "-", "Masa Berlaku Kartu", report.cardValidity || "-");

  sectionHeader("2. Data Kontainer & Segel Pengapalan");
  addRow("Nama Kontainer / Line", report.containerName, "Nomor Kontainer", report.containerNumber);
  addRow("Ukuran Kontainer", report.containerSize, "Nomor Seal / CAP", report.sealNumber);
  addRow("Shipping Instruction (SI)", report.shippingInstructionNo || "-", "EIR / No. E/R", `${report.eirNumber || "-"} / ${report.erNumber || "-"}`);
  addRow("Tujuan Pengiriman", report.shipmentDestination, "Pallet", report.palletDetails || "-");

  sectionHeader("3. Pemeriksaan Barang / Bahan Mencurigakan");
  addRow("Ruang Kemudi", report.cabinAreaStatus.toUpperCase(), "Bawah Kendaraan", report.underVehicleStatus.toUpperCase());
  addRow("Bagian Dalam Kontainer", report.insideContainerStatus.toUpperCase(), "Catatan Temuan", report.suspiciousNotes || "Aman");

  sectionHeader("4. Kebersihan Ruang Dalam Kontainer (Bebas cairan/padatan/noda)");
  addRow("Lantai", report.floorCleanliness.toUpperCase(), "Atap", report.roofCleanliness.toUpperCase());
  addRow("Dinding Kanan", report.rightWallCleanliness.toUpperCase(), "Dinding Kiri", report.leftWallCleanliness.toUpperCase());
  addRow("Pintu", report.doorCleanliness.toUpperCase(), "Terpal", (report.tarpCleanliness || "na") === "na" ? "N/A" : (report.tarpCleanliness as string).toUpperCase());
  addRow("Catatan Kebersihan", report.cleanlinessNotes || "Bersih");

  sectionHeader("5. Uji Lubang / Celah Bocor Cahaya (Pintu Tertutup Rapat)");
  addRow("Lantai", report.floorHoleStatus.toUpperCase(), "Atap", report.roofHoleStatus.toUpperCase());
  addRow("Dinding Kanan", report.rightWallHoleStatus.toUpperCase(), "Dinding Kiri", report.leftWallHoleStatus.toUpperCase());
  addRow("Pintu", report.doorHoleStatus.toUpperCase(), "Catatan Uji Lubang", report.holeNotes || "Rapat / Kedap");

  sectionHeader("6. Waktu Pelaksanaan & Keputusan Akhir");
  addRow("Jam Segel Dipasang", report.sealTime || "-", "Jam CAP Dipasang", report.capTime || "-");
  addRow("Jam Berangkat Truk", report.departureTime || "-", "STATUS KELAYAKAN", report.overallDecision.toUpperCase());

  r++;
  ws.mergeCells(`A${r}:C${r}`);
  ws.getCell(`A${r}`).value = "Dibuat Oleh (QC)";
  ws.getCell(`A${r}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`A${r}`).alignment = { horizontal: "center" };

  ws.mergeCells(`D${r}:F${r}`);
  ws.getCell(`D${r}`).value = "Diverifikasi Oleh (QA)";
  ws.getCell(`D${r}`).font = { name: "Arial", size: 8, bold: true };
  ws.getCell(`D${r}`).alignment = { horizontal: "center" };

  r += 3;
  ws.mergeCells(`A${r}:C${r}`);
  ws.getCell(`A${r}`).value = `${report.inspectorQc}\nTgl: ${report.qcSignDate || report.checkDate}`;
  ws.getCell(`A${r}`).font = { name: "Arial", size: 8 };
  ws.getCell(`A${r}`).alignment = { horizontal: "center", wrapText: true };

  ws.mergeCells(`D${r}:F${r}`);
  ws.getCell(`D${r}`).value = `${report.verifierQa}\nTgl: ${report.qaSignDate || report.checkDate}`;
  ws.getCell(`D${r}`).font = { name: "Arial", size: 8 };
  ws.getCell(`D${r}`).alignment = { horizontal: "center", wrapText: true };

  r += 3;
  ws.mergeCells(`A${r}:F${r}`);
  ws.getCell(`A${r}`).value = "Rev. 02";
  ws.getCell(`A${r}`).font = { name: "Arial", size: 8 };
  ws.getCell(`A${r}`).alignment = { horizontal: "center" };

  ws.columns = [
    { width: 22 }, { width: 18 }, { width: 14 }, { width: 20 }, { width: 16 }, { width: 16 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Form-QC-CCO-${report.documentNo}.xlsx`);
}
