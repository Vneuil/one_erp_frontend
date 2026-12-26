"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Printer, PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InvoiceItem, SalesOrderItem, DeliveryItem, InvoicePaymentItem, salesApi } from "@/lib/api/sales";
import { taxApi, TaxInvoice } from "@/lib/api/tax";
import { CustomerItem, customersApi } from "@/lib/api/customers";
import { ProductItem, productsApi } from "@/lib/api/products";
import { useCompanyPrintAssets } from "@/hooks/use-company-print-assets";
import { SalesInvoicePrintView } from "@/components/sales/print/sales-invoice-print-view";
import { TaxInvoicePrintView } from "@/components/sales/print/tax-invoice-print-view";
import { DeliveryOrderPrintView } from "@/components/sales/print/delivery-order-print-view";
import { ReceiptPrintView } from "@/components/sales/print/receipt-print-view";
import { printElementViaIframe } from "@/lib/utils/print-document";

export default function SalesInvoicePrintPackagePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;

  const { company, logoUrl, companySigner, resolveBankAccount, loading: assetsLoading } = useCompanyPrintAssets();

  const [invoice, setInvoice] = React.useState<InvoiceItem | null>(null);
  const [salesOrder, setSalesOrder] = React.useState<SalesOrderItem | null>(null);
  const [deliveries, setDeliveries] = React.useState<DeliveryItem[]>([]);
  const [payments, setPayments] = React.useState<InvoicePaymentItem[]>([]);
  const [taxInvoices, setTaxInvoices] = React.useState<TaxInvoice[]>([]);
  const [customer, setCustomer] = React.useState<CustomerItem | null>(null);
  const [products, setProducts] = React.useState<ProductItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [includeInvoice, setIncludeInvoice] = React.useState(true);
  const [includeTax, setIncludeTax] = React.useState(true);
  const [includeDelivery, setIncludeDelivery] = React.useState(true);
  const [includeReceipt, setIncludeReceipt] = React.useState(false);
  const [showSignature, setShowSignature] = React.useState(true);
  const [showMeteraiBox, setShowMeteraiBox] = React.useState(true);
  const printDocRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!id) return;
    let mounted = true;
    async function loadPackage() {
      setLoading(true);
      try {
        const [pkgRes, taxRes, prodRes] = await Promise.allSettled([
          salesApi.getInvoicePrintPackage(id),
          taxApi.listInvoices({ sourceType: "sales_invoice", sourceId: id }),
          productsApi.list({ perPage: 1000 }),
        ]);
        if (!mounted) return;
        if (pkgRes.status !== "fulfilled" || !pkgRes.value.data?.invoice) {
          throw new Error("Gagal memuat data paket dokumen penjualan.");
        }
        const pkg = pkgRes.value.data;
        setInvoice(pkg.invoice);
        setSalesOrder(pkg.salesOrder || null);
        setDeliveries(pkg.deliveries || []);
        setPayments((pkg.payments || []).filter((p) => !p.voided));
        const isExport = pkg.invoice.saleType === "export" || (pkg.invoice.currency || "IDR").toUpperCase() !== "IDR";
        setShowMeteraiBox(!isExport && (pkg.invoice.totalAmount || 0) >= 5_000_000);
        setIncludeTax(!isExport);

        if (taxRes.status === "fulfilled") {
          setTaxInvoices((taxRes.value.data || []).filter((t) => t.status !== "cancelled" && t.status !== "replaced"));
        }
        if (prodRes.status === "fulfilled") {
          setProducts(prodRes.value.data || []);
        }
        if (pkg.invoice.customerId) {
          customersApi.getById(pkg.invoice.customerId).then((r) => mounted && setCustomer(r.data || null)).catch(() => undefined);
        }
      } catch (err) {
        if (mounted) setError(err instanceof Error ? err.message : "Gagal memuat paket dokumen");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void loadPackage();
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading || assetsLoading) {
    return <div className="p-8 text-center text-sm text-muted-foreground">Memuat paket dokumen cetak...</div>;
  }
  if (error || !invoice) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm text-rose-600">{error || "Invoice tidak ditemukan"}</p>
        <Button variant="outline" onClick={() => router.back()}>Kembali</Button>
      </div>
    );
  }

  const resolvedBank = resolveBankAccount(invoice.bankAccountId, invoice.currency);
  const sheetClass =
    "erp-print-sheet w-full max-w-[210mm] min-h-[297mm] bg-white p-8 sm:p-10 shadow-lg border border-slate-300 print:shadow-none print:border-none print:min-h-0 print:max-w-none print:w-full print:p-[10mm_14mm]";

  const pages: { key: string; node: React.ReactNode }[] = [];
  if (includeInvoice) {
    pages.push({
      key: "invoice",
      node: (
        <SalesInvoicePrintView
          invoice={invoice}
          company={company}
          logoUrl={logoUrl}
          companySigner={companySigner}
          customer={customer}
          salesOrder={salesOrder}
          products={products}
          bankAccount={resolvedBank}
          shippingCourier={invoice.shippingCourier || salesOrder?.shippingCourier}
          showSignature={showSignature}
          showMeteraiBox={showMeteraiBox}
        />
      ),
    });
  }
  if (includeTax && taxInvoices.length > 0) {
    for (const tx of taxInvoices) {
      pages.push({
        key: `tax-${tx.id}`,
        node: (
          <TaxInvoicePrintView
            taxInvoice={tx}
            company={company}
            logoUrl={logoUrl}
            companySigner={companySigner}
            showSignature={showSignature}
          />
        ),
      });
    }
  }
  if (includeDelivery && deliveries.length > 0) {
    for (const del of deliveries) {
      pages.push({
        key: `del-${del.id}`,
        node: (
          <DeliveryOrderPrintView
            delivery={del}
            company={company}
            logoUrl={logoUrl}
            products={products}
          />
        ),
      });
    }
  }
  if (includeReceipt && payments.length > 0) {
    for (const pay of payments) {
      pages.push({
        key: `pay-${pay.id}`,
        node: (
          <ReceiptPrintView
            invoice={invoice}
            payment={pay}
            company={company}
            logoUrl={logoUrl}
            companySigner={companySigner}
            showSignature={showSignature}
            showMeteraiBox={showMeteraiBox}
          />
        ),
      });
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 print:min-h-0 print:bg-white">
      <div className="sticky top-0 z-20 bg-white border-b border-border px-6 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => router.back()} className="gap-1.5">
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali
          </Button>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
            <PackageCheck className="h-4 w-4 text-brand-primary" /> Paket Cetak: <span className="font-mono">{invoice.invoiceNumber}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={includeInvoice} onChange={(e) => setIncludeInvoice(e.target.checked)} /> Invoice</label>
          <label className={`inline-flex items-center gap-1.5 ${taxInvoices.length === 0 ? "opacity-50" : "cursor-pointer"}`}>
            <input type="checkbox" checked={includeTax && taxInvoices.length > 0} disabled={taxInvoices.length === 0} onChange={(e) => setIncludeTax(e.target.checked)} />
            Faktur Pajak ({taxInvoices.length})
          </label>
          <label className={`inline-flex items-center gap-1.5 ${deliveries.length === 0 ? "opacity-50" : "cursor-pointer"}`}>
            <input type="checkbox" checked={includeDelivery && deliveries.length > 0} disabled={deliveries.length === 0} onChange={(e) => setIncludeDelivery(e.target.checked)} />
            Surat Jalan ({deliveries.length})
          </label>
          <label className={`inline-flex items-center gap-1.5 ${payments.length === 0 ? "opacity-50" : "cursor-pointer"}`}>
            <input type="checkbox" checked={includeReceipt && payments.length > 0} disabled={payments.length === 0} onChange={(e) => setIncludeReceipt(e.target.checked)} />
            Kuitansi ({payments.length})
          </label>
          <span className="h-4 w-px bg-border" />
          <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={showSignature} onChange={(e) => setShowSignature(e.target.checked)} /> TTD Ko Steven</label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={showMeteraiBox} onChange={(e) => setShowMeteraiBox(e.target.checked)} /> Kotak Meterai Fisik</label>
          <Button
            variant="gradient"
            size="sm"
            disabled={pages.length === 0}
            onClick={() => void printElementViaIframe(printDocRef.current, { title: `Paket-${invoice.invoiceNumber}`, padding: "10mm 14mm" })}
            className="gap-1.5"
          >
            <Printer className="h-3.5 w-3.5" /> Cetak 1 Paket ({pages.length} hal)
          </Button>
        </div>
      </div>

      <div ref={printDocRef} className="p-4 sm:p-8 flex flex-col items-center gap-6 print:p-0 print:gap-0">
        {pages.length === 0 ? (
          <div className="p-8 text-sm text-muted-foreground">Pilih minimal satu dokumen untuk dicetak.</div>
        ) : (
          pages.map((pg, idx) => (
            <div
              key={pg.key}
              className={sheetClass}
              style={{
                fontFamily: "Arial, Helvetica, sans-serif",
                pageBreakAfter: idx < pages.length - 1 ? "always" : "auto",
                breakAfter: idx < pages.length - 1 ? "page" : "auto",
              }}
            >
              {pg.node}
            </div>
          ))
        )}
      </div>

      <style>{`@media print { @page { size: A4 portrait; margin: 0; } }`}</style>
    </div>
  );
}
