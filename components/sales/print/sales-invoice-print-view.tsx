"use client";

import * as React from "react";
import { InvoiceItem, SalesOrderItem } from "@/lib/api/sales";
import { ProductItem } from "@/lib/api/products";
import { CompanyProfile } from "@/lib/api/companies";
import { CustomerItem } from "@/lib/api/customers";
import { ResolvedBankAccount } from "@/hooks/use-company-print-assets";
import { DocumentSigner } from "@/hooks/use-document-signatures";
import { formatAccountingNumber, formatDocDateShort } from "@/lib/utils/document-format";
import {
  terbilangCurrency,
  numberToWordsCurrencyEnglish,
} from "@/lib/utils/terbilang";
import { CompanyLetterhead } from "./company-letterhead";
import { BankDetailsBlock } from "./bank-details-block";
import { formatNpwp, formatNik } from "@/lib/utils/tax-id";

interface SalesInvoicePrintViewProps {
  invoice: InvoiceItem;
  company: CompanyProfile | null;
  logoUrl?: string | null;
  signers?: DocumentSigner[];
  customer?: CustomerItem | null;
  salesOrder?: SalesOrderItem | null;
  products: ProductItem[];
  bankAccount: ResolvedBankAccount | null;
  shippingCourier?: string;
  showSignature?: boolean;
}

