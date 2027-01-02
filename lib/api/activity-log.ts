import { API_BASE_URL, apiClient, ApiResponse } from "./client";

export interface FieldChangeItem {
  field: string;
  label: string;
  oldValue: unknown;
  newValue: unknown;
}

export interface ActivityLogItem {
  id: string;
  requestId?: string;
  userEmail: string;
  userName?: string;
  actorType?: "user" | "ai" | "public" | "webhook" | "device" | "system" | string;
  method: string;
  path: string;
  queryParams?: string;
  module: string;
  statusCode: number;
  durationMs: number;
  ipAddress?: string;
  userAgent?: string;
  action: "CREATE" | "READ" | "UPDATE" | "DELETE" | "AUTH" | string;
  subAction?: string;
  entityTable?: string;
  entityId?: string;
  entityLabel?: string;
  parentEntityTable?: string;
  parentEntityId?: string;
  summary?: string;
  changes?: FieldChangeItem[];
  changedCount: number;
  notifiedCount: number;
  viaAi?: boolean;
  aiActionId?: string;
  aiChannel?: string;
  createdAt: string;
}

export interface ActivityLogDetail extends ActivityLogItem {
  beforeData?: Record<string, unknown>;
  afterData?: Record<string, unknown>;
  relatedLogs?: ActivityLogItem[];
}

export interface ActivityLogFilterParams {
  page?: number;
  perPage?: number;
  search?: string;
  module?: string;
  action?: string;
  subAction?: string;
  actorType?: string;
  userEmail?: string;
  entityTable?: string;
  entityId?: string;
  requestId?: string;
  includeChildren?: boolean;
  onlyMutations?: boolean;
  from?: string;
  to?: string;
}

export interface ModuleChangeStat {
  module: string;
  total: number;
  create: number;
  read: number;
  update: number;
  delete: number;
  auth: number;
}

export interface UserChangeStat {
  userEmail: string;
  userName: string;
  total: number;
  create: number;
  read: number;
  update: number;
  delete: number;
  auth: number;
}

export interface DailyChangeStat {
  date: string;
  total: number;
  create: number;
  read: number;
  update: number;
  delete: number;
  auth: number;
}

export interface DataChangeReportSummary {
  totalChanges: number;
  totalCreate: number;
  totalRead: number;
  totalUpdate: number;
  totalDelete: number;
  totalAuth: number;
  uniqueUsers: number;
  uniqueModules: number;
  serverErrorCount?: number;
  byModule: ModuleChangeStat[];
  byUser: UserChangeStat[];
  byDay: DailyChangeStat[];
  availableModules: string[];
  availableUsers: string[];
  availableSubActions?: string[];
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
  "trade-invoices": "PI / SC / CI",
  "packing-lists": "Packing List",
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
  salesman: "Salesman",
  shipping: "Pengiriman",
  pricing: "TOP & Pajak",
  approval: "Persetujuan",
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
  omnichannel: "Omnichannel",
  marketplace: "Marketplace",
  pos: "POS",
  loyalty: "Loyalty",
  users: "Pengguna",
  rbac: "Role & Hak Akses",
  company: "Perusahaan",
  tenant: "Tenant / Cabang",
  backup: "Backup & Restore",
  platform: "Platform",
  checkout: "Checkout",
  "ai-assistant": "AI Assistant",
  auth: "Autentikasi",
  project: "Proyek",
  goals: "Goals / OKR",
  support: "Support",
  device: "Perangkat",
  collaboration: "Kolaborasi",
  docflow: "Docflow",
  guestbook: "Buku Tamu",
  guesthygiene: "Higiene Tamu",
  integration: "Integrasi",
  report: "Laporan",
  "system-logs": "System Logs",
};

