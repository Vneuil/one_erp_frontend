"use client";

import * as React from "react";
import { PackingList, PackingListLine } from "@/lib/api/sales";
import { CompanyProfile } from "@/lib/api/companies";
import { DocumentSigner } from "@/hooks/use-document-signatures";
import { formatDocDateShort } from "@/lib/utils/document-format";
import { CompanyLetterhead } from "./company-letterhead";

interface PackingListPrintViewProps {
  packingList: PackingList;
  company: CompanyProfile | null;
  logoUrl?: string | null;
  signer?: DocumentSigner | null;
  showSignature?: boolean;
}

function fmtQty(n: number, unit: string): string {
  // Metric tons are always shown to the kilogram, e.g. 10.070.
  const digits = unit.trim().toUpperCase() === "MT" ? 3 : 0;
  return Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: 3,
  });
}

function fmtWeight(n: number): string {
  return Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  });
}

function norm(s?: string): string {
  return (s || "").replace(/\s+/g, " ").trim().toLowerCase();
}

/** A row without qty and N.W only describes packaging (e.g. a pallet). */
function isPackagingRow(l: PackingListLine): boolean {
  return !Number(l.quantity) && !Number(l.netWeightKg);
}

interface Row {
  line: PackingListLine;
  no: number | null;
  /** Rows covered by the No and Description cells; 0 = covered by a row above. */
  span: number;
  packaging: boolean;
}

/** Consecutive rows of the same goods (several batches) share one number. */
function buildRows(lines: PackingListLine[]): Row[] {
  const rows: Row[] = [];
  let no = 0;
  let previous = "";
  let head: Row | null = null;
  for (const line of lines) {
    if (isPackagingRow(line)) {
      rows.push({ line, no: null, span: 1, packaging: true });
      head = null;
      previous = "";
      continue;
    }
    const key = `${norm(line.itemCode)}|${norm(line.description)}`;
    if (head && key === previous) {
      head.span += 1;
      rows.push({ line, no: null, span: 0, packaging: false });
      continue;
    }
    previous = key;
    head = { line, no: ++no, span: 1, packaging: false };
    rows.push(head);
  }
  return rows;
}

interface Party {
  label: string;
  value: string;
  side?: { label: string; value: string };
}

function buildParties(pl: PackingList): Party[] {
  const name = (pl.customerName || "").trim();
  const invoiceTo = (pl.invoiceTo || "").trim();
  const deliverTo = (pl.deliverTo || "").trim();
  const notify = (pl.notifyParty || "").trim();
  let consignee = deliverTo || invoiceTo || name;

  // Older documents stored the address without the customer's name.
  if (name && !norm(`${invoiceTo} ${deliverTo}`).includes(norm(name)) && consignee !== name) {
    consignee = `${name}\n${consignee}`;
  }
  if (pl.consigneeTaxId) consignee = `${consignee}\nTax ID: ${pl.consigneeTaxId}`.trim();

  const phoneValue = (pl.consigneePhone || "").trim();
  const phone = phoneValue && phoneValue !== "0" ? { label: "Phone", value: phoneValue } : undefined;
  const contract = pl.purchaseContract
    ? { label: "Purchase Contract", value: pl.purchaseContract }
    : undefined;

  const separateInvoice = Boolean(invoiceTo && deliverTo && norm(invoiceTo) !== norm(deliverTo));
  const notifyIsConsignee =
    Boolean(notify) && [deliverTo, consignee, name].some((v) => norm(v) === norm(notify));

  const parties: Party[] = [];
  if (separateInvoice) parties.push({ label: "Invoice to", value: invoiceTo });

  let consigneeLabel = "Deliver to";
  if (notifyIsConsignee) consigneeLabel = "Consignee / NOTIFY";
  else if (notify && !separateInvoice) consigneeLabel = "Consignee";
  if (consignee) parties.push({ label: consigneeLabel, value: consignee, side: phone });

  if (notify && !notifyIsConsignee) {
    parties.push({ label: "NOTIFY", value: notify, side: contract });
  } else if (contract) {
    parties.push({ label: "", value: "", side: contract });
  }
  return parties;
}

function MetaRow({ label, value, side }: Party) {
  return (
    <tr className="align-top">
      <td className="w-[88px] font-bold py-[1px] pr-2 whitespace-nowrap">{label}</td>
      <td className="py-[1px] pr-1.5">{label ? ":" : ""}</td>
      <td className="w-full py-[1px] pr-4 whitespace-pre-line">{value}</td>
      <td className="font-bold py-[1px] pr-2 whitespace-nowrap">{side?.label}</td>
      <td className="py-[1px] pr-1.5">{side ? ":" : ""}</td>
      <td className="py-[1px] whitespace-nowrap">{side?.value}</td>
    </tr>
  );
}

const cell = "border-x border-black px-1.5 py-[3px]";

