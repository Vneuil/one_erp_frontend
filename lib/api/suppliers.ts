import { apiClient, apiClientDownload, ApiResponse } from "./client";

export interface SupplierItem {
  id: string;
  code: string;
  batchCode?: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  /** PRD | PCK | ATK ... kategori yang menjadi awal kode <type>-<5 digit>, mis. ATK-00001. */
  vendorType?: string;
  country?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  /** Name of a master Payment Term, e.g. "Net 30". */
  paymentTerm?: string;
  /** NPWP (15/16 digits) and NIK (16 digits); the seller identity on Faktur Pajak Masukan. */
  npwp?: string;
  nik?: string;
  category: string;
  status: string;
  /** YYYY-MM-DD */
  firstPurchaseDate?: string;
  joinedSystemDate?: string;
  /** Pengelompokan manual: vendor baru / lama. */
  vendorGroup?: "baru" | "lama";
  codes?: SupplierCodeItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface SupplierCodeItem {
  id: string;
  supplierId: string;
  supplierName?: string;
  code: string;
  vendorType: string;
  batchCode?: string;
  description?: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateSupplierCodeInput {
  supplierId: string;
  code?: string;
  vendorType: string;
  batchCode?: string;
  description?: string;
  status?: string;
}

export interface UpdateSupplierCodeInput {
  code?: string;
  vendorType?: string;
  batchCode?: string;
  description?: string;
  status?: string;
}

export interface VendorTypeOption {
  code: string;
  label: string;
}

export interface CreateSupplierInput {
  /** Diabaikan server: kode dibuat otomatis dari vendorType. */
  code?: string;
  vendorType?: string;
  country?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  paymentTerm?: string;
  batchCode?: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  npwp?: string;
  nik?: string;
  category: string;
  status?: string;
  firstPurchaseDate?: string;
  joinedSystemDate?: string;
  vendorGroup?: "baru" | "lama";
}

export const suppliersApi = {
  list: async (params?: { page?: number; perPage?: number; search?: string; certScheme?: string }): Promise<ApiResponse<SupplierItem[]>> => {
    return apiClient<SupplierItem[]>("/suppliers", { params });
  },

  getById: async (id: string): Promise<ApiResponse<SupplierItem>> => {
    return apiClient<SupplierItem>(`/suppliers/${id}`);
  },

  create: async (data: CreateSupplierInput): Promise<ApiResponse<SupplierItem>> => {
    return apiClient<SupplierItem>("/suppliers", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: Partial<CreateSupplierInput>): Promise<ApiResponse<SupplierItem>> => {
    return apiClient<SupplierItem>(`/suppliers/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  types: async (): Promise<ApiResponse<VendorTypeOption[]>> => apiClient<VendorTypeOption[]>("/suppliers/types"),

  setStatus: async (id: string, status: "Active" | "Inactive"): Promise<ApiResponse<SupplierItem>> =>
    apiClient<SupplierItem>(`/suppliers/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),

  delete: async (id: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/suppliers/${id}`, {
      method: "DELETE",
    });
  },
};

export const supplierCodesApi = {
  list: async (params?: { supplierId?: string; vendorType?: string }): Promise<ApiResponse<SupplierCodeItem[]>> => {
    return apiClient<SupplierCodeItem[]>("/supplier-codes", { params });
  },

  create: async (data: CreateSupplierCodeInput): Promise<ApiResponse<SupplierCodeItem>> => {
    return apiClient<SupplierCodeItem>("/supplier-codes", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: UpdateSupplierCodeInput): Promise<ApiResponse<SupplierCodeItem>> => {
    return apiClient<SupplierCodeItem>(`/supplier-codes/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  setStatus: async (id: string, status: "Active" | "Inactive"): Promise<ApiResponse<SupplierCodeItem>> =>
    apiClient<SupplierCodeItem>(`/supplier-codes/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),

  delete: async (id: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/supplier-codes/${id}`, {
      method: "DELETE",
    });
  },
};

export type SupplierCertificateStatus = "active" | "suspended" | "revoked";
export type SupplierCertificateEffectiveStatus = "active" | "expiring_soon" | "expired" | "not_yet_valid" | "suspended" | "revoked";

export interface SupplierCertificateItem {
  id: string;
  supplierId: string;
  supplierName?: string;
  supplierCode?: string;
  /** Jenis sertifikat, mis. Halal, Organic EU, FSSC 22000. */
  scheme: string;
  number: string;
  issuer?: string;
  issuerId?: string;
  validFrom?: string;
  validUntil?: string;
  status: SupplierCertificateStatus;
  statusReason?: string;
  /** Status nyata hari ini (memperhitungkan tanggal berlaku dan suspend/cabut). */
  effectiveStatus: SupplierCertificateEffectiveStatus;
  /** Sisa hari sampai berakhir (negatif bila sudah lewat); kosong bila tanpa batas. */
  daysLeft?: number;
  attachment?: string;
  attachmentName?: string;
  notes?: string;
  /** Surat pernyataan proses perpanjangan yang sudah diunggah. */
  renewalLetterName?: string;
}

export interface SupplierCertificateInput {
  supplierId?: string;
  scheme?: string;
  number?: string;
  issuer?: string;
  /** Lembaga Sertifikasi dari master; menggantikan teks issuer. */
  issuerId?: string;
  validFrom?: string;
  validUntil?: string;
  attachment?: string;
  attachmentName?: string;
  notes?: string;
}

/** Sertifikat dianggap valid bila aktif (termasuk yang segera berakhir). */
export const isCertificateValid = (c: Pick<SupplierCertificateItem, "effectiveStatus">) =>
  c.effectiveStatus === "active" || c.effectiveStatus === "expiring_soon";

export const supplierCertificatesApi = {
  list: async (params?: { supplierId?: string }): Promise<ApiResponse<SupplierCertificateItem[]>> =>
    apiClient<SupplierCertificateItem[]>("/supplier-certificates", { params }),
  create: async (data: SupplierCertificateInput): Promise<ApiResponse<SupplierCertificateItem>> =>
    apiClient<SupplierCertificateItem>("/supplier-certificates", { method: "POST", body: JSON.stringify(data) }),
  /** Daftarkan beberapa sertifikat (satu per jenis) untuk satu vendor sekaligus; hasilnya berurutan sama dengan items. */
  createBatch: async (data: { supplierId: string; issuerId?: string; items: SupplierCertificateInput[] }): Promise<ApiResponse<SupplierCertificateItem[]>> =>
    apiClient<SupplierCertificateItem[]>("/supplier-certificates/batch", { method: "POST", body: JSON.stringify(data) }),
  update: async (id: string, data: SupplierCertificateInput): Promise<ApiResponse<SupplierCertificateItem>> =>
    apiClient<SupplierCertificateItem>(`/supplier-certificates/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  setStatus: async (id: string, action: "suspend" | "resume" | "revoke", reason?: string): Promise<ApiResponse<SupplierCertificateItem>> =>
    apiClient<SupplierCertificateItem>(`/supplier-certificates/${id}/status`, { method: "PATCH", body: JSON.stringify({ action, reason }) }),
  uploadFile: async (id: string, file: File): Promise<ApiResponse<SupplierCertificateItem>> => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient<SupplierCertificateItem>(`/supplier-certificates/${id}/file`, { method: "POST", body: formData });
  },
  downloadFile: async (id: string): Promise<{ blob: Blob; filename: string | null } | ApiResponse<unknown>> =>
    apiClientDownload(`/supplier-certificates/${id}/file`),
  uploadRenewalLetter: async (id: string, file: File): Promise<ApiResponse<SupplierCertificateItem>> => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient<SupplierCertificateItem>(`/supplier-certificates/${id}/renewal-letter`, { method: "POST", body: formData });
  },
  downloadRenewalLetter: async (id: string): Promise<{ blob: Blob; filename: string | null } | ApiResponse<unknown>> =>
    apiClientDownload(`/supplier-certificates/${id}/renewal-letter`),
  delete: async (id: string): Promise<ApiResponse<null>> => apiClient<null>(`/supplier-certificates/${id}`, { method: "DELETE" }),
};

/** Lembaga Sertifikasi (master penerbit sertifikat). */
export interface CertificationBodyItem {
  id: string;
  name: string;
  shortName?: string;
  country?: string;
  website?: string;
  contact?: string;
  notes?: string;
  isActive: boolean;
}

export type CertificationBodyInput = Partial<Omit<CertificationBodyItem, "id">>;

export const certificationBodiesApi = {
  list: async (): Promise<ApiResponse<CertificationBodyItem[]>> => apiClient<CertificationBodyItem[]>("/certification-bodies"),
  create: async (data: CertificationBodyInput): Promise<ApiResponse<CertificationBodyItem>> =>
    apiClient<CertificationBodyItem>("/certification-bodies", { method: "POST", body: JSON.stringify(data) }),
  update: async (id: string, data: CertificationBodyInput): Promise<ApiResponse<CertificationBodyItem>> =>
    apiClient<CertificationBodyItem>(`/certification-bodies/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: async (id: string): Promise<ApiResponse<null>> => apiClient<null>(`/certification-bodies/${id}`, { method: "DELETE" }),
};
