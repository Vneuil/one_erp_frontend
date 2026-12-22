import { apiClient, ApiResponse } from "./client";

export interface DocumentTypeDescriptor {
  code: string;
  module: string;
  label: string;
  shortCode: string;
  requiresAmountRange: boolean;
  badgeTone: string;
  detailRoute?: string;
}

export interface WorkflowLevel {
  levelOrder: number;
  approverRoleId?: string | null;
  approverRole: string;
  stepName?: string;
}

export interface Workflow {
  /** "" = semua dokumen, "sales_order" / "non_sales_order". */
  condition?: string;
  id: string;
  documentType: string;
  name: string;
  minAmount: number;
  maxAmount?: number | null;
  isActive: boolean;
  levels: WorkflowLevel[];
  createdAt: string;
}

export interface CreateWorkflowInput {
  /** "" = semua dokumen, "sales_order" / "non_sales_order". */
  condition?: string;
  documentType: string;
  name: string;
  minAmount: number;
  maxAmount?: number | null;
  levels: WorkflowLevel[];
}

export interface UpdateWorkflowInput {
  /** "" = semua dokumen, "sales_order" / "non_sales_order". */
  condition?: string;
  documentType: string;
  name: string;
  minAmount: number;
  maxAmount?: number | null;
  isActive?: boolean;
  levels: WorkflowLevel[];
}

export interface ApprovalStep {
  id: string;
  levelOrder: number;
  approverRoleId?: string | null;
  approverRole: string;
  stepName?: string;
  status: "pending" | "approved" | "rejected";
  actedById?: string | null;
  actedByName?: string;
  actedAt?: string;
  comments?: string;
}

export interface ApprovalRequest {
  /** Sub-kelompok di Pusat Persetujuan, mis. "ATK". */
  category?: string;
  id: string;
  workflowId: string;
  documentType: string;
  documentId: string;
  documentNumber: string;
  amount: number;
  summary?: string;
  requesterName: string;
  requesterEmail?: string;
  status: "pending" | "approved" | "rejected";
  currentLevel: number;
  steps: ApprovalStep[];
  createdAt: string;
}

export interface BulkActFailure {
  requestId: string;
  documentNumber?: string;
  error: string;
}

export interface BulkActResult {
  succeeded: ApprovalRequest[];
  failed: BulkActFailure[];
  total: number;
}

async function runBulkWithFallback(
  endpoint: string,
  requestIds: string[],
  comments: string | undefined,
  singleAction: (requestId: string, comments?: string) => Promise<ApiResponse<ApprovalRequest>>
): Promise<ApiResponse<BulkActResult>> {
  try {
    return await apiClient<BulkActResult>(endpoint, {
      method: "POST",
      body: JSON.stringify({ requestIds, comments }),
    });
  } catch (err) {
    const status = (err as { status?: number } | null)?.status;
    if (status !== 404) {
      throw err;
    }

    const uniqueIds = Array.from(new Set(requestIds.filter(Boolean)));
    const succeeded: ApprovalRequest[] = [];
    const failed: BulkActFailure[] = [];

    for (const id of uniqueIds) {
      try {
        const res = await singleAction(id, comments);
        if (res.data) {
          succeeded.push(res.data);
        }
      } catch (singleErr) {
        failed.push({
          requestId: id,
          error:
            singleErr instanceof Error
              ? singleErr.message
              : "Gagal memproses dokumen.",
        });
      }
    }

    return {
      success: true,
      message: "Bulk action processed",
      data: {
        succeeded,
        failed,
        total: uniqueIds.length,
      },
    };
  }
}

export const approvalApi = {
  listDocumentTypes: async (): Promise<ApiResponse<DocumentTypeDescriptor[]>> =>
    apiClient<DocumentTypeDescriptor[]>("/approval/document-types"),

  listWorkflows: async (documentType?: string): Promise<ApiResponse<Workflow[]>> =>
    apiClient<Workflow[]>("/approval/workflows", { params: documentType ? { documentType } : undefined }),

  createWorkflow: async (data: CreateWorkflowInput): Promise<ApiResponse<Workflow>> =>
    apiClient<Workflow>("/approval/workflows", { method: "POST", body: JSON.stringify(data) }),

  updateWorkflow: async (id: string, data: UpdateWorkflowInput): Promise<ApiResponse<Workflow>> =>
    apiClient<Workflow>(`/approval/workflows/${id}`, { method: "PUT", body: JSON.stringify(data) }),

  deleteWorkflow: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/approval/workflows/${id}`, { method: "DELETE" }),

  listMyPendingApprovals: async (): Promise<ApiResponse<ApprovalRequest[]>> =>
    apiClient<ApprovalRequest[]>("/approval/requests/pending"),

  listRequests: async (params?: { page?: number; perPage?: number; documentType?: string; status?: string }): Promise<ApiResponse<ApprovalRequest[]>> =>
    apiClient<ApprovalRequest[]>("/approval/requests", { params }),

  getActiveRequestForDocument: async (documentType: string, documentId: string): Promise<ApiResponse<ApprovalRequest | null>> =>
    apiClient<ApprovalRequest | null>(`/approval/requests/document/${documentType}/${documentId}`),

  approveStep: async (requestId: string, comments?: string): Promise<ApiResponse<ApprovalRequest>> =>
    apiClient<ApprovalRequest>(`/approval/requests/${requestId}/approve`, { method: "POST", body: JSON.stringify({ comments }) }),

  rejectStep: async (requestId: string, comments?: string): Promise<ApiResponse<ApprovalRequest>> =>
    apiClient<ApprovalRequest>(`/approval/requests/${requestId}/reject`, { method: "POST", body: JSON.stringify({ comments }) }),

  bulkApproveSteps: async (requestIds: string[], comments?: string): Promise<ApiResponse<BulkActResult>> =>
    runBulkWithFallback(
      "/approval/requests/bulk-approve",
      requestIds,
      comments,
      approvalApi.approveStep
    ),

  bulkRejectSteps: async (requestIds: string[], comments?: string): Promise<ApiResponse<BulkActResult>> =>
    runBulkWithFallback(
      "/approval/requests/bulk-reject",
      requestIds,
      comments,
      approvalApi.rejectStep
    ),
};
