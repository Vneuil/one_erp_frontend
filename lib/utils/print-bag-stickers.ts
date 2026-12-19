import { computeBagMarking, formatWeightForInput } from "./bag-weighing";
import { alertModal } from "@/components/shared/global-modal";
import { getDocumentCompanyHeader } from "@/lib/utils/document-company-header";

export interface BagStickerEntry {
  rowNumber: number;
  weightActual: number | null;
}

export interface PrintBagStickersOptions {
  receiptNo: string;
  documentCode?: string;
  receivedDate?: string;
  deliveryNoteNo?: string;
  vendorName?: string;
  productName: string;
  lotNumber?: string;
  packageSize: number;
  totalBags: number;
  entries: BagStickerEntry[];
  defaultLayout?: "grid" | "thermal";
  companyName?: string;
}

function esc(value: string | number | undefined | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Membuka jendela cetak stiker kemasan (Nomor Kemas sesuai desimal berat aktual).
 * Mendukung layout Grid A4 (3x5) dan Thermal (100x60mm) serta opsi fleksibel 00/kosong untuk berat pas.
 */
export async function printBagStickers({
  receiptNo,
  documentCode,
  receivedDate,
  deliveryNoteNo,
  vendorName,
  productName,
  lotNumber,
  packageSize,
  totalBags,
  entries,
  defaultLayout = "grid",
  companyName,
}: PrintBagStickersOptions): Promise<void> {
  const weighedEntries = entries.filter(
    (e): e is { rowNumber: number; weightActual: number } =>
      e.weightActual !== null && Number.isFinite(e.weightActual)
  );

  if (weighedEntries.length === 0) {
    void alertModal("Belum ada karung yang ditimbang untuk dicetak stikernya.");
    return;
  }

  const win = window.open("", "_blank");
  if (!win) {
    void alertModal("Gagal membuka jendela cetak. Izinkan popup pada browser Anda.");
    return;
  }

  const comp = await getDocumentCompanyHeader().catch(() => null);
  const resolvedCompany = companyName || comp?.companyName || "";

  const targetLabel = Number.isInteger(packageSize)
    ? String(packageSize)
    : String(packageSize).replace(".", ",");

  const stickerCardsHtml = weighedEntries
    .map((entry) => {
      const marking = computeBagMarking(entry.weightActual, packageSize);
      const formattedWeight = formatWeightForInput(entry.weightActual, packageSize);
      const isExact = marking.status === "exact";
      const isFullWeight = marking.status === "under" || marking.status === "over_one_kg";
      const statusSub = isExact
        ? "PAS TARGET"
        : isFullWeight
        ? "BERAT PENUH"
        : `+${formatWeightForInput(marking.diff, packageSize)} KG`;

      return `
        <div class="sticker ${isFullWeight ? "sticker-warn" : ""}">
          <div class="st-top">
            <span class="st-company">${esc(resolvedCompany)}</span>
            <span class="st-doc">${esc(receiptNo)}</span>
          </div>
          <div class="st-meta">
            <div class="st-prod">${esc(productName)}</div>
            <div class="st-sak">Sak #${entry.rowNumber} / ${totalBags}</div>
          </div>
          <div class="st-hero">
            <div class="st-hero-label">NOMOR KEMAS</div>
            <div class="st-hero-code ${isExact ? "exact-code" : ""} ${isFullWeight ? "code-full" : ""}">${esc(
              marking.code || ""
            )}</div>
            <div class="st-hero-sub ${isExact ? "exact-sub" : ""}">${esc(statusSub)}</div>
          </div>
          <div class="st-footer">
            <div><span class="k">Berat:</span> <strong>${esc(formattedWeight)} kg</strong></div>
            <div><span class="k">Target:</span> ${esc(targetLabel)} kg</div>
            <div><span class="k">Tgl:</span> ${esc(receivedDate || "-")}</div>
            <div><span class="k">SJ:</span> ${esc(deliveryNoteNo || "-")}</div>
            ${lotNumber ? `<div class="st-lot"><span class="k">Lot:</span> ${esc(lotNumber)}</div>` : ""}
            ${vendorName ? `<div class="st-vendor"><span class="k">Vendor:</span> ${esc(vendorName)}</div>` : ""}
          </div>
        </div>
      `;
    })
    .join("");

  const isThermalInit = defaultLayout === "thermal";

  win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Stiker Nomor Kemas - ${esc(receiptNo)}</title>
  <style id="page-style">
    @page { size: ${isThermalInit ? "100mm 60mm" : "A4 portrait"}; margin: ${isThermalInit ? "2mm" : "8mm"}; }
  </style>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      background: #f8fafc;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      background: #0f172a;
      color: #fff;
      padding: 10px 16px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 12px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.18);
    }
    .toolbar-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .btn {
      border: 1px solid #475569;
      background: #1e293b;
      color: #e2e8f0;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn.active {
      background: #0f766e;
      border-color: #14b8a6;
      color: #fff;
    }
    .btn-print {
      background: #10b981;
      border-color: #10b981;
      color: #052e16;
      font-weight: 700;
    }
    .chk-label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11.5px;
      color: #cbd5e1;
      cursor: pointer;
      user-select: none;
    }
    .count-badge {
      background: #334155;
      color: #f8fafc;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
    }
    .sheet {
      padding: 12px;
      max-width: 210mm;
      margin: 0 auto;
    }
    .stickers-wrap {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 5mm;
    }
    .sticker {
      background: #fff;
      border: 2px solid #0f172a;
      border-radius: 6px;
      padding: 7px 8px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      break-inside: avoid;
      page-break-inside: avoid;
      min-height: 49mm;
    }
    .sticker-warn {
      border-color: #b45309;
    }
    .st-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 6.5pt;
      font-weight: 700;
      color: #475569;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 3px;
      gap: 4px;
    }
    .st-doc {
      font-family: monospace;
      color: #0f172a;
      white-space: nowrap;
    }
    .st-meta {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 6px;
      margin-top: 4px;
    }
    .st-prod {
      font-size: 8.5pt;
      font-weight: 700;
      line-height: 1.15;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .st-sak {
      font-family: monospace;
      font-size: 8.5pt;
      font-weight: 800;
      color: #0f766e;
      white-space: nowrap;
    }
    .st-hero {
      text-align: center;
      border: 1.5px dashed #334155;
      border-radius: 5px;
      background: #f8fafc;
      padding: 4px 6px;
      margin: 5px 0;
    }
    .st-hero-label {
      font-size: 6.5pt;
      font-weight: 700;
      letter-spacing: 1px;
      color: #475569;
    }
    .st-hero-code {
      font-family: "Courier New", Courier, monospace;
      font-size: 28pt;
      font-weight: 900;
      line-height: 1.05;
      color: #0f172a;
      min-height: 30pt;
    }
    .st-hero-code.code-full {
      font-size: 20pt;
      color: #b45309;
    }
    .st-hero-sub {
      font-size: 7pt;
      font-weight: 700;
      color: #0f766e;
      margin-top: 1px;
    }
    .st-footer {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 2px 6px;
      font-size: 7pt;
      color: #334155;
      border-top: 1px solid #e2e8f0;
      padding-top: 4px;
    }
    .st-footer .k {
      color: #64748b;
    }
    .st-lot, .st-vendor {
      grid-column: span 2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Flexible exact-weight blank mode */
    body.exact-blank .exact-code {
      visibility: hidden;
    }
    body.exact-blank .exact-sub {
      color: #64748b;
    }

    /* Thermal 100x60mm layout */
    body.layout-thermal .sheet {
      max-width: 102mm;
      padding: 4px;
    }
    body.layout-thermal .stickers-wrap {
      display: block;
    }
    body.layout-thermal .sticker {
      width: 96mm;
      min-height: 55mm;
      margin: 0 auto 8px auto;
      padding: 8px 10px;
      page-break-after: always;
      break-after: page;
    }
    body.layout-thermal .sticker:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    body.layout-thermal .st-top { font-size: 7.5pt; }
    body.layout-thermal .st-prod { font-size: 10pt; }
    body.layout-thermal .st-sak { font-size: 10pt; }
    body.layout-thermal .st-hero-code { font-size: 38pt; min-height: 40pt; }
    body.layout-thermal .st-hero-code.code-full { font-size: 26pt; }
    body.layout-thermal .st-footer { font-size: 8pt; }

    @media print {
      body { background: #fff; }
      .no-print { display: none !important; }
      .sheet { padding: 0; max-width: none; }
      body.layout-thermal .sticker { margin: 0; border-width: 2px; }
    }
  </style>
</head>
<body class="${isThermalInit ? "layout-thermal" : ""}">
  <div class="toolbar no-print">
    <div class="toolbar-group">
      <button id="btn-grid" type="button" class="btn ${!isThermalInit ? "active" : ""}" onclick="setLayout('grid')">
        Grid A4 (3 Kolom)
      </button>
      <button id="btn-thermal" type="button" class="btn ${isThermalInit ? "active" : ""}" onclick="setLayout('thermal')">
        Stiker Thermal (100x60mm)
      </button>
      <label class="chk-label">
        <input type="checkbox" id="chk-exact-blank" onchange="toggleExactBlank(this.checked)" />
        Kosongkan Nomor Kemas bila berat pas (${esc(targetLabel)},00)
      </label>
    </div>
    <div class="toolbar-group">
      <span class="count-badge">${weighedEntries.length} stiker &bull; ${esc(documentCode || "GDG-001-LBM")}</span>
      <button type="button" class="btn btn-print" onclick="window.print()">Cetak Stiker</button>
    </div>
  </div>

  <div class="sheet">
    <div class="stickers-wrap">
      ${stickerCardsHtml}
    </div>
  </div>

  <script>
    function setLayout(mode) {
      var pageStyle = document.getElementById('page-style');
      var btnGrid = document.getElementById('btn-grid');
      var btnThermal = document.getElementById('btn-thermal');
      if (mode === 'thermal') {
        document.body.classList.add('layout-thermal');
        pageStyle.textContent = '@page { size: 100mm 60mm; margin: 2mm; }';
        btnThermal.classList.add('active');
        btnGrid.classList.remove('active');
      } else {
        document.body.classList.remove('layout-thermal');
        pageStyle.textContent = '@page { size: A4 portrait; margin: 8mm; }';
        btnGrid.classList.add('active');
        btnThermal.classList.remove('active');
      }
    }
    function toggleExactBlank(checked) {
      if (checked) document.body.classList.add('exact-blank');
      else document.body.classList.remove('exact-blank');
    }
  </script>
</body>
</html>`);
  win.document.close();
}
