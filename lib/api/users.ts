import { apiClient, ApiResponse } from "./client";

export interface UserItem {
  id: string;
  name: string;
  email: string;
  role: "admin" | "manager" | "staff";
  roleId?: string | null;
  roleIds?: string[];
  roleName?: string;
  roleNames?: string[];
  isActive: boolean;
  hasLoggedIn?: boolean;
  signatureKey?: string;
  employeeId?: string | null;
  employeeNip?: string;
  department?: string;
  position?: string;
  employeeStatus?: string;
  createdAt?: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: "admin" | "manager" | "staff";
  roleId?: string | null;
  roleIds?: string[];
}

export interface UpdateUserInput {
  name?: string;
  role?: UserItem["role"];
  isActive?: boolean;
}

export const usersApi = {
  list: async (params?: { page?: number; perPage?: number }): Promise<ApiResponse<UserItem[]>> => {
    return apiClient<UserItem[]>("/users", { params });
  },
  create: async (data: CreateUserInput): Promise<ApiResponse<UserItem>> => {
    return apiClient<UserItem>("/users", { method: "POST", body: JSON.stringify(data) });
  },
  update: async (id: string, data: UpdateUserInput): Promise<ApiResponse<UserItem>> => {
    return apiClient<UserItem>(`/users/${id}`, { method: "PUT", body: JSON.stringify(data) });
  },
  assignRoles: async (id: string, roleIds: string[]): Promise<ApiResponse<UserItem>> => {
    return apiClient<UserItem>(`/users/${id}/roles`, { method: "PUT", body: JSON.stringify({ roleIds }) });
  },
  assignRole: async (id: string, roleId: string | null): Promise<ApiResponse<UserItem>> => {
    return apiClient<UserItem>(`/users/${id}/roles`, {
      method: "PUT",
      body: JSON.stringify({ roleIds: roleId ? [roleId] : [] }),
    });
  },
  uploadSignature: async (userId: string, file: File): Promise<ApiResponse<UserItem>> => {
    const form = new FormData();
    form.append("file", file);
    return apiClient<UserItem>(`/users/${userId}/signature`, {
      method: "POST",
      body: form,
    });
  },
  deleteSignature: async (userId: string): Promise<ApiResponse<UserItem>> => {
    return apiClient<UserItem>(`/users/${userId}/signature`, {
      method: "DELETE",
    });
  },
};
