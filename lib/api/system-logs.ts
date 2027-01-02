import { API_BASE_URL, apiClient, ApiResponse } from "./client";
import {
  ActivityLogDetail,
  ActivityLogFilterParams,
  ActivityLogItem,
  DataChangeNotificationRule,
  DataChangeReportSummary,
  NotificationRulesPayload,
  UpsertNotificationRuleInput,
  toActivityQueryParams,
} from "./activity-log";

export interface SystemLogEntry {
  id: string;
  time: string;
  status: number;
  method: string;
  path: string;
  message: string;
  requestId?: string;
  userEmail?: string;
}

interface SystemLogsResponse {
  entries: SystemLogEntry[];
  count: number;
}

export interface ClientCrudEventInput {
  module: string;
  subAction: "PRINT" | "EXPORT" | "DOWNLOAD";
  path?: string;
  entityTable?: string;
  entityId?: string;
  entityLabel?: string;
  summary?: string;
}

export const systemLogsApi = {
  // Admin & Owner only: recent captured server errors (500s and panics).
  list: async (params?: { limit?: number }): Promise<ApiResponse<SystemLogsResponse>> => {
    return apiClient<SystemLogsResponse>("/system-logs/errors", { params });
  },

  listErrors: async (params?: { limit?: number }): Promise<ApiResponse<SystemLogsResponse>> => {
    return apiClient<SystemLogsResponse>("/system-logs/errors", { params });
  },

  // Admin & Owner only: unified CRUD + Read + Auth + Public + Device + Webhook activity logs.
  listActivities: async (params?: ActivityLogFilterParams): Promise<ApiResponse<ActivityLogItem[]>> => {
    return apiClient<ActivityLogItem[]>("/system-logs/activities", { params: toActivityQueryParams(params) });
  },

  getActivityById: async (id: string): Promise<ApiResponse<ActivityLogDetail>> => {
    return apiClient<ActivityLogDetail>(`/system-logs/activities/${encodeURIComponent(id)}`);
  },

  summary: async (params?: ActivityLogFilterParams): Promise<ApiResponse<DataChangeReportSummary>> => {
    return apiClient<DataChangeReportSummary>("/system-logs/summary", { params: toActivityQueryParams(params) });
  },

  exportCsv: async (params?: ActivityLogFilterParams): Promise<void> => {
    const qs = new URLSearchParams();
    Object.entries(toActivityQueryParams(params)).forEach(([k, v]) => {
      if (v !== undefined && v !== "") qs.append(k, String(v));
    });
    const url = `${API_BASE_URL}/system-logs/export${qs.toString() ? `?${qs.toString()}` : ""}`;
    const token = typeof window !== "undefined" ? localStorage.getItem("one_erp_token") : null;
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error("Gagal mengekspor System Logs CSV");
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    const rangeTag = params?.from || params?.to ? `-${params.from || "awal"}-${params.to || "akhir"}` : "";
    a.download = `system-logs-crud${rangeTag}.csv`;
    a.click();
    URL.revokeObjectURL(objUrl);
  },

  listNotificationRules: async (): Promise<ApiResponse<NotificationRulesPayload>> => {
    return apiClient<NotificationRulesPayload>("/system-logs/notification-rules");
  },

  upsertNotificationRule: async (payload: UpsertNotificationRuleInput): Promise<ApiResponse<DataChangeNotificationRule>> => {
    return apiClient<DataChangeNotificationRule>("/system-logs/notification-rules", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  deleteNotificationRule: async (module: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/system-logs/notification-rules/${encodeURIComponent(module)}`, {
      method: "DELETE",
    });
  },

  // Write-only telemetry: may be called by any logged-in user for browser PRINT / EXPORT / DOWNLOAD.
  recordClientEvent: async (payload: ClientCrudEventInput): Promise<ApiResponse<{ recorded: boolean }>> => {
    return apiClient<{ recorded: boolean }>("/system-logs/client-event", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};
