import { apiClient, ApiResponse } from "./client";
import { CompanyInfo, UserInfo } from "@/stores/app-store";
import type { UserThemePreferences } from "@/lib/theme/theme-presets";

export interface CompanyMembership {
  id: string;
  code: string;
  name: string;
  role: string;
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

  switchCompany: async (companyId: string): Promise<ApiResponse<SwitchCompanyResult>> => {
    return apiClient<SwitchCompanyResult>("/auth/switch-company", {
      method: "POST",
      body: JSON.stringify({ companyId }),
    });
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
