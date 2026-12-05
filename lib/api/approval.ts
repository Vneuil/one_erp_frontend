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
  documentType: string;
  name: string;
  minAmount: number;
  maxAmount?: number | null;
  levels: WorkflowLevel[];
}

export interface UpdateWorkflowInput {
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
  actedByName?: string;
  actedAt?: string;
  comments?: string;
}

export interface ApprovalRequest {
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
};
