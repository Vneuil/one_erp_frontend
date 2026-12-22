import { apiClient, ApiResponse } from "./client";

export interface RoleItem {
  id: string;
  name: string;
  description?: string;
  jobDescription: string;
  isSystem: boolean;
  createdAt: string;
}

export interface UpdateRoleInput {
  name?: string;
  description?: string;
  jobDescription: string;
}

export interface PermissionItem {
  module: string;
  canView: boolean;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canSubmit?: boolean;
  canManage?: boolean;
  /** Allows approving/rejecting/paying/posting documents in this module. */
  canApprove?: boolean;
  /** Confidential pricing access: view unit costs, totals, and selling prices. */
  canViewPrices?: boolean;
  /** Permission to modify prices/costs. */
  canEditPrices?: boolean;
}

export interface RoleWithPermissions {
  role: RoleItem;
  permissions: PermissionItem[];
}

export interface MyPermissionsResponse {
  roles: RoleItem[];
  roleIds: string[];
  roleNames: string[];
  permissions: PermissionItem[];
  isFullAccess: boolean;
}

export interface MenuAccessUser {
  id: string;
  name: string;
  isFullAccess: boolean;
  viewableModules: string[];
}

export interface CompanyMenuAccessResponse {
  users: MenuAccessUser[];
}

export const rbacApi = {
  listRoles: async (): Promise<ApiResponse<RoleItem[]>> => apiClient<RoleItem[]>("/rbac/roles"),

  createRole: async (name: string, description: string, jobDescription: string): Promise<ApiResponse<RoleItem>> =>
    apiClient<RoleItem>("/rbac/roles", { method: "POST", body: JSON.stringify({ name, description, jobDescription }) }),

  updateRole: async (id: string, data: UpdateRoleInput): Promise<ApiResponse<RoleItem>> =>
    apiClient<RoleItem>(`/rbac/roles/${id}`, { method: "PUT", body: JSON.stringify(data) }),

  deleteRole: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/rbac/roles/${id}`, { method: "DELETE" }),

  getRolePermissions: async (id: string): Promise<ApiResponse<RoleWithPermissions>> =>
    apiClient<RoleWithPermissions>(`/rbac/roles/${id}/permissions`),

  getMyPermissions: async (): Promise<ApiResponse<MyPermissionsResponse>> =>
    apiClient<MyPermissionsResponse>("/rbac/my-permissions"),

  getMenuAccess: async (): Promise<ApiResponse<CompanyMenuAccessResponse>> =>
    apiClient<CompanyMenuAccessResponse>("/rbac/menu-access"),

  setRolePermissions: async (id: string, permissions: PermissionItem[]): Promise<ApiResponse<PermissionItem[]>> =>
    apiClient<PermissionItem[]>(`/rbac/roles/${id}/permissions`, {
      method: "PUT",
      body: JSON.stringify({ permissions }),
    }),

  listModules: async (): Promise<ApiResponse<string[]>> => apiClient<string[]>("/rbac/modules"),
};
