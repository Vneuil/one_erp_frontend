import { apiClient, ApiResponse } from "./client";

export interface PayrollEntry {
  id: string;
  period: string;
  employeeId?: string | null;
  nip: string;
  employeeName: string;
  department: string;
  baseSalary: number;
  allowance: number;
  overtimePay: number;
  deductionTax: number;
  deductionCoop: number;
  deductionAbsence?: number;
  deductionCanteen?: number;
  deductionAdvance?: number;
  deductionLate?: number;
  unpaidDays?: number;
  lateCount?: number;
  takeHomePay: number;
  status: string;
  paymentBank: string;
  bankAccount: string;
  taxMethod: "manual" | "auto";
  ptkpStatus?: string;
  createdAt?: string;

  // Sprint 3 fields
  payCycle?: "MONTHLY" | "WEEKLY" | string;
  periodStart?: string;
  periodEnd?: string;
  entryCategory?: "REGULAR_PAYROLL" | "WEEKLY_BBM_RELOCATION" | string;
  attendedDays?: number;
  sickDays?: number;
  workDaysTarget?: number;
  isAttendanceExemptSnapshot?: boolean;
  allowancePositionBase?: number;
  deductionPositionAllowance?: number;
  allowancePosition?: number;
  allowanceBbm?: number;
  allowanceKos?: number;
  allowanceFlexible?: number;
  bonusShipment?: number;
  bonusTeladan?: number;
  breakdownJson?: string;
}

export interface CreatePayrollEntryInput {
  period: string;
  employeeId?: string;
  nip?: string;
  employeeName?: string;
  department?: string;
  baseSalary?: number;
  allowance?: number;
  overtimePay?: number;
  deductionTax?: number;
  deductionCoop?: number;
  paymentBank?: string;
  bankAccount?: string;
  taxMethod?: "manual" | "auto";
}

export interface PayrollPolicy {
  workDaysPerMonth: number;
  latePenaltyPerIncident: number;
  deductUnpaidLeave: boolean;
}

export interface PayrollConfig {
  id?: string;
  monthlyWorkDays: number;
  weeklyWorkDays: number;
  workStartTime: string;
  lateToleranceMinutes: number;
  lateDeductionMode: "PER_INCIDENT" | "PERCENT_OF_DAILY" | "NONE" | string;
  latePenaltyPerIncident: number;
  absentDeductionMode: "DAILY_PRORATA" | "FIXED_PER_DAY" | "NONE" | string;
  absentFixedPenaltyPerDay: number;
  posAllowanceFormulaMode: "PROPORTIONAL_CLEAN_DAYS" | "PERCENT_PER_EVENT" | "FIXED_PER_EVENT" | string;
  posAllowLateWeight: number;
  posAllowSickWeight: number;
  posAllowAbsentWeight: number;
  posAllowLatePct: number;
  posAllowSickPct: number;
  posAllowAbsentPct: number;
  posAllowLateFixed: number;
  posAllowSickFixed: number;
  posAllowAbsentFixed: number;
  bbmWeeklyDailyRate: number;
  bbmMonthlySalesDailyRate: number;
  shipmentRate40Ft: number;
  shipmentRate20Ft: number;
  shipmentRateLcl: number;
  newBuyerBonusMode: "PERCENTAGE_MULTIPLIER" | "CUSTOM_RATES" | string;
  newBuyerMultiplierPct: number;
  newBuyerRate40Ft: number;
  newBuyerRate20Ft: number;
  newBuyerRateLcl: number;
  teladanSelectionMode: "ALL_ZERO_LATE" | "TOP_3" | string;
  teladanQuarterlyMonths: number;
  teladanQuarterlyBonus: number;
  teladanSemesterMonths: number;
  teladanSemesterBonus: number;
  teladanAnnualMonths: number;
  teladanAnnualBonus: number;
  teladanRequireZeroAbsence: boolean;
}

export interface EmployeeAllowance {
  id?: string;
  employeeId?: string;
  allowanceType: "POSITION" | "BBM_WEEKLY_RELOCATION" | "BBM_MONTHLY_CANVASSING" | "BOARDING_KOS" | "FLEXIBLE" | string;
  name: string;
  payCycle: "MONTHLY" | "WEEKLY" | string;
  calculationBasis: "FIXED_MONTHLY" | "DAILY_ATTENDED" | "PROPORTIONAL_ATTENDANCE" | string;
  amount: number;
  isActive: boolean;
  notes?: string;
}

