import { apiClient, ApiResponse } from "./client";

export type DepreciationBookType = "commercial" | "fiscal";
export type DepreciationMethod = "straight_line";
export type DepreciationFrequency = "monthly" | "quarterly" | "annually";
export type ResidualValueBasis =
  | "estimated_resale"
  | "historical_data"
  | "market_value"
  | "technical_estimation"
  | "zero_value";

export interface AssetCategory {
  id?: string;
  value: string;
  label: string;
  /** Number of assets using this category (from the API). */
  assetCount?: number;
}

export interface AssetCategoryAsset {
  id: string;
  assetCode: string;
  name: string;
  status: string;
}

/** Fallback shown until categories are loaded from the API. */
export const ASSET_CATEGORIES: readonly AssetCategory[] = [
  { value: "Machinery & Equipment", label: "Mesin & Peralatan Produksi" },
  { value: "Vehicles", label: "Kendaraan" },
  { value: "IT & Computers", label: "Perangkat IT & Komputer" },
  { value: "Furniture & Office", label: "Furnitur & Peralatan Kantor" },
  { value: "Buildings", label: "Bangunan & Properti" },
];

export const RESIDUAL_VALUE_BASES: { value: ResidualValueBasis; label: string; description: string }[] = [
  { value: "zero_value", label: "Zero Residual Value (Rp0)", description: "Aset diperkirakan tidak memiliki nilai jual material di akhir umur ekonomis." },
  { value: "estimated_resale", label: "Estimasi Harga Jual Bekas", description: "Perkiraan harga jual aset ketika umur ekonomis berakhir." },
  { value: "historical_data", label: "Historical Data", description: "Berdasarkan harga jual aset sejenis yang sebelumnya dilepas perusahaan." },
  { value: "market_value", label: "Market Value", description: "Perbandingan harga pasar aset bekas dengan umur dan kondisi serupa." },
  { value: "technical_estimation", label: "Technical Estimation", description: "Estimasi dari tim engineering atau maintenance (mis. mesin industri)." },
];

export const DEPRECIATION_FREQUENCIES: { value: DepreciationFrequency; label: string }[] = [
  { value: "monthly", label: "Bulanan (Monthly)" },
  { value: "quarterly", label: "Kuartalan (Quarterly)" },
  { value: "annually", label: "Tahunan (Annually)" },
];

export const FISCAL_GROUPS = [
  { value: "", label: "Custom / Manual", years: 0 },
  { value: "kel_1", label: "Kelompok 1 - Non-Bangunan (4 Tahun)", years: 4 },
  { value: "kel_2", label: "Kelompok 2 - Non-Bangunan (8 Tahun)", years: 8 },
  { value: "kel_3", label: "Kelompok 3 - Non-Bangunan (16 Tahun)", years: 16 },
  { value: "kel_4", label: "Kelompok 4 - Non-Bangunan (20 Tahun)", years: 20 },
  { value: "bangunan_permanen", label: "Bangunan Permanen (20 Tahun)", years: 20 },
  { value: "bangunan_non_permanen", label: "Bangunan Tidak Permanen (10 Tahun)", years: 10 },
] as const;

export const ASSET_STATUS_LABELS: Record<string, string> = {
  "In Use": "Aktif Digunakan",
  Maintenance: "Perawatan",
  Disposed: "Dijual / Dilepas",
};

export interface DepreciationBook {
  id: string;
  assetId: string;
  bookType: DepreciationBookType;
  depreciationMethod: DepreciationMethod;
  usefulLifeYears: number;
  usefulLifeMonths: number;
  residualValue: number;
  residualValueBasis: ResidualValueBasis;
  residualValueNotes?: string;
  depreciationStartDate: string;
  depreciationFrequency: DepreciationFrequency;
  fiscalGroup?: string;
  postToGl: boolean;
  depreciableBase: number;
  monthlyDepreciation: number;
  periodicDepreciation: number;
  accumulatedDepreciation: number;
  currentBookValue: number;
  hasPostings: boolean;
  lastPostedPeriod?: string;
  activeReassessmentId?: string;
  lastReassessedAt?: string;
}

export interface DepreciationBookInput {
  depreciationMethod?: DepreciationMethod;
  usefulLifeYears?: number;
  usefulLifeMonths?: number;
  residualValue?: number;
  residualValueBasis?: ResidualValueBasis;
  residualValueNotes?: string;
  depreciationStartDate?: string;
  depreciationFrequency?: DepreciationFrequency;
  fiscalGroup?: string;
}

