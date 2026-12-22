import { alertModal } from "@/components/shared/global-modal";
import { getDocumentCompanyHeader } from "@/lib/utils/document-company-header";

export interface COAParameterRow {
  id?: string;
  sortOrder?: number;
  item: string;
  uom?: string;
  result?: string;
  standard?: string;
  methodOfAnalysis?: string;
}

export interface COADocument {
  id: string;
  documentNo: string;
  issueDate: string;
  productName: string;
  genericName?: string;
  producer?: string;
  consignee?: string;
  lotNumber?: string;
  manufacturingDate?: string;
  bestBeforeDate?: string;
  preparedByName?: string;
  preparedByTitle?: string;
  notes?: string;
  documentStatus?: string;
  parameters?: COAParameterRow[];
}

const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export async function printCOADocument(coa: COADocument): Promise<void> {
  const win = window.open("", "_blank");
  if (!win) {
    void alertModal("Gagal membuka jendela cetak. Izinkan popup browser Anda.");
    return;
  }
  const comp = await getDocumentCompanyHeader().catch(() => null);
  const compName = comp?.companyName || "CV. Manna Anugerah Sejahtera";
  const compAddr = comp?.address || "";
  const logo = comp?.logoDataUrl || "";
  const rows = (coa.parameters || [])
    .map(
      (p, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td><strong>${esc(p.item)}</strong></td>
        <td style="text-align:center;">${esc(p.uom || "-")}</td>
        <td style="text-align:center;font-weight:bold;">${esc(p.result || "-")}</td>
        <td style="text-align:center;">${esc(p.standard || "-")}</td>
        <td>${esc(p.methodOfAnalysis || "-")}</td>
      </tr>`
    )
    .join("");

  win.document.open();
  win.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>COA ${esc(coa.documentNo)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 10.5pt; margin: 0; padding: 14px; }
    .kop { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 14px; }
    .kop-name { font-size: 15pt; font-weight: 800; letter-spacing: 0.4px; text-transform: uppercase; }
    .kop-addr { font-size: 8.5pt; color: #475569; margin-top: 2px; }
    h1 { text-align: center; font-size: 14pt; letter-spacing: 0.8px; text-decoration: underline; margin: 8px 0 12px; }
    .meta { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 9.5pt; }
    .meta td { padding: 4px 6px; vertical-align: top; }
    .meta .lbl { width: 185px; color: #334155; font-weight: 600; }
    table.params { width: 100%; border-collapse: collapse; font-size: 9pt; margin-top: 10px; }
    table.params th, table.params td { border: 1px solid #000; padding: 5px 6px; }
    table.params th { background: #f1f5f9; text-align: center; font-weight: 700; }
    .sig { margin-top: 34px; width: 260px; }
    .sig-space { height: 52px; }
    .sig-name { font-weight: 700; text-decoration: underline; }
    .sig-title { font-size: 9pt; color: #334155; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="kop">
    ${logo ? `<img src="${logo}" alt="" style="max-height:52px;max-width:120px;object-fit:contain;" />` : ""}
    <div>
      <div class="kop-name">${esc(compName)}</div>
      ${compAddr ? `<div class="kop-addr">${esc(compAddr)}</div>` : ""}
    </div>
  </div>

  <h1>CERTIFICATE OF ANALYSIS</h1>

  <table class="meta">
    <tr><td class="lbl">Document Number</td><td>: <strong style="font-family:monospace;">${esc(coa.documentNo)}</strong></td></tr>
    <tr><td class="lbl">Date</td><td>: ${esc(coa.issueDate)}</td></tr>
    <tr><td class="lbl">Product</td><td>: <strong>${esc(coa.productName)}</strong></td></tr>
    <tr><td class="lbl">Generic Name</td><td>: ${esc(coa.genericName || "-")}</td></tr>
    <tr><td class="lbl">Producer</td><td>: ${esc(coa.producer || "CV. Manna Anugerah Sejahtera")}</td></tr>
    <tr><td class="lbl">Consignee</td><td>: ${esc(coa.consignee || "-")}</td></tr>
    <tr><td class="lbl">Number of Lot</td><td>: <strong style="font-family:monospace;">${esc(coa.lotNumber || "-")}</strong></td></tr>
    <tr><td class="lbl">Manufacturing Date</td><td>: ${esc(coa.manufacturingDate || "-")}</td></tr>
    <tr><td class="lbl">Best Before Date</td><td>: ${esc(coa.bestBeforeDate || "-")}</td></tr>
  </table>

  <table class="params">
    <thead>
      <tr>
        <th style="width:36px;">No</th>
        <th>Item</th>
        <th style="width:72px;">UOM</th>
        <th style="width:110px;">Result</th>
        <th style="width:120px;">Standard</th>
        <th style="width:170px;">Method of Analysis</th>
      </tr>
    </thead>
    <tbody>
      ${rows || `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:12px;">No parameters recorded</td></tr>`}
    </tbody>
  </table>

  ${coa.notes ? `<p style="margin-top:10px;font-size:9pt;"><strong>Notes:</strong> ${esc(coa.notes)}</p>` : ""}

  <div class="sig">
    <div>Prepared by,</div>
    <div class="sig-space"></div>
    <div class="sig-name">${esc(coa.preparedByName || "Yoshua Mario Sumbodo")}</div>
    <div class="sig-title">${esc(coa.preparedByTitle || "Quality Assurance")}</div>
  </div>

  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`);
  win.document.close();
}
