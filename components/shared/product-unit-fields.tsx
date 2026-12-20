"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { usePermission } from "@/lib/hooks/use-permission";

interface Props {
  unit: string;
  density: string;
  purchaseUnit: string;
  purchaseUnitSize: string;
  onChange: (patch: { density?: string; purchaseUnit?: string; purchaseUnitSize?: string }) => void;
}

/** Konversi satuan di master produk: densitas (kg/L) dan satuan beli standar (mis. Jerigen = 20 Kg). */
export function ProductUnitFields({ unit, density, purchaseUnit, purchaseUnitSize, onChange }: Props) {
  // Densitas tetap (VCO 0,9); hanya role dengan izin Approve pada modul product yang boleh mengubah.
  const { canApprove: canEditDensity } = usePermission("product");
  return (
    <div className="space-y-3 rounded-lg border border-dashed p-3">
      <div>
        <p className="text-xs font-semibold text-foreground">Konversi Satuan (opsional)</p>
        <p className="text-[11px] text-muted-foreground">
          Untuk barang yang dibeli dengan satuan berbeda dari satuan stok, mis. VCO dibeli per Jerigen tapi stok dalam {unit || "satuan dasar"}.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs font-medium">
          Densitas (kg per Liter)
          <Input type="number" min={0} step="any" value={density} disabled={!canEditDensity} onChange={(e) => onChange({ density: e.target.value })} placeholder="0.9" />
          {!canEditDensity && <span className="mt-0.5 block text-[10px] font-normal text-muted-foreground">Memerlukan izin Approve modul Product.</span>}
        </label>
        <label className="text-xs font-medium">
          Satuan Beli Standar
          <Input value={purchaseUnit} maxLength={20} onChange={(e) => onChange({ purchaseUnit: e.target.value })} placeholder="Jerigen" />
        </label>
        <label className="text-xs font-medium">
          Isi per Satuan Beli ({unit || "satuan dasar"})
          <Input type="number" min={0} step="any" value={purchaseUnitSize} onChange={(e) => onChange({ purchaseUnitSize: e.target.value })} placeholder="20" />
        </label>
      </div>
    </div>
  );
}
