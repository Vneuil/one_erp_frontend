import { apiClient, apiClientDownload, ApiResponse } from "./client";
import { TenantItem } from "./tenants";

export interface ProductItem {
  barcode?: string;
  id: string;
  /** Dibuat otomatis oleh sistem: <Kategori>-<Kategori 2, bila ada>-<yyyymmdd>-<5 digit>. */
  sku: string;
  name: string;
  category: string;
  /** Kategori 2: sub kategori dari `category`. */
  subCategory?: string;
  productType?: ProductType;
  /** Kategori 2 lama (BM, SJ, ...), hanya ada di produk lama. */
  itemType?: string;
  itemTypeLabel?: string;
  unit: string;
  stock: number;
  costPrice: number;
  sellingPrice: number;
  currency?: string;
  status: string;
  grade?: string;
  safetyStock?: number;
  /** kg per liter, untuk konversi Liter <-> Kg. */
  density?: number;
  /** Satuan beli standar (mis. Jerigen) dan isinya dalam satuan dasar produk. */
  purchaseUnit?: string;
  purchaseUnitSize?: number;
  organicType?: string;
  certifications?: string;
  dimensionLength?: number;
  dimensionWidth?: number;
  dimensionHeight?: number;
  packagingType?: string;
  packagingSpec?: string;
  hsCode?: string;
  countryOfOrigin?: string;
  remarks?: string;
  isBelowSafetyStock?: boolean;
  /** Base product id when this is a variant (e.g. "Merah / L"). */
  variantOf?: string | null;
  variantLabel?: string;
  marketplacePlatform?: string;
  marketplaceProductId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateProductInput {
  barcode?: string;
  /** Diabaikan server: kode produk dibuat otomatis. */
  sku?: string;
  name: string;
  category: string;
  /** Kategori 2: wajib bila kategori punya sub kategori. */
  subCategory?: string;
  productType?: ProductType;
  unit: string;
  stock: number;
  costPrice: number;
  sellingPrice: number;
  currency?: string;
  status?: string;
  grade?: string;
  safetyStock?: number;
  /** kg per liter, untuk konversi Liter <-> Kg. */
  density?: number;
  /** Satuan beli standar (mis. Jerigen) dan isinya dalam satuan dasar produk. */
  purchaseUnit?: string;
  purchaseUnitSize?: number;
  organicType?: string;
  certifications?: string;
  dimensionLength?: number;
  dimensionWidth?: number;
  dimensionHeight?: number;
  packagingType?: string;
  packagingSpec?: string;
  hsCode?: string;
  countryOfOrigin?: string;
  remarks?: string;
  /** Send the base product id to make a variant; the nil uuid (all zeros) detaches it. */
  variantOf?: string;
  variantLabel?: string;
}

export interface ProductCategoryItem {
  id: string;
  name: string;
  /** Kode kategori (mis. GS) yang menjadi awal kode produk. */
  code?: string;
  parentId?: string;
  /** 1 = kategori utama, maksimal 3 tingkat. */
  level?: number;
  /** Jalur lengkap, mis. "Gula > Gula Semut". */
  path?: string;
}

export type ProductType = "barang" | "jasa";

/** Kategori 1: kategori tanpa induk. */
export function rootCategories(categories: ProductCategoryItem[]): ProductCategoryItem[] {
  return uniqueByName(categories.filter((c) => !c.parentId));
}

/** Pilihan Kategori 2: semua turunan kategori bernama `parent`; turunan tingkat 3 ditulis "Anak > Cucu". */
export function subCategoriesOf(categories: ProductCategoryItem[], parent: string): { name: string; label: string }[] {
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const found = new Map<string, { name: string; label: string }>();
  const walk = (parentId: string, prefix: string) => {
    for (const c of categories.filter((item) => item.parentId === parentId)) {
      const label = prefix + c.name;
      if (!found.has(c.name.toLowerCase())) found.set(c.name.toLowerCase(), { name: c.name, label });
      walk(c.id, `${label} > `);
    }
  };
  categories.filter((c) => same(c.name, parent)).forEach((c) => walk(c.id, ""));
  return Array.from(found.values());
}

/**
 * Pasangan Kategori 1 / Kategori 2 untuk ditampilkan. Produk lama bisa menyimpan nama
 * sub kategori sebagai kategorinya; itu dipecah ke kategori induk teratasnya.
 */
export function classify(categories: ProductCategoryItem[], category: string, subCategory = ""): { category: string; subCategory: string } {
  const matches = categories.filter((c) => c.name.toLowerCase() === category.toLowerCase());
  if (subCategory || !matches.length || matches.some((c) => !c.parentId)) return { category, subCategory };
  let top = matches[0];
  for (let parent = top; parent; parent = categories.find((c) => c.id === parent.parentId)!) top = parent;
  return { category: top.name, subCategory: matches[0].name };
}

export interface UnitOfMeasureItem {
  id: string;
  name: string;
  symbol: string;
}

export type CertificationEffectiveStatus =
  | "active"
  | "expiring_soon"
  | "expired"
  | "not_yet_valid"
  | "inactive";

export interface CertificationItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  attachment?: string;
  attachmentName?: string;
  isActive?: boolean;
  validFrom?: string;
  validUntil?: string;
  effectiveStatus?: CertificationEffectiveStatus;
  daysLeft?: number;
}

