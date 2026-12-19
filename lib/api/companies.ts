import { apiClient, apiClientDownload, ApiResponse } from "./client";

export interface CompanyProfile {
  id: string;
  code: string;
  name: string;
  email?: string;
  phone?: string;
  fax?: string;
  address?: string;
  city?: string;
  province?: string;
  country?: string;
  postalCode?: string;
  taxId?: string;
  certificationCodes?: string;
  currency: string;
  logoKey?: string;
  signatureKey?: string;
  signerName?: string;
  signerTitle?: string;
  defaultBankAccountId?: string | null;
  defaultInvoiceNote?: string;
  isActive: boolean;
}

export interface UpdateCompanyInput {
  name?: string;
  email?: string;
  phone?: string;
  fax?: string;
  address?: string;
  city?: string;
  province?: string;
  country?: string;
  postalCode?: string;
  taxId?: string;
  certificationCodes?: string;
  currency?: string;
  signerName?: string;
  signerTitle?: string;
  defaultBankAccountId?: string;
  defaultInvoiceNote?: string;
  isActive?: boolean;
}

async function fetchImageBlobUrl(endpoint: string): Promise<string | null> {
  try {
    const res = await apiClientDownload(endpoint);
    if ("blob" in res) {
      return URL.createObjectURL(res.blob);
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchImageDataUrl(endpoint: string): Promise<string | null> {
  try {
    const res = await apiClientDownload(endpoint);
    if (!("blob" in res)) {
      return null;
    }
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(res.blob);
    });
  } catch {
    return null;
  }
}

export const companiesApi = {
  getCurrent: async (): Promise<ApiResponse<CompanyProfile>> => {
    return apiClient<CompanyProfile>("/companies/current");
  },

  updateCurrent: async (data: UpdateCompanyInput): Promise<ApiResponse<CompanyProfile>> => {
    return apiClient<CompanyProfile>("/companies/current", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  getById: async (id: string): Promise<ApiResponse<CompanyProfile>> => {
    return apiClient<CompanyProfile>(`/companies/${id}`);
  },

  update: async (id: string, data: UpdateCompanyInput): Promise<ApiResponse<CompanyProfile>> => {
    return apiClient<CompanyProfile>(`/companies/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  uploadLogo: async (file: File): Promise<ApiResponse<CompanyProfile>> => {
    const form = new FormData();
    form.append("file", file);
    return apiClient<CompanyProfile>("/companies/current/logo", {
      method: "POST",
      body: form,
    });
  },

  deleteLogo: async (): Promise<ApiResponse<CompanyProfile>> => {
    return apiClient<CompanyProfile>("/companies/current/logo", {
      method: "DELETE",
    });
  },

  fetchLogoBlobUrl: async (): Promise<string | null> => {
    return fetchImageBlobUrl("/companies/current/logo");
  },

  fetchLogoDataUrl: async (): Promise<string | null> => {
    return fetchImageDataUrl("/companies/current/logo");
  },

  uploadSignature: async (file: File): Promise<ApiResponse<CompanyProfile>> => {
    const form = new FormData();
    form.append("file", file);
    return apiClient<CompanyProfile>("/companies/current/signature", {
      method: "POST",
      body: form,
    });
  },

  deleteSignature: async (): Promise<ApiResponse<CompanyProfile>> => {
    return apiClient<CompanyProfile>("/companies/current/signature", {
      method: "DELETE",
    });
  },

  fetchSignatureBlobUrl: async (): Promise<string | null> => {
    return fetchImageBlobUrl("/companies/current/signature");
  },
};
