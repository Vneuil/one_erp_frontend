import { apiClient, ApiResponse } from "./client";

export interface PaymentTermItem {
  id: string;
  name: string;
  days: number;
}

export interface CustomerTypeItem {
  id: string;
  name: string;
}

export interface TaxRateItem {
  id: string;
  name: string;
  rate: number;
  isDefault: boolean;
}

export interface DeliveryTermItem {
  id: string;
  name: string;
  description?: string;
}

/** Tarif pajak awal form: PPN 12% (tarif berlaku) bila ada, lalu tarif default tenant, lalu yang pertama. */
export function pickDefaultTaxRate<T extends { rate: number; isDefault: boolean }>(list: T[]): T | undefined {
  return list.find((t) => t.rate === 12) || list.find((t) => t.isDefault) || list[0];
}

/** Pesanan Pembelian memakai PPN 11% sebagai default (permintaan klien). */
export function pickPurchaseTaxRate<T extends { rate: number; isDefault: boolean }>(list: T[]): T | undefined {
  return list.find((t) => t.rate === 11) || pickDefaultTaxRate(list);
}

export const pricingApi = {
  listPaymentTerms: async (): Promise<ApiResponse<PaymentTermItem[]>> => apiClient<PaymentTermItem[]>("/payment-terms"),
  createPaymentTerm: async (name: string, days: number): Promise<ApiResponse<PaymentTermItem>> =>
    apiClient<PaymentTermItem>("/payment-terms", { method: "POST", body: JSON.stringify({ name, days }) }),
  updatePaymentTerm: async (id: string, name: string, days: number): Promise<ApiResponse<PaymentTermItem>> =>
    apiClient<PaymentTermItem>(`/payment-terms/${id}`, { method: "PUT", body: JSON.stringify({ name, days }) }),
  deletePaymentTerm: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/payment-terms/${id}`, { method: "DELETE" }),

  listCustomerTypes: async (): Promise<ApiResponse<CustomerTypeItem[]>> => apiClient<CustomerTypeItem[]>("/customer-types"),
  createCustomerType: async (name: string): Promise<ApiResponse<CustomerTypeItem>> =>
    apiClient<CustomerTypeItem>("/customer-types", { method: "POST", body: JSON.stringify({ name }) }),
  updateCustomerType: async (id: string, name: string): Promise<ApiResponse<CustomerTypeItem>> =>
    apiClient<CustomerTypeItem>(`/customer-types/${id}`, { method: "PUT", body: JSON.stringify({ name }) }),
  deleteCustomerType: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/customer-types/${id}`, { method: "DELETE" }),

  listTaxRates: async (): Promise<ApiResponse<TaxRateItem[]>> => apiClient<TaxRateItem[]>("/tax-rates"),
  createTaxRate: async (name: string, rate: number, isDefault: boolean): Promise<ApiResponse<TaxRateItem>> =>
    apiClient<TaxRateItem>("/tax-rates", { method: "POST", body: JSON.stringify({ name, rate, isDefault }) }),
  updateTaxRate: async (id: string, name: string, rate: number, isDefault: boolean): Promise<ApiResponse<TaxRateItem>> =>
    apiClient<TaxRateItem>(`/tax-rates/${id}`, { method: "PUT", body: JSON.stringify({ name, rate, isDefault }) }),
  deleteTaxRate: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/tax-rates/${id}`, { method: "DELETE" }),

  listDeliveryTerms: async (): Promise<ApiResponse<DeliveryTermItem[]>> => apiClient<DeliveryTermItem[]>("/delivery-terms"),
  createDeliveryTerm: async (name: string, description?: string): Promise<ApiResponse<DeliveryTermItem>> =>
    apiClient<DeliveryTermItem>("/delivery-terms", { method: "POST", body: JSON.stringify({ name, description: description || "" }) }),
  updateDeliveryTerm: async (id: string, name: string, description?: string): Promise<ApiResponse<DeliveryTermItem>> =>
    apiClient<DeliveryTermItem>(`/delivery-terms/${id}`, { method: "PUT", body: JSON.stringify({ name, description: description || "" }) }),
  deleteDeliveryTerm: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/delivery-terms/${id}`, { method: "DELETE" }),
};
