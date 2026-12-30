import { apiClient, ApiResponse } from "./client";

// Purchase requests

export interface PurchaseRequestLineInput {
  productId: string;
  quantity: number;
  notes?: string;
  /** Satuan baris (mis. Jerigen); kosong = satuan dasar produk. */
  unit?: string;
  /** Nilai 1 satuan baris dalam satuan dasar produk (1 Jerigen = 20 Kg -> 20). */
  unitFactor?: number;
  /** Vendor per baris barang (opsional). */
  supplierId?: string;
  /** Harga per satuan pesanan (PR); kosong/0 = harga master. */
  unitPrice?: number;
}

export interface SupplierUnitSize {
  supplierId: string;
  productId: string;
  unit: string;
  unitFactor: number;
}

export interface PurchaseRequestLineItem extends PurchaseRequestLineInput {
  id: string;
  supplierName?: string;
}

export interface PurchaseRequestItem {
  id: string;
  requestNo: string;
  requestedBy: string;
  department: string;
  /** Tanggal permintaan dibuat (YYYY-MM-DD); berbeda dari neededByDate (Required Date). */
  requestDate?: string;
  supplierId?: string;
  supplierName?: string;
  neededByDate: string;
  status: string;
  category?: string;
  salesOrderId?: string;
  salesOrderNo?: string;
  supervisorApprovedBy?: string;
  supervisorApprovedAt?: string;
  ownerApprovedBy?: string;
  ownerApprovedAt?: string;
  rejectionReason?: string;
  lines: PurchaseRequestLineItem[];
  createdAt?: string;
}

export interface CreatePurchaseRequestInput {
  // requestedBy is intentionally absent here - the backend always sets it
  // server-side from the authenticated caller and ignores any client value.
  department?: string;
  requestDate?: string;
  /** Vendor yang disarankan (opsional). Saat update: UUID nol = hapus vendor. */
  supplierId?: string;
  neededByDate?: string;
  category?: string;
  salesOrderId?: string;
  salesOrderNo?: string;
  lines: PurchaseRequestLineInput[];
}

// Purchase orders

export interface PurchaseOrderLineInput {
  productId: string;
  quantity: number;
  unitPrice: number;
  unit?: string;
  unitFactor?: number;
}

export interface PurchaseOrderLineItem extends PurchaseOrderLineInput {
  id: string;
  subtotal: number;
  quantityReceived: number;
}

export interface PurchaseOrderItem {
  paymentSchedule?: PaymentTermStep[];
  id: string;
  orderNo: string;
  supplierId: string;
  supplierName: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  vatRate?: number;
  vatAmount?: number;
  purchaseRequestId?: string | null;
  orderDate: string;
  expectedDate: string;
  status: string;
  category?: string;
  salesOrderId?: string;
  salesOrderNo?: string;
  supplierSoNumber?: string;
  supplierInvoiceNumber?: string;
  supervisorApprovedBy?: string;
  supervisorApprovedAt?: string;
  ownerApprovedBy?: string;
  ownerApprovedAt?: string;
  rejectionReason?: string;
  totalAmount: number;
  currency?: string;
  baseAmount?: number;
  createdByEmail?: string;
  approvedById?: string | null;
  approvedByName?: string;
  approvedAt?: string;
  freightScheme?: string;
  freightCost?: number;
  additionalCost?: number;
  qualityNotes?: string;
  supplierRefNo?: string;
  notes?: string;
  lines: PurchaseOrderLineItem[];
  createdAt?: string;
}

export interface PaymentTermStep {
  label: string;
  percent: number;
  dueDate?: string;
}