export interface AssetItem {
  id: string;
  companyId?: string | null;
  assetCode: string;
  name: string;
  category: string;
  location: string;
  purchaseDate: string;
  purchasePrice: number;
  usefulLifeYears: number;
  residualValue?: number;
  residualValueBasis?: ResidualValueBasis;
  depreciationMethod?: DepreciationMethod;
  depreciationStartDate?: string;
  depreciationFrequency?: DepreciationFrequency;
  accumulatedDepreciation: number;
  currentBookValue: number;
  status: string;
  createdAt?: string;
  acquisitionPosted?: boolean;
  disposedAt?: string;
  disposalProceeds?: number;
  disposalGainLoss?: number;
  fiscalDisposalGainLoss?: number;
  books?: Record<string, DepreciationBook>;
}

export type AssetFundingSource = "cash" | "payable" | "equity";

export interface CreateAssetInput {
  /** Posts the acquisition journal (Dr Aktiva Tetap) when set. */
  fundingSource?: AssetFundingSource;
  assetCode?: string;
  name: string;
  category: string;
  location?: string;
  purchaseDate?: string;
  purchasePrice: number;
  usefulLifeYears: number;
  companyId?: string | null;
  residualValue?: number;
  residualValueBasis?: ResidualValueBasis;
  residualValueNotes?: string;
  depreciationMethod?: DepreciationMethod;
  depreciationStartDate?: string;
  depreciationFrequency?: DepreciationFrequency;
  commercialBook?: DepreciationBookInput;
  fiscalBook?: DepreciationBookInput;
}

export interface UpdateAssetInput {
  assetCode?: string;
  name?: string;
  category?: string;
  location?: string;
  purchaseDate?: string;
  purchasePrice?: number;
  usefulLifeYears?: number;
  residualValue?: number;
  residualValueBasis?: ResidualValueBasis;
  residualValueNotes?: string;
  depreciationMethod?: DepreciationMethod;
  depreciationStartDate?: string;
  depreciationFrequency?: DepreciationFrequency;
  commercialBook?: DepreciationBookInput;
  fiscalBook?: DepreciationBookInput;
}

export interface CreateReassessmentInput {
  bookType: DepreciationBookType;
  effectiveDate: string;
  newResidualValue?: number;
  newResidualValueBasis?: ResidualValueBasis;
  newUsefulLifeMonths?: number;
  newUsefulLifeYears?: number;
  newDepreciationFrequency?: DepreciationFrequency;
  reason: string;
  supportingDocUrl?: string;
  supportingNotes?: string;
  submitNow?: boolean;
}

export interface ReassessmentSimulation {
  assetId: string;
  bookType: DepreciationBookType;
  effectiveDate: string;
  acquisitionCost: number;
  accumulatedBefore: number;
  nbvAtEffectiveDate: number;
  oldResidualValue: number;
  newResidualValue: number;
  oldUsefulLifeMonths: number;
  newUsefulLifeMonths: number;
  remainingMonths: number;
  oldFrequency: DepreciationFrequency;
  newFrequency: DepreciationFrequency;
  oldMonthlyDepreciation: number;
  newMonthlyDepreciation: number;
  oldPeriodicDepreciation: number;
  newPeriodicDepreciation: number;
  pausedByResidualFloor: boolean;
}

