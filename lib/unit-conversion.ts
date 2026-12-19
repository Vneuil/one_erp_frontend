/**
 * Konversi satuan baris PR/PO/GRN.
 * Stok, HPP, dan QC selalu dalam satuan dasar produk (product.unit). Baris dokumen boleh
 * memakai satuan lain (mis. Jerigen, Liter) dengan `unitFactor` = nilai 1 satuan itu dalam satuan dasar.
 */

export interface UnitProduct {
  unit: string;
  density?: number;
  purchaseUnit?: string;
  purchaseUnitSize?: number;
}

export interface LineUnit {
  /** Kosong = satuan dasar produk. */
  unit?: string;
  unitFactor?: number;
}

export interface UnitOption {
  unit: string;
  factor: number;
  /** true bila faktornya boleh diubah user (mis. isi jerigen). */
  editable: boolean;
}

const norm = (s?: string) => (s || "").trim().toLowerCase();
const isKg = (u?: string) => ["kg", "kgs", "kilo", "kilogram"].includes(norm(u));
const isLiter = (u?: string) => ["l", "lt", "ltr", "liter", "litre"].includes(norm(u));

export function lineFactor(l?: LineUnit | null): number {
  const f = l?.unitFactor ?? 1;
  return f > 0 ? f : 1;
}

/** Nama satuan yang ditampilkan: satuan baris, atau satuan dasar produk bila kosong. */
export function lineUnitName(l: LineUnit | undefined | null, product?: UnitProduct | null): string {
  return (l?.unit || "").trim() || product?.unit || "";
}

/** Pilihan satuan untuk satu produk: dasar, Liter/Kg (lewat densitas), dan satuan beli standar. */
export function unitOptions(product?: UnitProduct | null): UnitOption[] {
  if (!product) return [];
  const opts: UnitOption[] = [{ unit: product.unit, factor: 1, editable: false }];
  const d = product.density ?? 0;
  if (d > 0) {
    if (isKg(product.unit)) opts.push({ unit: "Liter", factor: d, editable: false });
    else if (isLiter(product.unit)) opts.push({ unit: "Kg", factor: 1 / d, editable: false });
  }
  if (product.purchaseUnit && !opts.some((o) => norm(o.unit) === norm(product.purchaseUnit))) {
    opts.push({ unit: product.purchaseUnit, factor: product.purchaseUnitSize && product.purchaseUnitSize > 0 ? product.purchaseUnitSize : 1, editable: true });
  }
  return opts;
}

/** Satuan awal baris baru: satuan beli standar bila produk punya, selain itu satuan dasar. */
export function defaultLineUnit(product?: UnitProduct | null): { unit: string; unitFactor: number } {
  if (product?.purchaseUnit && (product.purchaseUnitSize ?? 0) > 0) {
    return { unit: product.purchaseUnit, unitFactor: product.purchaseUnitSize as number };
  }
  return { unit: "", unitFactor: 1 };
}

/** Jumlah dalam satuan dasar produk. */
export function toBase(quantity: number, l?: LineUnit | null): number {
  return quantity * lineFactor(l);
}

/** Ringkas: "10 Jerigen (±200 Kg)" atau "10 Kg". */
export function formatQtyWithBase(quantity: number, l: LineUnit | undefined | null, product?: UnitProduct | null): string {
  const n = (v: number) => v.toLocaleString("id-ID", { maximumFractionDigits: 2 });
  const unit = lineUnitName(l, product);
  const f = lineFactor(l);
  if (f === 1 || !product) return `${n(quantity)} ${unit}`.trim();
  return `${n(quantity)} ${unit} (±${n(quantity * f)} ${product.unit})`;
}
