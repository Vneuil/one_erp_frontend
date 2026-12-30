import { apiClient, ApiResponse } from "./client";

// Accounts

export interface AccountItem {
  id: string;
  code: string;
  name: string;
  type: string;
  parentId?: string | null;
  isActive: boolean;
  /** Report category of a revenue/expense account: marketing | admin_general | non_operating | cogs. */
  category?: string;
  isCashBank?: boolean;
  isHeader?: boolean;
  balance: number;
  currency: string;
  status: string;
  createdAt?: string;
}

export interface CreateAccountInput {
  code: string;
  name: string;
  type: string;
  parentId?: string | null;
  isActive?: boolean;
  isCashBank?: boolean;
  isHeader?: boolean;
  currency?: string;
  category?: string;
}

// Journal entries

export interface JournalLineInput {
  accountId: string;
  debit: number;
  credit: number;
  currency?: string;
  exchangeRate?: number;
  debitFc?: number;
  creditFc?: number;
  partyType?: string;
  partyId?: string | null;
  partyName?: string;
  description?: string;
}

export interface JournalLineItem extends JournalLineInput {
  id: string;
  accountCode?: string;
  accountName?: string;
}

export interface JournalEntryItem {
  id: string;
  entryNumber: string;
  voucherNumber?: string;
  date: string;
  period?: string;
  journalType?: string;
  memo: string;
  sourceDoc: string;
  referenceNo?: string;
  sourceType?: string;
  sourceId?: string | null;
  status: string;
  reversalOfId?: string | null;
  reversedById?: string | null;
  postedAt?: string;
  postedBy?: string;
  createdByEmail?: string;
  totalDebit: number;
  totalCredit: number;
  lines: JournalLineItem[];
  createdAt?: string;
}

export interface CreateJournalEntryInput {
  entryNumber?: string;
  voucherNumber?: string;
  referenceNo?: string;
  date?: string;
  memo?: string;
  sourceDoc?: string;
  journalType?: string;
  autoPost?: boolean;
  lines: JournalLineInput[];
}

export interface RecordPaymentPayload {
  amount: number;
  cashBankAccountId?: string;
  date?: string;
  exchangeRate?: number;
  amountIdr?: number;
  paymentMethod?: string;
  referenceNo?: string;
  notes?: string;
}

// Payables

export interface PayableItem {
  id: string;
  supplierId?: string | null;
  vendorName: string;
  invoiceNo: string;
  issueDate: string;
  dueDate: string;
  totalInvoice: number;
  paidAmount: number;
  outstanding: number;
  paymentTerms: string;
  status: string;
  /** Set when generated from a purchase invoice. */
  sourceDoc?: string;
  createdAt?: string;
}

export interface CreatePayableInput {
  supplierId?: string | null;
  vendorName: string;
  invoiceNo?: string;
  issueDate?: string;
  dueDate?: string;
  totalInvoice: number;
  paymentTerms?: string;
}

// Receivables

export interface ReceivableItem {
  id: string;
  customerId?: string | null;
  customerName: string;
  invoiceNo: string;
  issueDate: string;
  dueDate: string;
  totalInvoice: number;
  paidAmount: number;
  outstanding: number;
  paymentTerms?: string;
  aging: string;
  status: string;
  /** Set when generated from a sales invoice. */
  sourceDoc?: string;
  createdAt?: string;
}

export interface CreateReceivableInput {
  customerId?: string | null;
  customerName: string;
  invoiceNo?: string;
  issueDate?: string;
  dueDate?: string;
  totalInvoice: number;
}

// Petty cash

export interface PettyCashFundItem {
  id: string;
  branchName: string;
  custodian: string;
  maxFloat: number;
  currentBalance: number;
  totalSpentThisMonth: number;
  lastReplenished: string;
  status: string;
  createdAt?: string;
}

export interface CreatePettyCashFundInput {
  branchName: string;
  custodian?: string;
  maxFloat: number;
}

export interface PettyCashTransactionItem {
  id: string;
  fundId: string;
  type: "in" | "out";
  amount: number;
  description: string;
  date: string;
  approvalStatus: string;
  createdByEmail?: string;
  createdAt?: string;
}

export interface CreatePettyCashTransactionInput {
  type: "in" | "out";
  amount: number;
  description?: string;
}

// Budgets

export interface BudgetItem {
  id: string;
  department: string;
  accountCategory: string;
  accountId?: string | null;
  period: string;
  allocatedBudget: number;
  actualSpent: number;
  variance: number;
  utilizationRate: number;
  status: string;
  createdAt?: string;
}

export interface CreateBudgetInput {
  department: string;
  accountCategory: string;
  accountId?: string | null;
  period: string;
  allocatedBudget: number;
}

// Reports

export interface TrialBalanceLine {
  accountId: string;
  accountCode: string;
  accountName: string;
  accountType?: string;
  openingDebit?: number;
  openingCredit?: number;
  mutationDebit?: number;
  mutationCredit?: number;
  closingDebit?: number;
  closingCredit?: number;
  debit: number;
  credit: number;
}

export interface TrialBalanceReport {
  from?: string;
  to?: string;
  asOf: string;
  lines: TrialBalanceLine[];
  totalOpeningDebit?: number;
  totalOpeningCredit?: number;
  totalMutationDebit?: number;
  totalMutationCredit?: number;
  totalClosingDebit?: number;
  totalClosingCredit?: number;
  totalDebit: number;
  totalCredit: number;
  isBalanced?: boolean;
}

