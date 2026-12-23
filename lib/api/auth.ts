import { apiClient, apiClientDownload, ApiResponse } from "./client";
import { CompanyInfo, UserInfo } from "@/stores/app-store";
import type { UserThemePreferences } from "@/lib/theme/theme-presets";

export interface CompanyMembership {
  id: string;
  code: string;
  name: string;
  role: string;
}

export interface CompanySigner {
  id: string;
  name: string;
  email: string;
  hasSignature: boolean;
}

export interface SwitchCompanyResult {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: {
    id: string;
    companyId?: string;
    name: string;
    email: string;
    role: string;
    roleId?: string | null;
    roleIds?: string[];
    roleNames?: string[];
    isActive: boolean;
    hasLoggedIn?: boolean;
  };
}

export interface MeResponse {
  user: UserInfo & { isActive?: boolean };
  company?: CompanyInfo;
}

export const authApi = {
  getMe: async (): Promise<ApiResponse<MeResponse>> => {
    return apiClient<MeResponse>("/auth/me");
  },

  updateThemePreferences: async (
    prefs: UserThemePreferences
  ): Promise<ApiResponse<UserThemePreferences>> => {
    return apiClient<UserThemePreferences>("/auth/me/preferences", {
      method: "PUT",
      body: JSON.stringify(prefs),
    });
  },

  listCompanies: async (): Promise<ApiResponse<CompanyMembership[]>> => {
    return apiClient<CompanyMembership[]>("/auth/companies");
  },

  forgotPassword: async (email: string): Promise<ApiResponse<null>> => {
    return apiClient<null>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  resetPassword: async (
    token: string,
    newPassword: string
  ): Promise<ApiResponse<null>> => {
    return apiClient<null>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, newPassword }),
    });
  },

  changePassword: async (
    currentPassword: string,
    newPassword: string
  ): Promise<ApiResponse<null>> => {
    return apiClient<null>("/auth/me/password", {
      method: "PUT",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  switchCompany: async (companyId: string): Promise<ApiResponse<SwitchCompanyResult>> => {
    return apiClient<SwitchCompanyResult>("/auth/switch-company", {
      method: "POST",
      body: JSON.stringify({ companyId }),
    });
  },

  uploadMySignature: async (file: File): Promise<ApiResponse<UserInfo>> => {
    const form = new FormData();
    form.append("file", file);
    return apiClient<UserInfo>("/auth/me/signature", {
      method: "POST",
      body: form,
    });
  },

  deleteMySignature: async (): Promise<ApiResponse<UserInfo>> => {
    return apiClient<UserInfo>("/auth/me/signature", {
      method: "DELETE",
    });
  },

  fetchMySignatureBlobUrl: async (): Promise<string | null> => {
    try {
      const res = await apiClientDownload("/auth/me/signature");
      if ("blob" in res) {
        return URL.createObjectURL(res.blob);
      }
      return null;
    } catch {
      return null;
    }
  },

  fetchUserSignatureBlobUrl: async (userId: string): Promise<string | null> => {
    if (!userId) return null;
    try {
      const res = await apiClientDownload(`/auth/users/${userId}/signature`);
      if ("blob" in res) {
        return URL.createObjectURL(res.blob);
      }
      return null;
    } catch {
      return null;
    }
  },

  fetchUserSignatureDataUrl: async (userId: string): Promise<string | null> => {
    if (!userId) return null;
    try {
      const res = await apiClientDownload(`/auth/users/${userId}/signature`);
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
  },

  uploadMyBackground: async (file: File): Promise<ApiResponse<UserInfo>> => {
    const form = new FormData();
    form.append("file", file);
    return apiClient<UserInfo>("/auth/me/background", {
      method: "POST",
      body: form,
    });
  },

  deleteMyBackground: async (): Promise<ApiResponse<UserInfo>> => {
    return apiClient<UserInfo>("/auth/me/background", {
      method: "DELETE",
    });
  },

  fetchMyBackgroundBlob: async (): Promise<Blob | null> => {
    try {
      const res = await apiClientDownload("/auth/me/background");
      return "blob" in res ? res.blob : null;
    } catch {
      return null;
    }
  },

  listCompanySigners: async (): Promise<ApiResponse<CompanySigner[]>> => {
    return apiClient<CompanySigner[]>("/auth/company-signers");
  },
};

export function membershipToCompanyInfo(m: CompanyMembership): CompanyInfo {
  return {
    id: m.id,
    code: m.code,
    name: m.name,
    currency: "IDR",
  };
}
