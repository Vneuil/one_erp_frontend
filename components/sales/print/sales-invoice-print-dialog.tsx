"use client";

import * as React from "react";
import Link from "next/link";
import { Printer, X, ExternalLink, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalModal } from "@/components/shared/global-modal";
import { InvoiceItem, SalesOrderItem, salesApi } from "@/lib/api/sales";
import { ProductItem, productsApi } from "@/lib/api/products";
import { CustomerItem, customersApi } from "@/lib/api/customers";
import { useCompanyPrintAssets } from "@/hooks/use-company-print-assets";
import { SalesInvoicePrintView } from "./sales-invoice-print-view";

interface SalesInvoicePrintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: InvoiceItem | null;
}

export function SalesInvoicePrintDialog({
  open,
  onOpenChange,
  invoice,
}: SalesInvoicePrintDialogProps) {
  const { company, logoUrl, signatureUrl, bankAccounts, resolveBankAccount } =
    useCompanyPrintAssets();
  const [customer, setCustomer] = React.useState<CustomerItem | null>(null);
  const [salesOrder, setSalesOrder] = React.useState<SalesOrderItem | null>(null);
  const [products, setProducts] = React.useState<ProductItem[]>([]);
  const [loadingDetail, setLoadingDetail] = React.useState(false);

  const [showOptions, setShowOptions] = React.useState(false);
  const [selectedBankId, setSelectedBankId] = React.useState<string>("");
  const [showSignature, setShowSignature] = React.useState(true);

  React.useEffect(() => {
    if (!open || !invoice) return;
    setSelectedBankId(invoice.bankAccountId || "");
    let mounted = true;
    setLoadingDetail(true);

    async function loadDetails() {
      if (!invoice) return;
      try {
        const [custRes, soRes, prodRes] = await Promise.allSettled([
          invoice.customerId
            ? customersApi.getById(invoice.customerId)
            : customersApi.list({ search: invoice.customerName, perPage: 10 }),
          invoice.salesOrderId
            ? salesApi.getOrder(invoice.salesOrderId)
            : Promise.resolve(null),
          productsApi.list({ perPage: 1000 }),
        ]);

        if (!mounted) return;

        if (custRes.status === "fulfilled" && custRes.value) {
          if (Array.isArray(custRes.value.data)) {
            const exact = custRes.value.data.find(
              (c) =>
                c.name.trim().toLowerCase() ===
                invoice.customerName.trim().toLowerCase()
            );
            setCustomer(exact || null);
          } else {
            setCustomer(custRes.value.data || null);
          }
        } else {
          setCustomer(null);
        }

        if (soRes.status === "fulfilled" && soRes.value && "data" in soRes.value) {
          setSalesOrder(soRes.value.data || null);
        } else {
          setSalesOrder(null);
        }

        if (prodRes.status === "fulfilled") {
          setProducts(prodRes.value.data || []);
        }
      } finally {
        if (mounted) setLoadingDetail(false);
      }
    }

    void loadDetails();
    return () => {
      mounted = false;
    };
  }, [open, invoice]);

  if (!invoice) return null;

  const resolvedBank = resolveBankAccount(
    selectedBankId || invoice.bankAccountId,
    invoice.currency
  );

  return (
    <GlobalModal
      open={open}
      onOpenChange={onOpenChange}
      size="4xl"
      hideHeader
      title={`Preview Cetak Invoice ${invoice.invoiceNumber}`}
      description="Pratinjau cetak dokumen Sales Invoice"
      contentClassName="p-0 border-none bg-slate-100"
    >
      <div className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-6 py-3 backdrop-blur print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-foreground text-sm flex items-center gap-2">
              <Printer className="h-4 w-4 text-brand-primary" />
              Preview Invoice:{" "}
              <span className="font-mono text-brand-primary">{invoice.invoiceNumber}</span>
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowOptions((v) => !v)}
              className="gap-1.5 text-xs"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> Opsi Cetak
            </Button>
            <Link
              href={`/sales/invoices/${invoice.id}/print`}
              target="_blank"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-white px-3 text-xs font-medium text-foreground hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Tab Penuh
            </Link>
            <Button
              type="button"
              variant="gradient"
              size="sm"
              disabled={loadingDetail}
              onClick={() => window.print()}
              className="gap-1.5 text-xs font-semibold shadow-sm"
            >
              <Printer className="h-3.5 w-3.5" /> Cetak / PDF
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs"
            >
              <X className="h-3.5 w-3.5 mr-1" /> Tutup
            </Button>
          </div>
        </div>

        {showOptions && (
          <div className="mt-3 pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1 text-slate-700">
                Rekening Bank Pembayaran
              </label>
              <select
                value={selectedBankId || resolvedBank?.id || ""}
                onChange={(e) => setSelectedBankId(e.target.value)}
                className="w-full h-8 rounded border border-border bg-white px-2 text-xs"
              >
                <option value="">Otomatis (Default / Mata Uang)</option>
                {bankAccounts
                  .filter((a) => a.type === "bank")
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.bankName} — {a.accountNumber} ({a.currency})
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={showSignature}
                  onChange={(e) => setShowSignature(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Tampilkan Tanda Tangan Digital
              </label>
            </div>
          </div>
        )}
      </div>

      <div className="p-4 sm:p-8 flex justify-center bg-slate-200/70 print:p-0 print:bg-white">
        <div
          id="sales-invoice-print-document"
          className="w-full max-w-[210mm] min-h-[297mm] bg-white text-black p-8 sm:p-10 shadow-xl border border-slate-300 print:shadow-none print:border-none print:p-0 print:m-0"
          style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        >
          {loadingDetail ? (
            <div className="py-20 text-center text-xs text-slate-500">
              Memuat detail invoice &amp; produk...
            </div>
          ) : (
            <SalesInvoicePrintView
              invoice={invoice}
              company={company}
              logoUrl={logoUrl}
              signatureUrl={signatureUrl}
              customer={customer}
              salesOrder={salesOrder}
              products={products}
              bankAccount={resolvedBank}
              showSignature={showSignature}
            />
          )}
        </div>
      </div>

      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #sales-invoice-print-document,
          #sales-invoice-print-document * {
            visibility: visible !important;
          }
          #sales-invoice-print-document {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            min-height: auto !important;
            height: auto !important;
            margin: 0 !important;
            padding: 10mm 14mm !important;
            background: white !important;
            color: black !important;
            box-shadow: none !important;
            border: none !important;
          }
          @page {
            size: A4 portrait;
            margin: 0;
          }
        }
      `}</style>
    </GlobalModal>
  );
}
