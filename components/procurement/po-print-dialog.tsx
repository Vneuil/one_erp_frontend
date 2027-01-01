"use client";

import * as React from "react";
import { lineUnitName } from "@/lib/unit-conversion";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalModal } from "@/components/shared/global-modal";
import { PrintPortal } from "@/components/shared/print-portal";
import { printElementViaIframe } from "@/lib/utils/print-document";
import { PurchaseOrderItem } from "@/lib/api/procurement";
import { purchaseOrderVatInTotal } from "@/lib/utils/invoice-amounts";
import { ProductItem } from "@/lib/api/products";
import { SupplierItem } from "@/lib/api/suppliers";
import { terbilangCurrency, getCurrencyWord } from "@/lib/utils/terbilang";
import { useCompanyPrintAssets } from "@/hooks/use-company-print-assets";
import { useDocumentSignatures } from "@/hooks/use-document-signatures";
import { CompanyLetterhead } from "@/components/sales/print/company-letterhead";
import { PaperPreview } from "@/components/shared/paper-preview";

interface PoPrintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  po: PurchaseOrderItem | null;
  /** Nomor PR sumber; bila tidak diketahui, baris Ref dikosongkan. */
  prNo?: string;
  products: ProductItem[];
  suppliers: SupplierItem[];
}

/**
 * Converts a numeric amount to Indonesian Terbilang format.
 * E.g. 561600000 -> "Lima Ratus Enam Puluh Satu Juta Enam Ratus Ribu Rupiah"
 */
function angkaKeTerbilang(nilai: number): string {
  const bilangan = [
    "",
    "Satu",
    "Dua",
    "Tiga",
    "Empat",
    "Lima",
    "Enam",
    "Tujuh",
    "Delapan",
    "Sembilan",
    "Sepuluh",
    "Sebelas",
  ];

  function sebut(x: number): string {
    x = Math.floor(Math.abs(x));
    if (x < 12) {
      return bilangan[x];
    } else if (x < 20) {
      return sebut(x - 10) + " Belas";
    } else if (x < 100) {
      return sebut(Math.floor(x / 10)) + " Puluh " + sebut(x % 10);
    } else if (x < 200) {
      return "Seratus " + sebut(x - 100);
    } else if (x < 1000) {
      return sebut(Math.floor(x / 100)) + " Ratus " + sebut(x % 100);
    } else if (x < 2000) {
      return "Seribu " + sebut(x - 1000);
    } else if (x < 1000000) {
      return sebut(Math.floor(x / 1000)) + " Ribu " + sebut(x % 1000);
    } else if (x < 1000000000) {
      return sebut(Math.floor(x / 1000000)) + " Juta " + sebut(x % 1000000);
    } else if (x < 1000000000000) {
      return sebut(Math.floor(x / 1000000000)) + " Miliar " + sebut(x % 1000000000);
    } else if (x < 1000000000000000) {
      return sebut(Math.floor(x / 1000000000000)) + " Triliun " + sebut(x % 1000000000000);
    }
    return "";
  }

  if (!nilai || nilai === 0) return "Nol Rupiah";
  const hasil = sebut(nilai).replace(/\s+/g, " ").trim();
  return hasil ? `${hasil} Rupiah` : "Nol Rupiah";
}

function formatTanggalIndonesia(dateStr?: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
  return `${d.getDate()} ${bulan[d.getMonth()]} ${d.getFullYear()}`;
}

