"use client";

import * as React from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PaperPreview } from "@/components/shared/paper-preview";
import { GlobalModal } from "@/components/shared/global-modal";
import { PrintPortal } from "@/components/shared/print-portal";
import { printElementViaIframe } from "@/lib/utils/print-document";
import { DeliveryItem, SalesOrderItem, salesApi } from "@/lib/api/sales";
import { ProductItem } from "@/lib/api/products";
import { CustomerItem, customersApi } from "@/lib/api/customers";
import { useCompanyPrintAssets } from "@/hooks/use-company-print-assets";
import { useAppStore } from "@/stores/app-store";
import { SuratJalanPrintView, SuratJalanSigners } from "./surat-jalan-print-view";

const COPY_OPTIONS = [1, 2, 3, 4, 5];
// Each copy carries its own margin and starts on a new sheet; the outer print
// container has none, otherwise only the first copy would get it.
const COPY_PADDING = "10mm 14mm";

interface SuratJalanPrintDialogProps {
  delivery: DeliveryItem;
  productMap: Map<string, ProductItem>;
  onClose: () => void;
}

/** Mount with key={delivery.id} so names and copy count reset per document. */
export function SuratJalanPrintDialog({ delivery, productMap, onClose }: SuratJalanPrintDialogProps) {
  const { company, logoUrl, loading: assetsLoading } = useCompanyPrintAssets();
  const currentUserName = useAppStore((s) => s.currentUser.name);
  const [customer, setCustomer] = React.useState<CustomerItem | null>(null);
  const [salesOrder, setSalesOrder] = React.useState<SalesOrderItem | null>(null);
  const [loadingDetail, setLoadingDetail] = React.useState(true);
  const [copies, setCopies] = React.useState(3);
  const [signers, setSigners] = React.useState<SuratJalanSigners>({
    preparedBy: currentUserName || "",
    sentBy: delivery.driverName || "",
    receivedBy: "",
  });
  const printDocRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let mounted = true;
    async function loadDetails() {
      // Address and PO number are extras: a user without access to them can
      // still print the Surat Jalan.
      const order = delivery.salesOrderId
        ? await salesApi.getOrder(delivery.salesOrderId).then((r) => r.data, () => null)
        : null;
      const found = order?.customerId
        ? await customersApi.getById(order.customerId).then((r) => r.data, () => null)
        : await customersApi.list({ search: delivery.customerName, perPage: 10 }).then(
            (r) =>
              (r.data || []).find(
                (c) => c.name.trim().toLowerCase() === delivery.customerName.trim().toLowerCase()
              ) || null,
            () => null
          );
      if (!mounted) return;
      setSalesOrder(order);
      setCustomer(found);
      setLoadingDetail(false);
    }
    void loadDetails();
    return () => {
      mounted = false;
    };
  }, [delivery]);

  const loading = assetsLoading || loadingDetail;

  const documentContent = Array.from({ length: copies }, (_, i) => (
    <div
      key={i}
      data-testid="surat-jalan-copy"
      className="border-b-4 border-dashed border-slate-300 last:border-b-0 print:border-none"
      style={{ padding: COPY_PADDING, breakAfter: i < copies - 1 ? "page" : "auto" }}
    >
      <SuratJalanPrintView
        delivery={delivery}
        company={company}
        logoUrl={logoUrl}
        customer={customer}
        salesOrder={salesOrder}
        productMap={productMap}
        signers={signers}
        copyNumber={i + 1}
        copyTotal={copies}
      />
    </div>
  ));

  const signerField = (key: keyof SuratJalanSigners, label: string) => (
    <label className="block space-y-1 font-semibold text-slate-700">
      {label}
      <Input
        value={signers[key]}
        onChange={(e) => setSigners((s) => ({ ...s, [key]: e.target.value }))}
        placeholder="Kosongkan untuk ditulis tangan"
        className="h-8 text-xs"
      />
    </label>
  );

  return (
    <>
      <GlobalModal
        open
        onOpenChange={(open) => !open && onClose()}
        size="4xl"
        hideHeader
        title={`Preview Cetak Surat Jalan ${delivery.deliveryNumber}`}
        description="Pratinjau cetak dokumen Surat Jalan"
        contentClassName="p-0 border-none bg-slate-100"
      >
        <div className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 pl-4 pr-14 sm:px-6 py-3 backdrop-blur print:hidden space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-foreground text-sm">
              Surat Jalan <span className="font-mono text-brand-primary">{delivery.deliveryNumber}</span>
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                Rangkap
                <select
                  value={copies}
                  onChange={(e) => setCopies(Number(e.target.value))}
                  className="h-8 rounded border border-border bg-white px-2 text-xs"
                >
                  {COPY_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                type="button"
                variant="gradient"
                size="sm"
                disabled={loading}
                onClick={() =>
                  void printElementViaIframe(printDocRef.current, {
                    title: `Surat Jalan ${delivery.deliveryNumber}`,
                    padding: "0",
                  })
                }
                className="gap-1.5 text-xs font-semibold"
              >
                <Printer className="h-3.5 w-3.5" /> Cetak / PDF
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={onClose} className="hidden sm:inline-flex text-xs">
                <X className="h-3.5 w-3.5 mr-1" /> Tutup
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {signerField("preparedBy", "Nama penyiap")}
            {signerField("sentBy", "Nama pengirim")}
            {signerField("receivedBy", "Nama penerima")}
          </div>
        </div>

        <div className="p-3 sm:p-8 bg-slate-200/70">
          <PaperPreview>
            <div ref={printDocRef} className="w-full max-w-[210mm] bg-white text-black shadow-xl border border-slate-300">
              {loading ? (
                <div className="py-20 text-center text-xs text-slate-500">Memuat dokumen...</div>
              ) : (
                documentContent
              )}
            </div>
          </PaperPreview>
        </div>
      </GlobalModal>
      <PrintPortal open={!loading} padding="0">
        {documentContent}
      </PrintPortal>
    </>
  );
}