export interface CreatePurchaseOrderInput {
  paymentSchedule?: PaymentTermStep[];
  supplierId: string;
  supplierName?: string;
  notes?: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  vatRate?: number;
  vatAmount?: number;
  purchaseRequestId?: string | null;
  salesOrderId?: string;
  salesOrderNo?: string;
  supplierSoNumber?: string;
  supplierInvoiceNumber?: string;
  orderDate?: string;
  expectedDate?: string;
  requestedBy?: string;
  // Currency is the code the order's line items are denominated in.
  // Empty/omitted (or "IDR", the base currency) skips conversion entirely.
  currency?: string;
  freightScheme?: string;
  freightCost?: number;
  additionalCost?: number;
  qualityNotes?: string;
  supplierRefNo?: string;
  lines: PurchaseOrderLineInput[];
}

// Goods receipts

export interface BagEntryItem {
  id: string;
  rowNumber: number;
  weightActual: number | null;
}

export interface GoodsReceiptLineInput {
  productId: string;
  quantityReceived: number;
  weightGross?: number;
  weightTare?: number;
  weightNet?: number;
  bagWeights?: string;
  packageSize?: number;
  /** Manual correction (kg, signed) on top of the per-sak total; reason is mandatory when non-zero. */
  weightAdjustment?: number;
  adjustmentReason?: string;
  /** Wajib bila melebihi sisa pesanan + toleransi 5%. */
  toleranceReason?: string;
}

export interface GoodsReceiptLineItem extends GoodsReceiptLineInput {
  id: string;
  productCode?: string;
  productName?: string;
  /** Satuan baris PO; quantityReceived/quantityOrderedReference tersimpan dalam satuan dasar produk. */
  unit?: string;
  unitFactor?: number;
  quantityReceivedInUnit?: number;
  quantityOrderedInUnit?: number;
  quantityOrderedReference: number;
  weightGross?: number;
  weightTare?: number;
  weightNet?: number;
  bagWeights?: string;
  weightDiffPo?: number;
  lotNumber?: string;
  packageSize?: number;
  notes?: string;
  bagEntries?: BagEntryItem[];
}

export interface GoodsReceiptItem {
  id: string;
  receiptNo: string;
  documentCode?: string;
  revisionCode?: string;
  receiptType?: "lbm" | "lbk" | string;
  purchaseOrderId: string;
  receivedDate: string;
  warehouseId?: string | null;
  receivedBy: string;
  status: string;
  deliveryNoteNo?: string;
  suratJalanQty?: number;
  suratJalanMatch?: "SESUAI" | "TIDAK SESUAI" | string;
  sugarCondition?: string;
  packageCondition?: string;
  plasticTare?: number;
  defaultBagWeight?: number;
  palletCapacity?: number;
  adminSignedBy?: string;
  adminSignedAt?: string;
  warehouseSignedBy?: string;
  warehouseSignedAt?: string;
  notes?: string;
  category?: string;
  supervisorApprovedBy?: string;
  supervisorApprovedAt?: string;
  ownerApprovedBy?: string;
  ownerApprovedAt?: string;
  rejectionReason?: string;
  lines: GoodsReceiptLineItem[];
  createdAt?: string;
}

export interface CreateGoodsReceiptInput {
  purchaseOrderId: string;
  receivedDate?: string;
  warehouseId?: string | null;
  deliveryNoteNo?: string;
  suratJalanQty?: number;
  suratJalanMatch?: "SESUAI" | "TIDAK SESUAI" | string;
  sugarCondition?: string;
  packageCondition?: string;
  plasticTare?: number;
  receiptType?: "lbm" | "lbk";
  defaultBagWeight?: number;
  palletCapacity?: number;
  notes?: string;
  lines: GoodsReceiptLineInput[];
}

export interface UpdateGoodsReceiptInput {
  receivedDate?: string;
  warehouseId?: string | null;
  deliveryNoteNo?: string;
  suratJalanQty?: number;
  suratJalanMatch?: "SESUAI" | "TIDAK SESUAI" | string;
  sugarCondition?: string;
  packageCondition?: string;
  plasticTare?: number;
  defaultBagWeight?: number;
  palletCapacity?: number;
  notes?: string;
  lineNotes?: Record<string, string>;
}

