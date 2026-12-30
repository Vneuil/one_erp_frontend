"use client";

import * as React from "react";
import { DeliveryItem, SalesOrderItem } from "@/lib/api/sales";
import { CompanyProfile } from "@/lib/api/companies";
import { CustomerItem, namesShipToParty } from "@/lib/api/customers";
import { ProductItem } from "@/lib/api/products";
import { formatAccountingNumber, formatDocDateShort } from "@/lib/utils/document-format";
import { CompanyLetterhead } from "./company-letterhead";

export interface SuratJalanSigners {
  preparedBy: string;
  sentBy: string;
  receivedBy: string;
}

interface SuratJalanPrintViewProps {
  delivery: DeliveryItem;
  company: CompanyProfile | null;
  logoUrl?: string | null;
  customer?: CustomerItem | null;
  salesOrder?: SalesOrderItem | null;
  productMap: Map<string, ProductItem>;
  signers: SuratJalanSigners;
  copyNumber: number;
  copyTotal: number;
}

/** One copy of a Surat Jalan, styled after the Commercial Invoice print. */
export function SuratJalanPrintView({
  delivery,
  company,
  logoUrl,
  customer,
  salesOrder,
  productMap,
  signers,
  copyNumber,
  copyTotal,
}: SuratJalanPrintViewProps) {
  const lines = delivery.lines || [];
  const totalQty = lines.reduce((sum, l) => sum + Number(l.quantity || 0), 0);
  const units = new Set(lines.map((l) => productMap.get(l.productId)?.unit || "Unit"));
  const copyText = `${copyNumber} dari ${copyTotal}`;

  const deliverToAddress =
    salesOrder?.shippingAddress ||
    [
      customer?.address,
      [customer?.city, customer?.province, customer?.postalCode].filter(Boolean).join(", "),
      customer?.countryName,
    ]
      .filter(Boolean)
      .join("\n");

  const info = (label: string, value?: string | null) => (
    <div>
      <p className="font-bold underline">{label} :</p>
      <p className="break-words">{value || "-"}</p>
    </div>
  );

  const signatures = [
    { title: "Disiapkan oleh,", role: "Gudang", name: signers.preparedBy },
    { title: "Dikirim oleh,", role: "Pengemudi / Ekspedisi", name: signers.sentBy },
    { title: "Diterima oleh,", role: "Penerima (nama jelas & cap)", name: signers.receivedBy },
  ];

  return (
    <div className="bg-white text-black font-sans text-[11px] leading-snug">
      <CompanyLetterhead company={company} logoUrl={logoUrl} variant="ci" />

      <div className="border-t-2 border-black mb-2" />

      <div className="text-center mb-2">
        <h1 className="text-[17px] font-bold tracking-wide underline underline-offset-4 uppercase">
          SURAT JALAN
        </h1>
      </div>

      <div className="flex justify-between items-start mb-2">
        <table className="border-collapse">
          <tbody>
            {[
              ["TANGGAL", formatDocDateShort(delivery.deliveryDate)],
              ["DO #", delivery.deliveryNumber],
              ["SO #", delivery.soNumber || "-"],
            ].map(([label, value]) => (
              <tr key={label}>
                <td className="font-bold pr-4 py-[1px]">{label}</td>
                <td className="pr-2 py-[1px]">:</td>
                <td className="py-[1px] font-semibold">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <span className="border-[1.5px] border-black px-3 py-1 font-bold tracking-wide">
          COPY {copyText}
        </span>
      </div>

      <div className="border-[1.5px] border-black grid grid-cols-2 text-[10.5px]">
        <div className="border-r border-black p-2 space-y-2">
          <div>
            <p className="font-bold underline">Kirim Ke :</p>
            {!namesShipToParty(customer, deliverToAddress) && <p className="font-semibold">{delivery.customerName}</p>}
            {deliverToAddress && <p className="whitespace-pre-line">{deliverToAddress}</p>}
          </div>
          {info("Kontak", customer?.contactPerson)}
          {info("Telepon", customer?.contactPhone || customer?.phone)}
        </div>
        <div className="p-2 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {info("Ekspedisi", delivery.carrier)}
            {info("No. Resi", delivery.trackingNumber)}
            {info("Pengemudi", delivery.driverName)}
            {info("No. Polisi", delivery.vehicleLicensePlate)}
            {info("No. Kontainer", delivery.containerNumber)}
            {info("No. Segel", delivery.sealNumber)}
          </div>
          {info("Checklist Container (CCO)", delivery.ccoDocumentNo)}
          {info("No. PO Pelanggan", salesOrder?.customerPoNumber)}
        </div>
      </div>

      <table className="w-full border-collapse border-[1.5px] border-black text-[10.5px] mt-2">
        <thead>
          {/* The table head repeats on every page, so a copy that runs over
              still says which copy it is. */}
          <tr className="border-b border-black">
            <th colSpan={6} className="px-2 py-0.5 text-right font-normal text-[9.5px]">
              {delivery.deliveryNumber} · Copy {copyText}
            </th>
          </tr>
          <tr className="border-b border-black text-center font-bold">
            <th className="px-1.5 py-1.5 border-r border-black w-[6%]">No</th>
            <th className="px-1.5 py-1.5 border-r border-black w-[16%]">Kode</th>
            <th className="px-2 py-1.5 border-r border-black">Nama Barang</th>
            <th className="px-1.5 py-1.5 border-r border-black w-[16%]">Batch</th>
            <th className="px-1.5 py-1.5 border-r border-black w-[11%]">Qty</th>
            <th className="px-1.5 py-1.5 w-[10%]">Satuan</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, idx) => {
            const product = productMap.get(line.productId);
            return (
              <tr key={line.id || idx} className="break-inside-avoid">
                <td className="px-1.5 py-1 border-r border-black text-center align-top">{idx + 1}</td>
                <td className="px-1.5 py-1 border-r border-black align-top">{product?.sku || "-"}</td>
                <td className="px-2 py-1 border-r border-black align-top">{product?.name || line.productId}</td>
                <td className="px-1.5 py-1 border-r border-black text-center align-top">{line.batchNo || "-"}</td>
                <td className="px-1.5 py-1 border-r border-black text-right align-top tabular-nums">
                  {formatAccountingNumber(line.quantity, 2, false)}
                </td>
                <td className="px-1.5 py-1 text-center align-top">{product?.unit || "Unit"}</td>
              </tr>
            );
          })}
          <tr>
            {[0, 1, 2, 3, 4].map((i) => (
              <td key={i} className="h-8 border-r border-black" />
            ))}
            <td className="h-8" />
          </tr>
          <tr className="border-t border-black font-bold">
            <td colSpan={4} className="px-2 py-0.5 border-r border-black">
              Total
            </td>
            {/* Adding up different units would give a meaningless number. */}
            <td className="px-1.5 py-0.5 border-r border-black text-right tabular-nums">
              {units.size === 1 ? formatAccountingNumber(totalQty, 2, false) : "-"}
            </td>
            <td className="px-1.5 py-0.5 text-center">{units.size === 1 ? [...units][0] : ""}</td>
          </tr>
        </tbody>
      </table>

      <div className="break-inside-avoid">
        <p className="mt-2 text-[10.5px]">
          Barang di atas telah diterima dalam keadaan baik dan jumlah yang sesuai.
        </p>
        <div className="mt-3 grid grid-cols-3 gap-6 text-center">
          {signatures.map((s) => (
            <div key={s.title}>
              <p className="font-bold">{s.title}</p>
              <p className="text-[10px]">{s.role}</p>
              {/* Left blank for a wet signature. */}
              <div className="h-20" />
              <p className="border-b border-black min-h-[16px] font-semibold">{s.name}</p>
              <p className="mt-1 text-left text-[10px]">Tanggal :</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
