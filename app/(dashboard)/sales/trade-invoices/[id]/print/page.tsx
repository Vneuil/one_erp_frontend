"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tradeInvoicesApi, TradeInvoice } from "@/lib/api/sales";
import { customersApi, CustomerItem } from "@/lib/api/customers";
import { useCompanyPrintAssets } from "@/hooks/use-company-print-assets";
import { useDocumentSignatures } from "@/hooks/use-document-signatures";
import { useAppStore } from "@/stores/app-store";
import { ProformaInvoicePrintView } from "@/components/sales/print/proforma-invoice-print-view";
import { CommercialInvoicePrintView } from "@/components/sales/print/commercial-invoice-print-view";
import { printElementViaIframe } from "@/lib/utils/print-document";

export default function TradeInvoicePrintPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;

  const {
    company,
    logoUrl,
    bankAccounts,
    resolveBankAccount,
    loading: assetsLoading,
  } = useCompanyPrintAssets();
  const currentUser = useAppStore((s) => s.currentUser);

  const [invoice, setInvoice] = React.useState<TradeInvoice | null>(null);
  const [customer, setCustomer] = React.useState<CustomerItem | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedBankId, setSelectedBankId] = React.useState<string>("");
  const [copyLabel, setCopyLabel] = React.useState<"ORIGINAL" | "COPY" | "">("ORIGINAL");
  const [showSignature, setShowSignature] = React.useState(true);
  const printDocRef = React.useRef<HTMLDivElement>(null);

  const fallbackSigner = React.useMemo(() => {
    if (!invoice) return null;
    if (invoice.issuedById || invoice.issuedByName) {
      return { userId: invoice.issuedById ?? null, name: invoice.issuedByName || invoice.issuedBy || "" };
    }
    if (invoice.createdById || invoice.createdByName) {
      return { userId: invoice.createdById ?? null, name: invoice.createdByName || "" };
    }
    if (currentUser?.id) {
      return { userId: currentUser.id, name: currentUser.name };
    }
    return null;
  }, [invoice, currentUser?.id, currentUser?.name]);

  const { primarySigner } = useDocumentSignatures({
    enabled: !!invoice,
    fallbackSigner,
  });

  React.useEffect(() => {
    if (!id) return;
    let mounted = true;
    async function loadDoc() {
      setLoading(true);
      try {
        const res = await tradeInvoicesApi.get(id);
        if (!mounted) return;
        const doc = res.data;
        setInvoice(doc);
        setSelectedBankId(doc.bankAccountId || "");

        if (doc.customerId) {
          const cRes = await customersApi.getById(doc.customerId).catch(() => null);
          if (mounted && cRes?.data) setCustomer(cRes.data);
        } else if (doc.customerName) {
          const cRes = await customersApi
            .list({ search: doc.customerName, perPage: 10 })
            .catch(() => null);
          const exact = (cRes?.data || []).find(
            (c) => c.name.trim().toLowerCase() === doc.customerName.trim().toLowerCase()
          );
          if (mounted && exact) setCustomer(exact);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Gagal memuat dokumen");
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

  if (loading || assetsLoading) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        Memuat dokumen untuk dicetak...
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm text-red-600">{error || "Dokumen tidak ditemukan"}</p>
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
          <span className="text-sm font-semibold font-mono">{invoice.number}</span>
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

          {invoice.kind === "CI" && (
            <select
              value={copyLabel}
              onChange={(e) =>
                setCopyLabel(e.target.value as "ORIGINAL" | "COPY" | "")
              }
              className="h-8 rounded border border-border bg-white px-2 text-xs"
            >
              <option value="ORIGINAL">ORIGINAL</option>
              <option value="COPY">COPY</option>
              <option value="">Tanpa Label</option>
            </select>
          )}

          <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 select-none">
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
            onClick={() =>
              void printElementViaIframe(printDocRef.current, {
                title: invoice.number,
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
          {invoice.kind === "CI" ? (
            <CommercialInvoicePrintView
              invoice={invoice}
              company={company}
              logoUrl={logoUrl}
              signer={primarySigner}
              customer={customer}
              bankAccount={resolvedBank}
              copyLabel={copyLabel}
              showSignature={showSignature}
            />
          ) : (
            <ProformaInvoicePrintView
              invoice={invoice}
              company={company}
              logoUrl={logoUrl}
              signer={primarySigner}
              customer={customer}
              bankAccount={resolvedBank}
              showSignature={showSignature}
            />
          )}
        </div>
      </div>

      <style>{`@media print { @page { size: A4 portrait; margin: 0; } }`}</style>
    </div>
  );
}