export interface EmployeeCompensation {
  employeeId: string;
  nip: string;
  name: string;
  department: string;
  role: string;
  contractStatus: string;
  payCycle: string;
  originCity?: string;
  baseSalary: number;
  weeklyDailyRate: number;
  isAttendanceDeductionExempt: boolean;
  ptkpStatus: string;
  hasNpwp: boolean;
  npwp?: string;
  bankName?: string;
  bankAccountNumber?: string;
  allowances: EmployeeAllowance[];
}

export interface ShipmentBonus {
  id: string;
  employeeId: string;
  employeeName: string;
  period: string;
  shipmentDate: string;
  referenceNo?: string;
  buyerName: string;
  isNewBuyer: boolean;
  loadType: "CONTAINER_40FT" | "CONTAINER_20FT" | "LCL_PALLET" | string;
  shipmentCount: number;
  appliedUnitRate: number;
  totalBonusAmount: number;
  status: "DRAFT" | "APPROVED" | "INCLUDED_IN_PAYROLL" | string;
  payrollEntryId?: string | null;
  notes?: string;
}

export interface TeladanReward {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  rewardType: "QUARTERLY_3M" | "SEMESTER_6M" | "ANNUAL_12M" | string;
  periodLabel: string;
  startMonth: string;
  endMonth: string;
  streakMonths: number;
  onTimeDays: number;
  lateCount: number;
  absentCount: number;
  bonusAmount: number;
  status: "ELIGIBLE" | "APPROVED" | "PAID_IN_PAYROLL" | string;
  isPopupActive: boolean;
  popupSeenAt?: string | null;
}

export interface CompanyRegulation {
  id: string;
  title: string;
  version: string;
  effectiveDate: string;
  category: string;
  summaryNotes?: string;
  severanceRulesJson: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  isActive: boolean;
  isVisibleToEmployees: boolean;
  uploadedBy?: string;
  createdAt?: string;
}

