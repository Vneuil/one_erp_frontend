"use client";

import * as React from "react";
import { DeliveryItem } from "@/lib/api/sales";
import { ProductItem } from "@/lib/api/products";
import { CompanyProfile } from "@/lib/api/companies";
import { formatDocDateShort } from "@/lib/utils/document-format";
import { CompanyLetterhead } from "./company-letterhead";

interface Props {
  delivery: DeliveryItem;
  company: CompanyProfile | null;
  logoUrl?: string | null;
  products: ProductItem[];
}

export function DeliveryOrderPrintView({ delivery, company, logoUrl, products }: Props) {
  const productMap = React.useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  return (
    <div className="text-[11px] leading-snug text-black">
      <CompanyLetterhead company={company} logoUrl={logoUrl} />
      <div className="mt-4 mb-3 border-b-2 border-black pb-2 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-wide uppercase">Surat Jalan / Delivery Order</h1>
          <p className="text-[10px] text-slate-600">Ref. SO: {delivery.soNumber || "-"}</p>
        </div>
        <div className="text-right font-mono">
          <div className="text-sm font-bold">{delivery.deliveryNumber}</div>
          <div className="text-[10px] text-slate-600">Tanggal: {formatDocDateShort(delivery.deliveryDate)}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4 text-[11px]">
        <div className="border border-slate-400 p-2">
          <div className="font-bold text-[10px] uppercase text-slate-600">Kepada / Penerima:</div>
          <div className="font-semibold text-xs">{delivery.customerName}</div>
        </div>
        <div className="border border-slate-400 p-2 space-y-0.5">
          <div><span className="font-semibold">Ekspedisi / Carrier:</span> {delivery.carrier || "-"}</div>
          <div><span className="font-semibold">No. Kendaraan:</span> {delivery.vehicleLicensePlate || "-"}</div>
          <div><span className="font-semibold">Supir:</span> {delivery.driverName || "-"}</div>
          {delivery.containerNumber && <div><span className="font-semibold">Container / Seal:</span> {delivery.containerNumber} / {delivery.sealNumber || "-"}</div>}
        </div>
      </div>

      <table className="w-full border-collapse border border-black mb-8">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1.5 text-center w-8">No.</th>
            <th className="border border-black px-2 py-1.5 text-left">Kode / Nama Barang</th>
            <th className="border border-black px-2 py-1.5 text-center w-24">No. Batch</th>
            <th className="border border-black px-2 py-1.5 text-right w-24">Qty</th>
            <th className="border border-black px-2 py-1.5 text-center w-20">Satuan</th>
          </tr>
        </thead>
        <tbody>
          {(delivery.lines || []).map((ln, idx) => {
            const p = productMap.get(ln.productId);
            return (
              <tr key={ln.id || idx}>
                <td className="border border-black px-2 py-1.5 text-center">{idx + 1}</td>
                <td className="border border-black px-2 py-1.5">
                  {p ? <><span className="font-mono text-[10px] mr-1.5">{p.sku}</span>{p.name}</> : ln.productId}
                </td>
                <td className="border border-black px-2 py-1.5 text-center font-mono">{(ln as { batchNo?: string }).batchNo || "-"}</td>
                <td className="border border-black px-2 py-1.5 text-right tabular-nums font-semibold">{ln.quantity}</td>
                <td className="border border-black px-2 py-1.5 text-center">{p?.unit || "pcs"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="grid grid-cols-3 gap-6 text-center mt-10 break-inside-avoid">
        <div>
          <p>Diterima Oleh,</p>
          <div className="h-16" />
          <p className="border-t border-black pt-1 mx-4">Penerima / Customer</p>
        </div>
        <div>
          <p>Pengirim / Ekspedisi,</p>
          <div className="h-16" />
          <p className="border-t border-black pt-1 mx-4">{delivery.driverName || "Supir / Kurir"}</p>
        </div>
        <div>
          <p>Hormat Kami,</p>
          <div className="h-16" />
          <p className="border-t border-black pt-1 mx-4">Bagian Gudang</p>
        </div>
      </div>
    </div>
  );
}