// Purchase invoices

export interface PurchaseInvoiceItem {
  id: string;
  supplierId: string;
  supplierName: string;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  purchaseOrderId?: string | null;
  purchaseOrderNumber?: string;
  invoiceNumber: string;
  supplierInvoiceNumber?: string;
  supplierSoNumber?: string;
  invoiceDate: string;
  dueDate: string;
  currency?: string;
  exchangeRate?: number;
  baseTotal?: number;
  totalAmount: number;
  subtotal?: number;
  discountAmount?: number;
  additionalCost?: number;
  roundingAmount?: number;
  /** DPP and PPN Masukan; zero for invoices without PPN. */
  taxBase?: number;
  vatRate?: number;
  vatOtherValueBase?: boolean;
  vatAmount?: number;
  vatCreditable?: boolean;
  pphType?: string;
  pphRate?: number;
  pphBase?: number;
  pphAmount?: number;
  netPayable?: number;
  paidAmount: number;
  creditedAmount?: number;
  outstanding: number;
  status: string;
  createdByEmail?: string;
  category?: string;
  salesOrderId?: string;
  salesOrderNo?: string;
  supervisorApprovedBy?: string;
  supervisorApprovedAt?: string;
  ownerApprovedBy?: string;
  ownerApprovedAt?: string;
  rejectionReason?: string;
  createdAt?: string;
}

export interface CreatePurchaseInvoiceInput {
  supplierId: string;
  supplierName?: string;
  notes?: string;
  purchaseOrderId?: string | null;
  paymentTermId?: string;
  paymentTerm?: string;
  taxRateId?: string;
  invoiceNumber?: string;
  supplierInvoiceNumber?: string;
  supplierSoNumber?: string;
  invoiceDate?: string;
  dueDate?: string;
  /** Amount before adjustments; also the final total when none are given. */
  totalAmount: number;
  discountPercent?: number;
  discountAmount?: number;
  additionalCost?: number;
  roundTo?: number;
  applyVat?: boolean;
  vatRate?: number;
  vatOtherValueBase?: boolean;
  vatCreditable?: boolean;
  pphType?: string;
  pphRate?: number;
}

// Purchase down payments

