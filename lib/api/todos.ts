import { apiClient } from "./client";
import { downloadFromApi } from "@/lib/utils/download";

export type TodoStatus = "todo" | "in_progress" | "done";
export type TodoPriority = "low" | "medium" | "high";
export type TodoVisibility = "public" | "private";
export type TodoScope = "mine" | "assigned" | "team";

export interface Todo {
  id: string;
  userId: string;
  userName: string;
  assignedBy?: string;
  assignedByName?: string;
  title: string;
  description: string;
  status: TodoStatus;
  priority: TodoPriority;
  dueDate: string;
  visibility: TodoVisibility;
  overdue: boolean;
  commentCount: number;
  createdAt: string;
  editedByOwnerAt?: string;
  deletedByOwnerAt?: string;
  canEdit: boolean;
  canChangeStatus: boolean;
  canComment: boolean;
  canViewHistory: boolean;
}

export interface TodoPerson {
  id: string;
  name: string;
  email: string;
}

export interface TodoContext {
  userId: string;
  isOwner: boolean;
  assignees: TodoPerson[];
}

export interface TodoComment {
  id: string;
  userId: string;
  userName: string;
  body: string;
  hidden: boolean;
  createdAt: string;
  editedAt?: string;
  editedByOwnerAt?: string;
  deletedByOwnerAt?: string;
  attachments: { id: string; fileName: string; contentType: string; size: number }[];
  canEdit: boolean;
}

export interface TodoRevision {
  id: string;
  commentId?: string;
  actorName: string;
  action: "edit" | "delete";
  field: string;
  oldValue: string;
  newValue: string;
  createdAt: string;
}

export interface TodoSummary {
  userId: string;
  userName: string;
  todo: number;
  inProgress: number;
  done: number;
  overdue: number;
}

export interface TodoInput {
  assigneeId?: string;
  title: string;
  description: string;
  status: TodoStatus;
  priority: TodoPriority;
  dueDate: string;
  visibility: TodoVisibility;
}

export interface TodoPage {
  items: Todo[];
  meta: { currentPage: number; totalPages: number; totalItems: number };
}

const json = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const todoApi = {
  context: () => apiClient<TodoContext>("/todos/context"),
  monitoring: () => apiClient<TodoSummary[]>("/todos/monitoring"),
  list: (params: { scope: TodoScope; userId?: string; status?: string; search?: string; page?: number; perPage?: number }) =>
    apiClient<TodoPage>("/todos", { params }),
  get: (id: string) => apiClient<Todo>(`/todos/${id}`),
  create: (data: TodoInput) => apiClient<Todo>("/todos", json("POST", data)),
  update: (id: string, data: Partial<TodoInput>) => apiClient<Todo>(`/todos/${id}`, json("PUT", data)),
  remove: (id: string) => apiClient(`/todos/${id}`, json("DELETE")),
  revisions: (id: string) => apiClient<TodoRevision[]>(`/todos/${id}/revisions`),
  comments: (id: string) => apiClient<TodoComment[]>(`/todos/${id}/comments`),
  addComment: (id: string, body: string, files: File[]) => {
    const form = new FormData();
    form.append("body", body);
    files.forEach((f) => form.append("files", f));
    return apiClient<TodoComment>(`/todos/${id}/comments`, { method: "POST", body: form });
  },
  updateComment: (id: string, commentId: string, body: string) =>
    apiClient(`/todos/${id}/comments/${commentId}`, json("PUT", { body })),
  removeComment: (id: string, commentId: string) => apiClient(`/todos/${id}/comments/${commentId}`, json("DELETE")),
  download: (attachmentId: string, fileName: string) => downloadFromApi(`/todos/attachments/${attachmentId}`, fileName),
};
