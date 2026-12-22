import { DeliveryItem } from "@/lib/api/sales";
import { ProductItem } from "@/lib/api/products";
import { alertModal } from "@/components/shared/global-modal";
import { getDocumentCompanyHeader } from "@/lib/utils/document-company-header";

function esc(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Cetak Surat Jalan / Delivery Order (DO) resmi perusahaan.
 */
export async function printSuratJalan(
  delivery: DeliveryItem,
  productMap?: Map<string, ProductItem>
): Promise<void> {
  const win = window.open("", "_blank");
  if (!win) {
    void alertModal("Gagal membuka jendela cetak. Izinkan popup browser Anda.");
    return;
  }
  const comp = await getDocumentCompanyHeader().catch(() => null);
  const compName = comp?.companyName || "";
  const compAddress = comp?.address || "";
  const logoDataUrl = comp?.logoDataUrl || "";

  const lines = delivery.lines || [];
  const rowsHtml =
    lines.length > 0
      ? lines
          .map((l, idx) => {
            const p = productMap?.get(l.productId);
            return `
              <tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td style="font-family:monospace;">${esc(p?.sku || "-")}</td>
                <td>${esc(p?.name || l.productId)}</td>
                <td style="text-align:right;font-weight:bold;">${esc(l.quantity)}</td>
                <td style="text-align:center;">${esc(p?.unit || "Unit")}</td>
              </tr>
            `;
          })
          .join("")
      : `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:14px;">Belum ada rincian item barang</td></tr>`;

  const hasCco = Boolean(delivery.ccoDocumentNo || delivery.containerNumber);
  const ccoRowsHtml = hasCco
    ? `<div>
      <div class="meta-row"><span class="meta-label">Ref. Checklist (CCO)</span>: <strong style="font-family:monospace;">${esc(delivery.ccoDocumentNo || "-")}</strong></div>
      <div class="meta-row"><span class="meta-label">No. Kontainer</span>: ${esc(delivery.containerNumber || "-")}</div>
      <div class="meta-row"><span class="meta-label">No. Seal / CAP</span>: ${esc(delivery.sealNumber || "-")}</div>
      <div class="meta-row"><span class="meta-label">Pengemudi / Nopol</span>: ${esc(delivery.driverName || "-")}${delivery.vehicleLicensePlate ? ` (${esc(delivery.vehicleLicensePlate)})` : ""}</div>
    </div>`
    : `<div>
      <div class="meta-row"><span class="meta-label">Jenis Pengiriman</span>: Non-Kontainer / Lokal</div>
      <div class="meta-row"><span class="meta-label">No. Kontainer</span>: -</div>
      <div class="meta-row"><span class="meta-label">Pengemudi / Nopol</span>: ${esc(delivery.driverName || "-")}${delivery.vehicleLicensePlate ? ` (${esc(delivery.vehicleLicensePlate)})` : ""}</div>
    </div>`;

  const ccoBannerHtml = hasCco
    ? `<div class="cco-note">
    <strong>Verifikasi Kelayakan Kontainer (CCO):</strong> Kontainer dan segel telah melewati pemeriksaan QC-008-CCO.02 (${esc(delivery.ccoDocumentNo || "Tercatat")}) sebelum penerbitan Surat Jalan ini.
  </div>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Surat Jalan ${esc(delivery.deliveryNumber)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #0f172a;
      font-size: 11px;
      line-height: 1.45;
      margin: 0;
      padding: 16px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .company-name { font-size: 15px; font-weight: 800; letter-spacing: 0.4px; }
    .company-sub { font-size: 10px; color: #475569; margin-top: 2px; }
    .doc-box { text-align: right; }
    .doc-title { font-size: 15px; font-weight: 800; letter-spacing: 0.5px; }
    .doc-no { font-family: monospace; font-size: 12px; font-weight: 700; margin-top: 2px; }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 12px;
      background: #f8fafc;
      margin-bottom: 14px;
    }
    .meta-row { margin-bottom: 3px; }
    .meta-label { display: inline-block; width: 130px; color: #475569; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
    th, td { border: 1px solid #94a3b8; padding: 6px 8px; }
    th { background: #e2e8f0; text-align: left; font-size: 10px; text-transform: uppercase; }
    .cco-note {
      border: 1px solid #bae6fd;
      background: #f0f9ff;
      color: #0369a1;
      border-radius: 6px;
      padding: 8px 10px;
      font-size: 10px;
      margin-bottom: 20px;
    }
    .signatures {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 20px;
      text-align: center;
      margin-top: 28px;
    }
    .sig-line {
      margin-top: 52px;
      border-top: 1px solid #0f172a;
      padding-top: 4px;
      font-weight: 700;
      font-size: 10.5px;
    }
    @media print {
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div style="display: flex; align-items: center; gap: 12px;">
      ${logoDataUrl ? `<img src="${logoDataUrl}" alt="" style="max-height: 44px; max-width: 110px; object-fit: contain; flex-shrink: 0;" />` : ""}
      <div>
        ${compName ? `<div class="company-name">${esc(compName)}</div>` : ""}
        ${compAddress ? `<div class="company-sub">${esc(compAddress)}</div>` : ""}
        <div class="company-sub">Dokumen Pengiriman Barang Resmi</div>
      </div>
    </div>
    <div class="doc-box">
      <div class="doc-title">SURAT JALAN / DELIVERY ORDER</div>
      <div class="doc-no">${esc(delivery.deliveryNumber)}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div>
      <div class="meta-row"><span class="meta-label">Kepada / Customer</span>: <strong>${esc(delivery.customerName)}</strong></div>
      <div class="meta-row"><span class="meta-label">Tanggal Kirim</span>: ${esc(delivery.deliveryDate || "-")}</div>
      <div class="meta-row"><span class="meta-label">Ref. Sales Order</span>: <span style="font-family:monospace;">${esc(delivery.soNumber || "-")}</span></div>
      <div class="meta-row"><span class="meta-label">Ekspedisi / Carrier</span>: ${esc(delivery.carrier || "-")}</div>
    </div>
    ${ccoRowsHtml}
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:36px;text-align:center;">No</th>
        <th style="width:120px;">Kode SKU</th>
        <th>Nama Barang</th>
        <th style="width:90px;text-align:right;">Qty</th>
        <th style="width:75px;text-align:center;">Satuan</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  ${ccoBannerHtml}

  <div class="signatures">
    <div>
      <div>Dibuat Oleh (Gudang / Admin),</div>
      <div class="sig-line">( ____________________ )</div>
    </div>
    <div>
      <div>Pengemudi / Ekspedisi,</div>
      <div class="sig-line">( ${esc(delivery.driverName || "____________________")} )</div>
    </div>
    <div>
      <div>Diterima Oleh (Customer),</div>
      <div class="sig-line">( ____________________ )</div>
    </div>
  </div>

  <script>
    window.onload = function() { window.print(); };
  </script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