export const payrollApi = {
  getPolicy: async (): Promise<ApiResponse<PayrollPolicy>> => apiClient<PayrollPolicy>("/payroll/policy"),
  updatePolicy: async (data: PayrollPolicy): Promise<ApiResponse<PayrollPolicy>> =>
    apiClient<PayrollPolicy>("/payroll/policy", { method: "PUT", body: JSON.stringify(data) }),

  listEntries: async (params?: {
    page?: number;
    perPage?: number;
    search?: string;
    period?: string;
    payCycle?: string;
    entryCategory?: string;
  }): Promise<ApiResponse<PayrollEntry[]>> => {
    return apiClient<PayrollEntry[]>("/payroll/entries", { params });
  },

  createEntry: async (data: CreatePayrollEntryInput): Promise<ApiResponse<PayrollEntry>> => {
    return apiClient<PayrollEntry>("/payroll/entries", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  calculatePeriod: async (period: string): Promise<ApiResponse<PayrollEntry[]>> => {
    return apiClient<PayrollEntry[]>("/payroll/entries/calculate", {
      method: "POST",
      body: JSON.stringify({ period }),
    });
  },

  updateEntryStatus: async (id: string, status: string): Promise<ApiResponse<PayrollEntry>> => {
    return apiClient<PayrollEntry>(`/payroll/entries/${id}/status`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    });
  },

  // Sprint 3 Configs & Compensation
  getConfig: (): Promise<ApiResponse<PayrollConfig>> => apiClient<PayrollConfig>("/payroll/configs"),
  updateConfig: (data: PayrollConfig): Promise<ApiResponse<PayrollConfig>> =>
    apiClient<PayrollConfig>("/payroll/configs", { method: "PUT", body: JSON.stringify(data) }),

  listEmployeeCompensation: (): Promise<ApiResponse<EmployeeCompensation[]>> =>
    apiClient<EmployeeCompensation[]>("/payroll/employees-compensation"),
  updateEmployeeCompensation: (
    employeeId: string,
    data: {
      baseSalary: number;
      weeklyDailyRate: number;
      payCycle: string;
      isAttendanceDeductionExempt: boolean;
      ptkpStatus?: string;
      hasNpwp?: boolean;
      npwp?: string;
      bankName?: string;
      bankAccountNumber?: string;
      allowances: Omit<EmployeeAllowance, "id" | "employeeId">[];
    }
  ): Promise<ApiResponse<EmployeeCompensation>> =>
    apiClient<EmployeeCompensation>(`/payroll/employees-compensation/${employeeId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  // Sprint 3 Monthly & Weekly Runs
  calculateMonthlyRun: (period: string, taxMethod: "auto" | "manual" = "auto"): Promise<ApiResponse<PayrollEntry[]>> =>
    apiClient<PayrollEntry[]>("/payroll/runs/calculate-monthly", {
      method: "POST",
      body: JSON.stringify({ period, taxMethod }),
    }),
  calculateWeeklyRun: (periodStart: string, periodEnd: string): Promise<ApiResponse<PayrollEntry[]>> =>
    apiClient<PayrollEntry[]>("/payroll/runs/calculate-weekly", {
      method: "POST",
      body: JSON.stringify({ periodStart, periodEnd }),
    }),

  // Shipment Bonuses
  listShipmentBonuses: (params?: { period?: string; employeeId?: string }): Promise<ApiResponse<ShipmentBonus[]>> =>
    apiClient<ShipmentBonus[]>("/payroll/shipment-bonuses", { params }),
  createShipmentBonus: (data: {
    employeeId: string;
    period?: string;
    shipmentDate: string;
    referenceNo?: string;
    buyerName: string;
    isNewBuyer: boolean;
    loadType: string;
    shipmentCount: number;
    notes?: string;
  }): Promise<ApiResponse<ShipmentBonus>> =>
    apiClient<ShipmentBonus>("/payroll/shipment-bonuses", { method: "POST", body: JSON.stringify(data) }),
  updateShipmentBonus: (id: string, data: Partial<ShipmentBonus>): Promise<ApiResponse<ShipmentBonus>> =>
    apiClient<ShipmentBonus>(`/payroll/shipment-bonuses/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  approveShipmentBonus: (id: string): Promise<ApiResponse<ShipmentBonus>> =>
    apiClient<ShipmentBonus>(`/payroll/shipment-bonuses/${id}/approve`, { method: "POST" }),
  deleteShipmentBonus: (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/payroll/shipment-bonuses/${id}`, { method: "DELETE" }),

  // Teladan Rewards
  listTeladanRewards: (params?: { periodLabel?: string; employeeId?: string }): Promise<ApiResponse<TeladanReward[]>> =>
    apiClient<TeladanReward[]>("/payroll/teladan-rewards", { params }),
  evaluateTeladanCandidates: (rewardType: string, endMonth: string): Promise<ApiResponse<TeladanReward[]>> =>
    apiClient<TeladanReward[]>("/payroll/teladan-rewards/evaluate", {
      method: "POST",
      body: JSON.stringify({ rewardType, endMonth }),
    }),
  approveTeladanReward: (id: string): Promise<ApiResponse<TeladanReward>> =>
    apiClient<TeladanReward>(`/payroll/teladan-rewards/${id}/approve`, { method: "POST" }),

  // Company Regulations (PP)
  listRegulations: (): Promise<ApiResponse<CompanyRegulation[]>> =>
    apiClient<CompanyRegulation[]>("/payroll/company-regulations"),
  listPublicRegulations: (): Promise<ApiResponse<CompanyRegulation[]>> =>
    apiClient<CompanyRegulation[]>("/hr-self/company-regulations"),
  uploadRegulation: (
    meta: {
      title: string;
      version?: string;
      effectiveDate?: string;
      category?: string;
      summaryNotes?: string;
      severanceRulesJson?: string;
      isActive?: boolean;
      isVisibleToEmployees?: boolean;
    },
    file?: File | null
  ): Promise<ApiResponse<CompanyRegulation>> => {
    const fd = new FormData();
    if (file) fd.append("file", file);
    fd.append("title", meta.title);
    if (meta.version) fd.append("version", meta.version);
    if (meta.effectiveDate) fd.append("effectiveDate", meta.effectiveDate);
    if (meta.category) fd.append("category", meta.category);
    if (meta.summaryNotes) fd.append("summaryNotes", meta.summaryNotes);
    if (meta.severanceRulesJson) fd.append("severanceRulesJson", meta.severanceRulesJson);
    fd.append("isActive", meta.isActive === false ? "false" : "true");
    fd.append("isVisibleToEmployees", meta.isVisibleToEmployees ? "true" : "false");
    return apiClient<CompanyRegulation>("/payroll/company-regulations", { method: "POST", body: fd });
  },
  updateRegulation: (id: string, data: Partial<CompanyRegulation>): Promise<ApiResponse<CompanyRegulation>> =>
    apiClient<CompanyRegulation>(`/payroll/company-regulations/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteRegulation: (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/payroll/company-regulations/${id}`, { method: "DELETE" }),
};
