"use client";

import * as React from "react";
import { InvoiceItem, InvoicePaymentItem } from "@/lib/api/sales";
import { CompanyProfile } from "@/lib/api/companies";
import { formatAccountingNumber, formatDocDateShort } from "@/lib/utils/document-format";
import { terbilangCurrency } from "@/lib/utils/terbilang";
import { CompanyLetterhead } from "./company-letterhead";

interface Props {
  invoice: InvoiceItem;
  payment: InvoicePaymentItem;
  company: CompanyProfile | null;
  logoUrl?: string | null;
  companySigner?: { name: string; title?: string; signatureUrl?: string | null } | null;
  showSignature?: boolean;
  showMeteraiBox?: boolean;
}

export function ReceiptPrintView({
  invoice,
  payment,
  company,
  logoUrl,
  companySigner,
  showSignature = true,
  showMeteraiBox,
}: Props) {
  const curr = (payment.currency || invoice.currency || "IDR").toUpperCase();
  const amount = payment.totalFc > 0 ? payment.totalFc : payment.total;
  const renderMeterai = showMeteraiBox !== undefined ? showMeteraiBox : (curr === "IDR" && amount >= 5_000_000);

  return (
    <div className="text-[11px] leading-relaxed text-black">
      <CompanyLetterhead company={company} logoUrl={logoUrl} />
      <div className="mt-4 mb-4 border-b-2 border-black pb-2 flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-widest uppercase">Kuitansi</h1>
        <div className="text-right font-mono">
          <div className="font-bold">No: {payment.number}</div>
          <div className="text-[10px] text-slate-600">Tanggal: {formatDocDateShort(payment.date)}</div>
        </div>
      </div>

      <table className="w-full text-[12px] mb-6">
        <tbody>
          <tr>
            <td className="w-40 py-1.5 font-semibold align-top">Telah terima dari</td>
            <td className="w-4 py-1.5 align-top">:</td>
            <td className="py-1.5 font-bold border-b border-dotted border-slate-500">{invoice.customerName}</td>
          </tr>
          <tr>
            <td className="py-1.5 font-semibold align-top">Uang sejumlah</td>
            <td className="py-1.5 align-top">:</td>
            <td className="py-1.5 italic bg-slate-100 px-2 border border-slate-300 font-medium">
              {terbilangCurrency(amount, curr)}
            </td>
          </tr>
          <tr>
            <td className="py-1.5 font-semibold align-top">Untuk pembayaran</td>
            <td className="py-1.5 align-top">:</td>
            <td className="py-1.5 border-b border-dotted border-slate-500">
              Pembayaran Invoice <span className="font-mono font-semibold">{invoice.invoiceNumber}</span>
              {payment.paymentMethod ? ` via ${payment.paymentMethod}` : ""}
              {payment.referenceNo ? ` (Ref: ${payment.referenceNo})` : ""}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="flex items-end justify-between mt-8 break-inside-avoid">
        <div className="border-2 border-black px-5 py-2.5 bg-slate-50">
          <span className="text-[10px] uppercase text-slate-600 block">Jumlah</span>
          <span className="text-lg font-bold font-mono tabular-nums">
            {curr} {formatAccountingNumber(amount, curr === "IDR" ? 0 : 2)}
          </span>
        </div>

        <div className="w-[240px] text-center">
          <p>{formatDocDateShort(payment.date)}</p>
          <p className="font-bold">{company?.name || ""}</p>
          <div className="h-20 flex items-center justify-center gap-2 my-1">
            {renderMeterai && (
              <div className="w-[54px] h-[54px] border border-dashed border-slate-500 rounded-sm flex flex-col items-center justify-center text-[7px] leading-tight text-slate-500 select-none shrink-0">
                <span>Meterai</span>
                <span className="font-bold">Rp 10.000</span>
                <span>(Fisik)</span>
              </div>
            )}
            {showSignature && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={companySigner?.signatureUrl || "/signature-steven.png"}
                alt="Signature"
                className="max-h-16 max-w-[160px] object-contain"
              />
            )}
          </div>
          <p className="font-bold border-t border-black pt-1 inline-block min-w-[170px]">
            {companySigner?.name || company?.signerName || "Steven Santoso"}
          </p>
          <p className="text-[10px] text-slate-600">{companySigner?.title || company?.signerTitle || "Director"}</p>
        </div>
      </div>
    </div>
  );
}
