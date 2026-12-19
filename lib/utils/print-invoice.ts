import { salesApi, InvoiceItem } from "@/lib/api/sales";
import { productsApi } from "@/lib/api/products";
import { terbilangCurrency } from "@/lib/utils/terbilang";
import { alertModal } from "@/components/shared/global-modal";

const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Cetak Nota / Invoice. Pilih "Save as PDF" pada dialog cetak untuk membuat PDF. */
export async function printInvoice(inv: InvoiceItem): Promise<void> {
  // Window must be opened inside the click handler, before any await, or popup blockers stop it.
  const w = window.open("", "_blank");
  if (!w) {
    void alertModal("Gagal membuka jendela cetak. Izinkan popup browser.");
    return;
  }
  w.document.write("<p style='font-family:sans-serif'>Menyiapkan invoice…</p>");

  const cur = inv.currency || "IDR";
  const money = (n: number) =>
    new Intl.NumberFormat("id-ID", { minimumFractionDigits: cur === "IDR" ? 0 : 2, maximumFractionDigits: 2 }).format(n || 0);

  let lineRows = "";
  let shippingCourier = inv.shippingCourier || "";
  if (inv.salesOrderId) {
    try {
      const [so, products] = await Promise.all([
        salesApi.getOrder(inv.salesOrderId),
        productsApi.list({ perPage: 100 }).catch(() => ({ data: [] })),
      ]);
      if (!shippingCourier && so.data.shippingCourier) {
        shippingCourier = so.data.shippingCourier;
      }
      const byId = new Map((products.data || []).map((p) => [p.id, p]));
      lineRows = (so.data.lines || [])
        .map((l, i) => {
          const p = byId.get(l.productId);
          return `<tr><td class="c">${i + 1}</td><td>${esc(p ? `${p.sku} — ${p.name}` : l.productId)}</td><td class="r">${money(l.quantity)} ${esc(p?.unit || "")}</td><td class="r">${money(l.unitPrice)}</td><td class="r">${money(l.subtotal)}</td></tr>`;
        })
        .join("");
    } catch {
      /* header-only invoice if the order cannot be read */
    }
  }

  const subtotal = inv.subtotal ?? inv.totalAmount - (inv.vatAmount || 0);
  const sumRows: [string, number, boolean?][] = [["Subtotal", subtotal]];
  if (inv.discountAmount) sumRows.push(["Diskon", -inv.discountAmount]);
  if (inv.additionalCost) sumRows.push(["Biaya Tambahan", inv.additionalCost]);
  if (inv.vatAmount) sumRows.push([`PPN ${inv.vatRate ?? ""}%`, inv.vatAmount]);
  if (inv.roundingAmount) sumRows.push(["Pembulatan", inv.roundingAmount]);
  sumRows.push(["TOTAL", inv.totalAmount, true]);
  if (inv.paidAmount) sumRows.push(["Sudah Dibayar", inv.paidAmount]);
  sumRows.push(["Sisa Tagihan", inv.outstanding, true]);

  w.document.open();
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoice ${esc(inv.invoiceNumber)}</title>
<style>
  @page { size: A4; margin: 16mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #111; }
  h1 { font-size: 20px; margin: 0; letter-spacing: 1px; } .meta { display:flex; justify-content:space-between; margin:12px 0; }
  .meta div { line-height: 1.6; } table { width:100%; border-collapse:collapse; margin-top:8px; }
  th, td { border:1px solid #333; padding:5px 7px; } th { background:#eee; } .r { text-align:right; } .c { text-align:center; }
  .sum { width: 55%; margin-left:auto; } .sum td { border:none; border-bottom:1px solid #ccc; } .sum .b td { font-weight:700; }
  .say { margin-top:12px; font-style:italic; } .sign { display:flex; justify-content:flex-end; margin-top:48px; } .sign div { width:200px; text-align:center; border-top:1px solid #000; padding-top:4px; }
</style></head><body>
<h1>INVOICE</h1>
<div class="meta">
  <div><b>Kepada:</b><br>${esc(inv.customerName)}</div>
  <div><b>No. Invoice:</b> ${esc(inv.invoiceNumber)}<br><b>Tanggal:</b> ${esc(inv.invoiceDate)}<br><b>Jatuh Tempo:</b> ${esc(inv.dueDate || "-")}<br><b>Termin:</b> ${esc(inv.paymentTerm || "-")}${shippingCourier ? `<br><b>Jasa Kirim:</b> ${esc(shippingCourier)}` : ""}<br><b>Mata Uang:</b> ${esc(cur)}</div>
</div>
${lineRows ? `<table><thead><tr><th>No</th><th>Deskripsi</th><th>Qty</th><th>Harga</th><th>Jumlah</th></tr></thead><tbody>${lineRows}</tbody></table>` : ""}
<table class="sum"><tbody>${sumRows.map(([l, v, b]) => `<tr class="${b ? "b" : ""}"><td>${esc(l)}</td><td class="r">${esc(cur)} ${money(v)}</td></tr>`).join("")}</tbody></table>
<div class="say">Terbilang: ${esc(terbilangCurrency(Math.round(inv.totalAmount), cur))}</div>
<div class="sign"><div>Hormat kami</div></div>
<script>window.onload=function(){window.focus();window.print();};</script>
</body></html>`);
  w.document.close();
}