export interface PurchaseInvoicePaymentItem {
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

export interface RecordPurchaseInvoicePaymentInput {
  amount: number;
  cashBankAccountId?: string;
  date?: string;
  exchangeRate?: number;
  amountIdr?: number;
  paymentMethod?: string;
  referenceNo?: string;
  notes?: string;
}

export interface PurchaseDownPaymentItem {
  id: string;
  dpNumber: string;
  purchaseOrderId: string;
  purchaseOrderNumber?: string;
  supplierId: string;
  supplierName: string;
  amount: number;
  appliedAmount: number;
  remainingAmount: number;
  paymentDate: string;
  paymentMethod: string;
  status: string;
  category?: string;
  salesOrderId?: string;
  salesOrderNo?: string;
  supervisorApprovedBy?: string;
  supervisorApprovedAt?: string;
  ownerApprovedBy?: string;
  ownerApprovedAt?: string;
  rejectionReason?: string;
  createdAt?: string;
}

export interface CreateDownPaymentInput {
  purchaseOrderId: string;
  supplierId: string;
  supplierName?: string;
  notes?: string;
  amount: number;
  cashBankAccountId?: string;
  paymentDate?: string;
  paymentMethod?: string;
}

// Purchase returns

export interface PurchaseReturnLineInput {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export interface PurchaseReturnLineItem extends PurchaseReturnLineInput {
  id: string;
  subtotal: number;
}

export interface PurchaseReturnItem {
  id: string;
  returnNo: string;
  goodsReceiptId: string;
  supplierId: string;
  supplierName: string;
  returnDate: string;
  reason: string;
  status: string;
  category?: string;
  salesOrderId?: string;
  salesOrderNo?: string;
  supplierSoNumber?: string;
  supplierInvoiceNumber?: string;
  supervisorApprovedBy?: string;
  supervisorApprovedAt?: string;
  ownerApprovedBy?: string;
  ownerApprovedAt?: string;
  rejectionReason?: string;
  totalAmount: number;
  creditedAmount: number;
  vatAmount: number;
  pphType?: string;
  pphRate?: number;
  pphBase?: number;
  pphAmount?: number;
  lines: PurchaseReturnLineItem[];
  createdAt?: string;
}

export interface CreatePurchaseReturnInput {
  goodsReceiptId: string;
  returnDate?: string;
  reason?: string;
  applyPph?: boolean;
  pphType?: string;
  pphRate?: number;
  pphAmount?: number;
  lines: PurchaseReturnLineInput[];
}

export type ProcurementDocEntityType = "purchase_order" | "purchase_invoice" | "goods_receipt";
export type ProcurementDocType = "invoice" | "surat_jalan" | "faktur_pajak" | "other";

export interface ProcurementDocumentItem {
  id: string;
  entityType: ProcurementDocEntityType;
  entityId: string;
  docType: ProcurementDocType;
  fileName: string;
  contentType: string;
  originalSize: number;
  storedSize: number;
  compressed: boolean;
  storageKey: string;
  uploadedByName?: string;
  retentionYears: number;
  retainUntil: string;
  notes?: string;
  createdAt?: string;
}

// Invoice receipts

export interface InvoiceReceiptLineInput {
  purchaseInvoiceId?: string | null;
  invoiceNo: string;
  amount: number;
  remarks?: string;
}

export interface InvoiceReceiptLineItem extends InvoiceReceiptLineInput {
  id: string;
}

export interface InvoiceReceiptItem {
  id: string;
  receiptNo: string;
  date: string;
  supplierId: string;
  supplierName: string;
  status: string;
  notes?: string;
  category?: string;
  supervisorApprovedBy?: string;
  supervisorApprovedAt?: string;
  ownerApprovedBy?: string;
  ownerApprovedAt?: string;
  rejectionReason?: string;
  lines: InvoiceReceiptLineItem[];
  createdAt?: string;
}

export interface CreateInvoiceReceiptInput {
  date?: string;
  supplierId: string;
  supplierName?: string;
  notes?: string;
  lines: InvoiceReceiptLineInput[];
}

export const procurementApi = {
  // Purchase requests
  listPurchaseRequests: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<PurchaseRequestItem[]>> => {
    return apiClient<PurchaseRequestItem[]>("/procurement/requests", { params });
  },
  getPurchaseRequest: async (id: string): Promise<ApiResponse<PurchaseRequestItem>> => {
    return apiClient<PurchaseRequestItem>(`/procurement/requests/${id}`);
  },
  createPurchaseRequest: async (data: CreatePurchaseRequestInput): Promise<ApiResponse<PurchaseRequestItem>> => {
    return apiClient<PurchaseRequestItem>("/procurement/requests", { method: "POST", body: JSON.stringify(data) });
  },
  updatePurchaseRequest: async (id: string, data: Partial<CreatePurchaseRequestInput>): Promise<ApiResponse<PurchaseRequestItem>> => {
    return apiClient<PurchaseRequestItem>(`/procurement/requests/${id}`, { method: "PUT", body: JSON.stringify(data) });
  },
  deletePurchaseRequest: async (id: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/procurement/requests/${id}`, { method: "DELETE" });
  },
  submitPurchaseRequest: async (id: string): Promise<ApiResponse<PurchaseRequestItem>> => {
    return apiClient<PurchaseRequestItem>(`/procurement/requests/${id}/submit`, { method: "POST" });
  },
  approvePurchaseRequest: async (id: string, comments?: string): Promise<ApiResponse<PurchaseRequestItem>> => {
    return apiClient<PurchaseRequestItem>(`/procurement/requests/${id}/approve`, { method: "POST", body: JSON.stringify({ comments }) });
  },
  rejectPurchaseRequest: async (id: string, comments?: string): Promise<ApiResponse<PurchaseRequestItem>> => {
    return apiClient<PurchaseRequestItem>(`/procurement/requests/${id}/reject`, { method: "POST", body: JSON.stringify({ comments }) });
  },

  // Ukuran standar satuan beli per vendor + produk
  listSupplierUnitSizes: async (supplierId: string): Promise<ApiResponse<SupplierUnitSize[]>> => {
    return apiClient<SupplierUnitSize[]>("/procurement/supplier-unit-sizes", { params: { supplierId } });
  },
  saveSupplierUnitSize: async (input: SupplierUnitSize): Promise<ApiResponse<SupplierUnitSize>> => {
    return apiClient<SupplierUnitSize>("/procurement/supplier-unit-sizes", { method: "PUT", body: JSON.stringify(input) });
  },
  deleteSupplierUnitSize: async (supplierId: string, productId: string): Promise<ApiResponse<null>> => {
    return apiClient<null>("/procurement/supplier-unit-sizes", { method: "DELETE", params: { supplierId, productId } });
  },

  // Purchase orders
  getLastPOPrice: async (supplierId: string, productId: string): Promise<ApiResponse<{ supplierId: string; productId: string; lastPrice: number }>> => {
    return apiClient<{ supplierId: string; productId: string; lastPrice: number }>("/procurement/orders/last-price", { params: { supplierId, productId } });
  },
  getLastPurchasePrice: async (productId: string): Promise<ApiResponse<{ productId: string; lastPrice: number }>> => {
    return apiClient<{ productId: string; lastPrice: number }>("/procurement/requests/last-price", { params: { productId } });
  },
  listPurchaseOrders: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<PurchaseOrderItem[]>> => {
    return apiClient<PurchaseOrderItem[]>("/procurement/orders", { params });
  },
  getPurchaseOrder: async (id: string): Promise<ApiResponse<PurchaseOrderItem>> => {
    return apiClient<PurchaseOrderItem>(`/procurement/orders/${id}`);
  },
  createPurchaseOrder: async (data: CreatePurchaseOrderInput): Promise<ApiResponse<PurchaseOrderItem>> => {
    return apiClient<PurchaseOrderItem>("/procurement/orders", { method: "POST", body: JSON.stringify(data) });
  },
  setPurchaseOrderSupplierRef: async (id: string, supplierRefNo: string): Promise<ApiResponse<PurchaseOrderItem>> => {
    return apiClient<PurchaseOrderItem>(`/procurement/orders/${id}/supplier-ref`, { method: "PUT", body: JSON.stringify({ supplierRefNo }) });
  },
  /** Hanya PO berstatus draft atau ditolak. */
  deletePurchaseOrder: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/procurement/orders/${id}`, { method: "DELETE" }),
  updatePurchaseOrder: async (id: string, data: Partial<CreatePurchaseOrderInput>): Promise<ApiResponse<PurchaseOrderItem>> => {
    return apiClient<PurchaseOrderItem>(`/procurement/orders/${id}`, { method: "PUT", body: JSON.stringify(data) });
  },
  submitPurchaseOrder: async (id: string): Promise<ApiResponse<PurchaseOrderItem>> => {
    return apiClient<PurchaseOrderItem>(`/procurement/orders/${id}/submit`, { method: "POST" });
  },
  approvePurchaseOrder: async (id: string, comments?: string): Promise<ApiResponse<PurchaseOrderItem>> => {
    return apiClient<PurchaseOrderItem>(`/procurement/orders/${id}/approve`, { method: "POST", body: JSON.stringify({ comments }) });
  },
  rejectPurchaseOrder: async (id: string, comments?: string): Promise<ApiResponse<PurchaseOrderItem>> => {
    return apiClient<PurchaseOrderItem>(`/procurement/orders/${id}/reject`, { method: "POST", body: JSON.stringify({ comments }) });
  },
  cancelPurchaseOrder: async (id: string): Promise<ApiResponse<PurchaseOrderItem>> => {
    return apiClient<PurchaseOrderItem>(`/procurement/orders/${id}/cancel`, { method: "POST" });
  },

  // Goods receipts
  listGoodsReceipts: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<GoodsReceiptItem[]>> => {
    return apiClient<GoodsReceiptItem[]>("/procurement/receipts", { params });
  },
  getGoodsReceiptById: async (id: string): Promise<ApiResponse<GoodsReceiptItem>> => {
    return apiClient<GoodsReceiptItem>(`/procurement/receipts/${id}`);
  },
  createGoodsReceipt: async (data: CreateGoodsReceiptInput): Promise<ApiResponse<GoodsReceiptItem>> => {
    return apiClient<GoodsReceiptItem>("/procurement/receipts", { method: "POST", body: JSON.stringify(data) });
  },
  updateGoodsReceipt: async (id: string, data: UpdateGoodsReceiptInput): Promise<ApiResponse<GoodsReceiptItem>> => {
    return apiClient<GoodsReceiptItem>(`/procurement/receipts/${id}`, { method: "PUT", body: JSON.stringify(data) });
  },
  generateBagEntries: async (goodsReceiptId: string, data: { lineId: string; packageSize: number; totalCount: number }): Promise<ApiResponse<BagEntryItem[]>> => {
    return apiClient<BagEntryItem[]>(`/procurement/receipts/${goodsReceiptId}/bag-entries`, { method: "POST", body: JSON.stringify(data) });
  },
  saveBagEntries: async (goodsReceiptId: string, data: { lineId: string; entries: { rowNumber: number; weightActual: number | null }[] }): Promise<ApiResponse<BagEntryItem[]>> => {
    return apiClient<BagEntryItem[]>(`/procurement/receipts/${goodsReceiptId}/bag-entries`, { method: "PUT", body: JSON.stringify(data) });
  },
  confirmGoodsReceipt: async (id: string): Promise<ApiResponse<GoodsReceiptItem>> => {
    return apiClient<GoodsReceiptItem>(`/procurement/receipts/${id}/confirm`, { method: "POST" });
  },

  // Purchase invoices
  listPurchaseInvoices: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<PurchaseInvoiceItem[]>> => {
    return apiClient<PurchaseInvoiceItem[]>("/procurement/invoices", { params });
  },
  createPurchaseInvoice: async (data: CreatePurchaseInvoiceInput): Promise<ApiResponse<PurchaseInvoiceItem>> => {
    return apiClient<PurchaseInvoiceItem>("/procurement/invoices", { method: "POST", body: JSON.stringify(data) });
  },
  updatePurchaseInvoice: async (id: string, data: CreatePurchaseInvoiceInput): Promise<ApiResponse<PurchaseInvoiceItem>> => {
    return apiClient<PurchaseInvoiceItem>(`/procurement/invoices/${id}`, { method: "PUT", body: JSON.stringify(data) });
  },
  deletePurchaseInvoice: async (id: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/procurement/invoices/${id}`, { method: "DELETE" });
  },
  submitPurchaseInvoice: async (id: string): Promise<ApiResponse<PurchaseInvoiceItem>> => {
    return apiClient<PurchaseInvoiceItem>(`/procurement/invoices/${id}/submit`, { method: "POST" });
  },
  approvePurchaseInvoice: async (id: string, comments?: string): Promise<ApiResponse<PurchaseInvoiceItem>> => {
    return apiClient<PurchaseInvoiceItem>(`/procurement/invoices/${id}/approve`, { method: "POST", body: JSON.stringify({ comments }) });
  },
  rejectPurchaseInvoice: async (id: string, comments?: string): Promise<ApiResponse<PurchaseInvoiceItem>> => {
    return apiClient<PurchaseInvoiceItem>(`/procurement/invoices/${id}/reject`, { method: "POST", body: JSON.stringify({ comments }) });
  },
  recordInvoicePayment: async (
    id: string,
    amountOrPayload: number | RecordPurchaseInvoicePaymentInput
  ): Promise<ApiResponse<PurchaseInvoiceItem>> => {
    const body = typeof amountOrPayload === "number" ? { amount: amountOrPayload } : amountOrPayload;
    return apiClient<PurchaseInvoiceItem>(`/procurement/invoices/${id}/payments`, { method: "POST", body: JSON.stringify(body) });
  },
  listInvoicePayments: async (id: string): Promise<ApiResponse<PurchaseInvoicePaymentItem[]>> => {
    return apiClient<PurchaseInvoicePaymentItem[]>(`/procurement/invoices/${id}/payments`);
  },
  cancelInvoicePayment: async (id: string, voucherId: string, reason: string): Promise<ApiResponse<PurchaseInvoiceItem>> => {
    return apiClient<PurchaseInvoiceItem>(`/procurement/invoices/${id}/payments/${voucherId}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  // Purchase down payments
  listDownPayments: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<PurchaseDownPaymentItem[]>> => {
    return apiClient<PurchaseDownPaymentItem[]>("/procurement/down-payments", { params });
  },
  createDownPayment: async (data: CreateDownPaymentInput): Promise<ApiResponse<PurchaseDownPaymentItem>> => {
    return apiClient<PurchaseDownPaymentItem>("/procurement/down-payments", { method: "POST", body: JSON.stringify(data) });
  },

  // Purchase returns
  listPurchaseReturns: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<PurchaseReturnItem[]>> => {
    return apiClient<PurchaseReturnItem[]>("/procurement/returns", { params });
  },
  createPurchaseReturn: async (data: CreatePurchaseReturnInput): Promise<ApiResponse<PurchaseReturnItem>> => {
    return apiClient<PurchaseReturnItem>("/procurement/returns", { method: "POST", body: JSON.stringify(data) });
  },

  // Invoice receipts
  listInvoiceReceipts: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<InvoiceReceiptItem[]>> => {
    return apiClient<InvoiceReceiptItem[]>("/procurement/invoice-receipts", { params });
  },
  createInvoiceReceipt: async (data: CreateInvoiceReceiptInput): Promise<ApiResponse<InvoiceReceiptItem>> => {
    return apiClient<InvoiceReceiptItem>("/procurement/invoice-receipts", { method: "POST", body: JSON.stringify(data) });
  },

  // Scanned Document Sets (S3-05)
  listDocuments: async (entityType: ProcurementDocEntityType, entityId: string): Promise<ApiResponse<ProcurementDocumentItem[]>> => {
    return apiClient<ProcurementDocumentItem[]>(`/procurement/documents/${entityType}/${entityId}`);
  },
  uploadDocuments: async (
    entityType: ProcurementDocEntityType,
    entityId: string,
    files: { file: File; docType: ProcurementDocType }[],
    notes?: string
  ): Promise<ApiResponse<ProcurementDocumentItem[]>> => {
    const fd = new FormData();
    for (const item of files) {
      fd.append("files", item.file);
      fd.append("docTypes", item.docType);
    }
    if (notes) fd.append("notes", notes);
    return apiClient<ProcurementDocumentItem[]>(`/procurement/documents/${entityType}/${entityId}`, {
      method: "POST",
      body: fd,
    });
  },
  downloadDocumentBlobUrl: async (docId: string): Promise<string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("one_erp_token") : null;
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api/v1";
    const res = await fetch(`${baseUrl}/procurement/documents/item/${docId}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error("Gagal mengunduh dokumen");
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },
  deleteDocument: async (docId: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/procurement/documents/item/${docId}`, { method: "DELETE" });
  },
};
