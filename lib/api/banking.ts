import { apiClient, ApiResponse } from "./client";

// Master Bank

export interface BankItem {
  id: string;
  code: string;
  name: string;
  shortName: string;
  swiftCode?: string;
  biClearingCode?: string;
  isActive: boolean;
  createdAt?: string;
}

export interface CreateBankInput {
  code: string;
  name: string;
  shortName?: string;
  swiftCode?: string;
  biClearingCode?: string;
  isActive?: boolean;
}

// Master Rekening (Kas / Bank / Kartu Kredit)

export type CashBankAccountType = "cash" | "bank" | "credit_card";

export interface BankAccountItem {
  id: string;
  type: CashBankAccountType;
  bankId?: string | null;
  bankName: string;
  swiftCode?: string;
  code: string;
  name: string;
  accountNumber: string;
  accountHolder: string;
  currency: string;
  voucherPrefix: string;
  currentBalance: number;
  currentBalanceFc: number;
  openingBalance: number;
  openingBalanceFc: number;
  openingRate: number;
  openingDate: string;
  creditLimit: number;
  branch: string;
  linkedGlAccountId?: string | null;
  glAccountCode?: string;
  glAccountName?: string;
  status: string;
  isActive: boolean;
  hasTransactions: boolean;
  unreconciledCount: number;
  createdAt?: string;
}

export interface BankAccountOptionItem {
  id: string;
  type: CashBankAccountType;
  bankId?: string | null;
  bankName: string;
  swiftCode?: string;
  code: string;
  name: string;
  accountNumber: string;
  currency: string;
  voucherPrefix: string;
  glAccountId?: string | null;
  glAccountCode: string;
  balanceIdr: number;
  balanceFc: number;
  creditLimit: number;
}

export interface CreateBankAccountInput {
  type?: CashBankAccountType;
  bankId?: string | null;
  bankName?: string;
  code?: string;
  name?: string;
  accountNumber?: string;
  accountHolder?: string;
  currency?: string;
  voucherPrefix?: string;
  branch?: string;
  linkedGlAccountId?: string | null;
  status?: string;
  isActive?: boolean;
  openingBalance?: number;
  openingBalanceFc?: number;
  openingRate?: number;
  openingDate?: string;
  creditLimit?: number;
}

// Statement lines

export interface StatementLineItem {
  id: string;
  bankAccountId: string;
  transactionDate: string;
  description: string;
  amount: number;
  isReconciled: boolean;
  reconciledAt?: string | null;
  matchedJournalLineId?: string | null;
  createdAt?: string;
}

export interface CreateStatementLineInput {
  transactionDate?: string;
  description?: string;
  amount: number;
}

export interface ReconcileSummary {
  matchedCount: number;
  unreconciledCount: number;
}

// Rekap Pemasukan & Pengeluaran per Rekening / Bank

export interface AccountMutationItem {
  journalEntryId: string;
  date: string;
  entryNumber: string;
  journalType: string;
  memo: string;
  description: string;
  sourceDoc: string;
  sourceType: string;
  sourceId?: string | null;
  currency: string;
  exchangeRate: number;
  inflowFc: number;
  outflowFc: number;
  balanceFc: number;
  inflowIdr: number;
  outflowIdr: number;
  balanceIdr: number;
  partyType?: string;
  partyId?: string | null;
  partyName?: string;
}

export interface SummaryBreakdownItem {
  sourceType: string;
  count: number;
  totalInFc: number;
  totalOutFc: number;
  totalInIdr: number;
  totalOutIdr: number;
}

export interface MonthlyCashTrendItem {
  month: string;
  inFc: number;
  outFc: number;
  inIdr: number;
  outIdr: number;
}

export interface AccountSummaryItem {
  accountId: string;
  type: CashBankAccountType;
  bankId?: string | null;
  bankName: string;
  swiftCode?: string;
  code: string;
  name: string;
  accountNumber: string;
  currency: string;
  voucherPrefix: string;
  glAccountCode: string;
  creditLimit: number;
  availableLimit?: number;
  openingFc: number;
  totalInFc: number;
  totalOutFc: number;
  closingFc: number;
  openingIdr: number;
  totalInIdr: number;
  totalOutIdr: number;
  closingIdr: number;
  mutationCount: number;
}

export interface AccountSummaryDetail extends AccountSummaryItem {
  from: string;
  to: string;
  breakdownBySource: SummaryBreakdownItem[];
  monthlyTrend: MonthlyCashTrendItem[];
  mutations: AccountMutationItem[];
}

export interface CurrencyBalanceSummaryItem {
  currency: string;
  openingFc: number;
  totalInFc: number;
  totalOutFc: number;
  closingFc: number;
  openingIdr: number;
  totalInIdr: number;
  totalOutIdr: number;
  closingIdr: number;
}

export interface BankSummaryDetail {
  bankId: string;
  bankCode: string;
  bankName: string;
  from: string;
  to: string;
  totalsByCurrency: CurrencyBalanceSummaryItem[];
  totalOpeningIdr: number;
  totalInIdr: number;
  totalOutIdr: number;
  totalClosingIdr: number;
  accounts: AccountSummaryItem[];
}

