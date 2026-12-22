import { apiClient, ApiResponse } from "./client";

export interface GuestBookItem {
  id: string;
  key: string;
  name: string;
  welcomeMessage: string;
  successMessage: string;
  rules: string;
  rulesEn: string;
  notifyEmail: string;
  enableCheckout: boolean;
  isActive: boolean;
  entries: number;
}

export interface GuestEntryItem {
  id: string;
  bookId: string;
  bookName: string;
  number: number;
  name: string;
  idNumber: string;
  company: string;
  meetWho: string;
  purpose: string;
  phone: string;
  email?: string;
  notes: string;
  hasAppointment: boolean;
  approval: "pending" | "approved" | "rejected";
  approvedBy: string;
  approvedAt: string | null;
  acknowledgedAt: string | null;
  visitedAt: string;
  checkedOutAt: string | null;
}

const send = (method: string, data?: unknown) => ({ method, body: data === undefined ? undefined : JSON.stringify(data) });

export const guestbookApi = {
  books: (): Promise<ApiResponse<GuestBookItem[]>> => apiClient("/guestbook/books"),
  createBook: (d: { name: string; welcomeMessage?: string; successMessage?: string; notifyEmail?: string; enableCheckout?: boolean }): Promise<ApiResponse<GuestBookItem>> =>
    apiClient("/guestbook/books", send("POST", d)),
  updateBook: (id: string, d: Partial<Pick<GuestBookItem, "name" | "welcomeMessage" | "successMessage" | "rules" | "rulesEn" | "notifyEmail" | "isActive" | "enableCheckout">>): Promise<ApiResponse<GuestBookItem>> =>
    apiClient(`/guestbook/books/${id}`, send("PUT", d)),
  deleteBook: (id: string): Promise<ApiResponse<null>> => apiClient(`/guestbook/books/${id}`, send("DELETE")),
  entries: (params: { bookId?: string; from?: string; to?: string; search?: string; page?: number; perPage?: number }): Promise<ApiResponse<GuestEntryItem[]>> =>
    apiClient("/guestbook/entries", { params }),
  decide: (id: string, decision: "approved" | "rejected" | "pending", approver: string): Promise<ApiResponse<null>> =>
    apiClient(`/guestbook/entries/${id}/approval`, send("POST", { decision, approver })),
  checkoutEntry: (id: string): Promise<ApiResponse<null>> => apiClient(`/guestbook/entries/${id}/checkout`, send("POST")),
  deleteEntry: (id: string): Promise<ApiResponse<null>> => apiClient(`/guestbook/entries/${id}`, send("DELETE")),
};
