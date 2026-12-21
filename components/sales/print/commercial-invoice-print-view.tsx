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

interface CommercialInvoicePrintViewProps {
  invoice: TradeInvoice;
  company: CompanyProfile | null;
  logoUrl?: string | null;
  signer?: DocumentSigner | null;
  customer?: CustomerItem | null;
  bankAccount: ResolvedBankAccount | null;
  copyLabel?: "ORIGINAL" | "COPY" | "";
  showSignature?: boolean;
}

export function CommercialInvoicePrintView({
  invoice,
  company,
  logoUrl,
  signer,
  customer,
  bankAccount,
  copyLabel = "ORIGINAL",
  showSignature = true,
}: CommercialInvoicePrintViewProps) {
  const currency = (invoice.currency || company?.currency || "IDR").toUpperCase();
  const lines = invoice.lines || [];
  const primaryUnit = lines.find((l) => l.unit)?.unit || "Unit";

  const totalNetWeight = lines.reduce((sum, l) => sum + Number(l.netWeightKg || 0), 0);
  const totalQty = lines.reduce((sum, l) => sum + Number(l.quantity || 0), 0);

  const dpPercent = Number(invoice.dpPercent || 0);
  const dpAmount = Number(invoice.dpAmount || 0);
  const additionalCost = Number(invoice.additionalCost || 0);
  const additionalCostLabel = invoice.additionalCostLabel || "Trucking Cost";
  const totalForPayment = Math.max(
    0,
    Number(invoice.total || 0) - dpAmount + additionalCost
  );

  const invoiceAddress =
    invoice.billingAddress ||
    [
      customer?.address,
      [customer?.city, customer?.province, customer?.postalCode].filter(Boolean).join(", "),
      customer?.countryName,
    ]
      .filter(Boolean)
      .join("\n");

  const deliverToAddress = invoice.shippingAddress || invoiceAddress;
  const contactPerson = invoice.contactPerson || customer?.contactPerson || "";
  const contactPhone =
    invoice.contactPhone || customer?.contactPhone || customer?.phone || "";

  const shipperLocation = [
    [company?.city, company?.country].filter(Boolean).join(" - "),
    company?.postalCode,
  ]
    .filter(Boolean)
    .join(" ");

  const referenceParts = [invoice.parentNumber, invoice.customerPoNumber].filter(Boolean);
  const noteDisplay = invoice.notes || company?.defaultInvoiceNote || "";

  return (
    <div className="bg-white text-black font-sans text-[11px] leading-snug">
      <CompanyLetterhead company={company} logoUrl={logoUrl} variant="ci" />

      <div className="border-t-2 border-black mb-2" />

      <div className="text-center mb-2">
        <h1 className="text-[17px] font-bold tracking-wide underline underline-offset-4 uppercase">
          COMMERCIAL INVOICE
        </h1>
      </div>

      {/* Date, Invoice #, Original/Copy */}
      <div className="flex justify-between items-start mb-2 text-[11px]">
        <table className="border-collapse">
          <tbody>
            <tr>
              <td className="font-bold pr-4 py-[1px]">DATE</td>
              <td className="pr-2 py-[1px]">:</td>
              <td className="py-[1px]">{formatDocDateShort(invoice.issueDate)}</td>
            </tr>
            <tr>
              <td className="font-bold pr-4 py-[1px]">INVOICE #</td>
              <td className="pr-2 py-[1px]">:</td>
              <td className="py-[1px] font-semibold">{invoice.number}</td>
            </tr>
          </tbody>
        </table>
        {copyLabel && <span className="font-medium tracking-wide">{copyLabel}</span>}
      </div>

      {/* 2-Column Main Info Grid */}
      <div className="border-[1.5px] border-black grid grid-cols-2 text-[10.5px]">
        {/* Left Column */}
        <div className="border-r border-black flex flex-col divide-y divide-black">
          <div className="p-2 min-h-[70px]">
            <p className="font-bold underline mb-0.5">Invoice Address :</p>
            <p className="font-semibold">{invoice.customerName}</p>
            {invoiceAddress && <p className="whitespace-pre-line">{invoiceAddress}</p>}
          </div>

          <div className="p-2 min-h-[78px]">
            <p className="font-bold underline mb-0.5">Deliver To :</p>
            {deliverToAddress ? (
              <p className="whitespace-pre-line">{deliverToAddress}</p>
            ) : (
              <p className="font-semibold">{invoice.customerName}</p>
            )}
          </div>

          <div className="p-2 space-y-1">
            <div>
              <p className="font-bold underline">Contact Person :</p>
              <p>{contactPerson || "-"}</p>
            </div>
            <div>
              <p className="font-bold underline">Phone :</p>
              <p>{contactPhone || "-"}</p>
            </div>
          </div>

          <div className="p-2 flex-1">
            <p className="font-bold underline mb-0.5">Shipper :</p>
            {company?.name && <p className="font-semibold">{company.name}</p>}
            {company?.address && (
              <p className="whitespace-pre-line">{company.address}</p>
            )}
            {(shipperLocation || formatCompanyLocationLine(company)) && (
              <p>{shipperLocation || formatCompanyLocationLine(company)}</p>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="flex flex-col divide-y divide-black">
          <div className="p-2 space-y-2">
            <div>
              <p className="font-bold underline">Delivery Term (Incoterm) :</p>
              <p>{invoice.incoterm || "-"}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="font-bold underline">Port of Loading :</p>
                <p>{invoice.portOfLoading || "-"}</p>
              </div>
              <div>
                <p className="font-bold underline">Destination :</p>
                <p>{invoice.destination || "-"}</p>
              </div>
            </div>
          </div>

          <div className="p-2 space-y-2">
            <div>
              <p className="font-bold underline">Payment Term :</p>
              <p>{invoice.paymentTerm || "-"}</p>
            </div>
            <div>
              <p className="font-bold underline">Reference # :</p>
              <p className="break-words">
                {referenceParts.length > 0 ? referenceParts.join("   ") : "-"}
              </p>
            </div>
          </div>

          <div className="p-2 flex-1">
            <p className="font-bold underline mb-1">Bank details :</p>
            <BankDetailsBlock
              bankAccount={bankAccount}
              company={company}
              currency={currency}
              mode="compact"
            />
          </div>
        </div>
      </div>

      {/* 7-Column Items Table */}
      <table className="w-full border-collapse border-[1.5px] border-black text-[10.5px] mt-2">
        <thead>
          <tr className="border-b border-black text-center font-bold">
            <th className="px-2 py-1.5 border-r border-black w-[34%]">Description</th>
            <th className="px-1.5 py-1.5 border-r border-black w-[11%]">
              Country of Origin
            </th>
            <th className="px-1.5 py-1.5 border-r border-black w-[12%]">
              Total Net Weight
            </th>
            <th className="px-1.5 py-1.5 border-r border-black w-[11%]">HS Code</th>
            <th className="px-1.5 py-1.5 border-r border-black w-[9%]">Qty</th>
            <th className="px-1.5 py-1.5 border-r border-black w-[11%]">Unit Price</th>
            <th className="px-1.5 py-1.5 w-[12%]">Total Price</th>
          </tr>
        </thead>
        <tbody>
          {/* Units sub-header row */}
          <tr className="text-center">
            <td className="px-2 pt-1 border-r border-black" />
            <td className="px-1.5 pt-1 border-r border-black" />
            <td className="px-1.5 pt-1 border-r border-black">Kg</td>
            <td className="px-1.5 pt-1 border-r border-black" />
            <td className="px-1.5 pt-1 border-r border-black">{primaryUnit}</td>
            <td className="px-1.5 pt-1 border-r border-black">
              {currency}/{primaryUnit}
            </td>
            <td className="px-1.5 pt-1">{currency}</td>
          </tr>

          {lines.map((line, idx) => (
            <tr key={line.id || idx}>
              <td className="px-2 py-1 border-r border-black align-top whitespace-pre-line">
                {line.description}
              </td>
              <td className="px-1.5 py-1 border-r border-black text-center align-top">
                {line.countryOfOrigin || "-"}
              </td>
              <td className="px-1.5 py-1 border-r border-black text-right align-top tabular-nums">
                {formatAccountingNumber(line.netWeightKg, 1, true)}
              </td>
              <td className="px-1.5 py-1 border-r border-black text-center align-top tabular-nums">
                {line.hsCode || "-"}
              </td>
              <td className="px-1.5 py-1 border-r border-black text-right align-top tabular-nums">
                {formatAccountingNumber(line.quantity, 3, false)}
              </td>
              <td className="px-1.5 py-1 border-r border-black text-right align-top tabular-nums">
                {formatAccountingNumber(line.unitPrice, 0, true)}
              </td>
              <td className="px-1.5 py-1 text-right align-top tabular-nums">
                {formatAccountingNumber(
                  line.subtotal ?? line.quantity * line.unitPrice,
                  0,
                  true
                )}
              </td>
            </tr>
          ))}

          {/* Spacer */}
          <tr>
            <td className="h-8 border-r border-black" />
            <td className="h-8 border-r border-black" />
            <td className="h-8 border-r border-black" />
            <td className="h-8 border-r border-black" />
            <td className="h-8 border-r border-black" />
            <td className="h-8 border-r border-black" />
            <td className="h-8" />
          </tr>

          {/* Total row */}
          <tr className="border-t border-b border-black font-bold">
            <td className="px-2 py-0.5 border-r border-black">Total</td>
            <td className="px-1.5 py-0.5 border-r border-black" />
            <td className="px-1.5 py-0.5 border-r border-black text-right tabular-nums">
              {formatAccountingNumber(totalNetWeight, 1, true)}
            </td>
            <td className="px-1.5 py-0.5 border-r border-black" />
            <td className="px-1.5 py-0.5 border-r border-black text-right tabular-nums">
              {formatAccountingNumber(totalQty, 3, false)}
            </td>
            <td className="px-1.5 py-0.5 border-r border-black" />
            <td className="px-1.5 py-0.5 text-right tabular-nums">
              {formatAccountingNumber(invoice.subtotal, 0, false)}
            </td>
          </tr>

          {/* PPn */}
          {!invoice.vatExempt && (
            <tr className="border-b border-black">
              <td colSpan={6} className="px-2 py-0.5 border-r border-black">
                <div className="flex gap-16">
                  <span>PPn</span>
                  <span>{invoice.vatRate}%</span>
                </div>
              </td>
              <td className="px-1.5 py-0.5 text-right tabular-nums">
                {formatAccountingNumber(invoice.vatAmount, 0, true)}
              </td>
            </tr>
          )}

          {/* Grand Total */}
          <tr className="border-b border-black font-bold">
            <td colSpan={6} className="px-2 py-0.5 border-r border-black">
              Grand Total
            </td>
            <td className="px-1.5 py-0.5 text-right tabular-nums">
              {formatAccountingNumber(invoice.total, 0, false)}
            </td>
          </tr>

          {/* Deposit */}
          {(dpPercent > 0 || dpAmount > 0) && (
            <tr className="border-b border-black">
              <td colSpan={6} className="px-2 py-0.5 border-r border-black">
                <div className="flex gap-16">
                  <span>Deposit</span>
                  <span>{dpPercent}%</span>
                </div>
              </td>
              <td className="px-1.5 py-0.5 text-right tabular-nums">
                {formatAccountingNumber(-Math.abs(dpAmount), 0, true)}
              </td>
            </tr>
          )}

          {/* Additional Cost / Trucking Cost */}
          <tr className="border-b border-black">
            <td colSpan={6} className="px-2 py-0.5 border-r border-black">
              {additionalCostLabel}
            </td>
            <td className="px-1.5 py-0.5 text-right tabular-nums">
              {formatAccountingNumber(additionalCost, 0, true)}
            </td>
          </tr>

          {/* Total for payment */}
          <tr className="border-b border-black font-bold">
            <td colSpan={6} className="px-2 py-0.5 border-r border-black">
              Total for payment
            </td>
            <td className="px-1.5 py-0.5 text-right tabular-nums">
              {formatAccountingNumber(totalForPayment, 0, false)}
            </td>
          </tr>

          {/* Gross Weight total */}
          <tr className="font-bold">
            <td colSpan={6} className="px-2 py-0.5 border-r border-black">
              Gross Weight total (kg)
            </td>
            <td className="px-1.5 py-0.5 text-right tabular-nums">
              {formatAccountingNumber(invoice.grossWeightKg, 2, true)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Signed by & PS Note */}
      <div className="mt-3 grid grid-cols-2 gap-6 text-[11px] break-inside-avoid">
        <div>
          <p>Signed by,</p>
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
            <p className="text-[10px] text-slate-600">{signer?.title || company?.signerTitle}</p>
          )}
        </div>

        <div className="pt-2">
          {noteDisplay && (
            <p className="text-blue-800 underline font-semibold whitespace-pre-line">
              PS : {noteDisplay}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
