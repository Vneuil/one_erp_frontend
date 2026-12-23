"use client";

import * as React from "react";
import { companiesApi } from "@/lib/api/companies";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { packingListsApi, PackingList } from "@/lib/api/sales";
import { useCompanyPrintAssets } from "@/hooks/use-company-print-assets";
import { useDocumentSignatures } from "@/hooks/use-document-signatures";
import { useAppStore } from "@/stores/app-store";
import { PackingListPrintView } from "@/components/sales/print/packing-list-print-view";
import { printElementViaIframe } from "@/lib/utils/print-document";

export default function PackingListPrintPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;

  const { company, logoUrl, loading: assetsLoading } = useCompanyPrintAssets();
  const currentUser = useAppStore((s) => s.currentUser);

  const [packingList, setPackingList] = React.useState<PackingList | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [showSignature, setShowSignature] = React.useState(true);
  const printDocRef = React.useRef<HTMLDivElement>(null);

  const fallbackSigner = React.useMemo(() => {
    if (!packingList) return null;
    if (packingList.issuedById || packingList.issuedBy) {
      return { userId: packingList.issuedById ?? null, name: packingList.issuedBy || "" };
    }
    if (packingList.createdById || packingList.createdBy) {
      return { userId: packingList.createdById ?? null, name: packingList.createdBy || "" };
    }
    if (currentUser?.id) {
      return { userId: currentUser.id, name: currentUser.name };
    }
    return null;
  }, [packingList, currentUser?.id, currentUser?.name]);

  const { primarySigner } = useDocumentSignatures({
    enabled: !!packingList,
    fallbackSigner,
  });

  // The PL is signed by the company signer set in Company Settings (name and
  // stamp + signature image). Without one, fall back to the issuer.
  const [companySignature, setCompanySignature] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!company?.signatureKey) return;
    let mounted = true;
    let url: string | null = null;
    void companiesApi.fetchSignatureBlobUrl().then((u) => {
      if (!mounted) {
        if (u) URL.revokeObjectURL(u);
        return;
      }
      url = u;
      setCompanySignature(u);
    });
    return () => {
      mounted = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [company?.signatureKey]);

  const signer = company?.signerName
    ? { name: company.signerName, signatureUrl: companySignature }
    : primarySigner;

  React.useEffect(() => {
    if (!id) return;
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const res = await packingListsApi.get(id);
        if (!mounted) return;
        setPackingList(res.data);
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Gagal memuat Packing List");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading || assetsLoading) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        Memuat Packing List untuk dicetak...
      </div>
    );
  }

  if (error || !packingList) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm text-red-600">{error || "Packing List tidak ditemukan"}</p>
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
          <span className="text-sm font-semibold font-mono">{packingList.number}</span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {packingList.status !== "cancelled" && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 select-none">
              <input
                type="checkbox"
                checked={showSignature}
                onChange={(e) => setShowSignature(e.target.checked)}
                className="rounded border-slate-300"
              />
              Tampilkan Tanda Tangan
            </label>
          )}

          <Button
            variant="gradient"
            size="sm"
            onClick={() =>
              void printElementViaIframe(printDocRef.current, {
                title: packingList.number,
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
          <PackingListPrintView
            packingList={packingList}
            company={company}
            logoUrl={logoUrl}
            signer={signer}
            showSignature={showSignature}
          />
        </div>
      </div>
    </div>
  );
}
