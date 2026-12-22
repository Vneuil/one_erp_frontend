"use client";

import * as React from "react";
import { TradeInvoice } from "@/lib/api/sales";
import { CompanyProfile } from "@/lib/api/companies";
import { CustomerItem } from "@/lib/api/customers";
import { ResolvedBankAccount } from "@/hooks/use-company-print-assets";
import { DocumentSigner } from "@/hooks/use-document-signatures";
import { formatAccountingNumber, formatDocDateShort } from "@/lib/utils/document-format";
import { CompanyLetterhead, formatCompanyLocationLine } from "./company-letterhead";
import { BankDetailsBlock } from "./bank-details-block";

interface ProformaInvoicePrintViewProps {
  invoice: TradeInvoice;
  company: CompanyProfile | null;
  logoUrl?: string | null;
  signer?: DocumentSigner | null;
  customer?: CustomerItem | null;
  bankAccount: ResolvedBankAccount | null;
  showSignature?: boolean;
}

export function ProformaInvoicePrintView({
  invoice,
  company,
  logoUrl,
  signer,
  customer,
  bankAccount,
  showSignature = true,
}: ProformaInvoicePrintViewProps) {
  const currency = (invoice.currency || company?.currency || "IDR").toUpperCase();
  const lines = invoice.lines || [];
  const primaryUnit = lines.find((l) => l.unit)?.unit || "Unit";
  const firstItemCode = lines.find((l) => l.itemCode)?.itemCode || "";
  const totalQty = lines.reduce((sum, l) => sum + Number(l.quantity || 0), 0);

  const dpPercent = Number(invoice.dpPercent || 0);
  const dpAmount = Number(invoice.dpAmount || 0);
  const remainingBalance = Math.max(0, Number(invoice.total || 0) - dpAmount);

  const buyerAddress =
    invoice.billingAddress ||
    [
      customer?.address,
      [customer?.city, customer?.province].filter(Boolean).join(", "),
      [customer?.countryName, customer?.postalCode].filter(Boolean).join(" "),
    ]
      .filter(Boolean)
      .join("\n");
  const buyerAttn = invoice.contactPerson || customer?.contactPerson || "";

  const sellerLocation = [company?.city, company?.province].filter(Boolean).join(", ");
  const sellerCountryZip = [company?.country, company?.postalCode].filter(Boolean).join(" ");

  const refNo = invoice.customerPoNumber || invoice.quotationNumber || "-";
  const paymentDisplay =
    invoice.paymentTerm || (dpPercent > 0 ? `${dpPercent}% Deposit in Advance` : "-");
  const noteDisplay = invoice.notes || company?.defaultInvoiceNote || "";

  return (
    <div className="bg-white text-black font-sans text-[11px] leading-snug">
      <CompanyLetterhead company={company} logoUrl={logoUrl} variant="pi" />

      {/* Seller & Buyer + Ref/Date */}
      <div className="grid grid-cols-12 gap-4 items-start mt-1">
        <div className="col-span-7 space-y-2">
          <div>
            <p className="text-[11px] mb-0.5">Seller :</p>
            <div className="border-[1.5px] border-black px-2 py-1.5 min-h-[72px]">
              {company?.name && <p className="font-bold">{company.name}</p>}
              {company?.address && (
                <p className="whitespace-pre-line">{company.address}</p>
              )}
              {sellerLocation && <p>{sellerLocation}</p>}
              {sellerCountryZip && <p>{sellerCountryZip}</p>}
              {company?.signerName && <p>Attn : {company.signerName}</p>}
            </div>
          </div>

          <div>
            <p className="text-[11px] mb-0.5">Buyer :</p>
            <div className="border-[1.5px] border-black px-2 py-1.5 min-h-[72px]">
              <p className="font-bold">{invoice.customerName}</p>
              {buyerAddress && <p className="whitespace-pre-line">{buyerAddress}</p>}
              {buyerAttn && <p>Attn : {buyerAttn}</p>}
            </div>
          </div>
        </div>

        <div className="col-span-5 pt-7 pl-2">
          <table className="text-[11px] border-collapse">
            <tbody>
              <tr>
                <td className="pr-2 py-0.5">Ref #</td>
                <td className="pr-2 py-0.5">:</td>
                <td className="py-0.5 font-medium">{refNo}</td>
              </tr>
              <tr>
                <td className="pr-2 py-0.5">Date</td>
                <td className="pr-2 py-0.5">:</td>
                <td className="py-0.5">{formatDocDateShort(invoice.issueDate)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Document Title */}
      <div className="text-center my-4">
        <h1 className="text-[17px] font-bold tracking-wide underline underline-offset-4 uppercase">
          {invoice.kind === "SC" ? "SALES CONTRACT" : "PROFORMA INVOICE"}
        </h1>
        <p className="text-[12px] font-bold mt-1">{invoice.number}</p>
      </div>

      {/* Items Table */}
      <table className="w-full border-collapse border-[1.5px] border-black text-[11px]">
        <thead>
          <tr className="border-b border-black">
            <th className="text-left font-bold px-2 py-1.5 border-r border-black w-[52%]">
              Description of Content
            </th>
            <th className="text-center font-bold px-2 py-1.5 border-r border-black w-[10%]">
              Qty
            </th>
            <th className="text-center font-bold px-2 py-1.5 border-r border-black w-[18%]">
              Unit Price
            </th>
            <th className="text-right font-bold px-2 py-1.5 w-[20%]">
              Total Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {/* Sub-header row for item code / unit / currency */}
          <tr>
            <td className="px-2 pt-1 pb-0.5 border-r border-black font-normal">
              {firstItemCode}
            </td>
            <td className="px-2 pt-1 pb-0.5 border-r border-black text-center">
              {lines.length > 0 ? primaryUnit : ""}
            </td>
            <td className="px-2 pt-1 pb-0.5 border-r border-black text-center">
              {currency} / {primaryUnit}
            </td>
            <td className="px-2 pt-1 pb-0.5 text-right">{currency}</td>
          </tr>

          {lines.map((line, idx) => {
            const qty = Number(line.quantity || 0);
            const qtyDecimals = qty % 1 === 0 ? 0 : 2;
            const showInlineCode =
              line.itemCode && line.itemCode !== firstItemCode ? `${line.itemCode} — ` : "";
            return (
              <tr key={line.id || idx}>
                <td className="px-2 py-0.5 border-r border-black align-top">
                  {showInlineCode}
                  {line.description}
                </td>
                <td className="px-2 py-0.5 border-r border-black text-center align-top tabular-nums">
                  {formatAccountingNumber(qty, qtyDecimals, false)}
                </td>
                <td className="px-2 py-0.5 border-r border-black text-right align-top tabular-nums">
                  {formatAccountingNumber(line.unitPrice, 2, true)}
                </td>
                <td className="px-2 py-0.5 text-right align-top tabular-nums">
                  {formatAccountingNumber(line.subtotal ?? qty * line.unitPrice, 2, true)}
                </td>
              </tr>
            );
          })}

          {/* Breathing room matching reference layout */}
          <tr>
            <td className="h-8 border-r border-black" />
            <td className="h-8 border-r border-black" />
            <td className="h-8 border-r border-black" />
            <td className="h-8" />
          </tr>

          {/* VAT */}
          {!invoice.vatExempt && (
            <tr className="border-t border-black">
              <td className="px-2 py-0.5 border-r border-black">
                <div className="flex justify-between pr-8">
                  <span>VAT</span>
                  <span>{invoice.vatRate}%</span>
                </div>
              </td>
              <td className="px-2 py-0.5 border-r border-black" />
              <td className="px-2 py-0.5 border-r border-black" />
              <td className="px-2 py-0.5 tabular-nums">
                <div className="flex justify-between">
                  <span>{currency}</span>
                  <span>{formatAccountingNumber(invoice.vatAmount, 0, true)}</span>
                </div>
              </td>
            </tr>
          )}

          {/* Total */}
          <tr className="border-t border-b border-black font-bold">
            <td className="px-2 py-1 border-r border-black">Total</td>
            <td className="px-2 py-1 border-r border-black text-center tabular-nums">
              {formatAccountingNumber(totalQty, totalQty % 1 === 0 ? 0 : 2, false)}
            </td>
            <td className="px-2 py-1 border-r border-black" />
            <td className="px-2 py-1 tabular-nums">
              <div className="flex justify-between">
                <span>{currency}</span>
                <span>{formatAccountingNumber(invoice.total, 0, false)}</span>
              </div>
            </td>
          </tr>

          {/* DP / Payment #1 */}
          {(dpPercent > 0 || dpAmount > 0) && (
            <tr className="border-b border-black">
              <td className="px-2 py-0.5 border-r border-black">
                <div className="flex justify-between pr-8">
                  <span>Payment #1</span>
                  <span>-{dpPercent}%</span>
                </div>
              </td>
              <td className="px-2 py-0.5 border-r border-black" />
              <td className="px-2 py-0.5 border-r border-black" />
              <td className="px-2 py-0.5 tabular-nums">
                <div className="flex justify-between">
                  <span>{currency}</span>
                  <span>{formatAccountingNumber(-Math.abs(dpAmount), 0, true)}</span>
                </div>
              </td>
            </tr>
          )}

          {/* Remaining Balance */}
          <tr className="border-t border-black font-bold">
            <td className="px-2 py-1 border-r border-black">Remaining Balance</td>
            <td className="px-2 py-1 border-r border-black" />
            <td className="px-2 py-1 border-r border-black" />
            <td className="px-2 py-1 tabular-nums">
              <div className="flex justify-between">
                <span>{currency}</span>
                <span>{formatAccountingNumber(remainingBalance, 0, true)}</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Payment / Shipment / Term + Bank Details */}
      <div className="mt-3 space-y-0.5">
        <table className="w-full text-[11px] leading-snug border-collapse">
          <tbody>
            <tr>
              <td className="w-[115px] font-bold align-top py-[1.5px]">Payment</td>
              <td className="w-[12px] align-top py-[1.5px]">:</td>
              <td className="align-top py-[1.5px]">{paymentDisplay}</td>
            </tr>
            {invoice.shipmentSchedule && (
              <tr>
                <td className="font-bold align-top py-[1.5px]">Shipment</td>
                <td className="align-top py-[1.5px]">:</td>
                <td className="align-top py-[1.5px]">{invoice.shipmentSchedule}</td>
              </tr>
            )}
            {invoice.incoterm && (
              <tr>
                <td className="font-bold align-top py-[1.5px]">Term</td>
                <td className="align-top py-[1.5px]">:</td>
                <td className="align-top py-[1.5px]">{invoice.incoterm}</td>
              </tr>
            )}
          </tbody>
        </table>

        <BankDetailsBlock
          bankAccount={bankAccount}
          company={company}
          currency={currency}
          mode="linear"
        />
      </div>

      {/* Note */}
      {noteDisplay && (
        <p className="mt-3 font-bold text-[11px] whitespace-pre-line">
          Note : {noteDisplay}
        </p>
      )}

      {/* Dual Signature Footer */}
      <div className="mt-6 grid grid-cols-2 gap-8 text-[11px] break-inside-avoid">
        <div>
          <p>Accepted &amp; Approved by,</p>
          <p className="font-bold">{invoice.customerName}</p>
          <div className="h-16" />
          <p className="font-bold">(Please counter sign &amp; email back)</p>
        </div>

        <div>
          <p>Manufactured &amp; Supplied by,</p>
          <p className="font-bold">{company?.name || ""}</p>
          <div className="h-16 flex items-center">
            {showSignature && signer?.signatureUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={signer.signatureUrl}
                alt="Signature"
                className="max-h-14 max-w-[160px] object-contain"
              />
            ) : null}
          </div>
          <p className="font-bold">{signer?.name || company?.signerName || ""}</p>
          {(signer?.title || company?.signerTitle) && (
            <p className="text-[10px] text-slate-600">
              {signer?.title || company?.signerTitle}
              {formatCompanyLocationLine(company) ? "" : ""}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
