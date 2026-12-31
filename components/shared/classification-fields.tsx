"use client";

import { SearchSelect } from "@/components/ui/search-select";
import Link from "next/link";
import { ProductCategoryItem, ProductType, rootCategories, subCategoriesOf } from "@/lib/api/products";

const SELECT_CLASS =
  "flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary disabled:bg-slate-100";

export interface Classification {
  productType: ProductType;
  category: string;
  subCategory: string;
}

/** Jenis (Barang/Jasa), Kategori, dan Sub-kategori. */
export function ClassificationFields({ categories, value, onChange, loading, requireSubCategory = true }: {
  categories: ProductCategoryItem[];
  value: Classification;
  onChange: (patch: Partial<Classification>) => void;
  loading?: boolean;
  requireSubCategory?: boolean;
}) {
  const roots = rootCategories(categories);
  const subs = subCategoriesOf(categories, value.category);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <label className="space-y-2 text-xs font-semibold text-foreground">
        <span className="block">Jenis *</span>
        <select value={value.productType} onChange={(e) => onChange({ productType: e.target.value as ProductType })} className={SELECT_CLASS}>
          <option value="barang">Barang (Product)</option>
          <option value="jasa">Jasa</option>
        </select>
      </label>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-foreground">Kategori *</span>
          <Link href="/master-data/categories-units" target="_blank" className="text-[11px] text-brand-primary hover:underline">
            + Kelola Kategori
          </Link>
        </div>
        <SearchSelect
          aria-label="Kategori"
          value={value.category}
          onChange={(e) => onChange({ category: e.target.value, subCategory: "" })}
          className={SELECT_CLASS}
          disabled={loading}
          required
        >
          <option value="">{loading ? "Memuat kategori..." : "Pilih kategori..."}</option>
          {value.category && !roots.some((c) => c.name === value.category) && <option value={value.category}>{value.category}</option>}
          {roots.map((c) => (
            <option key={c.id} value={c.name}>{c.name}</option>
          ))}
        </SearchSelect>
      </div>
      <label className="space-y-2 text-xs font-semibold text-foreground">
        <span className="block">Sub-kategori{subs.length > 0 && " *"}</span>
        <SearchSelect
          value={value.subCategory}
          onChange={(e) => onChange({ subCategory: e.target.value })}
          className={SELECT_CLASS}
          disabled={!subs.length && !value.subCategory}
          required={requireSubCategory && subs.length > 0}
        >
          <option value="">{!value.category ? "Pilih Kategori dulu" : subs.length ? "Pilih sub-kategori..." : "Tidak ada sub-kategori"}</option>
          {value.subCategory && !subs.some((s) => s.name === value.subCategory) && <option value={value.subCategory}>{value.subCategory}</option>}
          {subs.map((s) => (
            <option key={s.name} value={s.name}>{s.label}</option>
          ))}
        </SearchSelect>
      </label>
    </div>
  );
}
