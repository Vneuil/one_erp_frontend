import { apiClient, ApiResponse } from "./client";

export type CustomerType = "B2B" | "B2C" | "B2B&B2C";

/** Pilihan dropdown Tipe Pelanggan. Kode: B2B-0001, B2C-0001, MIX-0001 (campuran). */
export const CUSTOMER_TYPE_OPTIONS: { value: CustomerType; label: string }[] = [
  { value: "B2B", label: "B2B · Perusahaan" },
  { value: "B2C", label: "B2C · Perorangan" },
  { value: "B2B&B2C", label: "B2B & B2C · Campuran" },
];

export interface CustomerAddress {
  id?: string;
  label: string;
  recipientName?: string;
  phone?: string;
  address: string;
  city?: string;
  province?: string;
  postalCode?: string;
  isDefault: boolean;
}

export interface CustomerItem {
  id: string;
  code: string;
  /** Kode dibuat otomatis: B2B-0001, B2C-0001, MIX-0001 (campuran). */
  customerType: CustomerType;
  customerTypeId?: string;
  customerTypeName?: string;
  paymentTermId?: string;
  paymentTermName?: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city?: string;
  countryId?: string;
  countryName?: string;
  currencyId?: string;
  currencyCode?: string;
  saleType?: "local" | "export";
  cityId?: string;
  province?: string;
  postalCode?: string;
  /** NPWP (15/16 digits) and NIK (16 digits); the buyer identity on Faktur Pajak. */
  npwp?: string;
  nik?: string;
  segment: string;
  status: string;
  contactPerson?: string;
  contactPhone?: string;
  contactMobile?: string;
  contactWhatsapp?: string;
  /** Delivery addresses; may differ from the office address. */
  shippingAddresses: CustomerAddress[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CountryItem {
  id: string;
  name: string;
  currencyId?: string;
  currencyCode?: string;
}

/** A city belongs to exactly one country (one country, many cities). */
export interface CityItem {
  id: string;
  countryId: string;
  name: string;
}

export const NIL_UUID = "00000000-0000-0000-0000-000000000000";

export interface CreateCustomerInput {
  /** Diabaikan server: kode dibuat otomatis. */
  code?: string;
  customerType: CustomerType;
  customerTypeId?: string;
  customerTypeName?: string;
  paymentTermId?: string;
  paymentTermName?: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city?: string;
  /** Update: zero UUID (00000000-0000-0000-0000-000000000000) clears the country. */
  countryId?: string;
  countryName?: string;
  /** Update: zero UUID clears the currency link. */
  currencyId?: string;
  currencyCode?: string;
  saleType?: "local" | "export";
  /** Update: zero UUID clears the city link. */
  cityId?: string;
  province?: string;
  postalCode?: string;
  npwp?: string;
  nik?: string;
  segment?: string;
  status?: string;
  contactPerson?: string;
  contactPhone?: string;
  contactMobile?: string;
  contactWhatsapp?: string;
  shippingAddresses?: CustomerAddress[];
}

export const customersApi = {
  list: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<CustomerItem[]>> => {
    return apiClient<CustomerItem[]>("/customers", { params });
  },

  getById: async (id: string): Promise<ApiResponse<CustomerItem>> => {
    return apiClient<CustomerItem>(`/customers/${id}`);
  },

  create: async (data: CreateCustomerInput): Promise<ApiResponse<CustomerItem>> => {
    return apiClient<CustomerItem>("/customers", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: Partial<CreateCustomerInput>): Promise<ApiResponse<CustomerItem>> => {
    return apiClient<CustomerItem>(`/customers/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  /** Deactivate / reactivate (Manager+). Preferred over delete. */
  setStatus: async (id: string, status: "Active" | "Inactive"): Promise<ApiResponse<CustomerItem>> =>
    apiClient<CustomerItem>(`/customers/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),

  delete: async (id: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/customers/${id}`, {
      method: "DELETE",
    });
  },

  listCountries: async (): Promise<ApiResponse<CountryItem[]>> => apiClient<CountryItem[]>("/customer-countries"),
  createCountry: async (name: string, currencyId?: string): Promise<ApiResponse<CountryItem>> =>
    apiClient<CountryItem>("/customer-countries", {
      method: "POST",
      body: JSON.stringify({ name, ...(currencyId ? { currencyId } : {}) }),
    }),
  updateCountry: async (id: string, name: string, currencyId?: string): Promise<ApiResponse<CountryItem>> =>
    apiClient<CountryItem>(`/customer-countries/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        name,
        ...(currencyId !== undefined ? { currencyId: currencyId || NIL_UUID } : {}),
      }),
    }),
  listCities: async (countryId?: string): Promise<ApiResponse<CityItem[]>> =>
    apiClient<CityItem[]>("/customer-cities", { params: countryId ? { countryId } : undefined }),
  createCity: async (countryId: string, name: string): Promise<ApiResponse<CityItem>> =>
    apiClient<CityItem>("/customer-cities", { method: "POST", body: JSON.stringify({ countryId, name }) }),
  updateCity: async (id: string, name: string): Promise<ApiResponse<CityItem>> =>
    apiClient<CityItem>(`/customer-cities/${id}`, { method: "PUT", body: JSON.stringify({ name }) }),
  deleteCity: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/customer-cities/${id}`, { method: "DELETE" }),
  deleteCountry: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/customer-countries/${id}`, { method: "DELETE" }),
};
