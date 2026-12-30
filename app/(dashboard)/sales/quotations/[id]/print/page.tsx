"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Printer, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { salesApi, QuotationItem, QuotationLine } from "@/lib/api/sales";
import { customersApi, CustomerItem } from "@/lib/api/customers";
import { productsApi, ProductItem } from "@/lib/api/products";
import { currencyApi, CurrencyItem } from "@/lib/api/currency";
import { terbilangCurrency, getCurrencyWord, numberToWordsCurrencyEnglish } from "@/lib/utils/terbilang";
import { useCompanyPrintAssets } from "@/hooks/use-company-print-assets";
import { useDocumentSignatures } from "@/hooks/use-document-signatures";
import { useAppStore } from "@/stores/app-store";
import { CompanyLetterhead } from "@/components/sales/print/company-letterhead";
import { printElementViaIframe } from "@/lib/utils/print-document";

function formatTanggalIndonesia(dateStr?: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const bulan = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agt",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  return `${d.getDate()} ${bulan[d.getMonth()]} ${d.getFullYear()}`;
}

function formatTanggalInggris(dateStr?: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

export default function QuotationPrintPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const id = params.id;
  const autoPrint = searchParams.get("auto") === "true";

  const [loading, setLoading] = React.useState(true);
  const [quotation, setQuotation] = React.useState<QuotationItem | null>(null);
  const [customer, setCustomer] = React.useState<CustomerItem | null>(null);
  const [products, setProducts] = React.useState<ProductItem[]>([]);
  const [currencies, setCurrencies] = React.useState<CurrencyItem[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const { company, logoUrl } = useCompanyPrintAssets();
  const currentUser = useAppStore((s) => s.currentUser);
  const [showSignature, setShowSignature] = React.useState(true);
  const [lang, setLang] = React.useState<"id" | "en">("id");
  const isEn = lang === "en";
  const fallbackSigner = React.useMemo(() => {
    if (!quotation) return null;
    if (quotation.createdById || quotation.createdByName) {
      return { userId: quotation.createdById ?? null, name: quotation.createdByName || "" };
    }
    if (currentUser?.id) {
      return { userId: currentUser.id, name: currentUser.name };
    }
    return null;
  }, [quotation, currentUser?.id, currentUser?.name]);
  const { primarySigner } = useDocumentSignatures({
    enabled: !!quotation,
    fallbackSigner,
  });
  const printDocRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        setLoading(true);
        setError(null);
        const [qRes, cRes, pRes, curRes] = await Promise.all([
          salesApi.getQuotation(id),
          customersApi.list({ page: 1, perPage: 100 }),
          productsApi.list({ page: 1, perPage: 100 }),
          currencyApi.list().catch(() => ({ data: [] })),
        ]);

        if (!active) return;
        const q = qRes.data;
        setQuotation(q);
        setProducts(pRes.data || []);
        setCurrencies(curRes.data || []);

        const matchedCustomer = (cRes.data || []).find(
          (c) =>
            c.name.toLowerCase().trim() === q.customerName.toLowerCase().trim() ||
            (q.customerName && c.name.toLowerCase().includes(q.customerName.toLowerCase()))
        );
        setCustomer(matchedCustomer || null);
        const qCurr = (q.currency || "IDR").toUpperCase();
        setLang(qCurr !== "IDR" || matchedCustomer?.saleType === "export" ? "en" : "id");

        if (autoPrint) {
          setTimeout(() => {
            void printElementViaIframe(printDocRef.current, {
              title: q.quotationNumber,
              padding: "12mm 18mm",
            });
          }, 600);
        }
      } catch (err: unknown) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : "Gagal memuat dokumen penawaran";
        setError(msg);
      } finally {
        if (active) setLoading(false);
      }
    }

    if (id) {
      loadData();
    }
    return () => {
      active = false;
    };
  }, [id, autoPrint]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600 mb-3" />
        <p className="text-sm font-semibold text-slate-700">Menyiapkan dokumen Quotation...</p>
      </div>
    );
  }

  if (error || !quotation) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 bg-slate-50">
        <div className="max-w-md bg-white p-6 rounded-xl border border-red-200 shadow-sm text-center">
          <p className="text-red-600 font-bold mb-2">Gagal Menampilkan Dokumen</p>
          <p className="text-xs text-slate-600 mb-4">{error || "Data quotation tidak ditemukan."}</p>
          <Button asChild size="sm" variant="outline">
            <Link href="/sales/quotations">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Kembali ke Quotations
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const lines: QuotationLine[] = quotation.lines || [];
  const primaryUnit = lines.find((l) => l.unit)?.unit || "kg";
  const totalAmount = quotation.totalAmount || lines.reduce((acc, l) => acc + l.quantity * l.unitPrice, 0);

  const currencyCode = quotation.currency || "IDR";
  const currencyObj = currencies.find((c) => c.code === currencyCode);
  const currencyLabel = currencyObj?.name || getCurrencyWord(currencyCode);

  return (
    <div className="min-h-screen bg-slate-100 print:min-h-0 print:bg-white text-slate-900">
      {/* Top Controls Toolbar (Hidden on print) */}
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-6 py-3 shadow-sm backdrop-blur print:hidden">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="sm" className="text-xs">
            <Link href="/sales/quotations">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Kembali
            </Link>
          </Button>
          <div className="h-4 w-px bg-slate-200" />
          <h1 className="text-sm font-bold text-slate-800">
            Quotation: <span className="font-mono text-emerald-700">{quotation.quotationNumber}</span>
          </h1>
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
            {currencyCode}
          </span>
          {quotation.revisionNumber && quotation.revisionNumber > 0 && (
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
              Rev {quotation.revisionNumber}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-md border border-slate-300 overflow-hidden text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setLang("id")}
              className={`px-2 py-1 ${!isEn ? "bg-slate-800 text-white" : "bg-white text-slate-600 hover:bg-slate-50"}`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`px-2 py-1 ${isEn ? "bg-slate-800 text-white" : "bg-white text-slate-600 hover:bg-slate-50"}`}
            >
              EN
            </button>
          </div>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 select-none">
            <input
              type="checkbox"
              checked={showSignature}
              onChange={(e) => setShowSignature(e.target.checked)}
              className="rounded border-slate-300"
            />
            Tampilkan Tanda Tangan
          </label>
          <Button
            size="sm"
            onClick={() =>
              void printElementViaIframe(printDocRef.current, {
                title: quotation.quotationNumber,
                padding: "12mm 18mm",
              })
            }
            className="gap-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
          >
            <Printer className="h-4 w-4" /> Cetak / Simpan ke PDF
          </Button>
        </div>
      </div>

      {/* A4 Paper Canvas */}
      <div className="p-4 sm:p-10 flex justify-center print:p-0">
        <div
          ref={printDocRef}
          id="quotation-print-document"
          className="erp-print-sheet w-full max-w-[210mm] min-h-[297mm] bg-white text-black p-8 sm:p-12 shadow-2xl border border-slate-200 print:shadow-none print:border-none print:min-h-0 print:max-w-none print:w-full print:p-[12mm_18mm] print:m-0 flex flex-col justify-between"
          style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        >
          <div>
            {/* Header: Logo Left, Company Info Right */}
            <CompanyLetterhead company={company} logoUrl={logoUrl} variant="pi" />

            {/* Customer Box (Messrs) & Metadata */}
            <div className="flex items-start justify-between mt-6">
              <div className="w-full max-w-[300px] sm:w-[340px]">
                <span className="text-[11px] font-medium text-black block mb-1">
                  {isEn ? "Messrs :" : "Kepada Yth :"}
                </span>
                <div className="border border-black p-2.5 min-h-[72px] flex flex-col justify-between">
                  <div>
                    <span className="font-bold text-xs text-black block">
                      {customer?.name || quotation.customerName}
                    </span>
                    {customer?.address && (
                      <span className="text-[10px] text-black block leading-tight mt-0.5 whitespace-pre-line">
                        {customer.address}
                        {customer.city ? `, ${customer.city}` : ""}
                      </span>
                    )}
                  </div>
                  {customer?.contactPerson && (
                    <span className="text-[11px] font-bold text-black mt-2 block">
                      {isEn ? "Attn" : "UP"} : {customer.contactPerson}
                    </span>
                  )}
                </div>
              </div>

              <div className="text-left text-xs space-y-1.5 pt-3">
                <p className="flex items-center gap-2">
                  <span className="font-semibold text-black min-w-[55px]">{isEn ? "Ref # :" : "No. Ref :"}</span>
                  <span className="text-black font-mono">
                    {quotation.parentQuotationNumber
                      ? `${isEn ? "Rev of" : "Rev dari"} ${quotation.parentQuotationNumber}`
                      : "-"}
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <span className="font-semibold text-black min-w-[55px]">{isEn ? "Date :" : "Tanggal :"}</span>
                  <span className="text-black">
                    {company?.city ? `${company.city}, ` : ""}
                    {(isEn ? formatTanggalInggris : formatTanggalIndonesia)(quotation.createdAt)}
                  </span>
                </p>
              </div>
            </div>

            {/* Document Title */}
            <div className="text-center my-6">
              <h1 className="text-lg sm:text-xl font-bold uppercase tracking-wider underline underline-offset-4 text-black">
                {isEn ? "QUOTATION" : "PENAWARAN HARGA"}
              </h1>
              <h2 className="text-sm sm:text-base font-bold text-black mt-1">
                {quotation.quotationNumber}
              </h2>
            </div>

            {/* Items Table */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse border border-black text-xs text-black">
                <thead>
                  <tr className="border-b border-black font-bold">
                    <th className="border border-black p-2 text-left w-[48%] align-bottom">
                      {isEn ? "Description of Content" : "Deskripsi Barang"}
                    </th>
                    <th className="border border-black p-2 text-center w-[14%] align-bottom">
                      <div>{isEn ? "Qty" : "Jumlah"}</div>
                      <div className="text-[10px] font-normal lowercase">({primaryUnit})</div>
                    </th>
                    <th className="border border-black p-2 text-right w-[18%] align-bottom">
                      <div>{isEn ? "Unit Price" : "Harga Satuan"}</div>
                      <div className="text-[10px] font-normal">{currencyLabel}</div>
                    </th>
                    <th className="border border-black p-2 text-right w-[20%] align-bottom">
                      <div>{isEn ? "Total Amount" : "Total Harga"}</div>
                      <div className="text-[10px] font-normal">{currencyLabel}</div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lines.length > 0 ? (
                    lines.map((l, idx) => {
                      const product = products.find((p) => p.id === l.productId);
                      const desc = l.description || product?.name || (isEn ? "Item Description" : "Item Penawaran");
                      const subtotal = l.subtotal || l.quantity * l.unitPrice;
                      return (
                        <tr key={idx} className="border-b border-black">
                          <td className="border border-black p-2 text-left leading-relaxed">
                            {desc}
                          </td>
                          <td className="border border-black p-2 text-center font-mono">
                            {l.quantity > 0 ? l.quantity.toLocaleString("en-US") : "-"}
                          </td>
                          <td className="border border-black p-2 text-right font-mono">
                            {l.unitPrice > 0 ? l.unitPrice.toLocaleString("en-US") : "-"}
                          </td>
                          <td className="border border-black p-2 text-right font-mono">
                            {subtotal > 0 ? subtotal.toLocaleString("en-US") : "-"}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={4} className="border border-black p-4 text-center text-slate-500">
                        {isEn ? "No line items." : "Tidak ada rincian item."}
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-black font-bold">
                    <td colSpan={3} className="border border-black p-2 text-left font-bold">
                      {isEn ? `Total : amount in ${currencyLabel}` : `Total : dalam ${currencyLabel}`}
                    </td>
                    <td className="border border-black p-2 text-right font-mono font-bold">
                      {totalAmount.toLocaleString("en-US")}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Terbilang */}
            <div className="mt-3 text-xs text-black">
              <span className="font-semibold">{isEn ? "Amount in Words : " : "Terbilang : "}</span>
              <span className="italic">
                {isEn
                  ? numberToWordsCurrencyEnglish(totalAmount, currencyCode)
                  : terbilangCurrency(totalAmount, currencyCode, currencyObj?.name)}
              </span>
            </div>

            {/* Notes / NB */}
            {(quotation.validUntil || quotation.notes || company?.city) && (
              <div className="mt-6 text-xs text-black space-y-1">
                <p className="font-bold underline">{isEn ? "Terms & Notes :" : "NB :"}</p>
                <ol className="list-decimal list-inside space-y-0.5 text-black">
                  {quotation.validUntil && (
                    <li>
                      {isEn
                        ? `Quotation Validity : until ${formatTanggalInggris(quotation.validUntil)}`
                        : `Masa Berlaku Penawaran : s/d ${formatTanggalIndonesia(quotation.validUntil)}`}
                    </li>
                  )}
                  {company?.city && (
                    <li>{isEn ? `Delivery Term : Ex-Warehouse ${company.city}` : `Franco Gudang ${company.city}`}</li>
                  )}
                  {quotation.notes && <li>{quotation.notes}</li>}
                </ol>
              </div>
            )}

            {/* Closing & Signature */}
            <div className="mt-8 text-xs text-black">
              {isEn ? (
                <p>Thank you and best regards,</p>
              ) : (
                <>
                  <p>Terima kasih.</p>
                  <p className="mt-4">Hormat kami,</p>
                </>
              )}
              {company?.name && <p className="font-semibold">{company.name}</p>}

              {/* Signature image */}
              <div className="h-16 flex items-center pl-2 my-1 select-none">
                {showSignature && primarySigner?.signatureUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={primarySigner.signatureUrl}
                    alt="Signature"
                    className="h-14 w-auto object-contain"
                  />
                )}
              </div>
              <div className="w-48 border-b border-black"></div>
              <p className="font-bold text-xs text-black mt-1 underline">
                {primarySigner?.name || company?.signerName || ""}
              </p>
            </div>
          </div>
        </div>
      </div>

      <style>{`@media print { @page { size: A4 portrait; margin: 0; } }`}</style>
    </div>
  );
}