export interface ProfitLossLine {
  accountId: string;
  accountCode: string;
  accountName: string;
  amount: number;
  percentage: number;
}

export interface ProfitLossReport {
  from: string;
  to: string;
  revenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  operatingExpense: number;
  netProfit: number;
  cogsPct?: number;
  grossMarginPct?: number;
  operatingExpensePct?: number;
  netMarginPct?: number;
  revenueLines?: ProfitLossLine[];
  cogsLines?: ProfitLossLine[];
  expenseLines?: ProfitLossLine[];
  lines?: { code: string; name: string; section: string; amount: number }[];
}

export interface ImportAccountRow {
  code: string;
  name: string;
  type: string;
  category?: string;
  parentCode?: string;
  currency?: string;
  isHeader?: boolean;
  isCashBank?: boolean;
  isActive?: boolean;
}

export interface ImportAccountsResult {
  total: number;
  created: number;
  updated: number;
  skipped: number;
  errors?: { row: number; code: string; message: string }[];
  dryRun: boolean;
}

export interface OpeningBalanceLine {
  accountId: string;
  accountCode: string;
  accountName: string;
  accountType: string;
  currency: string;
  debit: number;
  credit: number;
  notes?: string;
}

export interface OpeningBalancesResponse {
  fiscalYear: number;
  effectiveDate: string;
  journalEntryId?: string;
  journalNumber?: string;
  totalDebit: number;
  totalCredit: number;
  equityBalancing: number;
  periodLocked: boolean;
  lines: OpeningBalanceLine[];
}

export interface BalanceSheetReport {
  asOf: string;
  assets: number;
  liabilities: number;
  equity: number;
  /** Cumulative revenue minus expenses up to the report date. */
  retainedEarnings?: number;
  totalLiabilitiesAndEquity: number;
}

export interface CashFlowReport {
  from: string;
  to: string;
  cashInflow: number;
  cashOutflow: number;
  netCashFlow: number;
}

export interface AgingBucket {
  bucket: string;
  amount: number;
}

export interface AgingReport {
  asOf: string;
  buckets: AgingBucket[];
  total: number;
}

export interface CapitalTransactionItem {
  id: string;
  type: "injection" | "drawing";
  ownerName: string;
  amount: number;
  date: string;
  description?: string;
  paymentAccountCode: string;
  posted: boolean;
  createdByEmail?: string;
}

export interface OtherIncomeItem {
  id: string;
  category: string;
  amount: number;
  date: string;
  description?: string;
  paymentAccountCode: string;
  posted: boolean;
}

export interface FinancialInsight {
  rule: string;
  severity: "critical" | "warning" | "info";
  title: string;
  detail: string;
  refs?: string[];
}

// Cash / bank vouchers

export type PartyType = "customer" | "supplier" | "employee" | "other";

export interface CashVoucherLineInput {
  accountCode: string;
  description?: string;
  amount: number;
  partyType?: PartyType | "";
  partyId?: string | null;
  partyName?: string;
}

export interface CashVoucherLine extends CashVoucherLineInput {
  id: string;
  amountFc?: number;
}

export interface CashVoucherItem {
  id: string;
  number: string;
  type: "receipt" | "payment";
  kind?: "cash_in" | "cash_out" | "bank_in" | "bank_out";
  date: string;
  cashBankAccountId?: string | null;
  cashAccountCode: string;
  counterparty: string;
  partyType?: PartyType | "";
  partyId?: string | null;
  partyName?: string;
  description: string;
  currency?: string;
  exchangeRate?: number;
  totalFc?: number;
  total: number;
  status?: "draft" | "posted" | "void";
  posted: boolean;
  postedAt?: string;
  postedBy?: string;
  sourceDoc?: string;
  sourceType?: string;
  sourceId?: string | null;
  sourceNo?: string;
  paymentMethod?: string;
  referenceNo?: string;
  journalEntryId?: string | null;
  createdByEmail?: string;
  voided?: boolean;
  voidedAt?: string;
  voidedBy?: string;
  voidReason?: string;
  lines: CashVoucherLine[];
}

export interface CreateCashVoucherInput {
  type: "receipt" | "payment";
  date?: string;
  cashBankAccountId?: string;
  cashAccountCode?: string;
  partyType?: PartyType | "";
  partyId?: string | null;
  partyName?: string;
  counterparty?: string;
  description?: string;
  exchangeRate?: number;
  paymentMethod?: string;
  referenceNo?: string;
  saveAsDraft?: boolean;
  lines: CashVoucherLineInput[];
}

// Transfer / Mutasi antar Kas & Bank

export interface CashBankTransferItem {
  id: string;
  number: string;
  date: string;
  fromAccountId: string;
  fromAccountCode: string;
  fromAccountName: string;
  fromCurrency: string;
  fromAmountFc: number;
  fromRate: number;
  fromAmountIdr: number;
  toAccountId: string;
  toAccountCode: string;
  toAccountName: string;
  toCurrency: string;
  toAmountFc: number;
  toRate: number;
  toAmountIdr: number;
  bankFeeIdr: number;
  description: string;
  referenceNo?: string;
  status: "draft" | "posted" | "void";
  journalEntryId?: string | null;
  postedAt?: string;
  postedBy?: string;
  voidedAt?: string;
  voidedBy?: string;
  voidReason?: string;
  createdByEmail?: string;
  createdAt?: string;
}

export interface CashBankTransferInput {
  date?: string;
  fromAccountId: string;
  toAccountId: string;
  fromAmountFc: number;
  fromRate?: number;
  toAmountFc?: number;
  toRate?: number;
  bankFeeIdr?: number;
  description?: string;
  referenceNo?: string;
  saveAsDraft?: boolean;
}