export function PoPrintDialog({ open, onOpenChange, po, prNo, products, suppliers }: PoPrintDialogProps) {
  const { company, logoUrl } = useCompanyPrintAssets();
  const [showSignature, setShowSignature] = React.useState(true);
  const { signers } = useDocumentSignatures({
    enabled: open && !!po,
    approvalDocumentType: "purchase_order",
    documentId: po?.id,
    fallbackSigner:
      po?.approvedById || po?.approvedByName
        ? { userId: po.approvedById, name: po.approvedByName }
        : null,
  });
  const printDocRef = React.useRef<HTMLDivElement>(null);
  if (!po) return null;

  const currencyCode = po.currency || "IDR";
  const currencyLabel = getCurrencyWord(currencyCode);
  const supplier = suppliers.find((s) => s.id === po.supplierId || s.name === po.supplierName);

  const handlePrint = () => {
    void printElementViaIframe(printDocRef.current, {
      title: `Purchase Order ${po.orderNo}`,
      padding: "12mm 18mm",
    });
  };

  const documentContent = (
    <div>
      {/* Header: Logo Left, Company Info Right */}
      <CompanyLetterhead company={company} logoUrl={logoUrl} variant="pi" />

      {/* Vendor / Supplier Box & Metadata */}
      <div className="flex items-start justify-between mt-6">
        <div className="w-[320px]">
          <span className="text-[11px] font-medium text-black block mb-1">
            Messrs :
          </span>
          <div className="border border-black p-2.5 min-h-[64px] flex flex-col justify-between">
            <span className="font-bold text-xs text-black">
              {supplier?.name || po.supplierName}
            </span>
            {supplier?.contactPerson && (
              <span className="text-[11px] font-bold text-black mt-2">
                UP : {supplier.contactPerson}
              </span>
            )}
          </div>
        </div>

        <div className="text-left text-xs space-y-1.5 pt-3">
          <p className="flex items-center gap-2">
            <span className="font-semibold text-black">Ref # :</span>
            <span className="text-black font-mono">
              {po.salesOrderNo ? `SO: ${po.salesOrderNo}` : (prNo ? `PR: ${prNo}` : "")}
            </span>
          </p>
          {po.supplierRefNo && (
            <p className="flex items-start gap-2">
              <span className="font-semibold text-black whitespace-nowrap">Supplier Ref # :</span>
              <span className="text-black font-mono max-w-[200px] break-all">{po.supplierRefNo}</span>
            </p>
          )}
          <p className="flex items-center gap-2">
            <span className="font-semibold text-black">Date :</span>
            <span className="text-black">
              {company?.city ? `${company.city}, ` : ""}
              {formatTanggalIndonesia(po.orderDate || po.createdAt)}
            </span>
          </p>
        </div>
      </div>

      {/* Document Title */}
      <div className="text-center my-6">
        <h1 className="text-xl font-bold uppercase tracking-wider underline underline-offset-4 text-black">
          PURCHASE ORDER
        </h1>
        <h2 className="text-base font-bold text-black mt-1">
          {po.orderNo}
        </h2>
      </div>

      {/* Items Table */}
      <div className="mt-4">
        <table className="w-full border-collapse border border-black text-xs text-black">
          <thead>
            <tr className="border-b border-black">
              <th className="border border-black p-2 text-left font-bold w-[48%]">
                Description of Content
              </th>
              <th className="border border-black p-2 text-center font-bold w-[12%]">
                Qty
              </th>
              <th className="border border-black p-2 text-right font-bold w-[20%]">
                Unit Price
                <span className="block text-[10px] font-normal text-black">{currencyLabel}</span>
              </th>
              <th className="border border-black p-2 text-right font-bold w-[20%]">
                Total Amount
                <span className="block text-[10px] font-normal text-black">{currencyLabel}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {po.lines && po.lines.length > 0 ? (
              po.lines.map((l, idx) => {
                const product = products.find((p) => p.id === l.productId);
                const subtotal = l.subtotal || l.quantity * l.unitPrice;
                return (
                  <tr key={idx} className="border-b border-black">
                    <td className="border border-black p-2 text-left">
                      {product?.name || l.productId}
                    </td>
                    <td className="border border-black p-2 text-center font-mono">
                      {l.quantity > 0 ? `${l.quantity.toLocaleString("en-US")} ${lineUnitName(l, product)}` : "-"}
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
                <td colSpan={4} className="border border-black p-4 text-center text-muted-foreground">
                  Tidak ada rincian item.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            {purchaseOrderVatInTotal(po) > 0 && (
              <tr className="border-t-2 border-black">
                <td colSpan={3} className="border border-black p-2 text-left">
                  PPN
                </td>
                <td className="border border-black p-2 text-right font-mono">
                  {purchaseOrderVatInTotal(po).toLocaleString("en-US")}
                </td>
              </tr>
            )}
            <tr className="border-t-2 border-black font-bold">
              <td colSpan={3} className="border border-black p-2 text-left font-bold">
                Total : amount in {currencyLabel}
              </td>
              <td className="border border-black p-2 text-right font-mono font-bold">
                {po.totalAmount.toLocaleString("en-US")}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Terbilang */}
      <div className="mt-3 text-xs text-black">
        <span className="font-semibold">Terbilang : </span>
        <span className="italic">{terbilangCurrency(po.totalAmount, po.currency)}</span>
      </div>

      {/* Termin bertahap */}
      {po.paymentSchedule && po.paymentSchedule.length > 0 && (
        <div className="mt-3 text-xs text-black">
          <p className="font-bold">Term of Payment :</p>
          <ul>
            {po.paymentSchedule.map((step, i) => (
              <li key={i}>
                {step.label} {step.percent}% : {Math.round((po.totalAmount * step.percent) / 100).toLocaleString("en-US")}
                {step.dueDate ? ` (jatuh tempo ${formatTanggalIndonesia(step.dueDate)})` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Notes / NB */}
      {(po.qualityNotes || po.freightScheme || po.notes) && (
        <div className="mt-6 text-xs text-black space-y-1">
          <p className="font-bold underline">NB :</p>
          <ol className="list-decimal list-inside space-y-0.5 text-black">
            {po.qualityNotes && <li>{po.qualityNotes}</li>}
            {po.freightScheme && (
              <li>
                {po.freightScheme.toLowerCase() === "loco"
                  ? "Pengambilan Mandiri (Loco)"
                  : company?.city
                  ? `Franco Gudang ${company.city}`
                  : "Franco Gudang Perusahaan"}
              </li>
            )}
            {po.notes && <li>{po.notes}</li>}
          </ol>
        </div>
      )}

      {/* Closing & Signature */}
      <div className="mt-8 text-xs text-black">
        <p>Terima kasih.</p>
        <p className="mt-4">Hormat kami,</p>
        {company?.name && <p className="font-semibold">{company.name}</p>}

        {signers.length > 1 ? (
          <div className="flex flex-wrap gap-8 mt-2">
            {signers.map((signer, idx) => (
              <div key={`${signer.userId || signer.name}-${idx}`} className="w-48">
                {signer.title && (
                  <p className="text-[10px] text-slate-600 mb-1">{signer.title}</p>
                )}
                <div className="h-16 flex items-center pl-2 my-1 select-none">
                  {showSignature && signer.signatureUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={signer.signatureUrl}
                      alt={`Signature ${signer.name}`}
                      className="h-14 w-auto object-contain"
                    />
                  ) : null}
                </div>
                <div className="w-48 border-b border-black"></div>
                <p className="font-bold text-xs text-black mt-1">
                  {signer.name || po.ownerApprovedBy || company?.signerName || ""}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div>
            <div className="h-16 flex items-center pl-2 my-1 select-none">
              {showSignature && signers[0]?.signatureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={signers[0].signatureUrl}
                  alt="Signature"
                  className="h-14 w-auto object-contain"
                />
              ) : null}
            </div>
            <div className="w-48 border-b border-black"></div>
            <p className="font-bold text-xs text-black mt-1">
              {signers[0]?.name || po.ownerApprovedBy || company?.signerName || ""}
            </p>
            {signers[0]?.title && (
              <p className="text-[10px] text-slate-600">{signers[0].title}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <GlobalModal
      open={open}
      onOpenChange={onOpenChange}
      size="4xl"
      hideHeader
      title={`Preview Cetak Purchase Order ${po.orderNo}`}
      description="Pratinjau cetak dokumen Purchase Order"
      contentClassName="p-0 border-none bg-slate-100"
    >

        {/* Top Control Bar (Hidden on print) */}
        <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/95 pl-4 pr-14 sm:px-6 py-3 backdrop-blur print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-foreground text-sm flex items-center gap-2">
              <Printer className="h-4 w-4 text-brand-primary" />
              Preview Cetak Dokumen: <span className="font-mono text-brand-primary">{po.orderNo}</span>
            </h3>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              Approved
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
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
              variant="gradient"
              size="sm"
              onClick={handlePrint}
              className="gap-1.5 text-xs font-semibold shadow-sm"
            >
              <Printer className="h-3.5 w-3.5" /> Cetak Dokumen (Print / PDF)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="hidden sm:inline-flex text-xs"
            >
              <X className="h-3.5 w-3.5 mr-1" /> Tutup
            </Button>
          </div>
        </div>

        {/* Paper Container - Matches exact A4 standard layout of existing PO */}
        <div className="p-3 sm:p-8 bg-slate-200/70 print:p-0 print:bg-white">
          <PaperPreview>
            <div
              ref={printDocRef}
              id="po-print-document"
              className="w-full max-w-[210mm] min-h-[297mm] bg-white text-black p-12 shadow-xl border border-slate-300 print:shadow-none print:border-none print:p-0 print:m-0 flex flex-col justify-between"
              style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
            >
              {documentContent}
            </div>
          </PaperPreview>
        </div>
    </GlobalModal>
    <PrintPortal open={open} padding="12mm 18mm">
      {documentContent}
    </PrintPortal>
    </>
  );
}

