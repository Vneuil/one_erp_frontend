import { MaterialRequisitionItem, LBBReportItem } from "../api/manufacturing";
import { formatHtmlHeaderLeft, getDocumentCompanyHeader } from "@/lib/utils/document-company-header";

const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export async function printBPBDocument(req: MaterialRequisitionItem): Promise<void> {
  const win = window.open("", "_blank");
  if (!win) return;

  const comp = await getDocumentCompanyHeader().catch(() => null);
  const kopLeftHtml = comp ? formatHtmlHeaderLeft(comp) : "";
  const docCode = req.documentCode || "GDG-011-BPB";
  const revCode = req.revisionCode || "00";
  const lines = req.lines || [];

  const isFairtrade =
    (req.fairtradeStatus || "Fairtrade").toLowerCase().includes("fairtrade") &&
    !req.fairtradeStatus?.toLowerCase().includes("non");

  const isLiquid =
    (req.materialCategory || "").toUpperCase().includes("VCO") ||
    (req.materialCategory || "").toUpperCase().includes("CAIR") ||
    lines.some((l) => ["l", "liter", "ltr"].includes((l.uom || "").toLowerCase()));
  const qtyColHeader = isLiquid ? "Jumlah (Liter)" : "Jumlah (KG)";

  let totalPcs = 0;
  let totalQty = 0;

  const linesHtml = lines
    .map((l, idx) => {
      const qty = l.quantityIssued > 0 ? l.quantityIssued : l.quantityRequested;
      const pkgs =
        l.packageCountIssued && l.packageCountIssued > 0
          ? l.packageCountIssued
          : l.packageCountRequested || 0;
      const code = l.materialCode || l.batchNo || l.productSku || "-";

      totalPcs += Number(pkgs) || 0;
      totalQty += Number(qty) || 0;

      return `
      <tr>
        <td style="text-align: center; border: 1px solid #000; padding: 6px;">${idx + 1}</td>
        <td style="border: 1px solid #000; padding: 6px; font-weight: bold;">${esc(l.productName)}</td>
        <td style="text-align: center; border: 1px solid #000; padding: 6px; font-family: monospace;">${esc(code)}</td>
        <td style="text-align: right; border: 1px solid #000; padding: 6px;">${pkgs ? pkgs.toLocaleString("id-ID") : "-"}</td>
        <td style="text-align: right; border: 1px solid #000; padding: 6px;">${qty.toLocaleString("id-ID", { maximumFractionDigits: 3 })}</td>
      </tr>
    `;
    })
    .join("");

  const approvedDateStr = req.warehouseApprovedAt
    ? new Date(req.warehouseApprovedAt).toLocaleDateString("id-ID")
    : "..................";

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>BPB - ${esc(req.requestNo)}</title>
      <style>
        @page { size: A4 portrait; margin: 15mm 12mm 15mm 12mm; }
        body { font-family: Arial, sans-serif; font-size: 12px; color: #000; margin: 0; padding: 10px; }
        .header-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
        .header-table td { vertical-align: top; }
        .kop-left strong { font-size: 14px; display: block; margin-bottom: 2px; }
        .kop-left span { font-size: 10px; color: #333; display: block; margin-bottom: 6px; }
        .doc-title { font-size: 15px; font-weight: bold; text-align: center; margin: 8px 0 2px; }
        .doc-sub { font-size: 12px; font-weight: bold; text-align: center; margin-bottom: 10px; }
        .doc-meta { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 11px; }
        .doc-meta td { padding: 3px 0; }
        .cert-badge { font-weight: bold; font-size: 11px; }
        .strikethrough { text-decoration: line-through; color: #777; }
        .main-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 11px; }
        .main-table th { border: 1px solid #000; background: #f0f0f0; padding: 6px; font-weight: bold; text-align: center; }
        .notes-section { font-size: 10px; margin-bottom: 18px; line-height: 1.5; }
        .signatures-table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 11px; text-align: center; }
        .signatures-table td { width: 50%; padding: 6px; vertical-align: top; }
        .sig-box { border: 1px solid #000; min-height: 92px; display: flex; flex-direction: column; justify-content: space-between; padding: 6px; }
        .sig-name { font-weight: bold; text-decoration: underline; margin-top: 46px; }
        .footer-rev { font-size: 9px; font-style: italic; margin-top: 12px; color: #475569; }
      </style>
    </head>
    <body>
      <table class="header-table">
        <tr>
          <td style="width: 65%;" class="kop-left">
            ${kopLeftHtml}
            <div style="font-size: 10px; margin-top: 4px;">No: <strong>${esc(req.requestNo)}</strong> &nbsp;|&nbsp; Kategori: <strong>${esc(req.materialCategory || "-")}</strong></div>
          </td>
          <td style="width: 35%; text-align: right; font-size: 11px;">
            <div><strong>${esc(docCode)}</strong></div>
            <div class="cert-badge" style="margin-top: 2px;">
              <span class="${isFairtrade ? "" : "strikethrough"}">FAIRTRADE</span> /
              <span class="${!isFairtrade ? "" : "strikethrough"}">NON FAIRTRADE*</span>
            </div>
          </td>
        </tr>
      </table>

      <div class="doc-title">Bon Permintaan Bahan Baku</div>
      <div class="doc-sub">(BPB)</div>

      <table class="doc-meta">
        <tr>
          <td style="width: 15%;"><strong>Tanggal</strong></td>
          <td style="width: 35%;">: ${esc(req.requestDate)}</td>
          <td style="width: 18%;"><strong>Order / SPK</strong></td>
          <td style="width: 32%;">: ${esc(req.orderNumber || "-")}</td>
        </tr>
        <tr>
          <td><strong>Departemen</strong></td>
          <td>: ${esc(req.department)}</td>
          <td><strong>Status</strong></td>
          <td>: ${esc((req.status || "").toUpperCase())}</td>
        </tr>
      </table>

      <table class="main-table">
        <thead>
          <tr>
            <th style="width: 6%;">No</th>
            <th style="width: 36%;">Nama barang</th>
            <th style="width: 24%;">Kode Bahan</th>
            <th style="width: 16%;">Jumlah (Pcs)</th>
            <th style="width: 18%;">${esc(qtyColHeader)}</th>
          </tr>
        </thead>
        <tbody>
          ${linesHtml || "<tr><td colspan='5' style='text-align:center; padding:12px; border:1px solid #000;'>Tidak ada rincian barang</td></tr>"}
          <tr style="background: #f8fafc; font-weight: bold;">
            <td colspan="3" style="text-align: center; border: 1px solid #000; padding: 6px;">Total</td>
            <td style="text-align: right; border: 1px solid #000; padding: 6px;">${totalPcs.toLocaleString("id-ID")}</td>
            <td style="text-align: right; border: 1px solid #000; padding: 6px;">${totalQty.toLocaleString("id-ID", { maximumFractionDigits: 3 })}</td>
          </tr>
        </tbody>
      </table>

      <div class="notes-section">
        Dibuat 2 rangkap: 1. Gudang Asli, 2. Produksi Copy 1<br/>
        <em>*pilih salah satu yang sesuai</em>
      </div>

      <table class="signatures-table">
        <tr>
          <td>
            <div class="sig-box">
              <div><strong>Diketahui Oleh</strong><br/><span style="font-size: 10px;">Tgl. ${esc(approvedDateStr)}</span></div>
              <div class="sig-name">${esc(req.warehouseApprovedBy || "...........................")}</div>
              <div style="font-size: 10px;"><strong>Admin Gudang</strong></div>
            </div>
          </td>
          <td>
            <div class="sig-box">
              <div><strong>Dibuat Oleh</strong><br/><span style="font-size: 10px;">Tgl. ${esc(req.requestDate || "..................")}</span></div>
              <div class="sig-name">${esc(req.requestedBy || "...........................")}</div>
              <div style="font-size: 10px;"><strong>Produksi</strong></div>
            </div>
          </td>
        </tr>
      </table>

      <div class="footer-rev">Revisi : ${esc(revCode)}</div>

      <script>
        window.onload = function() {
          window.print();
        }
      </script>
    </body>
    </html>
  `;

  win.document.open();
  win.document.write(html);
  win.document.close();
}

export async function printLBBDocument(lbb: LBBReportItem): Promise<void> {
  const win = window.open("", "_blank");
  if (!win) return;

  const comp = await getDocumentCompanyHeader().catch(() => null);
  const kopLeftHtml = comp ? formatHtmlHeaderLeft(comp) : "";
  const docCode = lbb.documentCode === "GDG-013-LBB" || !lbb.documentCode ? "GDG-007-LBB" : lbb.documentCode;
  const revCode = lbb.revisionCode || "00";

  const isVCO = (lbb.variantType || "").toUpperCase() === "VCO";
  const uomLabel = lbb.uom || (isVCO ? "L" : "kg");
  const isFairtrade =
    (lbb.fairtradeStatus || "Fairtrade").toLowerCase().includes("fairtrade") &&
    !lbb.fairtradeStatus?.toLowerCase().includes("non");

  const entryMap = new Map<number, number>();
  const groupLotCode = new Map<number, string>();
  (lbb.bagEntries || []).forEach((e) => {
    const grpIdx = e.columnGroup && e.columnGroup >= 1 ? e.columnGroup - 1 : Math.floor((e.rowNumber - 1) / 50);
    if (e.lotCode && !groupLotCode.has(grpIdx)) {
      groupLotCode.set(grpIdx, e.lotCode);
    }
    if (e.weightValue != null && e.weightValue > 0) {
      entryMap.set(e.rowNumber, e.weightValue);
    }
  });

  const colGroups = [
    { start: 1, end: 50 },
    { start: 51, end: 100 },
    { start: 101, end: 150 },
    { start: 151, end: 200 },
    { start: 201, end: 250 },
    { start: 251, end: 300 },
  ];

  const colTotals = colGroups.map((grp) => {
    let tot = 0;
    for (let r = grp.start; r <= grp.end; r++) {
      tot += entryMap.get(r) || 0;
    }
    return tot;
  });

  let gridRowsHtml = "";
  for (let rowIdx = 0; rowIdx < 50; rowIdx++) {
    gridRowsHtml += "<tr>";
    for (let colIdx = 0; colIdx < 6; colIdx++) {
      const rowNum = colGroups[colIdx].start + rowIdx;
      const weight = entryMap.get(rowNum);
      const weightStr = weight != null && weight > 0 ? weight.toFixed(2) : "";
      gridRowsHtml += `
        <td style="border: 1px solid #000; text-align: center; font-size: 9px; padding: 1px; width: 4%;">${rowNum}</td>
        <td style="border: 1px solid #000; text-align: right; font-size: 9px; padding: 1px 3px; width: 12.6%; font-family: monospace;">${weightStr}</td>
      `;
    }
    gridRowsHtml += "</tr>";
  }

  const totalsHtml = colTotals
    .map(
      (tot) => `
    <td style="border: 1px solid #000; text-align: center; font-size: 9px; font-weight: bold; background: #eee;">Total</td>
    <td style="border: 1px solid #000; text-align: right; font-size: 9px; font-weight: bold; background: #eee; padding: 1px 3px; font-family: monospace;">${tot > 0 ? tot.toFixed(2) : "-"}</td>
  `
    )
    .join("");

  const kodeHeadersHtml = colGroups
    .map((_, idx) => `<th colspan="2">Kode : ${esc(groupLotCode.get(idx) || lbb.materialCode)}</th>`)
    .join("");

  const opRole = lbb.operatorRole || (isVCO ? "Operator Filling" : "Operator Ayak");

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>LBB - ${esc(lbb.reportNo)}</title>
      <style>
        @page { size: A4 landscape; margin: 8mm 8mm 8mm 8mm; }
        body { font-family: Arial, sans-serif; font-size: 10px; color: #000; margin: 0; padding: 4px; }
        .header-table { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
        .kop-left strong { font-size: 12px; display: block; }
        .kop-left span { font-size: 9px; color: #333; display: block; }
        .doc-title { font-size: 13px; font-weight: bold; text-align: center; margin: 2px 0; }
        .doc-sub { font-size: 11px; font-weight: bold; text-align: center; margin-bottom: 4px; }
        .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 6px; font-size: 10px; }
        .meta-table td { padding: 2px 4px; vertical-align: top; }
        .grid-table { width: 100%; border-collapse: collapse; font-size: 9px; }
        .grid-header th { border: 1px solid #000; background: #f0f0f0; text-align: center; padding: 2px; font-size: 9px; }
        .footer-table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 10px; }
        .footer-table td { vertical-align: top; }
        .summary-box { border: 1px solid #000; padding: 6px; line-height: 1.5; font-size: 10px; }
        .sig-box { border: 1px solid #000; padding: 4px; text-align: center; min-height: 68px; display: flex; flex-direction: column; justify-content: space-between; }
        .sig-name { font-weight: bold; text-decoration: underline; margin-top: 28px; }
        .strikethrough { text-decoration: line-through; color: #777; }
      </style>
    </head>
    <body>
      <table class="header-table">
        <tr>
          <td style="width: 55%;" class="kop-left">
            ${kopLeftHtml}
          </td>
          <td style="width: 45%; text-align: right; font-size: 9px;">
            <div><strong>${esc(docCode)}</strong></div>
            <div>
              <span class="${isFairtrade ? "" : "strikethrough"}">FAIRTRADE</span>/<span class="${!isFairtrade ? "" : "strikethrough"}">NON FAIRTRADE*</span>
            </div>
            <div>No. LBB: <strong>${esc(lbb.reportNo)}</strong> ${lbb.bpbNo ? `(Ref BPB: ${esc(lbb.bpbNo)})` : ""}</div>
          </td>
        </tr>
      </table>

      <div class="doc-title">Laporan Permintaan Bahan Baku</div>
      <div class="doc-sub">(LBB) — ${esc(lbb.variantType || "GSKN")}</div>

      <table class="meta-table">
        <tr>
          <td style="width: 11%;">Tanggal</td>
          <td style="width: 39%;">: <strong>${esc(lbb.reportDate)}</strong></td>
          <td style="width: 13%;">No.Mesin / Mesh</td>
          <td style="width: 37%;">: ${esc(lbb.machineNo || "-")} &nbsp;|&nbsp; Mesh : ${esc(lbb.meshSize || "-")}</td>
        </tr>
        <tr>
          <td>Kode Bahan</td>
          <td>: <strong style="font-family: monospace;">${esc(lbb.materialCode)}</strong></td>
          <td>Customer</td>
          <td>: ${esc(lbb.customerName || "-")}</td>
        </tr>
        <tr>
          <td>Nama Barang</td>
          <td>: <strong>${esc(lbb.productName)}</strong></td>
          <td>Suplier</td>
          <td>: ${esc(lbb.supplierName || "-")}</td>
        </tr>
      </table>

      <table class="grid-table">
        <thead>
          <tr class="grid-header">
            ${kodeHeadersHtml}
          </tr>
          <tr class="grid-header">
            <th>No</th><th>Berat ( ${esc(uomLabel)} )</th>
            <th>No</th><th>Berat ( ${esc(uomLabel)} )</th>
            <th>No</th><th>Berat ( ${esc(uomLabel)} )</th>
            <th>No</th><th>Berat ( ${esc(uomLabel)} )</th>
            <th>No</th><th>Berat ( ${esc(uomLabel)} )</th>
            <th>No</th><th>Berat ( ${esc(uomLabel)} )</th>
          </tr>
        </thead>
        <tbody>
          ${gridRowsHtml}
          <tr>
            ${totalsHtml}
          </tr>
        </tbody>
      </table>

      <table class="footer-table">
        <tr>
          <td style="width: 50%;">
            <div class="summary-box">
              ${!isVCO ? `<div><strong>Berat Plastik :</strong> ${lbb.plasticTarePerBag.toFixed(3)} kg/kemasan (Total Tara: ${lbb.totalPlasticTare.toFixed(3)} kg)</div>` : ""}
              <div><strong>∑ =</strong> <span style="font-size: 13px; font-weight: bold; background: #fffae6; padding: 1px 4px;">${lbb.totalNetWeight.toFixed(2)} ${esc(uomLabel)}</span> (${lbb.totalBags} Kemasan | Bruto: ${lbb.totalGrossWeight.toFixed(2)} ${esc(uomLabel)})</div>
              <div style="font-size: 9px; color: #555; margin-top: 4px;">*Pilih salah satu yang sesuai &nbsp;|&nbsp; Revisi ${esc(revCode)}</div>
            </div>
          </td>
          <td style="width: 50%; padding-left: 20px;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="width: 50%; padding-right: 6px;">
                  <div class="sig-box">
                    <div><strong>Dibuat Oleh</strong><br/><span style="font-size: 9px;">Tgl. ${esc(lbb.preparedDate || lbb.reportDate)}</span></div>
                    <div class="sig-name">${esc(lbb.preparedBy || "........................... ")}</div>
                    <div style="font-size: 9px;"><strong>${esc(opRole)}</strong></div>
                  </div>
                </td>
                <td style="width: 50%; padding-left: 6px;">
                  <div class="sig-box">
                    <div><strong>Diketahui oleh</strong><br/><span style="font-size: 9px;">Tgl. ${esc(lbb.acknowledgedDate || "................")}</span></div>
                    <div class="sig-name">${esc(lbb.acknowledgedBy || "........................... ")}</div>
                    <div style="font-size: 9px;"><strong>Admin Produksi</strong></div>
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <script>
        window.onload = function() {
          window.print();
        }
      </script>
    </body>
    </html>
  `;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