// Master Pihak Lain & Kartu Pihak

export type OtherPartyCategory = "internal" | "pemegang_saham" | "vendor_jasa" | "lainnya";

export interface OtherPartyItem {
  id: string;
  code: string;
  name: string;
  category: OtherPartyCategory;
  phone?: string;
  notes?: string;
  isActive: boolean;
  createdAt?: string;
}

export interface OtherPartyInput {
  code?: string;
  name: string;
  category?: OtherPartyCategory;
  phone?: string;
  notes?: string;
  isActive?: boolean;
}

export interface PartyLedgerLineItem {
  date: string;
  entryNumber: string;
  journalType: string;
  accountCode: string;
  accountName: string;
  memo: string;
  description: string;
  sourceDoc: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface PartyLedgerReport {
  partyType: string;
  partyId?: string | null;
  partyName: string;
  from: string;
  to: string;
  openingBalance: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  lines: PartyLedgerLineItem[];
}

// Nota Debit & Nota Kredit

export interface NoteLineInput {
  accountCode: string;
  description?: string;
  amount: number;
}

export interface DebitCreditNoteLineItem extends NoteLineInput {
  id: string;
  amountFc?: number;
}

export interface DebitCreditNoteItem {
  id: string;
  number: string;
  type: "debit" | "credit";
  date: string;
  dueDate?: string;
  partyType: PartyType;
  partyId?: string | null;
  partyName: string;
  controlAccountCode: string;
  refInvoiceType?: "sales_invoice" | "purchase_invoice" | "";
  refInvoiceId?: string | null;
  refInvoiceNo?: string;
  currency: string;
  exchangeRate: number;
  totalFc: number;
  total: number;
  paidAmount: number;
  description?: string;
  referenceNo?: string;
  status: "draft" | "posted" | "void";
  journalEntryId?: string | null;
  postedAt?: string;
  postedBy?: string;
  voidedAt?: string;
  voidedBy?: string;
  voidReason?: string;
  createdByEmail?: string;
  lines?: DebitCreditNoteLineItem[];
  createdAt?: string;
}

export interface DebitCreditNoteInput {
  type: "debit" | "credit";
  date?: string;
  dueDate?: string;
  partyType: PartyType;
  partyId?: string | null;
  partyName: string;
  controlAccountCode?: string;
  refInvoiceType?: "sales_invoice" | "purchase_invoice" | "";
  refInvoiceId?: string | null;
  currency?: string;
  exchangeRate?: number;
  description?: string;
  referenceNo?: string;
  saveAsDraft?: boolean;
  lines: NoteLineInput[];
}

// Tutup Buku (Accounting Periods)

export interface AccountingPeriodItem {
  id?: string;
  period: string;
  fiscalYear: number;
  status: "open" | "closed";
  isCutoffStart: boolean;
  closedAt?: string;
  closedBy?: string;
  reopenedAt?: string;
  reopenedBy?: string;
  reopenReason?: string;
  closingJournalId?: string | null;
}

export interface UnreconciledBankAccountWarning {
  bankAccountId: string;
  name: string;
  accountNumber: string;
  unreconciledCount: number;
}

export interface PeriodWarningItem {
  code: string;
  level: string;
  message: string;
  count?: number;
}

export interface PeriodChecklistReport {
  period: string;
  status: string;
  isDecember: boolean;
  draftVouchers: number;
  draftNotes: number;
  draftTransfers: number;
  draftMemorials: number;
  unreconciledAccounts: UnreconciledBankAccountWarning[];
  isTrialBalanced: boolean;
  hasUnclosedPrior: boolean;
  warnings: PeriodWarningItem[];
  canClose: boolean;
}

export interface AccountingPeriodLogItem {
  id: string;
  period: string;
  action: string;
  actor: string;
  reason?: string;
  snapshot?: string;
  createdAt: string;
}

// Kas Bon Sementara (KBS)

export interface TempAdvanceLine { id: string; accountCode: string; description: string; amount: number }
export interface TempAdvanceItem {
  id: string;
  number: string;
  date: string;
  dueDate?: string;
  recipientName: string;
  purpose: string;
  amount: number;
  cashAccountCode: string;
  status: "open" | "settled" | "cancelled";
  posted: boolean;
  settledDate?: string;
  spentTotal: number;
  returnedAmount: number;
  extraPaid: number;
  settlementPosted: boolean;
  lines?: TempAdvanceLine[];
}
export interface IssueTempAdvanceInput {
  date?: string;
  dueDate?: string;
  recipientName: string;
  purpose?: string;
  amount: number;
  cashAccountCode?: string;
}
export interface OutstandingTempAdvanceRow {
  id: string;
  number: string;
  date: string;
  dueDate?: string;
  recipientName: string;
  purpose: string;
  amount: number;
  ageDays: number;
  overdue: boolean;
}
export interface OutstandingTempAdvances { asOf: string; rows: OutstandingTempAdvanceRow[]; total: number; overdueTotal: number }
// Cash Advances (KBS)

export interface CashAdvancePlanLine {
  id?: string;
  cashAdvanceId?: string;
  description: string;
  estimatedAmount: number;
  targetAccountCode?: string;
}

export interface CashAdvanceSettlementLine {
  id?: string;
  cashAdvanceId?: string;
  description: string;
  accountCode: string;
  amount: number;
  receiptNo?: string;
  receiptDate?: string;
  attachmentUrl?: string;
}

export interface CashAdvanceItem {
  id: string;
  crNumber: string;
  kbsNumber?: string;
  employeeName: string;
  department?: string;
  purpose: string;
  crAmount: number;
  crDate: string;
  crStatus: "pending" | "approved" | "rejected";
  crRejectReason?: string;
  kbsDate?: string;
  kbsDueDate?: string;
  kbsAmount: number;
  kbsStatus: "draft" | "pending" | "approved" | "revision";
  kbsRejectReason?: string;
  disburseDate?: string;
  disburseCashAccountCode?: string;
  disbursePaymentMethod?: string;
  disburseAmount: number;
  disburseJournalId?: string;
  disbursedByEmail?: string;
  pjDate?: string;
  pjTotalRealized: number;
  pjBalanceAmount: number;
  pjStatus: "none" | "pending" | "approved" | "revision" | "settled";
  pjRejectReason?: string;
  settlementAction?: "none" | "refund_to_company" | "reimburse_to_employee" | "exact";
  settlementAccountCode?: string;
  settlementJournalId?: string;
  bkkNumber?: string;
  createdByEmail?: string;
  approvedCrByEmail?: string;
  approvedKbsByEmail?: string;
  approvedPjByEmail?: string;
  planLines?: CashAdvancePlanLine[];
  settlementLines?: CashAdvanceSettlementLine[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CashRequestInput {
  employeeName: string;
  department?: string;
  purpose: string;
  crAmount: number;
  crDate?: string;
}

export interface CashAdvanceFormInput {
  kbsDate?: string;
  kbsDueDate: string;
  kbsAmount: number;
  lines: { description: string; estimatedAmount: number; targetAccountCode?: string }[];
}

export interface DisburseCashAdvanceInput {
  date?: string;
  cashAccountCode: string;
  paymentMethod?: string;
}

export interface SubmitSettlementInput {
  pjDate?: string;
  settlementAccountCode?: string;
  lines: {
    description: string;
    accountCode: string;
    amount: number;
    receiptNo?: string;
    receiptDate?: string;
    attachmentUrl?: string;
  }[];
}

export interface CashAdvanceOutstandingReportItem {
  id: string;
  crNumber: string;
  kbsNumber?: string;
  employeeName: string;
  department?: string;
  purpose: string;
  crDate: string;
  disburseDate?: string;
  kbsDueDate?: string;
  kbsAmount: number;
  agingDays: number;
  status: string;
  disburseCashAccountCode?: string;
}

export interface CashAdvanceDifferenceReportItem {
  id: string;
  kbsNumber: string;
  crNumber: string;
  employeeName: string;
  department?: string;
  purpose: string;
  kbsAmount: number;
  pjTotalRealized: number;
  balanceAmount: number;
  settlementAction: string;
  settlementAccountCode: string;
  pjStatus: string;
  bkkNumber?: string;
  settledDate?: string;
}

// General ledger, cash book, expense breakdowns

export interface LedgerLine {
  journalEntryId?: string;
  date: string;
  entryNumber: string;
  voucherNumber?: string;
  journalType?: string;
  memo: string;
  description: string;
  sourceDoc: string;
  sourceType?: string;
  sourceId?: string | null;
  currency?: string;
  exchangeRate?: number;
  debit: number;
  credit: number;
  balance: number;
  debitFc?: number;
  creditFc?: number;
  balanceFc?: number;
  partyName?: string;
}

export interface LedgerAccount {
  accountId: string;
  code: string;
  name: string;
  type: string;
  currency?: string;
  isCashBank?: boolean;
  openingBalance: number;
  openingBalanceFc?: number;
  lines: LedgerLine[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  totalDebitFc?: number;
  totalCreditFc?: number;
  closingBalanceFc?: number;
}

export interface CashBookDay {
  date: string;
  opening: number;
  in: number;
  out: number;
  closing: number;
}

export interface GeneralLedgerReport {
  from: string;
  to: string;
  accounts: LedgerAccount[];
  days?: CashBookDay[];
}

export interface AmountLine {
  accountCode: string;
  accountName: string;
  amount: number;
}

export interface ExpenseGroup {
  category: string;
  label: string;
  lines: AmountLine[];
  total: number;
}

export interface ExpenseBreakdownReport {
  from: string;
  to: string;
  groups: ExpenseGroup[];
  total: number;
}

export interface NonOperatingReport {
  from: string;
  to: string;
  income: AmountLine[];
  expenses: AmountLine[];
  totalIncome: number;
  totalExpenses: number;
  net: number;
}

export const financeApi = {
  insights: async (from?: string): Promise<ApiResponse<FinancialInsight[]>> =>
    apiClient<FinancialInsight[]>("/finance/reports/insights", { params: { from } }),

  // Accounts
  listAccounts: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<AccountItem[]>> => {
    return apiClient<AccountItem[]>("/finance/accounts", { params });
  },
  createAccount: async (data: CreateAccountInput): Promise<ApiResponse<AccountItem>> => {
    return apiClient<AccountItem>("/finance/accounts", { method: "POST", body: JSON.stringify(data) });
  },
  updateAccount: async (id: string, data: Partial<CreateAccountInput>): Promise<ApiResponse<AccountItem>> => {
    return apiClient<AccountItem>(`/finance/accounts/${id}`, { method: "PUT", body: JSON.stringify(data) });
  },

  // Journal entries
  listJournalEntries: async (params?: {
    page?: number;
    perPage?: number;
    search?: string;
    journalType?: string;
    period?: string;
    from?: string;
    to?: string;
    status?: string;
    sourceType?: string;
    accountId?: string;
  }): Promise<ApiResponse<JournalEntryItem[]>> => {
    return apiClient<JournalEntryItem[]>("/finance/journal-entries", { params });
  },
  getJournalEntry: async (id: string): Promise<ApiResponse<JournalEntryItem>> => {
    return apiClient<JournalEntryItem>(`/finance/journal-entries/${id}`);
  },
  createJournalEntry: async (data: CreateJournalEntryInput): Promise<ApiResponse<JournalEntryItem>> => {
    return apiClient<JournalEntryItem>("/finance/journal-entries", { method: "POST", body: JSON.stringify(data) });
  },
  setJournalReferenceNo: async (id: string, referenceNo: string): Promise<ApiResponse<JournalEntryItem>> => {
    return apiClient<JournalEntryItem>(`/finance/journal-entries/${id}/reference`, { method: "PUT", body: JSON.stringify({ referenceNo }) });
  },
  postJournalEntry: async (id: string): Promise<ApiResponse<JournalEntryItem>> => {
    return apiClient<JournalEntryItem>(`/finance/journal-entries/${id}/post`, { method: "POST" });
  },
  reverseJournalEntry: async (id: string): Promise<ApiResponse<JournalEntryItem>> => {
    return apiClient<JournalEntryItem>(`/finance/journal-entries/${id}/reverse`, { method: "POST" });
  },
  deleteJournalEntry: async (id: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/finance/journal-entries/${id}`, { method: "DELETE" });
  },

  // Payables
  listPayables: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<PayableItem[]>> => {
    return apiClient<PayableItem[]>("/finance/payables", { params });
  },
  createPayable: async (data: CreatePayableInput): Promise<ApiResponse<PayableItem>> => {
    return apiClient<PayableItem>("/finance/payables", { method: "POST", body: JSON.stringify(data) });
  },
  recordPayablePayment: async (id: string, amountOrPayload: number | RecordPaymentPayload): Promise<ApiResponse<PayableItem>> => {
    const body = typeof amountOrPayload === "number" ? { amount: amountOrPayload } : amountOrPayload;
    return apiClient<PayableItem>(`/finance/payables/${id}/payments`, { method: "POST", body: JSON.stringify(body) });
  },
  apAging: async (): Promise<ApiResponse<AgingReport>> => {
    return apiClient<AgingReport>("/finance/payables/aging");
  },

  // Receivables
  listReceivables: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<ReceivableItem[]>> => {
    return apiClient<ReceivableItem[]>("/finance/receivables", { params });
  },
  createReceivable: async (data: CreateReceivableInput): Promise<ApiResponse<ReceivableItem>> => {
    return apiClient<ReceivableItem>("/finance/receivables", { method: "POST", body: JSON.stringify(data) });
  },
  recordReceivablePayment: async (id: string, amountOrPayload: number | RecordPaymentPayload): Promise<ApiResponse<ReceivableItem>> => {
    const body = typeof amountOrPayload === "number" ? { amount: amountOrPayload } : amountOrPayload;
    return apiClient<ReceivableItem>(`/finance/receivables/${id}/payments`, { method: "POST", body: JSON.stringify(body) });
  },
  arAging: async (): Promise<ApiResponse<AgingReport>> => {
    return apiClient<AgingReport>("/finance/receivables/aging");
  },

  // Petty cash
  listPettyCashFunds: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<PettyCashFundItem[]>> => {
    return apiClient<PettyCashFundItem[]>("/finance/petty-cash", { params });
  },
  createPettyCashFund: async (data: CreatePettyCashFundInput): Promise<ApiResponse<PettyCashFundItem>> => {
    return apiClient<PettyCashFundItem>("/finance/petty-cash", { method: "POST", body: JSON.stringify(data) });
  },
  createPettyCashTransaction: async (fundId: string, data: CreatePettyCashTransactionInput): Promise<ApiResponse<PettyCashFundItem>> => {
    return apiClient<PettyCashFundItem>(`/finance/petty-cash/${fundId}/transactions`, { method: "POST", body: JSON.stringify(data) });
  },
  listPettyCashTransactions: async (fundId: string): Promise<ApiResponse<PettyCashTransactionItem[]>> => {
    return apiClient<PettyCashTransactionItem[]>(`/finance/petty-cash/${fundId}/transactions`);
  },
  approvePettyCashTransaction: async (fundId: string, txId: string): Promise<ApiResponse<PettyCashFundItem>> => {
    return apiClient<PettyCashFundItem>(`/finance/petty-cash/${fundId}/transactions/${txId}/approve`, { method: "POST" });
  },
  rejectPettyCashTransaction: async (fundId: string, txId: string): Promise<ApiResponse<PettyCashFundItem>> => {
    return apiClient<PettyCashFundItem>(`/finance/petty-cash/${fundId}/transactions/${txId}/reject`, { method: "POST" });
  },

  // Budgets
  listBudgets: async (params?: { page?: number; perPage?: number; search?: string }): Promise<ApiResponse<BudgetItem[]>> => {
    return apiClient<BudgetItem[]>("/finance/budgets", { params });
  },
  updateBudget: async (id: string, data: { department?: string; accountCategory?: string; allocatedBudget?: number }): Promise<ApiResponse<BudgetItem>> => {
    return apiClient<BudgetItem>(`/finance/budgets/${id}`, { method: "PUT", body: JSON.stringify(data) });
  },
  deleteBudget: async (id: string): Promise<ApiResponse<null>> => {
    return apiClient<null>(`/finance/budgets/${id}`, { method: "DELETE" });
  },
  createBudget: async (data: CreateBudgetInput): Promise<ApiResponse<BudgetItem>> => {
    return apiClient<BudgetItem>("/finance/budgets", { method: "POST", body: JSON.stringify(data) });
  },

  // Reports
  trialBalance: async (asOfOrParams?: string | { from?: string; to?: string; asOf?: string; includeZero?: boolean }): Promise<ApiResponse<TrialBalanceReport>> => {
    const params = typeof asOfOrParams === "string" ? { asOf: asOfOrParams } : asOfOrParams;
    return apiClient<TrialBalanceReport>("/finance/reports/trial-balance", { params });
  },
  profitAndLoss: async (from?: string, to?: string): Promise<ApiResponse<ProfitLossReport>> => {
    return apiClient<ProfitLossReport>("/finance/reports/profit-loss", { params: { from, to } });
  },
  updateJournalVoucherNumber: async (id: string, voucherNumber: string): Promise<ApiResponse<JournalEntryItem>> => {
    return apiClient<JournalEntryItem>(`/finance/journal-entries/${id}/voucher-number`, {
      method: "PATCH",
      body: JSON.stringify({ voucherNumber }),
    });
  },
  importAccounts: async (payload: { mode: "skip" | "upsert"; dryRun?: boolean; rows: ImportAccountRow[] }): Promise<ApiResponse<ImportAccountsResult>> => {
    return apiClient<ImportAccountsResult>("/finance/accounts/import", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  getOpeningBalances: async (year = 2027): Promise<ApiResponse<OpeningBalancesResponse>> => {
    return apiClient<OpeningBalancesResponse>("/finance/opening-balances", { params: { year } });
  },
  saveOpeningBalances: async (payload: { fiscalYear: number; lines: { accountId: string; debit: number; credit: number; notes?: string }[] }): Promise<ApiResponse<OpeningBalancesResponse>> => {
    return apiClient<OpeningBalancesResponse>("/finance/opening-balances", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  balanceSheet: async (asOf?: string): Promise<ApiResponse<BalanceSheetReport>> => {
    return apiClient<BalanceSheetReport>("/finance/reports/balance-sheet", { params: { asOf } });
  },
  cashFlow: async (from?: string, to?: string): Promise<ApiResponse<CashFlowReport>> => {
    return apiClient<CashFlowReport>("/finance/reports/cash-flow", { params: { from, to } });
  },
  memorialJournals: async (from?: string, to?: string): Promise<ApiResponse<JournalEntryItem[]>> => {
    return apiClient<JournalEntryItem[]>("/finance/reports/memorial-journals", { params: { from, to } });
  },

  // Owner capital & other income
  listCapital: async (params?: { type?: string; period?: string }): Promise<ApiResponse<CapitalTransactionItem[]>> =>
    apiClient<CapitalTransactionItem[]>("/finance/capital", { params }),
  recordCapital: async (
    kind: "injection" | "drawing",
    data: { ownerName: string; amount: number; date?: string; description?: string; paymentAccountCode?: string }
  ): Promise<ApiResponse<CapitalTransactionItem>> =>
    apiClient<CapitalTransactionItem>(`/finance/capital/${kind === "injection" ? "injections" : "drawings"}`, { method: "POST", body: JSON.stringify(data) }),
  listOtherIncome: async (params?: { category?: string; period?: string }): Promise<ApiResponse<OtherIncomeItem[]>> =>
    apiClient<OtherIncomeItem[]>("/finance/other-income", { params }),
  recordOtherIncome: async (
    data: { category: string; amount: number; date?: string; description?: string; paymentAccountCode?: string }
  ): Promise<ApiResponse<OtherIncomeItem>> =>
    apiClient<OtherIncomeItem>("/finance/other-income", { method: "POST", body: JSON.stringify(data) }),

  // Kas Bon Sementara (KBS)
  listTempAdvances: async (params?: { status?: string; from?: string; to?: string }): Promise<ApiResponse<TempAdvanceItem[]>> =>
    apiClient<TempAdvanceItem[]>("/finance/temp-advances", { params }),
  issueTempAdvance: async (data: IssueTempAdvanceInput): Promise<ApiResponse<TempAdvanceItem>> =>
    apiClient<TempAdvanceItem>("/finance/temp-advances", { method: "POST", body: JSON.stringify(data) }),
  settleTempAdvance: async (id: string, data: { date?: string; lines: CashVoucherLineInput[] }): Promise<ApiResponse<TempAdvanceItem>> =>
    apiClient<TempAdvanceItem>(`/finance/temp-advances/${id}/settle`, { method: "POST", body: JSON.stringify(data) }),
  cancelTempAdvance: async (id: string): Promise<ApiResponse<TempAdvanceItem>> =>
    apiClient<TempAdvanceItem>(`/finance/temp-advances/${id}/cancel`, { method: "POST" }),
  outstandingTempAdvances: async (asOf?: string): Promise<ApiResponse<OutstandingTempAdvances>> =>
    apiClient<OutstandingTempAdvances>("/finance/temp-advances/outstanding", { params: { asOf } }),

  // Cash / bank vouchers
  listCashVouchers: async (params?: {
    type?: string;
    kind?: string;
    status?: string;
    cashBankAccountId?: string;
    sourceType?: string;
    partyType?: string;
    from?: string;
    to?: string;
  }): Promise<ApiResponse<CashVoucherItem[]>> =>
    apiClient<CashVoucherItem[]>("/finance/cash-vouchers", { params }),
  voidCashVoucher: async (id: string, reason: string): Promise<ApiResponse<CashVoucherItem>> =>
    apiClient<CashVoucherItem>(`/finance/cash-vouchers/${id}/void`, { method: "POST", body: JSON.stringify({ reason }) }),
  createCashVoucher: async (data: CreateCashVoucherInput): Promise<ApiResponse<CashVoucherItem>> =>
    apiClient<CashVoucherItem>("/finance/cash-vouchers", { method: "POST", body: JSON.stringify(data) }),
  updateCashVoucher: async (id: string, data: CreateCashVoucherInput): Promise<ApiResponse<CashVoucherItem>> =>
    apiClient<CashVoucherItem>(`/finance/cash-vouchers/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  postCashVoucher: async (id: string): Promise<ApiResponse<CashVoucherItem>> =>
    apiClient<CashVoucherItem>(`/finance/cash-vouchers/${id}/post`, { method: "POST" }),
  deleteCashVoucher: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/finance/cash-vouchers/${id}`, { method: "DELETE" }),

  // Cash / Bank Transfers
  listTransfers: async (params?: { status?: string; from?: string; to?: string }): Promise<ApiResponse<CashBankTransferItem[]>> =>
    apiClient<CashBankTransferItem[]>("/finance/cash-bank-transfers", { params }),
  getTransfer: async (id: string): Promise<ApiResponse<CashBankTransferItem>> =>
    apiClient<CashBankTransferItem>(`/finance/cash-bank-transfers/${id}`),
  createTransfer: async (data: CashBankTransferInput): Promise<ApiResponse<CashBankTransferItem>> =>
    apiClient<CashBankTransferItem>("/finance/cash-bank-transfers", { method: "POST", body: JSON.stringify(data) }),
  postTransfer: async (id: string): Promise<ApiResponse<CashBankTransferItem>> =>
    apiClient<CashBankTransferItem>(`/finance/cash-bank-transfers/${id}/post`, { method: "POST" }),
  voidTransfer: async (id: string, reason: string): Promise<ApiResponse<CashBankTransferItem>> =>
    apiClient<CashBankTransferItem>(`/finance/cash-bank-transfers/${id}/void`, { method: "POST", body: JSON.stringify({ reason }) }),

  // Master Pihak Lain & Kartu Pihak
  listOtherParties: async (params?: { category?: string; activeOnly?: boolean; search?: string }): Promise<ApiResponse<OtherPartyItem[]>> =>
    apiClient<OtherPartyItem[]>("/finance/other-parties", { params }),
  createOtherParty: async (data: OtherPartyInput): Promise<ApiResponse<OtherPartyItem>> =>
    apiClient<OtherPartyItem>("/finance/other-parties", { method: "POST", body: JSON.stringify(data) }),
  updateOtherParty: async (id: string, data: Partial<OtherPartyInput>): Promise<ApiResponse<OtherPartyItem>> =>
    apiClient<OtherPartyItem>(`/finance/other-parties/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteOtherParty: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/finance/other-parties/${id}`, { method: "DELETE" }),
  partyLedger: async (params: {
    partyType?: string;
    partyId?: string;
    partyName?: string;
    from?: string;
    to?: string;
  }): Promise<ApiResponse<PartyLedgerReport>> =>
    apiClient<PartyLedgerReport>("/finance/party-ledger", { params }),

  // Nota Debit & Nota Kredit
  listNotes: async (params?: {
    type?: string;
    status?: string;
    partyType?: string;
    from?: string;
    to?: string;
  }): Promise<ApiResponse<DebitCreditNoteItem[]>> =>
    apiClient<DebitCreditNoteItem[]>("/finance/notes", { params }),
  getNote: async (id: string): Promise<ApiResponse<DebitCreditNoteItem>> =>
    apiClient<DebitCreditNoteItem>(`/finance/notes/${id}`),
  createNote: async (data: DebitCreditNoteInput): Promise<ApiResponse<DebitCreditNoteItem>> =>
    apiClient<DebitCreditNoteItem>("/finance/notes", { method: "POST", body: JSON.stringify(data) }),
  updateNote: async (id: string, data: DebitCreditNoteInput): Promise<ApiResponse<DebitCreditNoteItem>> =>
    apiClient<DebitCreditNoteItem>(`/finance/notes/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  postNote: async (id: string): Promise<ApiResponse<DebitCreditNoteItem>> =>
    apiClient<DebitCreditNoteItem>(`/finance/notes/${id}/post`, { method: "POST" }),
  voidNote: async (id: string, reason: string): Promise<ApiResponse<DebitCreditNoteItem>> =>
    apiClient<DebitCreditNoteItem>(`/finance/notes/${id}/void`, { method: "POST", body: JSON.stringify({ reason }) }),
  deleteNote: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/finance/notes/${id}`, { method: "DELETE" }),

  // Tutup Buku (Accounting Periods)
  listPeriods: async (year?: number): Promise<ApiResponse<AccountingPeriodItem[]>> =>
    apiClient<AccountingPeriodItem[]>("/finance/periods", { params: year ? { year } : undefined }),
  activateCutoff: async (period?: string): Promise<ApiResponse<AccountingPeriodItem>> =>
    apiClient<AccountingPeriodItem>("/finance/periods/activate-cutoff", { method: "POST", body: JSON.stringify({ period }) }),
  getPeriodChecklist: async (period: string): Promise<ApiResponse<PeriodChecklistReport>> =>
    apiClient<PeriodChecklistReport>(`/finance/periods/${period}/checklist`),
  closePeriod: async (period: string, closeFiscalYear?: boolean): Promise<ApiResponse<AccountingPeriodItem>> =>
    apiClient<AccountingPeriodItem>(`/finance/periods/${period}/close`, {
      method: "POST",
      body: JSON.stringify({ closeFiscalYear }),
    }),
  reopenPeriod: async (period: string, reason: string): Promise<ApiResponse<AccountingPeriodItem>> =>
    apiClient<AccountingPeriodItem>(`/finance/periods/${period}/reopen`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  listPeriodLogs: async (period: string): Promise<ApiResponse<AccountingPeriodLogItem[]>> =>
    apiClient<AccountingPeriodLogItem[]>(`/finance/periods/${period}/logs`),

  // Statutory reports
  generalLedger: async (params?: {
    accountId?: string;
    cashBankAccountId?: string;
    partyType?: string;
    partyId?: string;
    from?: string;
    to?: string;
  }): Promise<ApiResponse<GeneralLedgerReport>> =>
    apiClient<GeneralLedgerReport>("/finance/reports/general-ledger", { params }),
  cashBook: async (params?: { accountCode?: string; from?: string; to?: string }): Promise<ApiResponse<GeneralLedgerReport>> =>
    apiClient<GeneralLedgerReport>("/finance/reports/cash-book", { params }),
  expenseBreakdown: async (from?: string, to?: string): Promise<ApiResponse<ExpenseBreakdownReport>> =>
    apiClient<ExpenseBreakdownReport>("/finance/reports/expense-breakdown", { params: { from, to } }),
  nonOperating: async (from?: string, to?: string): Promise<ApiResponse<NonOperatingReport>> =>
    apiClient<NonOperatingReport>("/finance/reports/non-operating", { params: { from, to } }),

  // Cash advances (KBS)
  listCashAdvances: async (params?: { status?: string; from?: string; to?: string }): Promise<ApiResponse<CashAdvanceItem[]>> =>
    apiClient<CashAdvanceItem[]>("/finance/cash-advances", { params }),
  getCashAdvance: async (id: string): Promise<ApiResponse<CashAdvanceItem>> =>
    apiClient<CashAdvanceItem>(`/finance/cash-advances/${id}`),
  createCashRequest: async (data: CashRequestInput): Promise<ApiResponse<CashAdvanceItem>> =>
    apiClient<CashAdvanceItem>("/finance/cash-advances/cash-request", { method: "POST", body: JSON.stringify(data) }),
  approveCashRequest: async (id: string): Promise<ApiResponse<CashAdvanceItem>> =>
    apiClient<CashAdvanceItem>(`/finance/cash-advances/${id}/approve-cr`, { method: "POST" }),
  rejectCashRequest: async (id: string, reason?: string): Promise<ApiResponse<CashAdvanceItem>> =>
    apiClient<CashAdvanceItem>(`/finance/cash-advances/${id}/reject-cr`, { method: "POST", body: JSON.stringify({ reason }) }),
  fillCashAdvanceForm: async (id: string, data: CashAdvanceFormInput): Promise<ApiResponse<CashAdvanceItem>> =>
    apiClient<CashAdvanceItem>(`/finance/cash-advances/${id}/fill-form`, { method: "POST", body: JSON.stringify(data) }),
  approveCashAdvanceForm: async (id: string): Promise<ApiResponse<CashAdvanceItem>> =>
    apiClient<CashAdvanceItem>(`/finance/cash-advances/${id}/approve-form`, { method: "POST" }),
  rejectCashAdvanceForm: async (id: string, reason?: string): Promise<ApiResponse<CashAdvanceItem>> =>
    apiClient<CashAdvanceItem>(`/finance/cash-advances/${id}/reject-form`, { method: "POST", body: JSON.stringify({ reason }) }),
  disburseCashAdvance: async (id: string, data: DisburseCashAdvanceInput): Promise<ApiResponse<CashAdvanceItem>> =>
    apiClient<CashAdvanceItem>(`/finance/cash-advances/${id}/disburse`, { method: "POST", body: JSON.stringify(data) }),
  submitSettlement: async (id: string, data: SubmitSettlementInput): Promise<ApiResponse<CashAdvanceItem>> =>
    apiClient<CashAdvanceItem>(`/finance/cash-advances/${id}/submit-settlement`, { method: "POST", body: JSON.stringify(data) }),
  approveSettlement: async (id: string): Promise<ApiResponse<CashAdvanceItem>> =>
    apiClient<CashAdvanceItem>(`/finance/cash-advances/${id}/approve-settlement`, { method: "POST" }),
  rejectSettlement: async (id: string, reason?: string): Promise<ApiResponse<CashAdvanceItem>> =>
    apiClient<CashAdvanceItem>(`/finance/cash-advances/${id}/reject-settlement`, { method: "POST", body: JSON.stringify({ reason }) }),
  getOutstandingCashAdvances: async (): Promise<ApiResponse<CashAdvanceOutstandingReportItem[]>> =>
    apiClient<CashAdvanceOutstandingReportItem[]>("/finance/cash-advances/reports/outstanding"),
  getCashAdvanceDifferences: async (params?: { from?: string; to?: string }): Promise<ApiResponse<CashAdvanceDifferenceReportItem[]>> =>
    apiClient<CashAdvanceDifferenceReportItem[]>("/finance/cash-advances/reports/differences", { params }),
};
