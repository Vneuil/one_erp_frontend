import { apiClient, ApiResponse } from "./client";

export interface GuestBookItem {
  id: string;
  key: string;
  name: string;
  welcomeMessage: string;
  successMessage: string;
  notifyEmail: string;
  enableCheckout: boolean;
  isActive: boolean;
  entries: number;
}

export interface GuestEntryItem {
  id: string;
  bookId: string;
  bookName: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  purpose: string;
  meetWho: string;
  notes: string;
  visitedAt: string;
  checkedOutAt: string | null;
}

const send = (method: string, data?: unknown) => ({ method, body: data === undefined ? undefined : JSON.stringify(data) });

export const guestbookApi = {
  books: (): Promise<ApiResponse<GuestBookItem[]>> => apiClient("/guestbook/books"),
  createBook: (d: { name: string; welcomeMessage?: string; successMessage?: string; notifyEmail?: string; enableCheckout?: boolean }): Promise<ApiResponse<GuestBookItem>> =>
    apiClient("/guestbook/books", send("POST", d)),
  updateBook: (id: string, d: Partial<Pick<GuestBookItem, "name" | "welcomeMessage" | "successMessage" | "notifyEmail" | "isActive" | "enableCheckout">>): Promise<ApiResponse<GuestBookItem>> =>
    apiClient(`/guestbook/books/${id}`, send("PUT", d)),
  deleteBook: (id: string): Promise<ApiResponse<null>> => apiClient(`/guestbook/books/${id}`, send("DELETE")),
  entries: (params: { bookId?: string; from?: string; to?: string; search?: string; page?: number; perPage?: number }): Promise<ApiResponse<GuestEntryItem[]>> =>
    apiClient("/guestbook/entries", { params }),
  checkoutEntry: (id: string): Promise<ApiResponse<null>> => apiClient(`/guestbook/entries/${id}/checkout`, send("POST")),
  deleteEntry: (id: string): Promise<ApiResponse<null>> => apiClient(`/guestbook/entries/${id}`, send("DELETE")),
};
