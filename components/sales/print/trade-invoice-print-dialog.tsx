"use client";

import * as React from "react";
import Link from "next/link";
import { Printer, X, ExternalLink, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalModal } from "@/components/shared/global-modal";
import { PrintPortal } from "@/components/shared/print-portal";
import { printElementViaIframe } from "@/lib/utils/print-document";
import { TradeInvoice } from "@/lib/api/sales";
import { customersApi, CustomerItem } from "@/lib/api/customers";
import { useCompanyPrintAssets } from "@/hooks/use-company-print-assets";
import { useDocumentSignatures } from "@/hooks/use-document-signatures";
import { useAppStore } from "@/stores/app-store";
import { ProformaInvoicePrintView } from "./proforma-invoice-print-view";
import { CommercialInvoicePrintView } from "./commercial-invoice-print-view";
import { PaperPreview } from "@/components/shared/paper-preview";

interface TradeInvoicePrintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: TradeInvoice | null;
}

export function TradeInvoicePrintDialog({
  open,
  onOpenChange,
  invoice,
}: TradeInvoicePrintDialogProps) {
  const { company, logoUrl, bankAccounts, resolveBankAccount } =
    useCompanyPrintAssets();
  const currentUser = useAppStore((s) => s.currentUser);
  const [customer, setCustomer] = React.useState<CustomerItem | null>(null);
  const [showOptions, setShowOptions] = React.useState(false);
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
    enabled: open && !!invoice,
    fallbackSigner,
  });

  React.useEffect(() => {
    if (!open || !invoice) return;
    setSelectedBankId(invoice.bankAccountId || "");

    let mounted = true;
    async function loadCustomer() {
      if (!invoice) return;
      try {
        if (invoice.customerId) {
          const r = await customersApi.getById(invoice.customerId);
          if (mounted) setCustomer(r.data || null);
          return;
        }
        if (invoice.customerName) {
          const r = await customersApi.list({ search: invoice.customerName, perPage: 10 });
          const exact = (r.data || []).find(
            (c) => c.name.trim().toLowerCase() === invoice.customerName.trim().toLowerCase()
          );
          if (mounted) setCustomer(exact || null);
        }
      } catch {
        if (mounted) setCustomer(null);
      }
    }
    void loadCustomer();
    return () => {
      mounted = false;
    };
  }, [open, invoice]);

  if (!invoice) return null;

  const resolvedBank = resolveBankAccount(
    selectedBankId || invoice.bankAccountId,
    invoice.currency
  );
  const docLabel = invoice.kind === "CI" ? "Commercial Invoice" : invoice.kind === "SC" ? "Sales Contract" : "Proforma Invoice";

  const documentContent =
    invoice.kind === "CI" ? (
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
    );

  return (
    <>
      <GlobalModal
      open={open}
      onOpenChange={onOpenChange}
      size="4xl"
      hideHeader
      title={`Preview Cetak ${docLabel} ${invoice.number}`}
      description={`Pratinjau cetak dokumen ${docLabel}`}
      contentClassName="p-0 border-none bg-slate-100"
    >
      {/* Top Control Bar */}
      <div className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 pl-4 pr-14 sm:px-6 py-3 backdrop-blur print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-foreground text-sm flex items-center gap-2">
              <Printer className="h-4 w-4 text-brand-primary" />
              Preview {docLabel}:{" "}
              <span className="font-mono text-brand-primary">{invoice.number}</span>
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 select-none mr-1">
              <input
                type="checkbox"
                checked={showSignature}
                onChange={(e) => setShowSignature(e.target.checked)}
                className="rounded border-slate-300"
              />
              Tampilkan Tanda Tangan
            </label>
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
              href={`/sales/trade-invoices/${invoice.id}/print`}
              target="_blank"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-white px-3 text-xs font-medium text-foreground hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Tab Penuh
            </Link>
            <Button
              type="button"
              variant="gradient"
              size="sm"
              onClick={() =>
                void printElementViaIframe(printDocRef.current, {
                  title: `${docLabel} ${invoice.number}`,
                  padding: "10mm 14mm",
                })
              }
              className="gap-1.5 text-xs font-semibold shadow-sm"
            >
              <Printer className="h-3.5 w-3.5" /> Cetak / PDF
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="hidden sm:inline-flex text-xs"
            >
              <X className="h-3.5 w-3.5 mr-1" /> Tutup
            </Button>
          </div>
        </div>

        {showOptions && (
          <div className="mt-3 pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1 text-slate-700">
                Rekening Bank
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

            {invoice.kind === "CI" && (
              <div>
                <label className="block font-semibold mb-1 text-slate-700">
                  Label Dokumen
                </label>
                <select
                  value={copyLabel}
                  onChange={(e) =>
                    setCopyLabel(e.target.value as "ORIGINAL" | "COPY" | "")
                  }
                  className="w-full h-8 rounded border border-border bg-white px-2 text-xs"
                >
                  <option value="ORIGINAL">ORIGINAL</option>
                  <option value="COPY">COPY</option>
                  <option value="">Tanpa Label</option>
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Paper Preview */}
      <div className="p-3 sm:p-8 bg-slate-200/70 print:p-0 print:bg-white">
        <PaperPreview>
          <div
            ref={printDocRef}
            id="trade-invoice-print-document"
            className="w-full max-w-[210mm] min-h-[297mm] bg-white text-black p-10 shadow-xl border border-slate-300 print:shadow-none print:border-none print:p-0 print:m-0"
            style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
          >
            {documentContent}
          </div>
        </PaperPreview>
      </div>
    </GlobalModal>
    <PrintPortal open={open} padding="10mm 14mm">
      {documentContent}
    </PrintPortal>
    </>
  );
}
