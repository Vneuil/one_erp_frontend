import { API_BASE_URL, apiClient, ApiResponse } from "./client";

export interface FieldChangeItem {
  field: string;
  label: string;
  oldValue: unknown;
  newValue: unknown;
}

export interface ActivityLogItem {
  id: string;
  userEmail: string;
  userName?: string;
  method: string;
  path: string;
  module: string;
  statusCode: number;
  ipAddress?: string;
  action: "CREATE" | "UPDATE" | "DELETE" | string;
  entityTable?: string;
  entityId?: string;
  entityLabel?: string;
  summary?: string;
  changes?: FieldChangeItem[];
  changedCount: number;
  notifiedCount: number;
  createdAt: string;
}

export interface ActivityLogDetail extends ActivityLogItem {
  beforeData?: Record<string, unknown>;
  afterData?: Record<string, unknown>;
}

export interface ActivityLogFilterParams {
  page?: number;
  perPage?: number;
  search?: string;
  module?: string;
  action?: string;
  userEmail?: string;
  entityTable?: string;
  entityId?: string;
  from?: string;
  to?: string;
}

export interface ModuleChangeStat {
  module: string;
  total: number;
  create: number;
  update: number;
  delete: number;
}

export interface UserChangeStat {
  userEmail: string;
  userName: string;
  total: number;
  create: number;
  update: number;
  delete: number;
}

export interface DailyChangeStat {
  date: string;
  total: number;
  create: number;
  update: number;
  delete: number;
}

export interface DataChangeReportSummary {
  totalChanges: number;
  totalCreate: number;
  totalUpdate: number;
  totalDelete: number;
  uniqueUsers: number;
  uniqueModules: number;
  byModule: ModuleChangeStat[];
  byUser: UserChangeStat[];
  byDay: DailyChangeStat[];
  availableModules: string[];
  availableUsers: string[];
}

export interface DataChangeNotificationRule {
  id: string;
  module: string;
  isEnabled: boolean;
  notifyCreate: boolean;
  notifyUpdate: boolean;
  notifyDelete: boolean;
  targetRoles: string[];
  targetEmails: string[];
  excludeSelf: boolean;
  updatedByEmail?: string;
  updatedAt?: string;
}

export interface NotificationRulesPayload {
  rules: DataChangeNotificationRule[];
  availableRoles: string[];
  availableModules: string[];
}

export interface UpsertNotificationRuleInput {
  module: string;
  isEnabled: boolean;
  notifyCreate: boolean;
  notifyUpdate: boolean;
  notifyDelete: boolean;
  targetRoles: string[];
  targetEmails: string[];
  excludeSelf: boolean;
}

export const MODULE_DISPLAY_LABELS: Record<string, string> = {
  "*": "Semua Modul (Global Default)",
  sales: "Penjualan",
  procurement: "Pembelian",
  inventory: "Stok & Inventory",
  warehouse: "Gudang",
  manufacturing: "Produksi",
  bom: "Bill of Material",
  maintenance: "Maintenance",
  qc: "Quality Control (QC)",
  qa: "Quality Assurance (QA)",
  product: "Produk",
  customers: "Pelanggan",
  suppliers: "Vendor",
  pricing: "TOP & Pajak",
  finance: "Keuangan",
  banking: "Kas & Bank",
  assets: "Aktiva Tetap",
  commission: "Komisi",
  contracts: "Kontrak",
  hrm: "SDM / HRIS",
  payroll: "Payroll",
  recruitment: "Rekrutmen",
  lms: "LMS / Training",
  crm: "CRM",
  pos: "POS",
  users: "Pengguna",
  rbac: "Role & Hak Akses",
  company: "Perusahaan",
  tenant: "Tenant",
  project: "Proyek",
  goals: "Goals",
  support: "Support",
  device: "Perangkat",
  collaboration: "Kolaborasi",
  docflow: "Docflow",
  integration: "Integrasi",
  report: "Laporan",
};

export function getModuleLabel(mod?: string): string {
  if (!mod) return "-";
  const key = mod.toLowerCase();
  return MODULE_DISPLAY_LABELS[key] || mod;
}

export function getActionLabel(action?: string, method?: string): string {
  const act = (action || "").toUpperCase();
  if (act === "CREATE") return "Tambah";
  if (act === "UPDATE") return "Ubah";
  if (act === "DELETE") return "Hapus";
  if (method === "POST") return "Tambah";
  if (method === "DELETE") return "Hapus";
  return "Ubah";
}

export function formatDiffValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "boolean") return value ? "Ya" : "Tidak";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function toQueryParams(params?: ActivityLogFilterParams): Record<string, string | number | undefined> {
  if (!params) return {};
  return {
    page: params.page,
    perPage: params.perPage,
    search: params.search || undefined,
    module: params.module || undefined,
    action: params.action || undefined,
    userEmail: params.userEmail || undefined,
    entityTable: params.entityTable || undefined,
    entityId: params.entityId || undefined,
    from: params.from || undefined,
    to: params.to || undefined,
  };
}

export const activityLogApi = {
  list: async (params?: ActivityLogFilterParams): Promise<ApiResponse<ActivityLogItem[]>> => {
    return apiClient<ActivityLogItem[]>("/activity-logs", { params: toQueryParams(params) });
  },

  getById: async (id: string): Promise<ApiResponse<ActivityLogDetail>> => {
    return apiClient<ActivityLogDetail>(`/activity-logs/${encodeURIComponent(id)}`);
  },

  reportSummary: async (params?: ActivityLogFilterParams): Promise<ApiResponse<DataChangeReportSummary>> => {
    return apiClient<DataChangeReportSummary>("/activity-logs/report/summary", { params: toQueryParams(params) });
  },

  exportCsv: async (params?: ActivityLogFilterParams): Promise<void> => {
    const qs = new URLSearchParams();
    Object.entries(toQueryParams(params)).forEach(([k, v]) => {
      if (v !== undefined && v !== "") qs.append(k, String(v));
    });
    const url = `${API_BASE_URL}/activity-logs/report/export${qs.toString() ? `?${qs.toString()}` : ""}`;
    const token = typeof window !== "undefined" ? localStorage.getItem("one_erp_token") : null;
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error("Gagal mengekspor laporan CSV");
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    const rangeTag = params?.from || params?.to ? `-${params.from || "awal"}-${params.to || "akhir"}` : "";
    a.download = `laporan-perubahan-data${rangeTag}.csv`;
    a.click();
    URL.revokeObjectURL(objUrl);
  },

  listNotificationRules: async (): Promise<ApiResponse<NotificationRulesPayload>> => {
    return apiClient<NotificationRulesPayload>("/activity-logs/notification-rules");
  },

  upsertNotificationRule: async (payload: UpsertNotificationRuleInput): Promise<ApiResponse<DataChangeNotificationRule>> => {
    return apiClient<DataChangeNotificationRule>("/activity-logs/notification-rules", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  deleteNotificationRule: async (module: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/activity-logs/notification-rules/${encodeURIComponent(module)}`, {
      method: "DELETE",
    });
  },
};