export function SalesInvoicePrintView({
  invoice,
  company,
  logoUrl,
  signers = [],
  customer,
  salesOrder,
  products,
  bankAccount,
  shippingCourier,
  showSignature = true,
}: SalesInvoicePrintViewProps) {
  const currency = (invoice.currency || company?.currency || "IDR").toUpperCase();
  const productMap = React.useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const lines = salesOrder?.lines || [];
  const customerAddr = [
    customer?.address,
    [customer?.city, customer?.province, customer?.postalCode].filter(Boolean).join(", "),
    customer?.countryName,
  ]
    .filter(Boolean)
    .join("\n");

  const subtotalVal = Number(invoice.subtotal || invoice.totalAmount || 0);
  const vatRate = Number(invoice.vatRate || 0);
  const vatAmount = Number(invoice.vatAmount || 0);
  const discount = Number(invoice.discountAmount || 0);
  const additionalCost = Number(invoice.additionalCost || 0);
  const rounding = Number(invoice.roundingAmount || 0);
  const credited = Number(invoice.creditedAmount || 0);
  const paid = Number(invoice.paidAmount || 0);
  const outstanding = Number(
    invoice.outstanding ?? Math.max(0, invoice.totalAmount - credited - paid)
  );

  const terbilangText =
    currency === "IDR"
      ? terbilangCurrency(Math.round(invoice.totalAmount), "IDR")
      : numberToWordsCurrencyEnglish(invoice.totalAmount, currency);

  const noteDisplay = invoice.notes || company?.defaultInvoiceNote || "";
  const resolvedCourier = (
    shippingCourier ||
    invoice.shippingCourier ||
    salesOrder?.shippingCourier ||
    ""
  ).trim();

  return (
    <div className="bg-white text-black font-sans text-[11px] leading-snug">
      <CompanyLetterhead company={company} logoUrl={logoUrl} variant="standard" />

      <div className="border-t-2 border-black mb-3" />

      <div className="text-center mb-4">
        <h1 className="text-[18px] font-bold tracking-wide underline underline-offset-4 uppercase">
          INVOICE
        </h1>
        <p className="text-[12px] font-bold mt-1">{invoice.invoiceNumber}</p>
      </div>

      {/* Customer Box & Metadata */}
      <div className="grid grid-cols-12 gap-4 items-start mb-4">
        <div className="col-span-7">
          <p className="text-[11px] mb-0.5">Kepada Yth. / Bill To :</p>
          <div className="border-[1.5px] border-black px-2.5 py-2 min-h-[76px]">
            <p className="font-bold">{invoice.customerName}</p>
            {customerAddr && <p className="whitespace-pre-line">{customerAddr}</p>}
            {customer?.contactPerson && <p>UP : {customer.contactPerson}</p>}
            {customer?.phone && <p>Tel : {customer.phone}</p>}
            {customer?.npwp ? (
              <p>NPWP : {formatNpwp(customer.npwp)}</p>
            ) : customer?.nik ? (
              <p>NIK : {formatNik(customer.nik)}</p>
            ) : null}
          </div>
        </div>

        <div className="col-span-5 pt-4">
          <table className="w-full text-[11px] border-collapse">
            <tbody>
              <tr>
                <td className="font-semibold pr-2 py-0.5 w-[105px]">Tanggal Invoice</td>
                <td className="pr-1.5 py-0.5">:</td>
                <td className="py-0.5">{formatDocDateShort(invoice.invoiceDate)}</td>
              </tr>
              <tr>
                <td className="font-semibold pr-2 py-0.5">Jatuh Tempo</td>
                <td className="pr-1.5 py-0.5">:</td>
                <td className="py-0.5">{formatDocDateShort(invoice.dueDate)}</td>
              </tr>
              {invoice.paymentTerm && (
                <tr>
                  <td className="font-semibold pr-2 py-0.5">Termin</td>
                  <td className="pr-1.5 py-0.5">:</td>
                  <td className="py-0.5">{invoice.paymentTerm}</td>
                </tr>
              )}
              {salesOrder?.orderNumber && (
                <tr>
                  <td className="font-semibold pr-2 py-0.5">No. Sales Order</td>
                  <td className="pr-1.5 py-0.5">:</td>
                  <td className="py-0.5">{salesOrder.orderNumber}</td>
                </tr>
              )}
              {salesOrder?.customerPoNumber && (
                <tr>
                  <td className="font-semibold pr-2 py-0.5">Ref. PO Customer</td>
                  <td className="pr-1.5 py-0.5">:</td>
                  <td className="py-0.5">{salesOrder.customerPoNumber}</td>
                </tr>
              )}
              {resolvedCourier && (
                <tr>
                  <td className="font-semibold pr-2 py-0.5">Jasa Kirim</td>
                  <td className="pr-1.5 py-0.5">:</td>
                  <td className="py-0.5">{resolvedCourier}</td>
                </tr>
              )}
              <tr>
                <td className="font-semibold pr-2 py-0.5">Mata Uang</td>
                <td className="pr-1.5 py-0.5">:</td>
                <td className="py-0.5 font-semibold">{currency}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Items Table */}
      <table className="w-full border-collapse border-[1.5px] border-black text-[11px] mb-3">
        <thead>
          <tr className="border-b border-black bg-slate-50 font-bold">
            <th className="px-2 py-1.5 border-r border-black text-center w-[6%]">No</th>
            <th className="px-2 py-1.5 border-r border-black text-left w-[48%]">
              Deskripsi Produk / Barang
            </th>
            <th className="px-2 py-1.5 border-r border-black text-right w-[12%]">Qty</th>
            <th className="px-2 py-1.5 border-r border-black text-right w-[16%]">
              Harga Satuan ({currency})
            </th>
            <th className="px-2 py-1.5 text-right w-[18%]">Jumlah ({currency})</th>
          </tr>
        </thead>
        <tbody>
          {lines.length > 0 ? (
            lines.map((l, idx) => {
              const prod = productMap.get(l.productId);
              const desc = prod
                ? `${prod.sku} — ${prod.name}`
                : l.productId;
              const unit = prod?.unit || "";
              return (
                <tr key={l.id || idx} className="border-b border-slate-300">
                  <td className="px-2 py-1 border-r border-black text-center">{idx + 1}</td>
                  <td className="px-2 py-1 border-r border-black">{desc}</td>
                  <td className="px-2 py-1 border-r border-black text-right tabular-nums">
                    {formatAccountingNumber(l.quantity, l.quantity % 1 === 0 ? 0 : 2, false)}
                    {unit ? ` ${unit}` : ""}
                  </td>
                  <td className="px-2 py-1 border-r border-black text-right tabular-nums">
                    {formatAccountingNumber(l.unitPrice, 2, true)}
                  </td>
                  <td className="px-2 py-1 text-right tabular-nums">
                    {formatAccountingNumber(l.subtotal ?? l.quantity * l.unitPrice, 2, true)}
                  </td>
                </tr>
              );
            })
          ) : (
            <tr className="border-b border-slate-300">
              <td className="px-2 py-2 border-r border-black text-center">1</td>
              <td className="px-2 py-2 border-r border-black">
                Tagihan Penjualan — {invoice.invoiceNumber}
                {invoice.notes ? ` (${invoice.notes})` : ""}
              </td>
              <td className="px-2 py-2 border-r border-black text-right tabular-nums">1</td>
              <td className="px-2 py-2 border-r border-black text-right tabular-nums">
                {formatAccountingNumber(subtotalVal, 2, false)}
              </td>
              <td className="px-2 py-2 text-right tabular-nums">
                {formatAccountingNumber(subtotalVal, 2, false)}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* Summary & Terbilang */}
      <div className="grid grid-cols-12 gap-4 items-start mb-4">
        <div className="col-span-7 space-y-2">
          <div className="border border-black p-2 bg-slate-50/70">
            <p className="text-[10.5px] font-bold">Terbilang :</p>
            <p className="text-[11px] italic">{terbilangText}</p>
          </div>

          <div>
            <p className="font-bold underline mb-1">Instruksi Pembayaran / Bank Details :</p>
            <BankDetailsBlock
              bankAccount={bankAccount}
              company={company}
              currency={currency}
              mode="linear"
            />
          </div>
        </div>

        <div className="col-span-5">
          <table className="w-full border-collapse border-[1.5px] border-black text-[11px]">
            <tbody>
              <tr className="border-b border-slate-300">
                <td className="px-2 py-1">Subtotal</td>
                <td className="px-2 py-1 text-right tabular-nums">
                  {formatAccountingNumber(subtotalVal, 2, false)}
                </td>
              </tr>
              {discount > 0 && (
                <tr className="border-b border-slate-300">
                  <td className="px-2 py-1">Diskon</td>
                  <td className="px-2 py-1 text-right tabular-nums">
                    {formatAccountingNumber(-discount, 2, true)}
                  </td>
                </tr>
              )}
              {additionalCost > 0 && (
                <tr className="border-b border-slate-300">
                  <td className="px-2 py-1">Biaya Tambahan</td>
                  <td className="px-2 py-1 text-right tabular-nums">
                    {formatAccountingNumber(additionalCost, 2, true)}
                  </td>
                </tr>
              )}
              {vatAmount > 0 && (
                <tr className="border-b border-slate-300">
                  <td className="px-2 py-1">PPN {vatRate}%</td>
                  <td className="px-2 py-1 text-right tabular-nums">
                    {formatAccountingNumber(vatAmount, 2, true)}
                  </td>
                </tr>
              )}
              {rounding !== 0 && (
                <tr className="border-b border-slate-300">
                  <td className="px-2 py-1">Pembulatan</td>
                  <td className="px-2 py-1 text-right tabular-nums">
                    {formatAccountingNumber(rounding, 2, true)}
                  </td>
                </tr>
              )}
              <tr className="border-t border-b border-black font-bold bg-slate-50">
                <td className="px-2 py-1">TOTAL ({currency})</td>
                <td className="px-2 py-1 text-right tabular-nums">
                  {formatAccountingNumber(invoice.totalAmount, 2, false)}
                </td>
              </tr>
              {credited > 0 && (
                <tr className="border-b border-slate-300">
                  <td className="px-2 py-1">Nota Retur</td>
                  <td className="px-2 py-1 text-right tabular-nums">
                    {formatAccountingNumber(-credited, 2, true)}
                  </td>
                </tr>
              )}
              {paid > 0 && (
                <tr className="border-b border-slate-300">
                  <td className="px-2 py-1">Sudah Dibayar</td>
                  <td className="px-2 py-1 text-right tabular-nums">
                    {formatAccountingNumber(-paid, 2, true)}
                  </td>
                </tr>
              )}
              <tr className="border-t border-black font-bold">
                <td className="px-2 py-1">Sisa Tagihan ({currency})</td>
                <td className="px-2 py-1 text-right tabular-nums">
                  {formatAccountingNumber(outstanding, 2, true)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {noteDisplay && (
        <p className="text-[10.5px] font-semibold mb-4 whitespace-pre-line">
          Catatan : {noteDisplay}
        </p>
      )}

      {/* Signature */}
      <div className="mt-6 flex justify-end break-inside-avoid">
        {signers.length > 1 ? (
          <div className="flex flex-wrap justify-end gap-8">
            {signers.map((signer, idx) => (
              <div key={`${signer.userId || signer.name}-${idx}`} className="w-[200px] text-center">
                <p>{signer.title || "Disetujui oleh,"}</p>
                {company?.name && <p className="font-bold">{company.name}</p>}
                <div className="h-16 flex items-center justify-center">
                  {showSignature && signer.signatureUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={signer.signatureUrl}
                      alt={`Signature ${signer.name}`}
                      className="max-h-14 max-w-[160px] object-contain"
                    />
                  ) : null}
                </div>
                <p className="font-bold border-t border-black pt-1 inline-block min-w-[160px]">
                  {signer.name || company?.signerName || company?.name || ""}
                </p>
                {signer.title && (
                  <p className="text-[10px] text-slate-600">{signer.title}</p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="w-[220px] text-center">
            <p>Hormat kami,</p>
            {company?.name && <p className="font-bold">{company.name}</p>}
            <div className="h-16 flex items-center justify-center">
              {showSignature && signers[0]?.signatureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={signers[0].signatureUrl}
                  alt="Signature"
                  className="max-h-14 max-w-[160px] object-contain"
                />
              ) : null}
            </div>
            <p className="font-bold border-t border-black pt-1 inline-block min-w-[160px]">
              {signers[0]?.name || company?.signerName || company?.name || ""}
            </p>
            {(signers[0]?.title || company?.signerTitle) && (
              <p className="text-[10px] text-slate-600">
                {signers[0]?.title || company?.signerTitle}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
