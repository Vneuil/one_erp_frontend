import { InvoiceAdjustments, noAdjustments, previewInvoiceAmounts, VAT_RATE } from "@/lib/utils/invoice-amounts";

interface TaxedOrder {
  totalAmount: number;
  vatRate?: number;
  vatAmount?: number;
  vatExempt?: boolean;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Splits a sales order into the invoice subtotal (DPP) and PPN settings, and the
 * grand total the invoice must reach. `totalAmount` has two shapes: the order
 * form stores it with PPN included, while orders converted from a quotation or
 * edited later store it without. Mirrors the backend's orderTax.
 */
export function orderTax(so: TaxedOrder): { dpp: number; gross: number; adjust: InvoiceAdjustments } {
  const vatAmount = so.vatAmount || 0;
  if (so.vatExempt || vatAmount <= 0) return { dpp: so.totalAmount, gross: so.totalAmount, adjust: noAdjustments };

  const adjust: InvoiceAdjustments = { ...noAdjustments, applyVat: true, vatOtherValueBase: false, vatRate: so.vatRate || VAT_RATE };
  const vatOn = (base: number, otherValue: boolean) =>
    previewInvoiceAmounts(base, { ...adjust, vatOtherValueBase: otherValue }).vat;

  // Take whichever reading of totalAmount reproduces the PPN on the order.
  let best: { diff: number; dpp: number; otherValue: boolean } | undefined;
  for (const otherValue of [false, true]) {
    for (const dpp of [so.totalAmount, r2(so.totalAmount - vatAmount)]) {
      const diff = Math.abs(vatOn(dpp, otherValue) - vatAmount);
      if (diff <= 1 && (!best || diff < best.diff)) best = { diff, dpp, otherValue };
    }
  }
  // Neither fits: the lines were edited after PPN was stored, which leaves the
  // total without PPN and the stored PPN stale.
  const dpp = best?.dpp ?? so.totalAmount;
  adjust.vatOtherValueBase = best?.otherValue ?? false;
  const gross = r2(dpp + (best ? vatAmount : vatOn(dpp, false)));

  // PPN rounded differently on the order: round the invoice back to its total.
  if (previewInvoiceAmounts(dpp, adjust).total !== gross && Number.isInteger(gross)) adjust.roundTo = 1;
  return { dpp, gross, adjust };
}
