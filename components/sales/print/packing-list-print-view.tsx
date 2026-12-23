"use client";

import * as React from "react";
import { PackingList } from "@/lib/api/sales";
import { CompanyProfile } from "@/lib/api/companies";
import { DocumentSigner } from "@/hooks/use-document-signatures";
import { formatDocDateShort } from "@/lib/utils/document-format";
import { CompanyLetterhead, formatCompanyLocationLine } from "./company-letterhead";

interface PackingListPrintViewProps {
  packingList: PackingList;
  company: CompanyProfile | null;
  logoUrl?: string | null;
  signer?: DocumentSigner | null;
  showSignature?: boolean;
}

function fmtQty(n: number): string {
  return Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 3 });
}

function fmtWeight(n: number): string {
  const val = Number(n || 0);
  if (Number.isInteger(val)) {
    return val.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }
  return val.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 3 });
}

export function PackingListPrintView({
  packingList,
  company,
  logoUrl,
  signer,
  showSignature = true,
}: PackingListPrintViewProps) {
  const lines = packingList.lines || [];
  const hasLeftHeader = Boolean(packingList.invoiceTo || packingList.deliverTo || packingList.consigneeTaxId || packingList.consigneePhone);
  const hasRightHeader = Boolean(packingList.notifyParty || company?.name);

  const psLines: string[] = [];
  if (packingList.unloadingPort || packingList.destination) {
    const parts = [
      packingList.unloadingPort ? `Unloading Port: ${packingList.unloadingPort}` : "",
      packingList.destination ? `Destination: ${packingList.destination}` : "",
    ].filter(Boolean);
    if (parts.length > 0) psLines.push(parts.join(" | "));
  }
  if (packingList.containerNumber || packingList.sealNumber) {
    const parts = [
      packingList.containerNumber ? `Container #: ${packingList.containerNumber}` : "",
      packingList.sealNumber ? `Seal #: ${packingList.sealNumber}` : "",
    ].filter(Boolean);
    if (parts.length > 0) psLines.push(parts.join(" | "));
  }
  if (packingList.psSummary?.trim()) {
    psLines.push(packingList.psSummary.trim());
  }

  const cancelled = packingList.status === "cancelled";

  const shipperLocation = formatCompanyLocationLine(company);

  return (
    <div className="relative bg-white text-black font-sans text-[11px] leading-snug">
      {cancelled && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: "38%",
            left: 0,
            right: 0,
            textAlign: "center",
            transform: "rotate(-30deg)",
            fontSize: "110px",
            fontWeight: 800,
            letterSpacing: "0.1em",
            color: "rgba(220, 38, 38, 0.22)",
            pointerEvents: "none",
            zIndex: 10,
          }}
        >
          BATAL
        </div>
      )}
      <CompanyLetterhead company={company} logoUrl={logoUrl} variant="ci" />

      <div className="border-t-2 border-black mb-2" />

      <div className="text-center mb-3">
        <h1 className="text-[17px] font-bold tracking-wide underline underline-offset-4 uppercase">
          PACKING LIST
        </h1>
        {cancelled && (
          <p className="mt-1 text-[12px] font-bold text-red-700">DOKUMEN DIBATALKAN</p>
        )}
      </div>

      {/* Document meta */}
      <div className="grid grid-cols-2 gap-4 mb-2.5 text-[10.5px]">
        <table className="border-collapse">
          <tbody>
            <tr>
              <td className="font-bold pr-3 py-[1px] whitespace-nowrap">DATE</td>
              <td className="pr-2 py-[1px]">:</td>
              <td className="py-[1px]">{formatDocDateShort(packingList.issueDate)}</td>
            </tr>
            <tr>
              <td className="font-bold pr-3 py-[1px] whitespace-nowrap">PACKING LIST #</td>
              <td className="pr-2 py-[1px]">:</td>
              <td className="py-[1px] font-semibold">{packingList.number}</td>
            </tr>
            {packingList.tradeInvoiceNumber && (
              <tr>
                <td className="font-bold pr-3 py-[1px] whitespace-nowrap">INVOICE #</td>
                <td className="pr-2 py-[1px]">:</td>
                <td className="py-[1px]">{packingList.tradeInvoiceNumber}</td>
              </tr>
            )}
          </tbody>
        </table>

        <table className="border-collapse">
          <tbody>
            {packingList.refNumber && (
              <tr>
                <td className="font-bold pr-3 py-[1px] whitespace-nowrap">REF #</td>
                <td className="pr-2 py-[1px]">:</td>
                <td className="py-[1px]">{packingList.refNumber}</td>
              </tr>
            )}
            {packingList.purchaseContract && (
              <tr>
                <td className="font-bold pr-3 py-[1px] whitespace-nowrap">PURCHASE CONTRACT</td>
                <td className="pr-2 py-[1px]">:</td>
                <td className="py-[1px]">{packingList.purchaseContract}</td>
              </tr>
            )}
            {packingList.customerName && !packingList.invoiceTo && !packingList.deliverTo && (
              <tr>
                <td className="font-bold pr-3 py-[1px] whitespace-nowrap">CUSTOMER</td>
                <td className="pr-2 py-[1px]">:</td>
                <td className="py-[1px]">{packingList.customerName}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Optional 2-column address box */}
      {(hasLeftHeader || hasRightHeader) && (
        <div className="border-[1.5px] border-black grid grid-cols-2 text-[10.5px] mb-3">
          <div className="border-r border-black flex flex-col divide-y divide-black">
            {packingList.invoiceTo && (
              <div className="p-2 min-h-[60px]">
                <p className="font-bold underline mb-0.5">Invoice to :</p>
                <p className="whitespace-pre-line">{packingList.invoiceTo}</p>
              </div>
            )}
            {(packingList.deliverTo || packingList.consigneeTaxId || packingList.consigneePhone) && (
              <div className="p-2 min-h-[64px]">
                <p className="font-bold underline mb-0.5">Deliver to / Consignee :</p>
                {packingList.deliverTo && (
                  <p className="whitespace-pre-line">{packingList.deliverTo}</p>
                )}
                {packingList.consigneeTaxId && (
                  <p className="mt-0.5">Tax ID / NPWP : {packingList.consigneeTaxId}</p>
                )}
                {packingList.consigneePhone && (
                  <p className="mt-0.5">Phone : {packingList.consigneePhone}</p>
                )}
              </div>
            )}
            {!hasLeftHeader && (
              <div className="p-2 min-h-[60px]">
                <p className="font-bold underline mb-0.5">Consignee :</p>
                <p>{packingList.customerName || "-"}</p>
              </div>
            )}
          </div>

          <div className="flex flex-col divide-y divide-black">
            {packingList.notifyParty && (
              <div className="p-2 min-h-[60px]">
                <p className="font-bold underline mb-0.5">NOTIFY :</p>
                <p className="whitespace-pre-line">{packingList.notifyParty}</p>
              </div>
            )}
            <div className="p-2 min-h-[64px]">
              <p className="font-bold underline mb-0.5">Shipper :</p>
              <p className="font-semibold">{company?.name || ""}</p>
              {company?.address && <p className="whitespace-pre-line">{company.address}</p>}
              {shipperLocation && <p>{shipperLocation}</p>}
              {company?.phone && <p>Phone : {company.phone}</p>}
            </div>
          </div>
        </div>
      )}

      {/* Items table */}
      <table className="w-full border-[1.5px] border-black border-collapse text-[10.5px]">
        <thead>
          <tr className="border-b border-black font-bold bg-slate-50">
            <th className="w-[34px] border-r border-black px-1.5 py-1.5 text-center">No</th>
            <th className="border-r border-black px-2 py-1.5 text-left">Description of Contents</th>
            <th className="w-[100px] border-r border-black px-1.5 py-1.5 text-center">Batch Number</th>
            <th className="w-[78px] border-r border-black px-1.5 py-1.5 text-center">Qty</th>
            <th className="w-[78px] border-r border-black px-1.5 py-1.5 text-right">N.W (Kg)</th>
            <th className="w-[78px] border-r border-black px-1.5 py-1.5 text-right">G.W (Kg)</th>
            <th className="w-[86px] px-1.5 py-1.5 text-center">TOTAL</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, idx) => (
            <tr key={line.id || idx} className="border-b border-black align-top">
              <td className="border-r border-black px-1.5 py-1.5 text-center">{idx + 1}</td>
              <td className="border-r border-black px-2 py-1.5">
                {line.itemCode && (
                  <span className="font-mono font-semibold mr-1.5">{line.itemCode}</span>
                )}
                <span>{line.description}</span>
                {line.isSample && (
                  <span className="ml-1.5 inline-block rounded border border-black px-1 text-[9px] font-bold uppercase">
                    SAMPLE
                  </span>
                )}
              </td>
              <td className="border-r border-black px-1.5 py-1.5 text-center font-mono text-[10px]">
                {line.batchNumber || "-"}
              </td>
              <td className="border-r border-black px-1.5 py-1.5 text-center tabular-nums">
                {fmtQty(line.quantity)} {line.unit}
              </td>
              <td className="border-r border-black px-1.5 py-1.5 text-right tabular-nums">
                {fmtWeight(line.netWeightKg)}
              </td>
              <td className="border-r border-black px-1.5 py-1.5 text-right tabular-nums">
                {fmtWeight(line.grossWeightKg)}
              </td>
              <td className="px-1.5 py-1.5 text-center">
                {line.totalLabel || `${fmtQty(line.quantity)} ${line.unit}`}
              </td>
            </tr>
          ))}

          {/* Totals row */}
          <tr className="border-t-[1.5px] border-black font-bold bg-slate-50">
            <td colSpan={4} className="border-r border-black px-2 py-1.5 text-right uppercase">
              Total
            </td>
            <td className="border-r border-black px-1.5 py-1.5 text-right tabular-nums">
              {fmtWeight(packingList.totalNetWeightKg)}
            </td>
            <td className="border-r border-black px-1.5 py-1.5 text-right tabular-nums">
              {fmtWeight(packingList.totalGrossWeightKg)}
            </td>
            <td className="px-1.5 py-1.5 text-center">—</td>
          </tr>
        </tbody>
      </table>

      {/* Say Total sentence */}
      {packingList.sayTotalText && (
        <div className="mt-2.5 text-[11px] font-bold">
          {packingList.sayTotalText}
        </div>
      )}

      {/* Optional notes */}
      {packingList.notes && (
        <div className="mt-2 text-[10.5px] whitespace-pre-line">
          <span className="font-bold">Notes : </span>
          {packingList.notes}
        </div>
      )}

      {/* Signature & PS footer */}
      <div className="mt-5 grid grid-cols-2 gap-6 text-[11px] break-inside-avoid">
        <div>
          <p>Signed by,</p>
          <div className="h-16 flex items-center">
            {!cancelled && showSignature && signer?.signatureUrl ? (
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
          {psLines.length > 0 && (
            <div className="text-blue-800 font-semibold whitespace-pre-line">
              <p className="underline mb-0.5">PS :</p>
              {psLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
