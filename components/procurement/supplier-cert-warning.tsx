"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { supplierCertificatesApi, SupplierCertificateEffectiveStatus } from "@/lib/api/suppliers";

const BAD: Partial<Record<SupplierCertificateEffectiveStatus, string>> = {
  expired: "kadaluarsa",
  revoked: "dicabut",
  suspended: "ditangguhkan",
};

/**
 * Peringatan merah di dekat nama vendor bila ada sertifikatnya yang kadaluarsa/dicabut/ditangguhkan.
 * Tidak memblokir PO: order tetap boleh diproses bila ada Surat Pernyataan dari lembaga sertifikasi
 * (sedang proses / menunggu sertifikat terbaru).
 */
export function SupplierCertWarning({ supplierId }: { supplierId?: string }) {
  const query = useQuery({
    queryKey: ["supplier-certificates", supplierId],
    queryFn: async () => (await supplierCertificatesApi.list({ supplierId })).data,
    enabled: !!supplierId,
  });
  const bad = (query.data || []).filter((c) => BAD[c.effectiveStatus]);
  if (!supplierId || bad.length === 0) return null;
  return (
    <div role="alert" className="flex items-start gap-1.5 rounded-md border border-rose-300 bg-rose-50 px-2.5 py-2 text-[11px] text-rose-800">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <div>
        <p className="font-semibold">
          Sertifikat vendor bermasalah: {bad.map((c) => `${c.scheme} ${BAD[c.effectiveStatus]}`).join(", ")}
        </p>
        <p>PO tetap bisa diproses bila ada Surat Pernyataan dari lembaga sertifikasi (sedang proses / menunggu sertifikat terbaru).</p>
      </div>
    </div>
  );
}