export const certificationsApi = {
  list: async (params?: { activeOnly?: boolean }): Promise<ApiResponse<CertificationItem[]>> => {
    return apiClient<CertificationItem[]>("/product-certifications", { params });
  },
  create: async (data: {
    code: string;
    name: string;
    description?: string;
    attachment?: string;
    attachmentName?: string;
    isActive?: boolean;
    validFrom?: string;
    validUntil?: string;
  }): Promise<ApiResponse<CertificationItem>> => {
    return apiClient<CertificationItem>("/product-certifications", { method: "POST", body: JSON.stringify(data) });
  },
  update: async (
    id: string,
    data: {
      code?: string;
      name?: string;
      description?: string;
      attachment?: string;
      attachmentName?: string;
      isActive?: boolean;
      validFrom?: string;
      validUntil?: string;
    }
  ): Promise<ApiResponse<CertificationItem>> => {
    return apiClient<CertificationItem>(`/product-certifications/${id}`, { method: "PUT", body: JSON.stringify(data) });
  },
  remove: async (id: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/product-certifications/${id}`, { method: "DELETE" });
  },
  uploadAttachment: async (file: File): Promise<ApiResponse<{ key: string; filename: string; size: number; contentType: string }>> => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient<{ key: string; filename: string; size: number; contentType: string }>(
      "/product-certifications/upload-attachment",
      {
        method: "POST",
        body: formData,
      }
    );
  },
  downloadAttachment: async (id: string): Promise<{ blob: Blob; filename: string | null } | ApiResponse<unknown>> => {
    return apiClientDownload(`/product-certifications/${id}/attachment`);
  },
  downloadAttachmentByKey: async (key: string): Promise<{ blob: Blob; filename: string | null } | ApiResponse<unknown>> => {
    return apiClientDownload(`/product-certifications/attachment/download?key=${encodeURIComponent(key)}`);
  },
};

/**
 * One entry per category name, for product-facing dropdowns: the same category may sit
 * under several parents (e.g. Raw Material and Finished Goods), and products store the name.
 */
export function uniqueByName(categories: ProductCategoryItem[]): ProductCategoryItem[] {
  const byName = new Map<string, ProductCategoryItem>();
  for (const c of categories) {
    const key = c.name.toLowerCase();
    // A repeated name belongs to several parents, so no single path describes it.
    byName.set(key, byName.has(key) ? { ...c, path: c.name } : c);
  }
  return Array.from(byName.values());
}

export const productCategoriesApi = {
  list: async (): Promise<ApiResponse<ProductCategoryItem[]>> => {
    return apiClient<ProductCategoryItem[]>("/product-categories");
  },
  create: async (name: string, code?: string, parentId?: string): Promise<ApiResponse<ProductCategoryItem>> => {
    return apiClient<ProductCategoryItem>("/product-categories", { method: "POST", body: JSON.stringify({ name, code, parentId }) });
  },
  update: async (id: string, name: string, code?: string, parentId?: string): Promise<ApiResponse<ProductCategoryItem>> => {
    return apiClient<ProductCategoryItem>(`/product-categories/${id}`, { method: "PUT", body: JSON.stringify({ name, code, parentId }) });
  },
  remove: async (id: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/product-categories/${id}`, { method: "DELETE" });
  },
};

export const unitsOfMeasureApi = {
  list: async (): Promise<ApiResponse<UnitOfMeasureItem[]>> => {
    return apiClient<UnitOfMeasureItem[]>("/units-of-measure");
  },
  create: async (name: string, symbol: string): Promise<ApiResponse<UnitOfMeasureItem>> => {
    return apiClient<UnitOfMeasureItem>("/units-of-measure", { method: "POST", body: JSON.stringify({ name, symbol }) });
  },
  update: async (id: string, name: string, symbol: string): Promise<ApiResponse<UnitOfMeasureItem>> => {
    return apiClient<UnitOfMeasureItem>(`/units-of-measure/${id}`, { method: "PUT", body: JSON.stringify({ name, symbol }) });
  },
  remove: async (id: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/units-of-measure/${id}`, { method: "DELETE" });
  },
};

export const isProductActive = (p?: ProductItem | { status?: string } | null): boolean => {
  if (!p) return false;
  const s = (p.status || "").toLowerCase().trim();
  return s !== "inactive" && s !== "non-aktif" && s !== "nonaktif";
};

export const productsApi = {
  copySources: () => apiClient<TenantItem[]>("/products/copy-sources"),
  copySourceProducts: (tenantId: string) => apiClient<ProductItem[]>(`/products/copy-sources/${tenantId}`),
  copyProducts: (sourceTenantId: string, productIds: string[]) => apiClient<{ products: ProductItem[]; skippedSkus: string[] }>("/products/copy", { method: "POST", body: JSON.stringify({ sourceTenantId, productIds }) }),
  list: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<ProductItem[]>> => {
    return apiClient<ProductItem[]>("/products", { params });
  },

  getById: async (id: string): Promise<ApiResponse<ProductItem>> => {
    return apiClient<ProductItem>(`/products/${id}`);
  },

  create: async (data: CreateProductInput): Promise<ApiResponse<ProductItem>> => {
    return apiClient<ProductItem>("/products", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: Partial<CreateProductInput>): Promise<ApiResponse<ProductItem>> => {
    return apiClient<ProductItem>(`/products/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  setStatus: async (id: string, status: "Active" | "Inactive"): Promise<ApiResponse<ProductItem>> => {
    return apiClient<ProductItem>(`/products/${id}`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    });
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/products/${id}`, {
      method: "DELETE",
    });
  },
};