export interface AssetReassessment {
  id: string;
  reassessmentNumber: string;
  assetId: string;
  assetCode?: string;
  assetName?: string;
  bookType: DepreciationBookType;
  effectiveDate: string;
  oldResidualValue: number;
  newResidualValue: number;
  oldResidualValueBasis: ResidualValueBasis;
  newResidualValueBasis: ResidualValueBasis;
  oldUsefulLifeMonths: number;
  newUsefulLifeMonths: number;
  oldDepreciationMethod: DepreciationMethod;
  newDepreciationMethod: DepreciationMethod;
  oldDepreciationFrequency: DepreciationFrequency;
  newDepreciationFrequency: DepreciationFrequency;
  accumulatedBefore: number;
  nbvAtEffectiveDate: number;
  oldPeriodicDepreciation: number;
  newPeriodicDepreciation: number;
  remainingMonths: number;
  reason: string;
  supportingDocUrl?: string;
  supportingNotes?: string;
  status: "draft" | "revised" | "pending_approval" | "approved" | "rejected" | "cancelled";
  autoApproved: boolean;
  approvalRequestId?: string;
  requestedByName?: string;
  requestedAt?: string;
  approvedByName?: string;
  approvedAt?: string;
  approvalComments?: string;
  rejectedByName?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface DepreciationScheduleItem {
  period: string;
  status: "posted" | "scheduled" | "paused";
  amount: number;
  accumulated: number;
  bookValue: number;
  residualValue: number;
  usefulLifeMonths: number;
  frequency: DepreciationFrequency;
  reassessmentId?: string;
  journalSourceDoc?: string;
}

export interface AssetAuditLog {
  id: string;
  assetId: string;
  bookType?: string;
  action: string;
  referenceId?: string;
  actorId?: string;
  actorName: string;
  actorEmail?: string;
  effectiveDate?: string;
  reason?: string;
  beforeSnapshot?: string;
  afterSnapshot?: string;
  createdAt: string;
}

export interface DepreciationReportLine {
  assetId: string;
  assetCode: string;
  name: string;
  category: string;
  purchaseDate: string;
  status: string;
  bookType: DepreciationBookType;
  cost: number;
  residualValue: number;
  depreciableBase: number;
  usefulLifeYears: number;
  usefulLifeMonths: number;
  depreciationMethod: DepreciationMethod;
  depreciationFrequency: DepreciationFrequency;
  depreciationStartDate: string;
  monthlyDepreciation: number;
  periodicDepreciation: number;
  postedInPeriod: number;
  accumulatedPosted: number;
  bookValue: number;
  unpostedMonths: number;
  unpostedPeriods: number;
}

export interface DepreciationReport {
  bookType: DepreciationBookType;
  period: string;
  lines: DepreciationReportLine[];
  totalCost: number;
  totalResidualValue: number;
  totalPostedInPeriod: number;
  totalAccumulated: number;
  totalBookValue: number;
}

export interface DepreciationComparisonLine {
  assetId: string;
  assetCode: string;
  name: string;
  category: string;
  purchaseDate: string;
  status: string;
  cost: number;
  hasFiscalBook: boolean;
  commercialPeriod: number;
  fiscalPeriod: number;
  periodDifference: number;
  commercialAccumulated: number;
  fiscalAccumulated: number;
  commercialBookValue: number;
  fiscalBookValue: number;
  bookValueDifference: number;
}

export interface DepreciationComparisonReport {
  period: string;
  lines: DepreciationComparisonLine[];
  totalCost: number;
  totalCommercialPeriod: number;
  totalFiscalPeriod: number;
  totalPeriodDifference: number;
  totalCommercialAccumulated: number;
  totalFiscalAccumulated: number;
  totalCommercialBookValue: number;
  totalFiscalBookValue: number;
  totalBookValueDifference: number;
}

export interface DepreciationPostResult {
  bookType: DepreciationBookType;
  period: string;
  postedCount: number;
  totalAmount: number;
  alreadyPosted: number;
  items: { assetId: string; assetCode: string; name: string; bookType: DepreciationBookType; period: string; amount: number }[];
}

export const assetsApi = {
  listCategories() {
    return apiClient<(AssetCategory & { id: string })[]>("/assets/categories");
  },
  listCategoryAssets(id: string) {
    return apiClient<AssetCategoryAsset[]>(`/assets/categories/${id}/assets`);
  },
  createCategory(label: string) {
    return apiClient<AssetCategory & { id: string }>("/assets/categories", { method: "POST", body: JSON.stringify({ label }) });
  },
  updateCategory(id: string, label: string) {
    return apiClient<AssetCategory & { id: string }>(`/assets/categories/${id}`, { method: "PUT", body: JSON.stringify({ label }) });
  },
  deleteCategory(id: string) {
    return apiClient<null>(`/assets/categories/${id}`, { method: "DELETE" });
  },
  listAssets: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<AssetItem[]>> => {
    return apiClient<AssetItem[]>("/assets", { params });
  },
  getAsset: async (id: string): Promise<ApiResponse<AssetItem>> => {
    return apiClient<AssetItem>(`/assets/${id}`);
  },
  createAsset: async (data: CreateAssetInput): Promise<ApiResponse<AssetItem>> => {
    return apiClient<AssetItem>("/assets", { method: "POST", body: JSON.stringify(data) });
  },
  updateAsset: async (id: string, data: UpdateAssetInput): Promise<ApiResponse<AssetItem>> => {
    return apiClient<AssetItem>(`/assets/${id}`, { method: "PUT", body: JSON.stringify(data) });
  },
  updateAssetStatus: async (id: string, status: string): Promise<ApiResponse<AssetItem>> => {
    return apiClient<AssetItem>(`/assets/${id}/status`, { method: "PUT", body: JSON.stringify({ status }) });
  },
  postAcquisition: async (id: string, fundingSource: AssetFundingSource, date?: string): Promise<ApiResponse<AssetItem>> => {
    return apiClient<AssetItem>(`/assets/${id}/post-acquisition`, { method: "POST", body: JSON.stringify({ fundingSource, date }) });
  },
  disposeAsset: async (id: string, data: { date?: string; proceeds: number; notes?: string; receivedIn?: "cash" | "receivable"; buyerName?: string; dueDate?: string }): Promise<ApiResponse<AssetItem>> => {
    return apiClient<AssetItem>(`/assets/${id}/dispose`, { method: "POST", body: JSON.stringify(data) });
  },
  recalculateDepreciation: async (id: string): Promise<ApiResponse<AssetItem>> => {
    return apiClient<AssetItem>(`/assets/${id}/recalculate-depreciation`, { method: "POST" });
  },
  recalculateAllDepreciation: async (): Promise<ApiResponse<AssetItem[]>> => {
    return apiClient<AssetItem[]>("/assets/recalculate-all", { method: "POST" });
  },
  depreciationReport: async (period?: string, book: DepreciationBookType = "commercial"): Promise<ApiResponse<DepreciationReport>> => {
    return apiClient<DepreciationReport>("/assets/depreciation/report", { params: { period, book } });
  },
  depreciationComparison: async (period?: string): Promise<ApiResponse<DepreciationComparisonReport>> => {
    return apiClient<DepreciationComparisonReport>("/assets/depreciation/comparison", { params: { period } });
  },
  postDepreciation: async (period: string, catchUp: boolean, bookType: DepreciationBookType = "commercial"): Promise<ApiResponse<DepreciationPostResult>> => {
    return apiClient<DepreciationPostResult>("/assets/depreciation/post", { method: "POST", body: JSON.stringify({ period, catchUp, bookType }) });
  },
  getSchedule: async (id: string, book: DepreciationBookType = "commercial"): Promise<ApiResponse<DepreciationScheduleItem[]>> => {
    return apiClient<DepreciationScheduleItem[]>(`/assets/${id}/schedule`, { params: { book } });
  },
  listAuditLogs: async (id: string): Promise<ApiResponse<AssetAuditLog[]>> => {
    return apiClient<AssetAuditLog[]>(`/assets/${id}/audit-logs`);
  },
  simulateReassessment: async (id: string, data: Omit<CreateReassessmentInput, "reason" | "submitNow"> & { reason?: string }): Promise<ApiResponse<ReassessmentSimulation>> => {
    return apiClient<ReassessmentSimulation>(`/assets/${id}/reassessments/simulate`, { method: "POST", body: JSON.stringify(data) });
  },
  createReassessment: async (id: string, data: CreateReassessmentInput): Promise<ApiResponse<AssetReassessment>> => {
    return apiClient<AssetReassessment>(`/assets/${id}/reassessments`, { method: "POST", body: JSON.stringify(data) });
  },
  updateReassessment: async (reassessmentId: string, data: CreateReassessmentInput): Promise<ApiResponse<AssetReassessment>> => {
    return apiClient<AssetReassessment>(`/assets/reassessments/${reassessmentId}`, { method: "PUT", body: JSON.stringify(data) });
  },
  listReassessments: async (params?: { assetId?: string; bookType?: string; status?: string }): Promise<ApiResponse<AssetReassessment[]>> => {
    return apiClient<AssetReassessment[]>("/assets/reassessments", { params });
  },
  getReassessment: async (reassessmentId: string): Promise<ApiResponse<AssetReassessment>> => {
    return apiClient<AssetReassessment>(`/assets/reassessments/${reassessmentId}`);
  },
  submitReassessment: async (reassessmentId: string): Promise<ApiResponse<AssetReassessment>> => {
    return apiClient<AssetReassessment>(`/assets/reassessments/${reassessmentId}/submit`, { method: "POST" });
  },
  approveReassessment: async (reassessmentId: string, comments?: string): Promise<ApiResponse<AssetReassessment>> => {
    return apiClient<AssetReassessment>(`/assets/reassessments/${reassessmentId}/approve`, { method: "POST", body: JSON.stringify({ comments }) });
  },
  rejectReassessment: async (reassessmentId: string, reason: string): Promise<ApiResponse<AssetReassessment>> => {
    return apiClient<AssetReassessment>(`/assets/reassessments/${reassessmentId}/reject`, { method: "POST", body: JSON.stringify({ reason }) });
  },
  cancelReassessment: async (reassessmentId: string): Promise<ApiResponse<AssetReassessment>> => {
    return apiClient<AssetReassessment>(`/assets/reassessments/${reassessmentId}/cancel`, { method: "POST" });
  },
};