export const SUB_ACTION_LABELS: Record<string, string> = {
  CREATE: "Tambah",
  READ_LIST: "Lihat Daftar",
  READ_DETAIL: "Lihat Detail",
  SEARCH: "Cari / Hitung",
  REPORT: "Lihat Laporan",
  EXPORT: "Ekspor File",
  PRINT: "Cetak / Print",
  DOWNLOAD: "Unduh File",
  UPDATE: "Ubah Data",
  APPROVE: "Setujui / Verifikasi",
  REJECT: "Tolak",
  POST: "Posting / Kunci",
  VOID: "Batal / Buka Kunci",
  DELETE: "Hapus",
  LOGIN: "Login Berhasil",
  LOGIN_FAILED: "Login Gagal",
  LOGOUT: "Logout",
  REGISTER: "Registrasi",
  PASSWORD_CHANGE: "Ubah Password",
  PASSWORD_RESET: "Reset Password",
  SWITCH_COMPANY: "Pindah Perusahaan",
  PUBLIC_SUBMIT: "Submit Publik",
  WEBHOOK: "Webhook",
  DEVICE_SYNC: "Sync Mesin",
};

export const ACTOR_TYPE_LABELS: Record<string, string> = {
  user: "Pengguna",
  ai: "via AI",
  public: "Form Publik",
  webhook: "Webhook",
  device: "Mesin Absensi",
  system: "Sistem",
};

export function getModuleLabel(mod?: string): string {
  if (!mod) return "-";
  const key = mod.toLowerCase();
  return MODULE_DISPLAY_LABELS[key] || mod;
}

export function getActionLabel(action?: string, method?: string): string {
  const act = (action || "").toUpperCase();
  if (act === "CREATE") return "Tambah";
  if (act === "READ") return "Baca";
  if (act === "UPDATE") return "Ubah";
  if (act === "DELETE") return "Hapus";
  if (act === "AUTH") return "Auth";
  const m = (method || "").toUpperCase();
  if (m === "GET" || m === "HEAD" || m === "CLIENT") return "Baca";
  if (m === "POST") return "Tambah";
  if (m === "DELETE") return "Hapus";
  return "Ubah";
}

export function getSubActionLabel(subAction?: string): string {
  if (!subAction) return "";
  const key = subAction.toUpperCase();
  return SUB_ACTION_LABELS[key] || subAction;
}

export function getActorTypeLabel(actorType?: string, viaAi?: boolean): string {
  if (viaAi) return "via AI";
  if (!actorType) return "Pengguna";
  return ACTOR_TYPE_LABELS[actorType.toLowerCase()] || actorType;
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

export function toActivityQueryParams(
  params?: ActivityLogFilterParams
): Record<string, string | number | boolean | undefined> {
  if (!params) return {};
  return {
    page: params.page,
    perPage: params.perPage,
    search: params.search || undefined,
    module: params.module || undefined,
    action: params.action || undefined,
    subAction: params.subAction || undefined,
    actorType: params.actorType || undefined,
    userEmail: params.userEmail || undefined,
    entityTable: params.entityTable || undefined,
    entityId: params.entityId || undefined,
    requestId: params.requestId || undefined,
    includeChildren: params.includeChildren ? "true" : undefined,
    onlyMutations: params.onlyMutations ? "true" : undefined,
    from: params.from || undefined,
    to: params.to || undefined,
  };
}

export const activityLogApi = {
  list: async (params?: ActivityLogFilterParams): Promise<ApiResponse<ActivityLogItem[]>> => {
    return apiClient<ActivityLogItem[]>("/activity-logs", { params: toActivityQueryParams(params) });
  },

  getById: async (id: string): Promise<ApiResponse<ActivityLogDetail>> => {
    return apiClient<ActivityLogDetail>(`/activity-logs/${encodeURIComponent(id)}`);
  },

  reportSummary: async (params?: ActivityLogFilterParams): Promise<ApiResponse<DataChangeReportSummary>> => {
    return apiClient<DataChangeReportSummary>("/activity-logs/report/summary", { params: toActivityQueryParams(params) });
  },

  exportCsv: async (params?: ActivityLogFilterParams): Promise<void> => {
    const qs = new URLSearchParams();
    Object.entries(toActivityQueryParams(params)).forEach(([k, v]) => {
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
    a.download = `system-logs-crud${rangeTag}.csv`;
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
