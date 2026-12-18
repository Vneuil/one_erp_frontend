import { apiClient, apiClientDownload, ApiResponse } from "./client";

export type BackupScope = "tenant" | "control_plane";
export type BackupTrigger = "manual" | "scheduled" | "pre_restore";
export type BackupStatus = "running" | "success" | "failed" | "pruned";
export type RestoreSource = "r2_archive" | "file_upload";

export interface BackupJobItem {
  id: string;
  companyId?: string | null;
  scope: BackupScope;
  databaseName: string;
  triggerType: BackupTrigger;
  status: BackupStatus;
  storageProvider: string;
  bucketName: string;
  objectKey: string;
  fileName: string;
  sizeBytes: number;
  sha256?: string;
  durationMs: number;
  errorMessage?: string;
  triggeredByUserId?: string | null;
  triggeredByName?: string;
  startedAt: string;
  completedAt?: string | null;
  createdAt?: string;
}

export interface BackupSettingItem {
  id?: string;
  companyId: string;
  enabled: boolean;
  scheduleTime: string;
  timezone: string;
  retentionDays: number;
  includeControlPlane: boolean;
  updatedBy?: string;
}

export interface BackupStatusResponse {
  storageEnabled: boolean;
  storageProvider: string;
  bucketName: string;
  prefix: string;
  pgDumpAvailable: boolean;
  pgDumpVersion?: string;
  pgDumpError?: string;
  psqlAvailable: boolean;
  psqlVersion?: string;
  psqlError?: string;
  isRestoring: boolean;
  maxRestoreMB: number;
  setting: BackupSettingItem;
  lastTenantBackup?: BackupJobItem | null;
  lastControlPlaneBackup?: BackupJobItem | null;
  totalSuccessCount: number;
  totalSizeBytes: number;
  nextScheduledRun?: string | null;
  runningDatabases?: string[];
}

export interface RestoreJobItem {
  id: string;
  companyId: string;
  databaseName: string;
  source: RestoreSource;
  sourceJobId?: string | null;
  sourceFileName: string;
  sourceSizeBytes: number;
  sourceSha256?: string;
  preRestoreBackupJobId?: string | null;
  status: BackupStatus;
  durationMs: number;
  errorMessage?: string;
  triggeredByUserId?: string | null;
  triggeredByName?: string;
  startedAt: string;
  completedAt?: string | null;
}

export interface RestoreJobListResponse {
  jobs: RestoreJobItem[];
  total: number;
  page: number;
  perPage: number;
}

export interface BackupJobListResponse {
  jobs: BackupJobItem[];
  total: number;
  page: number;
  perPage: number;
}

export const backupApi = {
  getStatus: (): Promise<ApiResponse<BackupStatusResponse>> =>
    apiClient<BackupStatusResponse>("/backups/status"),

  list: (params?: {
    page?: number;
    perPage?: number;
    status?: string;
    scope?: string;
    triggerType?: string;
    includeControlPlane?: boolean;
  }): Promise<ApiResponse<BackupJobListResponse>> =>
    apiClient<BackupJobListResponse>("/backups", { params }),

  runNow: (includeControlPlane = true): Promise<ApiResponse<BackupJobItem[]>> =>
    apiClient<BackupJobItem[]>("/backups/run", {
      method: "POST",
      body: JSON.stringify({ includeControlPlane }),
    }),

  download: (id: string) => apiClientDownload(`/backups/${id}/download`),

  remove: (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/backups/${id}`, { method: "DELETE" }),

  getSettings: (): Promise<ApiResponse<BackupSettingItem>> =>
    apiClient<BackupSettingItem>("/backups/settings"),

  updateSettings: (data: {
    enabled?: boolean;
    scheduleTime?: string;
    timezone?: string;
    retentionDays?: number;
    includeControlPlane?: boolean;
  }): Promise<ApiResponse<BackupSettingItem>> =>
    apiClient<BackupSettingItem>("/backups/settings", {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  prune: (): Promise<ApiResponse<{ prunedCount: number }>> =>
    apiClient<{ prunedCount: number }>("/backups/prune", {
      method: "POST",
    }),

  listRestores: (params?: {
    page?: number;
    perPage?: number;
  }): Promise<ApiResponse<RestoreJobListResponse>> =>
    apiClient<RestoreJobListResponse>("/backups/restores", { params }),

  restoreFromR2: (
    backupJobId: string,
    confirmText: string
  ): Promise<ApiResponse<RestoreJobItem>> =>
    apiClient<RestoreJobItem>("/backups/restore/from-r2", {
      method: "POST",
      body: JSON.stringify({ backupJobId, confirmText }),
    }),

  restoreFromUpload: (
    file: File,
    confirmText: string
  ): Promise<ApiResponse<RestoreJobItem>> => {
    const formData = new FormData();
    formData.append("confirmText", confirmText);
    formData.append("file", file);
    return apiClient<RestoreJobItem>("/backups/restore/upload", {
      method: "POST",
      body: formData,
    });
  },
};
