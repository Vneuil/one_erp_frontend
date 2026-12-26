"use client";

import * as React from "react";
import { TaxInvoice } from "@/lib/api/tax";
import { CompanyProfile } from "@/lib/api/companies";
import { formatAccountingNumber, formatDocDateShort } from "@/lib/utils/document-format";
import { formatNpwp, formatNik } from "@/lib/utils/tax-id";
import { CompanyLetterhead } from "./company-letterhead";

interface Props {
  taxInvoice: TaxInvoice;
  company: CompanyProfile | null;
  logoUrl?: string | null;
  companySigner?: { name: string; title?: string; signatureUrl?: string | null } | null;
  showSignature?: boolean;
}

export function TaxInvoicePrintView({ taxInvoice, company, logoUrl, companySigner, showSignature = true }: Props) {
  return (
    <div className="text-[11px] leading-snug text-black">
      <CompanyLetterhead company={company} logoUrl={logoUrl} />
      <div className="mt-4 mb-3 border-b-2 border-black pb-2 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-wide uppercase">Faktur Pajak</h1>
          <p className="text-[10px] text-slate-600">Kode &amp; Nomor Seri Faktur Pajak</p>
        </div>
        <div className="text-right font-mono">
          <div className="text-sm font-bold">{taxInvoice.taxNumber || taxInvoice.number}</div>
          <div className="text-[10px] text-slate-600">Masa: {taxInvoice.period} · Tgl: {formatDocDateShort(taxInvoice.date)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 border border-black p-2.5 mb-3">
        <div>
          <div className="font-bold uppercase text-[10px] border-b border-slate-300 pb-0.5 mb-1">Pengusaha Kena Pajak (Penjual)</div>
          <div className="font-semibold">{company?.name || "-"}</div>
          <div>{company?.address || "-"}</div>
          <div className="font-mono">NPWP: {company?.taxId ? formatNpwp(company.taxId) : "-"}</div>
        </div>
        <div className="pt-1 border-t border-slate-300">
          <div className="font-bold uppercase text-[10px] border-b border-slate-300 pb-0.5 mb-1">Pembeli Barang Kena Pajak / Penerima Jasa Kena Pajak</div>
          <div className="font-semibold">{taxInvoice.counterpartyName}</div>
          <div>{taxInvoice.counterpartyAddress || "-"}</div>
          <div className="font-mono">
            {taxInvoice.counterpartyNpwp
              ? `NPWP: ${formatNpwp(taxInvoice.counterpartyNpwp)}`
              : taxInvoice.counterpartyNik
              ? `NIK: ${formatNik(taxInvoice.counterpartyNik)}`
              : "NPWP / NIK: -"}
          </div>
        </div>
      </div>

      <table className="w-full border-collapse border border-black mb-3">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-center w-8">No.</th>
            <th className="border border-black px-2 py-1 text-left">Nama Barang Kena Pajak / Jasa Kena Pajak</th>
            <th className="border border-black px-2 py-1 text-right w-20">Qty</th>
            <th className="border border-black px-2 py-1 text-right w-28">Harga Satuan (Rp)</th>
            <th className="border border-black px-2 py-1 text-right w-32">Harga Jual / DPP (Rp)</th>
          </tr>
        </thead>
        <tbody>
          {(taxInvoice.lines && taxInvoice.lines.length > 0 ? taxInvoice.lines : [
            {
              id: "summary",
              position: 1,
              description: `Penyerahan sesuai Invoice ${taxInvoice.sourceReference || taxInvoice.number}`,
              unit: "",
              quantity: 1,
              unitPrice: taxInvoice.taxBase,
              taxBase: taxInvoice.taxBase,
              dppOtherValue: taxInvoice.dppOtherValue,
              vatAmount: taxInvoice.vatAmount,
            },
          ]).map((ln, idx) => (
            <tr key={ln.id || idx}>
              <td className="border border-black px-2 py-1 text-center">{idx + 1}</td>
              <td className="border border-black px-2 py-1">{ln.description}</td>
              <td className="border border-black px-2 py-1 text-right tabular-nums">{ln.quantity} {ln.unit}</td>
              <td className="border border-black px-2 py-1 text-right tabular-nums">{formatAccountingNumber(ln.unitPrice, 0)}</td>
              <td className="border border-black px-2 py-1 text-right tabular-nums">{formatAccountingNumber(ln.taxBase, 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-end mb-6">
        <table className="w-72 border-collapse border border-black">
          <tbody>
            <tr>
              <td className="border border-black px-2 py-1 font-semibold">Dasar Pengenaan Pajak (DPP)</td>
              <td className="border border-black px-2 py-1 text-right tabular-nums">{formatAccountingNumber(taxInvoice.taxBase, 0)}</td>
            </tr>
            {taxInvoice.dppOtherValue > 0 && (
              <tr>
                <td className="border border-black px-2 py-1">DPP Nilai Lain (11/12)</td>
                <td className="border border-black px-2 py-1 text-right tabular-nums">{formatAccountingNumber(taxInvoice.dppOtherValue, 0)}</td>
              </tr>
            )}
            <tr className="bg-slate-100 font-bold">
              <td className="border border-black px-2 py-1">PPN ({taxInvoice.vatRate || 12}%)</td>
              <td className="border border-black px-2 py-1 text-right tabular-nums">{formatAccountingNumber(taxInvoice.vatAmount, 0)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex justify-end break-inside-avoid">
        <div className="w-[220px] text-center">
          <p>{formatDocDateShort(taxInvoice.date)}</p>
          <p className="font-bold">{company?.name || ""}</p>
          <div className="h-16 flex items-center justify-center">
            {showSignature && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={companySigner?.signatureUrl || "/signature-steven.png"}
                alt="Signature"
                className="max-h-14 max-w-[150px] object-contain"
              />
            )}
          </div>
          <p className="font-bold border-t border-black pt-1 inline-block min-w-[160px]">
            {companySigner?.name || company?.signerName || "Steven Santoso"}
          </p>
          <p className="text-[10px] text-slate-600">{companySigner?.title || company?.signerTitle || "Director"}</p>
        </div>
      </div>
    </div>
  );
}