export function PackingListPrintView({
  packingList,
  company,
  logoUrl,
  signer,
  showSignature = true,
}: PackingListPrintViewProps) {
  const lines = packingList.lines || [];
  const rows = buildRows(lines);
  const goods = lines.filter((l) => !isPackagingRow(l));

  // Sample rows do not decide the unit column.
  const units = Array.from(
    new Set(
      goods
        .filter((l) => !l.isSample)
        .map((l) => (l.unit || "").trim())
        .filter(Boolean)
    )
  );
  const commonUnit = units.length === 1 ? units[0] : "";
  const totalQty = goods.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
  const itemCodes = Array.from(
    new Set(lines.map((l) => (l.itemCode || "").trim()).filter(Boolean))
  ).join(", ");

  const cancelled = packingList.status === "cancelled";
  const parties = buildParties(packingList);
  const reference: Party = {
    label: packingList.refNumber ? packingList.refLabel || "Ref #" : "",
    value: packingList.refNumber || "",
    side: { label: "Date", value: formatDocDateShort(packingList.issueDate) },
  };

  const psLines = [
    packingList.unloadingPort ? `- Unloading Port : ${packingList.unloadingPort}` : "",
    packingList.destination ? `- Destination : ${packingList.destination}` : "",
    (packingList.psSummary || "").trim(),
  ].filter(Boolean);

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

      <div className="h-[4px] border-t-2 border-b border-black mb-4" />

      <div className="text-center mb-5">
        <h1 className="text-[18px] tracking-wide underline underline-offset-4">PACKING LIST</h1>
        <p className="mt-1 text-[11.5px] font-bold">{packingList.number}</p>
        {cancelled && (
          <p className="mt-1 text-[12px] font-bold text-red-700">DOKUMEN DIBATALKAN</p>
        )}
      </div>

      <table className="w-full border-collapse mb-2 text-[10.5px]">
        <tbody>
          <MetaRow {...reference} />
          {parties.map((p, i) => (
            <MetaRow key={i} {...p} />
          ))}
        </tbody>
      </table>

      <table className="w-full border border-black border-collapse text-[10px]">
        <thead>
          <tr className="border-b border-black font-bold text-center">
            <th className={`${cell} w-[30px]`}>No</th>
            <th className={cell}>Description of Contents</th>
            <th className={`${cell} w-[118px]`}>Batch Number</th>
            <th className={`${cell} w-[48px]`}>Qty</th>
            <th className={`${cell} w-[68px]`}>N. W</th>
            <th className={`${cell} w-[68px]`}>G.W</th>
          </tr>
        </thead>
        <tbody>
          <tr className="align-top">
            <td className={cell} />
            <td className={`${cell} font-medium`}>{itemCodes}</td>
            <td className={cell} />
            <td className={`${cell} text-center`}>{commonUnit}</td>
            <td className={`${cell} text-center`}>Kg</td>
            <td className={`${cell} text-center`}>Kg</td>
          </tr>
          {rows.map(({ line, no, span, packaging }, idx) => {
            const unit = (line.unit || "").trim();
            const [first, ...rest] = line.description.split("\n");
            const sample = line.isSample && !/sample/i.test(line.description);
            return (
              <tr key={line.id || idx} className="align-top break-inside-avoid">
                {span > 0 && (
                  <>
                    <td rowSpan={span} className={`${cell} text-center`}>
                      {no}
                    </td>
                    <td rowSpan={span} className={cell}>
                      <p className={packaging ? "whitespace-pre-line" : ""}>
                        {sample ? `Sample ${first}` : first}
                      </p>
                      {rest.length > 0 && <p className="whitespace-pre-line">{rest.join("\n")}</p>}
                    </td>
                  </>
                )}
                <td className={`${cell} text-center whitespace-pre-line`}>{line.batchNumber}</td>
                <td className={`${cell} text-right tabular-nums`}>
                  {!packaging && fmtQty(line.quantity, unit)}
                  {!packaging && unit && unit !== commonUnit && !line.isSample ? ` ${unit}` : ""}
                </td>
                <td className={`${cell} text-right tabular-nums`}>
                  {!packaging && fmtWeight(line.netWeightKg)}
                </td>
                <td className={`${cell} text-right tabular-nums`}>
                  {(!packaging || Number(line.grossWeightKg) > 0) && fmtWeight(line.grossWeightKg)}
                </td>
              </tr>
            );
          })}
          <tr aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => (
              <td key={i} className={`${cell} h-10`} />
            ))}
          </tr>
          <tr className="border-t border-black font-bold break-inside-avoid">
            <td className={cell} />
            <td className={`${cell} text-center`}>TOTAL</td>
            <td className={cell} />
            <td className={`${cell} text-right tabular-nums font-normal`}>
              {units.length <= 1 ? fmtQty(totalQty, commonUnit) : ""}
            </td>
            <td className={`${cell} text-right tabular-nums font-normal`}>
              {fmtWeight(packingList.totalNetWeightKg)}
            </td>
            <td className={`${cell} text-right tabular-nums font-normal`}>
              {fmtWeight(packingList.totalGrossWeightKg)}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="mt-4 grid grid-cols-2 gap-8 break-inside-avoid">
        <div>
          {packingList.sayTotalText && <p>{packingList.sayTotalText}</p>}
          {(packingList.containerNumber || packingList.sealNumber) && (
            <div className="mt-6">
              {packingList.containerNumber && (
                <>
                  <p className="font-bold">Container Number :</p>
                  <p className="pl-5">{packingList.containerNumber}</p>
                </>
              )}
              {packingList.sealNumber && (
                <>
                  <p className="font-bold">Seal Number :</p>
                  <p className="pl-5">{packingList.sealNumber}</p>
                </>
              )}
            </div>
          )}
          {psLines.length > 0 && (
            <div className="mt-6 whitespace-pre-line">
              <p className="font-bold underline">PS :</p>
              {psLines.map((l, i) => (
                <p key={i}>{l}</p>
              ))}
            </div>
          )}
          {packingList.notes && (
            <div className="mt-4 whitespace-pre-line">
              <span className="font-bold">Notes : </span>
              {packingList.notes}
            </div>
          )}
        </div>

        <div>
          <p className="font-bold">{company?.name}</p>
          <div className="h-24 flex items-center justify-center">
            {!cancelled && showSignature && signer?.signatureUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={signer.signatureUrl}
                alt="Signature"
                className="max-h-24 max-w-full object-contain"
              />
            ) : null}
          </div>
          <p className="border-b-2 border-black pb-0.5 text-center">{signer?.name || ""}</p>
        </div>
      </div>
    </div>
  );
}
