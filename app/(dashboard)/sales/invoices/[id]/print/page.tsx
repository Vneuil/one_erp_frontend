"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Printer, PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InvoiceItem, SalesOrderItem, salesApi } from "@/lib/api/sales";
import { CustomerItem, customersApi } from "@/lib/api/customers";
import { ProductItem, productsApi } from "@/lib/api/products";
import { useCompanyPrintAssets } from "@/hooks/use-company-print-assets";
import { useDocumentSignatures } from "@/hooks/use-document-signatures";
import { SalesInvoicePrintView } from "@/components/sales/print/sales-invoice-print-view";
import { printElementViaIframe } from "@/lib/utils/print-document";

export default function SalesInvoicePrintPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;

  const {
    company,
    logoUrl,
    companySigner,
    bankAccounts,
    resolveBankAccount,
    loading: assetsLoading,
  } = useCompanyPrintAssets();

  const [invoice, setInvoice] = React.useState<InvoiceItem | null>(null);
  const [customer, setCustomer] = React.useState<CustomerItem | null>(null);
  const [salesOrder, setSalesOrder] = React.useState<SalesOrderItem | null>(null);
  const [deliveryCourier, setDeliveryCourier] = React.useState<string>("");
  const [products, setProducts] = React.useState<ProductItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedBankId, setSelectedBankId] = React.useState<string>("");
  const [showSignature, setShowSignature] = React.useState(true);
  const [showMeteraiBox, setShowMeteraiBox] = React.useState<boolean | undefined>(undefined);
  const printDocRef = React.useRef<HTMLDivElement>(null);

  const { signers } = useDocumentSignatures({
    enabled: !!invoice,
    approvalDocumentType: "sales_invoice",
    documentId: invoice?.id,
    fallbackSigner:
      invoice?.approvedById || invoice?.approvedByName
        ? { userId: invoice.approvedById, name: invoice.approvedByName }
        : null,
  });

  React.useEffect(() => {
    if (!id) return;
    let mounted = true;
    async function loadDoc() {
      setLoading(true);
      try {
        const res = await salesApi.getInvoice(id);
        if (!mounted) return;
        const inv = res.data;
        setInvoice(inv);
        setSelectedBankId(inv.bankAccountId || "");

        const [custRes, soRes, prodRes] = await Promise.allSettled([
          inv.customerId
            ? customersApi.getById(inv.customerId)
            : customersApi.list({ search: inv.customerName, perPage: 10 }),
          inv.salesOrderId ? salesApi.getOrder(inv.salesOrderId) : Promise.resolve(null),
          productsApi.list({ perPage: 1000 }),
        ]);

        if (!mounted) return;

        if (custRes.status === "fulfilled" && custRes.value) {
          if (Array.isArray(custRes.value.data)) {
            const exact = custRes.value.data.find(
              (c) => c.name.trim().toLowerCase() === inv.customerName.trim().toLowerCase()
            );
            setCustomer(exact || null);
          } else {
            setCustomer(custRes.value.data || null);
          }
        }
        let loadedSo: SalesOrderItem | null = null;
        if (soRes.status === "fulfilled" && soRes.value && "data" in soRes.value) {
          loadedSo = soRes.value.data || null;
          setSalesOrder(loadedSo);
        }
        if (
          !inv.shippingCourier &&
          !loadedSo?.shippingCourier &&
          inv.salesOrderId
        ) {
          try {
            const delRes = await salesApi.listDeliveries({ perPage: 100 });
            if (mounted) {
              const matched = (delRes.data || []).find(
                (d) => d.salesOrderId === inv.salesOrderId && d.carrier
              );
              setDeliveryCourier(matched?.carrier?.trim() || "");
            }
          } catch {
            if (mounted) setDeliveryCourier("");
          }
        } else {
          setDeliveryCourier("");
        }
        if (prodRes.status === "fulfilled") {
          setProducts(prodRes.value.data || []);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Gagal memuat invoice");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void loadDoc();
    return () => {
      mounted = false;
    };
  }, [id]);

  const resolvedBank = resolveBankAccount(
    selectedBankId || invoice?.bankAccountId,
    invoice?.currency
  );

  const resolvedCourier = (
    invoice?.shippingCourier ||
    salesOrder?.shippingCourier ||
    deliveryCourier ||
    ""
  ).trim();

  if (loading || assetsLoading) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        Memuat invoice untuk dicetak...
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm text-red-600">{error || "Invoice tidak ditemukan"}</p>
        <Button variant="outline" onClick={() => router.back()}>
          Kembali
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 print:min-h-0 print:bg-white">
      <div className="sticky top-0 z-20 bg-white border-b border-border px-6 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => router.back()} className="gap-1.5">
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali
          </Button>
          <span className="text-sm font-semibold font-mono">{invoice.invoiceNumber}</span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <select
            value={selectedBankId || resolvedBank?.id || ""}
            onChange={(e) => setSelectedBankId(e.target.value)}
            className="h-8 rounded border border-border bg-white px-2 text-xs"
          >
            <option value="">Bank Otomatis</option>
            {bankAccounts
              .filter((a) => a.type === "bank")
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.bankName} — {a.accountNumber} ({a.currency})
                </option>
              ))}
          </select>

          <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 select-none">
            <input
              type="checkbox"
              checked={showSignature}
              onChange={(e) => setShowSignature(e.target.checked)}
              className="rounded border-slate-300"
            />
            Tanda Tangan
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 select-none">
            <input
              type="checkbox"
              checked={showMeteraiBox ?? (invoice.saleType !== "export" && (invoice.currency || "IDR").toUpperCase() === "IDR" && (invoice.totalAmount || 0) >= 5_000_000)}
              onChange={(e) => setShowMeteraiBox(e.target.checked)}
              className="rounded border-slate-300"
            />
            Kotak Meterai
          </label>

          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href={`/sales/invoices/${invoice.id}/print-package`}>
              <PackageCheck className="h-3.5 w-3.5" /> Print 1 Paket
            </Link>
          </Button>

          <Button
            variant="gradient"
            size="sm"
            onClick={() =>
              void printElementViaIframe(printDocRef.current, {
                title: invoice.invoiceNumber,
                padding: "10mm 14mm",
              })
            }
            className="gap-1.5"
          >
            <Printer className="h-3.5 w-3.5" /> Cetak / PDF
          </Button>
        </div>
      </div>

      <div className="p-4 sm:p-8 flex justify-center print:p-0">
        <div
          ref={printDocRef}
          className="erp-print-sheet w-full max-w-[210mm] min-h-[297mm] bg-white p-8 sm:p-10 shadow-lg border border-slate-300 print:shadow-none print:border-none print:min-h-0 print:max-w-none print:w-full print:p-[10mm_14mm]"
          style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        >
          <SalesInvoicePrintView
            invoice={invoice}
            company={company}
            logoUrl={logoUrl}
            signers={signers}
            companySigner={companySigner}
            customer={customer}
            salesOrder={salesOrder}
            products={products}
            bankAccount={resolvedBank}
            shippingCourier={resolvedCourier}
            showSignature={showSignature}
            showMeteraiBox={showMeteraiBox}
          />
        </div>
      </div>

      <style>{`@media print { @page { size: A4 portrait; margin: 0; } }`}</style>
    </div>
  );
}
