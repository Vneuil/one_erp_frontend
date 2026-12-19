import { apiClient, ApiResponse } from "./client";

export interface SupplierCertInfo {
  id: string;
  scheme: string;
  number: string;
  issuer?: string;
  supplierId?: string;
  validFrom?: string;
  validUntil: string;
  status: string;
  effectiveStatus: string;
}

export interface TraceDelivery {
  deliveryNumber: string;
  deliveryDate: string;
  soNumber: string;
  customerName: string;
  batchNo: string;
  quantity: number;
  status: string;
  ccoDocumentNo?: string;
  containerNumber?: string;
  sealNumber?: string;
}

export interface LotTrace {
  lot: string;
  found: boolean;
  receipts: {
    receiptNo: string;
    receivedDate: string;
    orderNo: string;
    supplierId?: string;
    supplierName: string;
    productId: string;
    quantity: number;
    lotNumber: string;
  }[];
  receiptQc: TraceInspection[];
  usedIn: {
    orderNumber: string;
    childBatchNo: string;
    childProduct: string;
    quantityUsed: number;
    recordedAt: string;
  }[];
  finishedBatches: string[];
  finishedQc: TraceInspection[];
  deliveries?: TraceDelivery[];
  supplierCertificates: SupplierCertInfo[];
  gaps?: string[];
}

export interface TraceInspection {
  inspectionNo: string;
  batchNo: string;
  targetType: string;
  overallStatus: string;
  inspectedAt: string;
  isVoided: boolean;
}

export interface QA044TraceDoc {
  documentCode: string;
  documentNo: string;
  date: string;
  batchNo?: string;
  productName?: string;
  party?: string;
  status?: string;
  decision?: string;
  resultSummary?: string;
}

export interface QA044LSTReport {
  lotOrBatch: string;
  direction: "both" | "backward" | "forward" | string;
  documentCode: string;
  revisionCode: string;
  generatedAt: string;
  relatedBatches: string[];
  lotTrace?: LotTrace;
  c1Incoming: QA044TraceDoc[];
  c2Production: QA044TraceDoc[];
  c3PackagingMetal: QA044TraceDoc[];
  c4Handover: QA044TraceDoc[];
  c5Delivery: QA044TraceDoc[];
  c6Deviations: QA044TraceDoc[];
  summary: {
    totalRecords: number;
    passedCount: number;
    issueCount: number;
  };
}

export const traceabilityApi = {
  traceLot: (lot: string): Promise<ApiResponse<LotTrace>> =>
    apiClient<LotTrace>(`/traceability/lot/${encodeURIComponent(lot)}`),
  getQA044LST: (lot: string, direction: "both" | "backward" | "forward" = "both"): Promise<ApiResponse<QA044LSTReport>> =>
    apiClient<QA044LSTReport>("/traceability/qa-044-lst", { params: { lot, direction } }),
};
