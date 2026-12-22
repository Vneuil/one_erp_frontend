import { ExportLBMOptions } from "./export-lbm-excel";
import { alertModal } from "@/components/shared/global-modal";
import { getDocumentCompanyHeader } from "@/lib/utils/document-company-header";

export interface BuildLBMPrintHtmlParams extends ExportLBMOptions {
  companyHeader?: {
    companyName?: string;
    logoDataUrl?: string;
    certificationCodes?: string;
  } | null;
  autoPrint?: boolean;
}

const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export function buildLBMPrintHtml({
  receipt,
  lines,
  vendorName,
  warehouseName,
  companyHeader,
  autoPrint = true,
}: BuildLBMPrintHtmlParams): string {
  void warehouseName;

  const companyName = companyHeader?.companyName || "";
  const logoDataUrl = companyHeader?.logoDataUrl || "";
  const certHtml = (companyHeader?.certificationCodes || "")
    .split(/\r?\n|•|\//)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(esc)
    .join("<br/>");
  const isLBK = (receipt.receiptType || "").toLowerCase() === "lbk" || (receipt.receiptNo || "").toUpperCase().startsWith("LBK");
  const docCode = receipt.documentCode || (isLBK ? "GDG-001-LBK" : "GDG-001-LBM");
  const revCode = receipt.revisionCode || "00";

  const plasticTare = receipt.plasticTare ?? 0;
  const palletCapacity = receipt.palletCapacity && receipt.palletCapacity > 0 ? receipt.palletCapacity : 0;
  const adminSigned = receipt.adminSignedBy || receipt.receivedBy || ".........................";
  const adminTime = receipt.adminSignedAt ? new Date(receipt.adminSignedAt).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" }) : "";
  const whSigned = receipt.warehouseSignedBy || ".........................";
  const whTime = receipt.warehouseSignedAt ? new Date(receipt.warehouseSignedAt).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" }) : "";
  const palletSummary =
    !isLBK && palletCapacity > 0
      ? (() => {
          const maxB = Math.max(0, ...lines.map((l) => (l.entries?.length || l.bagCount || 0)));
          const totalP = Math.max(1, Math.ceil(maxB / palletCapacity));
          return Array.from({ length: totalP }, (_, i) => `Palet ${i + 1}: ${i * palletCapacity + 1}-${Math.min((i + 1) * palletCapacity, maxB || (i + 1) * palletCapacity)}`).join(" | ");
        })()
      : "";
  const COLS = 6;
  const ROWS_PER_COL = 50; // Standar form GDG-001: 50 baris x 6 kolom = 300 karung per halaman
  const SACKS_PER_SHEET = COLS * ROWS_PER_COL; // 300

  const allSheets: string[] = [];

  lines.forEach((line) => {
    const entries = line.entries || [];
    const entriesMap = new Map<number, number | null>();
    entries.forEach((e) => entriesMap.set(e.rowNumber, e.weightActual));

    const maxRowNumber = entries.length > 0 ? Math.max(...entries.map((e) => e.rowNumber)) : (line.bagCount || 0);
    const totalCount = Math.max(entries.length, maxRowNumber, line.bagCount || 0);
    const totalChunks = Math.max(1, Math.ceil(totalCount / SACKS_PER_SHEET));

    // Full-line totals across all pages of this product line
    const allLineWeighedEntries = entries.filter(
      (e) => e.weightActual !== null && e.weightActual !== undefined && Number(e.weightActual) > 0
    );
    const lineGrandTotal = entries.reduce((sum, e) => {
      if (e.weightActual !== null && e.weightActual !== undefined) {
        return sum + Number(e.weightActual);
      }
      return sum;
    }, 0);
    const lineSacksToDeduct = allLineWeighedEntries.length;
    const linePlasticDeduction = plasticTare * lineSacksToDeduct;
    const lineNetActual = Math.max(0, lineGrandTotal - linePlasticDeduction);

    const sjWeight =
      receipt.suratJalanQty && receipt.suratJalanQty > 0
        ? receipt.suratJalanQty
        : line.weightNet || line.quantityOrderedRef || 0;
    const diffSj = Math.abs(lineNetActual - sjWeight);
    const computedMatch = sjWeight > 0 && diffSj / sjWeight <= 0.01 ? "SESUAI" : "TIDAK SESUAI";
    const matchLabel = receipt.suratJalanMatch || (sjWeight > 0 ? computedMatch : "SESUAI / TIDAK SESUAI");
    const isSesuai = matchLabel === "SESUAI";
    const matchedLine = receipt.lines?.find((l) => l.id === line.lineId || l.productId === line.productId);
    const skuCode = line.productCode || matchedLine?.productCode || "-";

    for (let chunkIdx = 0; chunkIdx < totalChunks; chunkIdx++) {
      const pageOffset = chunkIdx * SACKS_PER_SHEET;
      const isLastChunk = chunkIdx === totalChunks - 1;

      // Calculate column totals for this chunk
      const colTotals: number[] = [];
      for (let c = 0; c < COLS; c++) {
        let sum = 0;
        for (let r = 0; r < ROWS_PER_COL; r++) {
          const sackNo = pageOffset + c * ROWS_PER_COL + (r + 1);
          const w = entriesMap.get(sackNo);
          if (w !== undefined && w !== null) {
            sum += Number(w);
          }
        }
        colTotals.push(sum);
      }
      const pageGrandTotal = colTotals.reduce((a, b) => a + b, 0);

      // Build Table Headers
      let headerThs = "";
      for (let c = 0; c < COLS; c++) {
        headerThs += `<th class="col-no">No</th><th class="col-wt">Berat ( kg )</th>`;
        if (c < COLS - 1) {
          headerThs += `<th class="col-gap"></th>`;
        }
      }

      // Build Table Data Rows (50 rows)
      let bodyRows = "";
      for (let r = 0; r < ROWS_PER_COL; r++) {
        let rowHtml = "<tr>";
        for (let c = 0; c < COLS; c++) {
          const sackNo = pageOffset + c * ROWS_PER_COL + (r + 1);
          const w = entriesMap.get(sackNo);
          const hasWeight = w !== undefined && w !== null;

          rowHtml += `<td class="cell-no">${sackNo}</td><td class="cell-wt${hasWeight ? " has-val" : ""}">${hasWeight ? Number(w).toFixed(2) : ""}</td>`;
          if (c < COLS - 1) {
            rowHtml += `<td class="col-gap"></td>`;
          }
        }
        rowHtml += "</tr>";
        bodyRows += rowHtml;
      }

      // Build Subtotal Row
      let subtotalCells = "";
      for (let c = 0; c < COLS; c++) {
        subtotalCells += `<td class="cell-sub-lbl">Total</td><td class="cell-sub-val">${colTotals[c] > 0 ? colTotals[c].toFixed(2) : ""}</td>`;
        if (c < COLS - 1) {
          subtotalCells += `<td class="col-gap"></td>`;
        }
      }
      const subtotalRow = `<tr>${subtotalCells}</tr>`;

      const pageTitleExtra = totalChunks > 1 ? ` (Hal ${chunkIdx + 1}/${totalChunks})` : "";

      const footerHtml = isLastChunk
        ? `
          <div class="sheet-footer">
            <!-- Grand Total & Footer Calculation Bar -->
            <table class="grand-total-table">
              <tr>
                <td style="width: 15%; text-align: center; font-weight: bold; background: #f1f5f9; border: 1px solid #000;">
                  Grand Total
                </td>
                <td style="width: 15%; text-align: right; font-weight: bold; font-family: monospace; border: 1px solid #000;">
                  ${lineGrandTotal.toFixed(2)} kg
                </td>
                <td style="width: 35%; text-align: center; font-weight: bold; background: #f8fafc; border: 1px solid #000;">
                  Netto (- plastik ${plasticTare} x ${lineSacksToDeduct})
                </td>
                <td style="width: 35%; text-align: right; font-weight: bold; font-family: monospace; color: #0f766e; border: 1px solid #000;">
                  ${lineNetActual.toFixed(2)} kg
                </td>
              </tr>
            </table>

            <!-- Komparasi Surat Jalan & 2 Kotak Tanda Tangan + Timestamp (S2-07) -->
            ${receipt.notes ? `<div style="margin-top:6px;font-size:8pt;border:1px solid #cbd5e1;padding:4px 6px;background:#f8fafc;"><strong>Keterangan:</strong> ${esc(receipt.notes)}</div>` : ""}
            ${palletSummary ? `<div style="margin-top:4px;font-size:7.5pt;color:#0f766e;"><strong>Pembagian Palet (kapasitas ${palletCapacity}/palet):</strong> ${esc(palletSummary)}</div>` : ""}
            <table class="footer-compare-table">
              <tr>
                <td colspan="2">
                  <strong>Bandingkan dengan surat jalan : </strong>
                  <span style="font-weight: bold; color: ${matchLabel === "TIDAK SESUAI" ? "#dc2626" : isSesuai ? "#16a34a" : "#0f172a"};">
                    ${esc(matchLabel)}
                  </span>
                  ${sjWeight > 0 ? `<span style="color: #475569; font-size: 7.5pt;"> (Kuantitas SJ: ${sjWeight.toLocaleString("id-ID")} ${isLBK ? "pcs" : "kg"}, Selisih: ${diffSj.toFixed(2)})</span>` : ""}
                </td>
              </tr>
              <tr>
                <td style="width:50%;border:1px solid #94a3b8;padding:6px 8px;vertical-align:top;">
                  <div style="font-size:7.5pt;color:#475569;">Admin (Verifikasi SJ / Dokumen Awal)</div>
                  <div style="height:26px;"></div>
                  <div style="font-size:8pt;"><strong>${esc(adminSigned)}</strong></div>
                  <div style="font-size:7pt;color:#64748b;">${adminTime ? `Timestamp: ${esc(adminTime)}` : "Timestamp: -"}</div>
                </td>
                <td style="width:50%;border:1px solid #94a3b8;padding:6px 8px;vertical-align:top;">
                  <div style="font-size:7.5pt;color:#475569;">Gudang (Input Karung / Penerimaan)</div>
                  <div style="height:26px;"></div>
                  <div style="font-size:8pt;"><strong>${esc(whSigned)}</strong></div>
                  <div style="font-size:7pt;color:#64748b;">${whTime ? `Timestamp: ${esc(whTime)}` : "Timestamp: -"}</div>
                </td>
              </tr>
            </table>

            <div class="footer-rev">
              Revisi ${esc(revCode)}
            </div>
          </div>
        `
        : `
          <div class="sheet-continuation">
            <span>Subtotal Halaman ${chunkIdx + 1}: <strong>${pageGrandTotal.toFixed(2)} kg</strong></span>
            <span>Bersambung ke Halaman ${chunkIdx + 2}/${totalChunks} &bull; Revisi ${esc(revCode)}</span>
          </div>
        `;

      allSheets.push(`
        <div class="sheet-container">
          <!-- Kop Surat Resmi Dokumen -->
          <div class="kop-header">
            <div class="kop-left">
              ${logoDataUrl ? `<img src="${logoDataUrl}" alt="" style="max-height: 28px; max-width: 90px; object-fit: contain; flex-shrink: 0;" />` : ""}
              <div>
                ${companyName ? `<div class="kop-company">${esc(companyName)}</div>` : ""}
                ${certHtml ? `<div class="kop-cert">${certHtml}</div>` : ""}
              </div>
            </div>
            <div class="kop-right">
              <div class="kop-doc-code">${esc(docCode)}</div>
              <div class="kop-rev">Revisi ${esc(revCode)}</div>
            </div>
          </div>

          <!-- Judul Form (Persis format Excel) -->
          <div class="form-title">
            LAPORAN RINCI BARANG MASUK / DETAIL INCOMING GOODS REPORT${pageTitleExtra}<br/>
            <span class="form-subtitle">(LBM)</span>
          </div>

          <!-- Tabel Informasi Metadata -->
          <table class="meta-table">
            <tr>
              <td class="lbl">Asal Bahan Baku</td>
              <td class="sep">:</td>
              <td class="val">${esc(vendorName || "-")}</td>
              <td class="spacer"></td>
              <td class="lbl">Jenis Gula</td>
              <td class="sep">:</td>
              <td class="val"><strong>${esc(line.productName)}</strong></td>
            </tr>
            <tr>
              <td class="lbl">Kondisi Gula</td>
              <td class="sep">:</td>
              <td class="val">${esc(receipt.sugarCondition || "Baik / Kering")}</td>
              <td class="spacer"></td>
              <td class="lbl">Kondisi Kemasan</td>
              <td class="sep">:</td>
              <td class="val">${esc(receipt.packageCondition || "Utuh / Bersih")}</td>
            </tr>
            <tr>
              <td class="lbl">Tanggal</td>
              <td class="sep">:</td>
              <td class="val">${esc(receipt.receivedDate || "-")}</td>
              <td class="spacer"></td>
              <td class="lbl">No. Surat Jalan</td>
              <td class="sep">:</td>
              <td class="val"><strong>${esc(receipt.deliveryNoteNo || "-")}</strong></td>
            </tr>
            <tr>
              <td class="lbl">Kode Barang</td>
              <td class="sep">:</td>
              <td class="val font-mono">${esc(skuCode)}</td>
              <td class="spacer"></td>
              <td class="lbl">Berat Plastik</td>
              <td class="sep">:</td>
              <td class="val font-mono">${plasticTare.toFixed(3)} kg/karung</td>
            </tr>
          </table>

          <!-- Grid 6 Kolom Timbangan Karung (Rows 10-59) -->
          <table class="grid-table">
            <thead>
              <tr>${headerThs}</tr>
            </thead>
            <tbody>
              ${bodyRows}
              ${subtotalRow}
            </tbody>
          </table>

          ${footerHtml}
        </div>
      `);
    }
  });

  const sheetsHtml = allSheets.join("");
  const autoPrintScript = autoPrint
    ? `
      <script>
        // Auto trigger print dialog after page renders
        window.onload = function() {
          setTimeout(function() {
            window.print();
          }, 300);
        };
      </script>
    `
    : "";

  return `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <title>Laporan Barang Masuk (LBM) - ${esc(receipt.receiptNo)}</title>
      <style>
        @page {
          size: A4 portrait;
          margin: 5mm 5mm;
        }
        * {
          box-sizing: border-box;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body {
          font-family: Arial, Helvetica, sans-serif;
          font-size: 7.5pt;
          color: #000;
          margin: 0;
          padding: 10px;
          background: #f8fafc;
        }
        .sheet-container {
          background: #fff;
          padding: 5mm;
          margin: 0 auto 16px auto;
          width: 210mm;
          min-height: 297mm;
          border: 1px solid #cbd5e1;
          box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);
        }
        @media print {
          html, body {
            background: #fff;
            margin: 0;
            padding: 0;
          }
          .sheet-container {
            border: none;
            box-shadow: none;
            padding: 0;
            margin: 0;
            width: 100%;
            max-width: none;
            min-height: 0;
          }
          .sheet-container + .sheet-container {
            page-break-before: always;
            break-before: page;
          }
          .no-print {
            display: none !important;
          }
        }
        .kop-header {
          display: flex;
          justify-content: space-between;
          border-bottom: 1.5px solid #000;
          padding-bottom: 3px;
          margin-bottom: 4px;
        }
        .kop-left {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .kop-company {
          font-weight: bold;
          font-size: 9pt;
          line-height: 1.15;
        }
        .kop-cert {
          font-size: 6.8pt;
          color: #334155;
          line-height: 1.15;
        }
        .kop-right {
          text-align: right;
        }
        .kop-doc-code {
          font-weight: bold;
          font-size: 8.5pt;
          line-height: 1.15;
        }
        .kop-rev {
          font-size: 7pt;
          font-style: italic;
          line-height: 1.15;
        }
        .form-title {
          text-align: center;
          font-weight: bold;
          font-size: 10pt;
          line-height: 1.2;
          border: 1.5px solid #000;
          padding: 3px 5px;
          margin-bottom: 5px;
          background: #f8fafc;
        }
        .form-subtitle {
          font-size: 8.5pt;
          font-weight: bold;
        }
        .meta-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 5px;
          font-size: 7.5pt;
          line-height: 1.2;
        }
        .meta-table td {
          padding: 1px 3px;
          vertical-align: top;
        }
        .meta-table td.lbl {
          width: 105px;
          font-weight: bold;
        }
        .meta-table td.sep {
          width: 10px;
          text-align: center;
        }
        .meta-table td.val {
          width: 210px;
        }
        .meta-table td.spacer {
          width: 20px;
        }
        .grid-table {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
          margin-bottom: 4px;
        }
        .grid-table th,
        .grid-table td {
          white-space: nowrap;
          overflow: hidden;
        }
        .grid-table th.col-no {
          width: 4.8%;
          border: 1px solid #000;
          padding: 1.5px 2px;
          text-align: center;
          background: #f1f5f9;
          font-size: 7.5pt;
          line-height: 1.15;
          height: 16px;
        }
        .grid-table th.col-wt {
          width: 10.8%;
          border: 1px solid #000;
          padding: 1.5px 2px;
          text-align: center;
          background: #f1f5f9;
          font-size: 7.5pt;
          line-height: 1.15;
          height: 16px;
        }
        .grid-table th.col-gap,
        .grid-table td.col-gap {
          width: 1.28%;
          border: none;
          background: transparent;
          padding: 0;
        }
        .grid-table td.cell-no {
          border: 1px solid #000;
          padding: 0 2px;
          text-align: center;
          font-size: 7.5pt;
          line-height: 1.1;
          height: 15px;
          font-family: monospace;
        }
        .grid-table td.cell-wt {
          border: 1px solid #000;
          padding: 0 3px;
          text-align: right;
          font-size: 7.5pt;
          line-height: 1.1;
          height: 15px;
          font-family: monospace;
        }
        .grid-table td.cell-wt.has-val {
          font-weight: bold;
        }
        .grid-table td.cell-sub-lbl {
          border: 1px solid #000;
          padding: 1.5px 2px;
          text-align: center;
          font-weight: bold;
          background: #f1f5f9;
          font-size: 7.5pt;
          line-height: 1.15;
          height: 17px;
        }
        .grid-table td.cell-sub-val {
          border: 1px solid #000;
          padding: 1.5px 3px;
          text-align: right;
          font-weight: bold;
          background: #f1f5f9;
          font-size: 7.5pt;
          line-height: 1.15;
          height: 17px;
          font-family: monospace;
        }
        .sheet-footer {
          break-inside: avoid;
          page-break-inside: avoid;
        }
        .grand-total-table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 2px;
          font-size: 7.5pt;
        }
        .grand-total-table td {
          padding: 2.5px 5px;
        }
        .footer-compare-table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 5px;
          font-size: 8pt;
        }
        .footer-compare-table td {
          padding: 1.5px 0;
        }
        .footer-rev {
          font-size: 7pt;
          font-style: italic;
          color: #64748b;
          margin-top: 3px;
        }
        .sheet-continuation {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 4px;
          padding-top: 3px;
          border-top: 1px dashed #94a3b8;
          font-size: 7.5pt;
          color: #334155;
        }
        .font-mono {
          font-family: monospace;
        }

        /* Top Action Bar (Screen Only) */
        .top-toolbar {
          position: sticky;
          top: 0;
          z-index: 100;
          background: #1e293b;
          color: #fff;
          padding: 8px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 15px;
          border-radius: 8px;
          box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.2);
        }
        .btn-action {
          cursor: pointer;
          border: none;
          padding: 6px 14px;
          border-radius: 5px;
          font-size: 12px;
          font-weight: bold;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.15s;
        }
        .btn-print {
          background: #0f766e;
          color: #fff;
        }
        .btn-print:hover {
          background: #0d9488;
        }
        .btn-close {
          background: #475569;
          color: #fff;
        }
        .btn-close:hover {
          background: #64748b;
        }
      </style>
    </head>
    <body>
      <div class="top-toolbar no-print">
        <div style="font-weight: bold; font-size: 13px;">
          Dokumen Cetak LBM GDG-001 (Format Excel Resmi)
        </div>
        <div style="display: flex; gap: 8px;">
          <button class="btn-action btn-print" onclick="window.print()">
            🖨️ Cetak Dokumen (Print)
          </button>
          <button class="btn-action btn-close" onclick="window.close()">
            ✕ Tutup
          </button>
        </div>
      </div>

      <div class="sheets-root">${sheetsHtml}</div>

      ${autoPrintScript}
    </body>
    </html>
  `;
}

export async function printLBMExcelDocument({
  receipt,
  lines,
  vendorName,
  warehouseName,
}: ExportLBMOptions): Promise<void> {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    void alertModal("Gagal membuka jendela cetak. Izinkan popup browser untuk mencetak laporan.");
    return;
  }

  const comp = await getDocumentCompanyHeader().catch(() => null);
  const html = buildLBMPrintHtml({
    receipt,
    lines,
    vendorName,
    warehouseName,
    companyHeader: comp,
    autoPrint: true,
  });

  printWindow.document.write(html);
  printWindow.document.close();
}
