import { apiClient, apiClientDownload, ApiResponse } from "./client";

export interface SalesOrderLine {
  id: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface SalesOrderLineInput {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export interface SalesOrderItem {
  id: string;
  orderNumber: string;
  customerId?: string;
  customerName: string;
  paymentTermId?: string;
  paymentTerm?: string;
  dueDate?: string;
  taxRateId?: string;
  vatRate?: number;
  vatAmount?: number;
  totalAmount: number;
  currency?: string;
  exchangeRate?: number;
  /** Order value in the company base currency (IDR). */
  baseAmount?: number;
  saleType?: "local" | "export";
  emklCost?: number;
  freightCost?: number;
  transportCost?: number;
  status: string;
  paymentStatus: string;
  channel: string;
  orderDate: string;
  createdByEmail?: string;
  marketplacePlatform?: string;
  marketplaceOrderId?: string;
  warehouseId?: string | null;
  customerPoNumber?: string;
  customerPoAttachment?: string;
  dpPaid?: boolean;
  dpPercent?: number;
  dpAmount?: number;
  invoiceDocType?: string;
  invoiceDocAttachment?: string;
  invoiceDocNumber?: string;
  shippingAddress?: string;
  shippingCourier?: string;
  deliveryDate?: string;
  packagingAvailability?: PackagingAvailability;
  coaStatus?: CoaStatus;
  productionStatus?: ProductionStatus;
  /** PPN switched off for this order (e.g. export). */
  vatExempt?: boolean;
  revision?: number;
  rejectionReason?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  lines?: SalesOrderLine[];
  createdAt?: string;
}

export type PackagingAvailability = "pending" | "available" | "partial" | "unavailable";
export type CoaStatus = "not_required" | "pending" | "ready";
export type ProductionStatus = "not_started" | "in_production" | "completed";

export interface SalesOrderRevision {
  id: string;
  salesOrderId: string;
  revision: number;
  changedBy: string;
  reason: string;
  totalAmount: number;
  /** JSON of the previous line items. */
  linesJson: string;
  createdAt: string;
}

export interface UpdateSalesOrderInput {
  customerId?: string;
  customerName: string;
  paymentTermId?: string;
  paymentTerm?: string;
  dueDate?: string;
  taxRateId?: string;
  vatRate?: number;
  vatAmount?: number;
  customerPoNumber?: string;
  customerPoAttachment?: string;
  dpPaid?: boolean;
  dpPercent?: number;
  dpAmount?: number;
  invoiceDocType?: string;
  invoiceDocAttachment?: string;
  invoiceDocNumber?: string;
  shippingAddress?: string;
  shippingCourier?: string;
  deliveryDate?: string;
  packagingAvailability?: PackagingAvailability;
  coaStatus?: CoaStatus;
  productionStatus?: ProductionStatus;
  vatExempt?: boolean;
  saleType?: "local" | "export";
  exchangeRate?: number;
  emklCost?: number;
  freightCost?: number;
  transportCost?: number;
  /** Required by the server when line items change on a submitted order. */
  revisionReason?: string;
  lines: SalesOrderLineInput[];
}

export interface CreateSalesOrderInput {
  orderNumber?: string;
  customerId?: string;
  customerName: string;
  paymentTermId?: string;
  paymentTerm?: string;
  dueDate?: string;
  taxRateId?: string;
  vatRate?: number;
  vatAmount?: number;
  totalAmount: number;
  currency?: string;
  exchangeRate?: number;
  saleType?: "local" | "export";
  emklCost?: number;
  freightCost?: number;
  transportCost?: number;
  channel?: string;
  paymentStatus?: string;
  status?: string;
  warehouseId?: string;
  customerPoNumber?: string;
  customerPoAttachment?: string;
  dpPaid?: boolean;
  dpPercent?: number;
  dpAmount?: number;
  invoiceDocType?: string;
  invoiceDocAttachment?: string;
  invoiceDocNumber?: string;
  shippingAddress?: string;
  shippingCourier?: string;
  deliveryDate?: string;
  packagingAvailability?: PackagingAvailability;
  coaStatus?: CoaStatus;
  productionStatus?: ProductionStatus;
  vatExempt?: boolean;
  lines?: SalesOrderLineInput[];
}

export interface QuotationLineInput {
  productId?: string;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
}

export interface QuotationLine extends QuotationLineInput {
  id: string;
  subtotal: number;
}

export interface QuotationItem {
  leadId?: string;
  customerId?: string;
  customerPoId?: string;
  customerPoNumber?: string;
  lines?: QuotationLine[];
  id: string;
  quotationNumber: string;
  customerName: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  vatRate?: number;
  vatAmount?: number;
  vatExempt?: boolean;
  totalAmount: number;
  currency?: string;
  status: string;
  validUntil: string;
  notes?: string;
  cancellationReason?: string;
  parentQuotationId?: string;
  parentQuotationNumber?: string;
  revisionNumber?: number;
  isSuperseded?: boolean;
  createdById?: string | null;
  createdByName?: string;
  createdAt?: string;
}

export interface CreateQuotationInput {
  leadId?: string;
  customerId?: string;
  customerPoId?: string;
  customerPoNumber?: string;
  lines: QuotationLineInput[];
  quotationNumber?: string;
  customerName: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  vatRate?: number;
  vatAmount?: number;
  vatExempt?: boolean;
  totalAmount: number;
  currency?: string;
  validUntil?: string;
  notes?: string;
  parentQuotationId?: string;
  parentQuotationNumber?: string;
  revisionNumber?: number;
}

export interface UpdateQuotationInput {
  customerId?: string;
  customerPoId?: string;
  customerPoNumber?: string;
  lines?: QuotationLineInput[];
  customerName?: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  vatRate?: number;
  vatAmount?: number;
  vatExempt?: boolean;
  currency?: string;
  validUntil?: string;
  status?: string;
  notes?: string;
  isSuperseded?: boolean;
  parentQuotationId?: string;
  parentQuotationNumber?: string;
  revisionNumber?: number;
}

export interface CustomerPOLineInput {
  productId?: string;
  productName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  notes?: string;
}

export interface CustomerPOLine extends CustomerPOLineInput {
  id: string;
  customerPoId: string;
  subtotal: number;
}

export interface CustomerPOItem {
  id: string;
  poNumber: string;
  customerId?: string;
  customerName: string;
  poDate: string;
  attachment?: string;
  currency: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  vatRate?: number;
  vatAmount?: number;
  totalAmount: number;
  status: "Draft" | "Revised" | "PendingApproval" | "Pending" | "Rejected" | "Agreed" | "Negotiating" | "Cancelled";
  createdByEmail?: string;
  notes?: string;
  quotationId?: string;
  quotationNumber?: string;
  tradeInvoiceId?: string;
  tradeInvoiceNumber?: string;
  lines: CustomerPOLine[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCustomerPOInput {
  poNumber: string;
  customerId?: string;
  customerName: string;
  poDate?: string;
  attachment?: string;
  currency?: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  vatRate?: number;
  vatAmount?: number;
  notes?: string;
  lines: CustomerPOLineInput[];
}

export interface UpdateCustomerPOInput {
  poNumber?: string;
  customerId?: string;
  customerName?: string;
  poDate?: string;
  attachment?: string;
  currency?: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  vatRate?: number;
  vatAmount?: number;
  notes?: string;
  status?: string;
  lines?: CustomerPOLineInput[];
}

export interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  customerId?: string;
  customerName: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  invoiceDate: string;
  dueDate: string;
  currency?: string;
  exchangeRate?: number;
  baseTotal?: number;
  totalAmount: number;
  subtotal?: number;
  discountAmount?: number;
  additionalCost?: number;
  emklCost?: number;
  freightCost?: number;
  transportCost?: number;
  saleType?: "local" | "export";
  roundingAmount?: number;
  /** DPP and PPN; zero for invoices without PPN. */
  taxBase?: number;
  dppOtherValue?: number;
  vatRate?: number;
  vatOtherValueBase?: boolean;
  vatAmount?: number;
  paidAmount: number;
  creditedAmount?: number;
  outstanding: number;
  status: string;
  createdByEmail?: string;
  approvedById?: string | null;
  approvedByName?: string;
  approvedAt?: string;
  rejectionReason?: string;
  salesOrderId?: string | null;
  bankAccountId?: string | null;
  shippingCourier?: string;
  notes?: string;
  createdAt?: string;
}

export interface InvoicePaymentItem {
  id: string;
  number: string;
  date: string;
  cashBankAccountId?: string | null;
  currency: string;
  exchangeRate: number;
  totalFc: number;
  total: number;
  settledInvoiceAmount: number;
  paymentMethod?: string;
  referenceNo?: string;
  status: string;
  voided: boolean;
  voidReason?: string;
  createdAt?: string;
}

export interface RecordInvoicePaymentInput {
  amount: number;
  cashBankAccountId?: string;
  date?: string;
  exchangeRate?: number;
  amountIdr?: number;
  paymentMethod?: string;
  referenceNo?: string;
  notes?: string;
}

export interface BillingTermItem {
  id: string;
  salesOrderId: string;
  seq: number;
  label: string;
  percent: number;
  amount: number;
  dueDate: string;
  invoiceId?: string | null;
  status: "scheduled" | "invoiced";
}

export interface BillingTermInput {
  label?: string;
  percent: number;
  dueDate?: string;
  dueInDays?: number;
}

export interface CreateInvoiceInput {
  invoiceNumber?: string;
  customerId?: string;
  customerName: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  /** Amount before adjustments; also the final total when none are given. */
  totalAmount: number;
  discountPercent?: number;
  discountAmount?: number;
  additionalCost?: number;
  emklCost?: number;
  freightCost?: number;
  transportCost?: number;
  saleType?: "local" | "export";
  roundTo?: number;
  applyVat?: boolean;
  vatRate?: number;
  vatOtherValueBase?: boolean;
  dueDate?: string;
  currency?: string;
  exchangeRate?: number;
  salesOrderId?: string;
  bankAccountId?: string;
  shippingCourier?: string;
  notes?: string;
}

export interface DeliveryLineInput {
  productId: string;
  quantity: number;
}

export interface DeliveryLineItem extends DeliveryLineInput {
  id: string;
  batchNo?: string;
}

export interface DeliveryItem {
  id: string;
  deliveryNumber: string;
  salesOrderId?: string | null;
  soNumber: string;
  customerName: string;
  deliveryDate: string;
  carrier: string;
  status: string;
  trackingNumber?: string;
  shippingCost?: number;
  emklCost?: number;
  freightCost?: number;
  transportCost?: number;
  currency?: string;
  exchangeRate?: number;
  shippingPaid?: boolean;
  containerChecklistId?: string | null;
  ccoDocumentNo?: string;
  containerNumber?: string;
  sealNumber?: string;
  driverName?: string;
  vehicleLicensePlate?: string;
  lines?: DeliveryLineItem[];
  createdAt?: string;
}

export interface CreateDeliveryInput {
  salesOrderId: string;
  containerChecklistId?: string;
  customerName: string;
  carrier?: string;
  deliveryDate?: string;
  lines: DeliveryLineInput[];
}

// Sales down payments

export interface SalesDownPaymentItem {
  id: string;
  dpNumber: string;
  salesOrderId: string;
  salesOrderNumber?: string;
  customerName: string;
  amount: number;
  appliedAmount: number;
  remainingAmount: number;
  paymentDate: string;
  paymentMethod: string;
  status: string;
  notes?: string;
  createdAt?: string;
}

export interface CreateSalesDownPaymentInput {
  salesOrderId: string;
  customerName?: string;
  amount: number;
  paymentDate?: string;
  paymentMethod?: string;
  notes?: string;
}

// Sales returns

export interface SalesReturnLineInput {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export interface SalesReturnLineItem extends SalesReturnLineInput {
  id: string;
  subtotal: number;
}

export interface SalesReturnItem {
  id: string;
  returnNo: string;
  deliveryId: string;
  customerName: string;
  returnDate: string;
  reason: string;
  status: string;
  totalAmount: number;
  creditedAmount: number;
  vatAmount: number;
  lines: SalesReturnLineItem[];
  createdAt?: string;
}

export interface CreateSalesReturnInput {
  deliveryId: string;
  returnDate?: string;
  reason?: string;
  lines: SalesReturnLineInput[];
}

export const salesApi = {
  recordShippingCost: async (
    id: string,
    data: {
      amount?: number;
      emklCost?: number;
      freightCost?: number;
      transportCost?: number;
      currency?: string;
      exchangeRate?: number;
      carrier?: string;
      trackingNumber?: string;
      paidNow?: boolean;
    }
  ): Promise<ApiResponse<DeliveryItem>> =>
    apiClient<DeliveryItem>(`/sales/deliveries/${id}/shipping-cost`, { method: "PUT", body: JSON.stringify(data) }),

  listBillingSchedule: async (orderId: string): Promise<ApiResponse<BillingTermItem[]>> =>
    apiClient<BillingTermItem[]>(`/sales/orders/${orderId}/billing-schedule`),
  setBillingSchedule: async (orderId: string, terms: BillingTermInput[]): Promise<ApiResponse<BillingTermItem[]>> =>
    apiClient<BillingTermItem[]>(`/sales/orders/${orderId}/billing-schedule`, { method: "PUT", body: JSON.stringify({ terms }) }),
  invoiceBillingTerm: async (termId: string): Promise<ApiResponse<InvoiceItem>> =>
    apiClient<InvoiceItem>(`/sales/billing-terms/${termId}/invoice`, { method: "POST" }),

  listOrders: async (params?: { page?: number; perPage?: number; search?: string; saleType?: string }): Promise<ApiResponse<SalesOrderItem[]>> => {
    return apiClient<SalesOrderItem[]>("/sales/orders", { params });
  },

  getOrder: async (id: string): Promise<ApiResponse<SalesOrderItem>> => {
    return apiClient<SalesOrderItem>(`/sales/orders/${id}`);
  },

  createOrder: async (data: CreateSalesOrderInput): Promise<ApiResponse<SalesOrderItem>> => {
    return apiClient<SalesOrderItem>("/sales/orders", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  /** Price the customer last paid for the product (0 = never, or the caller may not see prices). */
  lastSalePrice: async (customerName: string, productId: string): Promise<ApiResponse<{ unitPrice: number }>> =>
    apiClient<{ unitPrice: number }>("/sales/orders/last-price", { params: { customerName, productId } }),

  uploadAttachment: async (
    file: File
  ): Promise<ApiResponse<{ key: string; filename: string; size: number; contentType: string }>> => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient<{ key: string; filename: string; size: number; contentType: string }>(
      "/sales/orders/upload-attachment",
      {
        method: "POST",
        body: formData,
      }
    );
  },

  downloadAttachment: async (
    orderId: string
  ): Promise<{ blob: Blob; filename: string | null } | ApiResponse<unknown>> => {
    return apiClientDownload(`/sales/orders/${orderId}/attachment`);
  },

  downloadAttachmentByKey: async (
    key: string
  ): Promise<{ blob: Blob; filename: string | null } | ApiResponse<unknown>> => {
    return apiClientDownload("/sales/orders/attachment/download", {
      params: { key },
    });
  },

  attachInvoiceDocument: async (
    orderId: string,
    data: { invoiceDocType: string; invoiceDocNumber?: string; invoiceDocAttachment: string }
  ): Promise<ApiResponse<SalesOrderItem>> => {
    return apiClient<SalesOrderItem>(`/sales/orders/${orderId}/invoice-document`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  downloadInvoiceAttachment: async (
    orderId: string
  ): Promise<{ blob: Blob; filename: string | null } | ApiResponse<unknown>> => {
    return apiClientDownload(`/sales/orders/${orderId}/invoice-attachment`);
  },

  updateOrder: async (id: string, data: UpdateSalesOrderInput): Promise<ApiResponse<SalesOrderItem>> => {
    return apiClient<SalesOrderItem>(`/sales/orders/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },
  deleteOrder: async (id: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/sales/orders/${id}`, { method: "DELETE" });
  },

  listOrderRevisions: async (id: string): Promise<ApiResponse<SalesOrderRevision[]>> =>
    apiClient<SalesOrderRevision[]>(`/sales/orders/${id}/revisions`),

  submitOrder: async (id: string): Promise<ApiResponse<SalesOrderItem>> => {
    return apiClient<SalesOrderItem>(`/sales/orders/${id}/submit`, {
      method: "POST",
    });
  },

  approveOrder: async (id: string, comments?: string): Promise<ApiResponse<SalesOrderItem>> => {
    return apiClient<SalesOrderItem>(`/sales/orders/${id}/approve`, { method: "POST", body: JSON.stringify({ comments }) });
  },

  rejectOrder: async (id: string, comments?: string): Promise<ApiResponse<SalesOrderItem>> => {
    return apiClient<SalesOrderItem>(`/sales/orders/${id}/reject`, { method: "POST", body: JSON.stringify({ comments }) });
  },

  listQuotations: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<QuotationItem[]>> => {
    return apiClient<QuotationItem[]>("/sales/quotations", { params });
  },

  getQuotation: async (id: string): Promise<ApiResponse<QuotationItem>> => {
    return apiClient<QuotationItem>(`/sales/quotations/${id}`);
  },

  createQuotation: async (data: CreateQuotationInput): Promise<ApiResponse<QuotationItem>> => {
    return apiClient<QuotationItem>("/sales/quotations", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  updateQuotation: async (id: string, data: UpdateQuotationInput): Promise<ApiResponse<QuotationItem>> => {
    return apiClient<QuotationItem>(`/sales/quotations/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  convertQuotationToOrder: async (id: string): Promise<ApiResponse<SalesOrderItem>> => {
    return apiClient<SalesOrderItem>(`/sales/quotations/${id}/convert`, {
      method: "POST",
    });
  },

  cancelQuotation: async (id: string, reason?: string): Promise<ApiResponse<QuotationItem>> => {
    return apiClient<QuotationItem>(`/sales/quotations/${id}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  listInvoices: async (params?: { page?: number; perPage?: number; search?: string; saleType?: string }): Promise<ApiResponse<InvoiceItem[]>> => {
    return apiClient<InvoiceItem[]>("/sales/invoices", { params });
  },

  getInvoice: async (id: string): Promise<ApiResponse<InvoiceItem>> => {
    return apiClient<InvoiceItem>(`/sales/invoices/${id}`);
  },

  getInvoicePrintPackage: async (id: string): Promise<ApiResponse<{
    invoice: InvoiceItem;
    salesOrder?: SalesOrderItem;
    deliveries: DeliveryItem[];
    payments: InvoicePaymentItem[];
  }>> => {
    return apiClient(`/sales/invoices/${id}/print-package`);
  },

  createInvoice: async (data: CreateInvoiceInput): Promise<ApiResponse<InvoiceItem>> => {
    return apiClient<InvoiceItem>("/sales/invoices", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  updateInvoice: async (id: string, data: CreateInvoiceInput): Promise<ApiResponse<InvoiceItem>> => {
    return apiClient<InvoiceItem>(`/sales/invoices/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  submitInvoice: async (id: string): Promise<ApiResponse<InvoiceItem>> => {
    return apiClient<InvoiceItem>(`/sales/invoices/${id}/submit`, {
      method: "POST",
    });
  },

  approveInvoice: async (id: string, comments?: string): Promise<ApiResponse<InvoiceItem>> => {
    return apiClient<InvoiceItem>(`/sales/invoices/${id}/approve`, {
      method: "POST",
      body: JSON.stringify({ comments }),
    });
  },

  rejectInvoice: async (id: string, comments?: string): Promise<ApiResponse<InvoiceItem>> => {
    return apiClient<InvoiceItem>(`/sales/invoices/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ comments }),
    });
  },

  listDeliveries: async (params?: { page?: number; perPage?: number; search?: string; salesOrderId?: string }): Promise<ApiResponse<DeliveryItem[]>> => {
    return apiClient<DeliveryItem[]>("/sales/deliveries", { params });
  },

  createDelivery: async (data: CreateDeliveryInput): Promise<ApiResponse<DeliveryItem>> => {
    return apiClient<DeliveryItem>("/sales/deliveries", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  recordInvoicePayment: async (
    id: string,
    amountOrPayload: number | RecordInvoicePaymentInput
  ): Promise<ApiResponse<InvoiceItem>> => {
    const body = typeof amountOrPayload === "number" ? { amount: amountOrPayload } : amountOrPayload;
    return apiClient<InvoiceItem>(`/sales/invoices/${id}/payments`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  listInvoicePayments: async (id: string): Promise<ApiResponse<InvoicePaymentItem[]>> => {
    return apiClient<InvoicePaymentItem[]>(`/sales/invoices/${id}/payments`);
  },
  cancelInvoicePayment: async (id: string, voucherId: string, reason: string): Promise<ApiResponse<InvoiceItem>> => {
    return apiClient<InvoiceItem>(`/sales/invoices/${id}/payments/${voucherId}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  // Sales down payments
  listDownPayments: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<SalesDownPaymentItem[]>> => {
    return apiClient<SalesDownPaymentItem[]>("/sales/down-payments", { params });
  },
  createDownPayment: async (data: CreateSalesDownPaymentInput): Promise<ApiResponse<SalesDownPaymentItem>> => {
    return apiClient<SalesDownPaymentItem>("/sales/down-payments", { method: "POST", body: JSON.stringify(data) });
  },
  applyDownPayment: async (id: string, invoiceId: string): Promise<ApiResponse<SalesDownPaymentItem>> => {
    return apiClient<SalesDownPaymentItem>(`/sales/down-payments/${id}/apply`, {
      method: "POST",
      body: JSON.stringify({ invoiceId }),
    });
  },

  // Sales returns
  listReturns: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<SalesReturnItem[]>> => {
    return apiClient<SalesReturnItem[]>("/sales/returns", { params });
  },
  createReturn: async (data: CreateSalesReturnInput): Promise<ApiResponse<SalesReturnItem>> => {
    return apiClient<SalesReturnItem>("/sales/returns", { method: "POST", body: JSON.stringify(data) });
  },
};

// ---- PI / CI (Proforma / Commercial Invoice) - superadmin only ----

export type TradeKind = "PI" | "SC" | "CI";

/** PI dan Sales Contract: kesepakatan jual sebelum ditagih (bisa jadi SO dan CI). */
export const isContractKind = (kind: TradeKind) => kind === "PI" || kind === "SC";

export const TRADE_KIND_LABEL: Record<TradeKind, string> = {
  PI: "Proforma Invoice (PI)",
  SC: "Sales Contract (SC)",
  CI: "Commercial Invoice (CI)",
};

export interface TradeInvoiceLine {
  id?: string;
  productId?: string;
  itemCode?: string;
  description: string;
  countryOfOrigin?: string;
  hsCode?: string;
  netWeightKg?: number;
  unit: string;
  quantity: number;
  unitPrice: number;
  subtotal?: number;
}

export interface TradeInvoice {
  id: string;
  kind: TradeKind;
  number: string;
  customerPoId?: string;
  /** The customer's incoming PO (PO Masuk) this document answers. */
  customerPoNumber?: string;
  customerPoAttachment?: string;
  /** Down payment asked by this PI (e.g. 50%). */
  dpPercent?: number;
  dpAmount?: number;
  salesOrderId?: string;
  quotationId?: string;
  quotationNumber?: string;
  parentId?: string;
  parentNumber?: string;
  customerId?: string;
  customerName: string;
  contactPerson?: string;
  contactPhone?: string;
  bankAccountId?: string;
  billingAddress?: string;
  shippingAddress?: string;
  currency: string;
  issueDate: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  deliveryTermId?: string;
  incoterm?: string;
  shipmentSchedule?: string;
  portOfLoading?: string;
  destination?: string;
  additionalCostLabel?: string;
  additionalCost?: number;
  emklCost?: number;
  freightCost?: number;
  transportCost?: number;
  saleType?: "local" | "export";
  exchangeRate?: number;
  baseTotal?: number;
  grossWeightKg?: number;
  notes?: string;
  vatExempt: boolean;
  vatRate: number;
  subtotal: number;
  vatAmount: number;
  total: number;
  status: "draft" | "issued" | "cancelled";
  createdById?: string | null;
  createdByName?: string;
  issuedBy?: string;
  issuedById?: string | null;
  issuedByName?: string;
  issuedAt?: string;
  createdBy?: string;
  lines: TradeInvoiceLine[];
  createdAt?: string;
}

export interface CreateTradeInvoiceInput {
  kind: TradeKind;
  customerPoId?: string;
  customerPoNumber?: string;
  customerPoAttachment?: string;
  dpPercent?: number;
  /** At most one source; with none, customerName + lines are required (raised from a PO Masuk). */
  salesOrderId?: string;
  quotationId?: string;
  quotationNumber?: string;
  parentId?: string;
  customerId?: string;
  customerName?: string;
  contactPerson?: string;
  contactPhone?: string;
  bankAccountId?: string;
  billingAddress?: string;
  shippingAddress?: string;
  currency?: string;
  issueDate?: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  vatRate?: number;
  deliveryTermId?: string;
  incoterm?: string;
  shipmentSchedule?: string;
  portOfLoading?: string;
  destination?: string;
  additionalCostLabel?: string;
  additionalCost?: number;
  emklCost?: number;
  freightCost?: number;
  transportCost?: number;
  saleType?: "local" | "export";
  exchangeRate?: number;
  baseTotal?: number;
  grossWeightKg?: number;
  notes?: string;
  vatExempt?: boolean;
  lines?: TradeInvoiceLine[];
}

export interface UpdateTradeInvoiceInput {
  customerId?: string;
  customerName?: string;
  contactPerson?: string;
  contactPhone?: string;
  bankAccountId?: string;
  customerPoNumber?: string;
  dpPercent?: number;
  billingAddress?: string;
  shippingAddress?: string;
  currency?: string;
  issueDate?: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  vatRate?: number;
  vatExempt?: boolean;
  deliveryTermId?: string;
  incoterm?: string;
  shipmentSchedule?: string;
  portOfLoading?: string;
  destination?: string;
  additionalCostLabel?: string;
  additionalCost?: number;
  emklCost?: number;
  freightCost?: number;
  transportCost?: number;
  saleType?: "local" | "export";
  exchangeRate?: number;
  baseTotal?: number;
  grossWeightKg?: number;
  notes?: string;
  lines?: TradeInvoiceLine[];
}

export const tradeInvoicesApi = {
  list: (params?: { kind?: TradeKind; page?: number; perPage?: number; search?: string }): Promise<ApiResponse<TradeInvoice[]>> =>
    apiClient<TradeInvoice[]>("/sales/trade-invoices", { params }),
  get: (id: string): Promise<ApiResponse<TradeInvoice>> => apiClient<TradeInvoice>(`/sales/trade-invoices/${id}`),
  create: (data: CreateTradeInvoiceInput): Promise<ApiResponse<TradeInvoice>> =>
    apiClient<TradeInvoice>("/sales/trade-invoices", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, data: UpdateTradeInvoiceInput): Promise<ApiResponse<TradeInvoice>> =>
    apiClient<TradeInvoice>(`/sales/trade-invoices/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  issue: (id: string): Promise<ApiResponse<TradeInvoice>> =>
    apiClient<TradeInvoice>(`/sales/trade-invoices/${id}/issue`, { method: "POST" }),
  /** Turns an issued PI into a Sales Order. dpPaid=false means "DP menyusul". */
  createOrder: (id: string, data: { dpPaid: boolean; warehouseId?: string; deliveryDate?: string; shippingCourier?: string }): Promise<ApiResponse<SalesOrderItem>> =>
    apiClient<SalesOrderItem>(`/sales/trade-invoices/${id}/create-order`, { method: "POST", body: JSON.stringify(data) }),
  /** Hanya dokumen berstatus draft. */
  delete: (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/sales/trade-invoices/${id}`, { method: "DELETE" }),
  cancel: (id: string): Promise<ApiResponse<TradeInvoice>> =>
    apiClient<TradeInvoice>(`/sales/trade-invoices/${id}/cancel`, { method: "POST" }),
};

export const customerPosApi = {
  list: (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<CustomerPOItem[]>> =>
    apiClient<CustomerPOItem[]>("/sales/customer-pos", { params }),
  get: (id: string): Promise<ApiResponse<CustomerPOItem>> =>
    apiClient<CustomerPOItem>(`/sales/customer-pos/${id}`),
  create: (data: CreateCustomerPOInput): Promise<ApiResponse<CustomerPOItem>> =>
    apiClient<CustomerPOItem>("/sales/customer-pos", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, data: UpdateCustomerPOInput): Promise<ApiResponse<CustomerPOItem>> =>
    apiClient<CustomerPOItem>(`/sales/customer-pos/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/sales/customer-pos/${id}`, { method: "DELETE" }),
  submit: (id: string): Promise<ApiResponse<CustomerPOItem>> =>
    apiClient<CustomerPOItem>(`/sales/customer-pos/${id}/submit`, { method: "POST" }),
  approve: (id: string, comments?: string): Promise<ApiResponse<CustomerPOItem>> =>
    apiClient<CustomerPOItem>(`/sales/customer-pos/${id}/approve`, { method: "POST", body: JSON.stringify({ comments }) }),
  reject: (id: string, comments?: string): Promise<ApiResponse<CustomerPOItem>> =>
    apiClient<CustomerPOItem>(`/sales/customer-pos/${id}/reject`, { method: "POST", body: JSON.stringify({ comments }) }),
  agree: (id: string): Promise<ApiResponse<CustomerPOItem>> =>
    apiClient<CustomerPOItem>(`/sales/customer-pos/${id}/agree`, { method: "POST" }),
  negotiate: (id: string): Promise<ApiResponse<CustomerPOItem>> =>
    apiClient<CustomerPOItem>(`/sales/customer-pos/${id}/negotiate`, { method: "POST" }),
  cancel: (id: string): Promise<ApiResponse<CustomerPOItem>> =>
    apiClient<CustomerPOItem>(`/sales/customer-pos/${id}/cancel`, { method: "POST" }),
};

// Packing List (PL)

export type PackingListStatus = "draft" | "issued" | "cancelled";

export interface PackingListLine {
  id?: string;
  packingListId?: string;
  sortOrder?: number;
  productId?: string;
  itemCode?: string;
  description: string;
  batchNumber?: string;
  quantity: number;
  unit: string;
  netWeightKg: number;
  grossWeightKg: number;
  totalLabel?: string;
  isSample?: boolean;
}

export interface PackingList {
  id: string;
  number: string;
  tradeInvoiceId?: string;
  tradeInvoiceNumber?: string;
  salesOrderId?: string;
  customerId?: string;
  customerName?: string;
  issueDate: string;
  refNumber?: string;
  refLabel?: string;
  invoiceTo?: string;
  deliverTo?: string;
  consigneeTaxId?: string;
  consigneePhone?: string;
  notifyParty?: string;
  purchaseContract?: string;
  unloadingPort?: string;
  destination?: string;
  containerNumber?: string;
  sealNumber?: string;
  psSummary?: string;
  notes?: string;
  totalNetWeightKg: number;
  totalGrossWeightKg: number;
  sayTotalText?: string;
  status: PackingListStatus;
  createdById?: string | null;
  createdBy?: string;
  issuedById?: string | null;
  issuedBy?: string;
  issuedAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  lines?: PackingListLine[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreatePackingListInput {
  number?: string;
  tradeInvoiceId?: string;
  tradeInvoiceNumber?: string;
  salesOrderId?: string;
  customerId?: string;
  customerName?: string;
  issueDate?: string;
  refNumber?: string;
  refLabel?: string;
  invoiceTo?: string;
  deliverTo?: string;
  consigneeTaxId?: string;
  consigneePhone?: string;
  notifyParty?: string;
  purchaseContract?: string;
  unloadingPort?: string;
  destination?: string;
  containerNumber?: string;
  sealNumber?: string;
  psSummary?: string;
  notes?: string;
  sayTotalText?: string;
  lines?: PackingListLine[];
}

export type UpdatePackingListInput = Partial<CreatePackingListInput>;

export const packingListsApi = {
  list: (params?: {
    page?: number;
    perPage?: number;
    search?: string;
    status?: string;
    customerId?: string;
    tradeInvoiceId?: string;
  }): Promise<ApiResponse<PackingList[]>> =>
    apiClient<PackingList[]>("/sales/packing-lists", { params }),
  get: (id: string): Promise<ApiResponse<PackingList>> =>
    apiClient<PackingList>(`/sales/packing-lists/${id}`),
  create: (data: CreatePackingListInput): Promise<ApiResponse<PackingList>> =>
    apiClient<PackingList>("/sales/packing-lists", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: UpdatePackingListInput): Promise<ApiResponse<PackingList>> =>
    apiClient<PackingList>(`/sales/packing-lists/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  issue: (id: string): Promise<ApiResponse<PackingList>> =>
    apiClient<PackingList>(`/sales/packing-lists/${id}/issue`, { method: "POST" }),
  cancel: (id: string, reason?: string): Promise<ApiResponse<PackingList>> =>
    apiClient<PackingList>(`/sales/packing-lists/${id}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason: reason || "" }),
    }),
  delete: (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/sales/packing-lists/${id}`, { method: "DELETE" }),
};
