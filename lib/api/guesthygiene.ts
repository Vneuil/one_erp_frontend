import { apiClient, ApiResponse } from "./client";

export interface HygieneQuestion {
  key: string;
  id: string;
  en: string;
}

export interface HygieneFormItem {
  id: string;
  key: string;
  name: string;
  welcomeMessage: string;
  successMessage: string;
  rules: string;
  rulesEn: string;
  notifyEmail: string;
  isActive: boolean;
  entries: number;
}

export interface HygieneEntryItem {
  id: string;
  formId: string;
  formName: string;
  number: number;
  name: string;
  company: string;
  answers: Record<string, boolean>;
  hasRisk: boolean;
  signature: string;
  declaredAt: string;
  visitedAt: string;
  verifiedBy: string;
  verifiedAt: string | null;
}

const send = (method: string, data?: unknown) => ({ method, body: data === undefined ? undefined : JSON.stringify(data) });

export const guestHygieneApi = {
  questions: (): Promise<ApiResponse<HygieneQuestion[]>> => apiClient("/guesthygiene/questions"),
  forms: (): Promise<ApiResponse<HygieneFormItem[]>> => apiClient("/guesthygiene/forms"),
  createForm: (d: { name: string; notifyEmail?: string }): Promise<ApiResponse<HygieneFormItem>> => apiClient("/guesthygiene/forms", send("POST", d)),
  updateForm: (id: string, d: Partial<Pick<HygieneFormItem, "name" | "welcomeMessage" | "successMessage" | "rules" | "rulesEn" | "notifyEmail" | "isActive">>): Promise<ApiResponse<HygieneFormItem>> =>
    apiClient(`/guesthygiene/forms/${id}`, send("PUT", d)),
  deleteForm: (id: string): Promise<ApiResponse<null>> => apiClient(`/guesthygiene/forms/${id}`, send("DELETE")),
  entries: (params: { formId?: string; from?: string; to?: string; search?: string; risk?: string; page?: number; perPage?: number }): Promise<ApiResponse<HygieneEntryItem[]>> =>
    apiClient("/guesthygiene/entries", { params }),
  verify: (id: string, verified: boolean, by: string): Promise<ApiResponse<null>> => apiClient(`/guesthygiene/entries/${id}/verify`, send("POST", { verified, by })),
  deleteEntry: (id: string): Promise<ApiResponse<null>> => apiClient(`/guesthygiene/entries/${id}`, send("DELETE")),
};