export interface TypeSummaryItem {
  type: CashBankAccountType;
  count: number;
  openingIdr: number;
  totalInIdr: number;
  totalOutIdr: number;
  closingIdr: number;
}

export interface BankSummaryGroupItem {
  bankId?: string | null;
  bankName: string;
  accountCount: number;
  totalsByCurrency: CurrencyBalanceSummaryItem[];
  totalOpeningIdr: number;
  totalInIdr: number;
  totalOutIdr: number;
  totalClosingIdr: number;
}

export interface OverviewSummaryReport {
  from: string;
  to: string;
  groupBy: string;
  totalOpeningIdr: number;
  totalInIdr: number;
  totalOutIdr: number;
  totalClosingIdr: number;
  byCurrency: CurrencyBalanceSummaryItem[];
  byType: TypeSummaryItem[];
  byBank: BankSummaryGroupItem[];
  byAccount: AccountSummaryItem[];
}

export const bankingApi = {
  // Master Banks
  listBanks: async (params?: { activeOnly?: boolean; search?: string }): Promise<ApiResponse<BankItem[]>> =>
    apiClient<BankItem[]>("/banking/banks", { params }),
  createBank: async (data: CreateBankInput): Promise<ApiResponse<BankItem>> =>
    apiClient<BankItem>("/banking/banks", { method: "POST", body: JSON.stringify(data) }),
  updateBank: async (id: string, data: Partial<CreateBankInput>): Promise<ApiResponse<BankItem>> =>
    apiClient<BankItem>(`/banking/banks/${id}`, { method: "PUT", body: JSON.stringify(data) }),

  // Master Rekening (Cash / Bank / Credit Card)
  listBankAccounts: async (params?: {
    page?: number;
    perPage?: number;
    search?: string;
    type?: string;
    bankId?: string;
    currency?: string;
    activeOnly?: boolean;
  }): Promise<ApiResponse<BankAccountItem[]>> =>
    apiClient<BankAccountItem[]>("/banking/accounts", { params }),
  listAccountOptions: async (params?: { type?: string; currency?: string }): Promise<ApiResponse<BankAccountOptionItem[]>> =>
    apiClient<BankAccountOptionItem[]>("/banking/accounts/options", { params }),
  createBankAccount: async (data: CreateBankAccountInput): Promise<ApiResponse<BankAccountItem>> =>
    apiClient<BankAccountItem>("/banking/accounts", { method: "POST", body: JSON.stringify(data) }),
  updateBankAccount: async (id: string, data: Partial<CreateBankAccountInput>): Promise<ApiResponse<BankAccountItem>> =>
    apiClient<BankAccountItem>(`/banking/accounts/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  getBankAccount: async (id: string): Promise<ApiResponse<BankAccountItem>> =>
    apiClient<BankAccountItem>(`/banking/accounts/${id}`),

  // Rekap & Mutations
  getAccountSummary: async (id: string, params?: { from?: string; to?: string }): Promise<ApiResponse<AccountSummaryDetail>> =>
    apiClient<AccountSummaryDetail>(`/banking/accounts/${id}/summary`, { params }),
  getAccountMutations: async (id: string, params?: { from?: string; to?: string }): Promise<ApiResponse<AccountMutationItem[]>> =>
    apiClient<AccountMutationItem[]>(`/banking/accounts/${id}/mutations`, { params }),
  getBankSummary: async (id: string, params?: { from?: string; to?: string }): Promise<ApiResponse<BankSummaryDetail>> =>
    apiClient<BankSummaryDetail>(`/banking/banks/${id}/summary`, { params }),
  getOverviewSummary: async (params?: {
    from?: string;
    to?: string;
    groupBy?: "account" | "bank" | "type" | "currency";
  }): Promise<ApiResponse<OverviewSummaryReport>> =>
    apiClient<OverviewSummaryReport>("/banking/summary", { params }),

  // Statement lines
  listStatementLines: async (
    bankAccountId: string,
    params?: { page?: number; perPage?: number; search?: string }
  ): Promise<ApiResponse<StatementLineItem[]>> =>
    apiClient<StatementLineItem[]>(`/banking/accounts/${bankAccountId}/statement-lines`, { params }),
  importStatementLines: async (
    bankAccountId: string,
    lines: CreateStatementLineInput[]
  ): Promise<ApiResponse<StatementLineItem[]>> =>
    apiClient<StatementLineItem[]>(`/banking/accounts/${bankAccountId}/statement-lines/import`, {
      method: "POST",
      body: JSON.stringify({ lines }),
    }),

  // Reconciliation
  autoReconcile: async (bankAccountId: string): Promise<ApiResponse<ReconcileSummary>> =>
    apiClient<ReconcileSummary>(`/banking/accounts/${bankAccountId}/reconcile`, { method: "POST" }),
  manualMatch: async (statementLineId: string, journalLineId: string): Promise<ApiResponse<StatementLineItem>> =>
    apiClient<StatementLineItem>(`/banking/statement-lines/${statementLineId}/match`, {
      method: "POST",
      body: JSON.stringify({ journalLineId }),
    }),

  // Currency change warning, N-data revision & Option 2 replacement
  getCurrencyChangeImpact: async (
    bankAccountId: string,
    targetCurrency: string
  ): Promise<ApiResponse<CurrencyChangeImpact>> =>
    apiClient<CurrencyChangeImpact>(`/banking/accounts/${bankAccountId}/currency-change/impact`, {
      params: { targetCurrency },
    }),
  validateCurrencyRevision: async (
    bankAccountId: string,
    payload: ApplyCurrencyRevisionInput
  ): Promise<ApiResponse<CurrencyRevisionValidation>> =>
    apiClient<CurrencyRevisionValidation>(`/banking/accounts/${bankAccountId}/currency-change/validate`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  applyCurrencyRevision: async (
    bankAccountId: string,
    payload: ApplyCurrencyRevisionInput
  ): Promise<ApiResponse<CurrencyRevisionResult>> =>
    apiClient<CurrencyRevisionResult>(`/banking/accounts/${bankAccountId}/currency-change/apply`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  replaceCurrencyAccount: async (
    oldAccountId: string,
    payload: ReplaceCurrencyAccountInput
  ): Promise<ApiResponse<ReplaceCurrencyAccountResult>> =>
    apiClient<ReplaceCurrencyAccountResult>(`/banking/accounts/${oldAccountId}/replace-currency`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

// Currency change warning & N-data revision types

export type CurrencyRevisionCategory =
  | "opening_balance"
  | "cash_voucher"
  | "invoice_payment"
  | "transfer"
  | "other_journal"
  | "statement_line"
  | "sales_invoice_ref"
  | "trade_invoice_ref"
  | "company_default_ref";

export type CurrencyRevisionAction =
  | "convert"
  | "reassign"
  | "void"
  | "delete"
  | "keep"
  | "clear"
  | "zero_out";

export interface CurrencyImpactCategoryCount {
  category: CurrencyRevisionCategory;
  label: string;
  count: number;
  closedCount: number;
}

export interface CurrencyImpactLine {
  lineId: string;
  accountId?: string;
  accountCode: string;
  accountName?: string;
  description?: string;
  debit: number;
  credit: number;
  amountFc: number;
  amountIdr: number;
  isCashBank: boolean;
}

export interface CurrencyImpactItem {
  category: CurrencyRevisionCategory;
  entityId: string;
  documentNo: string;
  date: string;
  period: string;
  status: string;
  title: string;
  counterparty?: string;
  sourceType?: string;
  sourceId?: string | null;
  sourceNo?: string;
  side?: "from" | "to" | "both" | "";
  currentCurrency: string;
  currentRate: number;
  amountFc: number;
  amountIdr: number;
  counterCurrency?: string;
  isClosedPeriod: boolean;
  isReconciled: boolean;
  compatibleForConvert: boolean;
  incompatibilityReason?: string;
  allowedActions: CurrencyRevisionAction[];
  recommendedAction: CurrencyRevisionAction;
  suggestedRate: number;
  lines?: CurrencyImpactLine[];
}

export interface CurrencyChangeImpact {
  accountId: string;
  accountName: string;
  accountNumber: string;
  currentCurrency: string;
  targetCurrency: string;
  glAccountCode?: string;
  totalCount: number;
  canRevise: boolean;
  blockReason?: string;
  closedPeriods: string[];
  closedPeriodTxCount: number;
  snapshotHash: string;
  currentBalanceIdr: number;
  currentBalanceFc: number;
  summaryByCategory: CurrencyImpactCategoryCount[];
  replacementAccounts: BankAccountOptionItem[];
  items: CurrencyImpactItem[];
}

export interface LineAmountRevisionInput {
  lineId: string;
  amountFc: number;
}

export interface CurrencyItemRevisionInput {
  category: CurrencyRevisionCategory;
  entityId: string;
  action: CurrencyRevisionAction;
  targetBankAccountId?: string | null;
  exchangeRate?: number;
  amountFc?: number;
  lineAmountsFc?: LineAmountRevisionInput[];
  voidReason?: string;
}

export interface ApplyCurrencyRevisionInput {
  targetCurrency: string;
  reason: string;
  snapshotHash: string;
  accountUpdates?: Partial<CreateBankAccountInput> | null;
  items: CurrencyItemRevisionInput[];
}

export interface CurrencyRevisionValidation {
  valid: boolean;
  canApply: boolean;
  snapshotStale: boolean;
  closedPeriodBlocked: boolean;
  projectedBalanceIdr: number;
  projectedBalanceFc: number;
  itemErrors: Record<string, string>;
  globalErrors: string[];
}

export interface CurrencyRevisionResult {
  account: BankAccountItem;
  revisedCount: number;
  convertedCount: number;
  reassignedCount: number;
  voidedCount: number;
  deletedCount: number;
  keptCount: number;
  zeroedCount: number;
}

export interface ReplaceCurrencyAccountInput extends CreateBankAccountInput {
  deactivateReason?: string;
}

export interface ReplaceCurrencyAccountResult {
  oldAccount: BankAccountItem;
  newAccount: BankAccountItem;
}
