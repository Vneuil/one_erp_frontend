"use client";

import { createdByColumn, withApprovalBy } from "@/components/shared/people";
import { SearchSelect } from "@/components/ui/search-select";
import { CurrencyOptions } from "@/components/shared/currency-options";
import * as React from "react";
import Link from "next/link";
import { Plus, Download, Wallet, History, Ban, Printer, Truck, Eye, Edit, Send, Check, X, Copy, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { usePrompt, useConfirm, useAlert } from "@/components/shared/confirm-modal";
import { ApprovalTimeline, canUserApprove } from "@/components/shared/approval-timeline";
import type { ApprovalRequest } from "@/lib/api/approval";
import { useNavigationAccess } from "@/providers/navigation-access";
import { useAppStore } from "@/stores/app-store";
import { CashBankAccountSelect } from "@/components/finance/cash-bank-account-select";
import { PeriodLockBanner } from "@/components/finance/period-lock-banner";
import { bankingApi, BankAccountItem, BankAccountOptionItem } from "@/lib/api/banking";
import { currencyApi, CurrencyItem } from "@/lib/api/currency";
import { downloadCsv } from "@/lib/utils/csv";
import { SalesInvoicePrintDialog } from "@/components/sales/print/sales-invoice-print-dialog";
import { InvoiceAdjustmentsFields } from "@/components/shared/invoice-adjustments";
import { InvoiceAdjustments, noAdjustments, adjustmentPayload } from "@/lib/utils/invoice-amounts";
import { orderTax } from "@/lib/utils/order-tax";
import { salesApi, tradeInvoicesApi, InvoiceItem, InvoicePaymentItem, SalesOrderItem, TradeInvoice } from "@/lib/api/sales";
import { SearchableCustomerSelect } from "@/components/sales/searchable-customer-select";
import { pricingApi, PaymentTermItem } from "@/lib/api/pricing";
import { shippingMethodsApi, ShippingMethodItem } from "@/lib/api/shipping-methods";

function formatShippingMethodLabel(sm: ShippingMethodItem): string {
  const name = (sm.name || "").trim();
  const carrier = (sm.carrier || "").trim();
  if (carrier && carrier.toLowerCase() !== name.toLowerCase()) {
    return `${name} (${carrier})`;
  }
  return name || carrier;
}

function parseDaysFromTerm(term: string): number {
  if (!term) return 0;
  const lower = term.toLowerCase();
  if (lower.includes("cod") || lower.includes("cash") || lower.includes("tunai")) return 0;
  const match = lower.match(/\d+/);
  return match ? parseInt(match[0], 10) : 30;
}

const calcDueDate = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
};

export default function InvoicesPage() {
  const [invoices, setInvoices] = React.useState<InvoiceItem[]>([]);
  const [salesOrders, setSalesOrders] = React.useState<SalesOrderItem[]>([]);
  const [commercialInvoices, setCommercialInvoices] = React.useState<TradeInvoice[]>([]);
  const [selectedCiId, setSelectedCiId] = React.useState("");
  const fromCiHandledRef = React.useRef(false);
  const [paymentTerms, setPaymentTerms] = React.useState<PaymentTermItem[]>([]);
  const [currencies, setCurrencies] = React.useState<CurrencyItem[]>([]);
  const [invoiceCurrency, setInvoiceCurrency] = React.useState("IDR");
  const [invoiceExchangeRate, setInvoiceExchangeRate] = React.useState(1);
  const [saleType, setSaleType] = React.useState<"local" | "export">("local");
  const [saleTypeFilter, setSaleTypeFilter] = React.useState<"" | "local" | "export">("");
  const [emklCost, setEmklCost] = React.useState("");
  const [freightCost, setFreightCost] = React.useState("");
  const [transportCost, setTransportCost] = React.useState("");
  const [paymentTermId, setPaymentTermId] = React.useState("");
  const [paymentTerm, setPaymentTerm] = React.useState("");
  const baseCurrencyCode = React.useMemo(() => currencies.find((c) => c.isBase)?.code || "IDR", [currencies]);

  const applyInvoiceCurrency = React.useCallback(
    async (nextCurr: string) => {
      const code = (nextCurr || baseCurrencyCode).toUpperCase();
      setInvoiceCurrency(code);
      if (code === baseCurrencyCode || code === "IDR") {
        setInvoiceExchangeRate(1);
        return;
      }
      try {
        const r = await currencyApi.convert(1, code);
        setInvoiceExchangeRate(r.data?.rateToBase || 0);
      } catch {
        setInvoiceExchangeRate(0);
      }
    },
    [baseCurrencyCode]
  );
  const [isIssueOpen, setIsIssueOpen] = React.useState(false);
  const [customerName, setCustomerName] = React.useState("");
  const [customerId, setCustomerId] = React.useState("");
  const [totalAmount, setTotalAmount] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [adjust, setAdjust] = React.useState<InvoiceAdjustments>(noAdjustments);
  const [salesOrderId, setSalesOrderId] = React.useState("");
  const [invoiceBankAccountId, setInvoiceBankAccountId] = React.useState("");
  const [invoiceNotes, setInvoiceNotes] = React.useState("");
  const [shippingMethods, setShippingMethods] = React.useState<ShippingMethodItem[]>([]);
  const [shippingCourier, setShippingCourier] = React.useState("");
  const [customCourierMode, setCustomCourierMode] = React.useState(false);
  const [bankAccounts, setBankAccounts] = React.useState<BankAccountItem[]>([]);
  const [printTarget, setPrintTarget] = React.useState<InvoiceItem | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const prompt = usePrompt();
  const confirm = useConfirm();
  const alert = useAlert();
  const { canApprove, roleName, roleNames, roleIds } = useNavigationAccess();
  const currentUser = useAppStore((s) => s.currentUser);
  const mayApprove = canApprove("sales");
  const [editingInv, setEditingInv] = React.useState<InvoiceItem | null>(null);
  const [selectedInv, setSelectedInv] = React.useState<InvoiceItem | null>(null);
  const [activeApproval, setActiveApproval] = React.useState<ApprovalRequest | null>(null);
  const [actingId, setActingId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [payTarget, setPayTarget] = React.useState<InvoiceItem | null>(null);
  const [payAmount, setPayAmount] = React.useState(0);
  const [payBankAccountId, setPayBankAccountId] = React.useState("");
  const [payBankOpt, setPayBankOpt] = React.useState<BankAccountOptionItem | undefined>(undefined);
  const [payDate, setPayDate] = React.useState(() => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date()));
  const [payRate, setPayRate] = React.useState(1);
  const [payMethod, setPayMethod] = React.useState("Transfer");
  const [payRefNo, setPayRefNo] = React.useState("");
  const [payNotes, setPayNotes] = React.useState("");
  const [payError, setPayError] = React.useState<string | null>(null);
  const [isPaying, setIsPaying] = React.useState(false);

  const [historyTarget, setHistoryTarget] = React.useState<InvoiceItem | null>(null);
  const [payments, setPayments] = React.useState<InvoicePaymentItem[]>([]);
  const [loadingPayments, setLoadingPayments] = React.useState(false);

  const fetchInvoices = React.useCallback(() => {
    salesApi
      .listInvoices({ perPage: 100, saleType: saleTypeFilter || undefined })
      .then((res) => {
        const list = res.data || [];
        setInvoices(list);
        setLoadError(null);
        if (typeof window !== "undefined") {
          const targetId = new URLSearchParams(window.location.search).get("id");
          if (targetId) {
            const match = list.find((item) => item.id === targetId);
            if (match) setSelectedInv(match);
          }
        }
      })
      .catch((err) => {
        console.error("Failed to load sales invoices", err);
        setLoadError("Gagal memuat data invoice penjualan dari server.");
      });
  }, [saleTypeFilter]);

  React.useEffect(() => {
    fetchInvoices();
    salesApi
      .listOrders({ perPage: 100 })
      .then((res) => setSalesOrders(res.data || []))
      .catch((err) => console.warn("Failed to load sales orders for invoice form", err));
    tradeInvoicesApi
      .list({ kind: "CI", perPage: 100 })
      .then((res) => setCommercialInvoices((res.data || []).filter((ci) => ci.status !== "cancelled")))
      .catch(() => undefined);
    pricingApi
      .listPaymentTerms()
      .then((res) => setPaymentTerms(res.data || []))
      .catch((err) => console.warn("Failed to load payment terms", err));
    currencyApi
      .list()
      .then((res) => {
        const list = res.data || [];
        setCurrencies(list);
        const base = list.find((c) => c.isBase)?.code;
        if (base) setInvoiceCurrency((prev) => (prev === "IDR" ? base : prev));
      })
      .catch(() => undefined);
    bankingApi
      .listBankAccounts({ perPage: 100 })
      .then((res) => setBankAccounts((res.data || []).filter((b) => b.type === "bank" && b.isActive !== false)))
      .catch(() => undefined);
    shippingMethodsApi
      .list({ perPage: 200 })
      .then((res) =>
        setShippingMethods(
          (res.data || []).filter((m) => m.status?.toLowerCase() !== "inactive")
        )
      )
      .catch(() => undefined);
  }, [fetchInvoices]);

  const shippingMethodValues = React.useMemo(
    () => shippingMethods.map((sm) => formatShippingMethodLabel(sm)).filter(Boolean),
    [shippingMethods]
  );

  const handleExport = () => {
    downloadCsv(
      "sales-invoices.csv",
      ["Invoice No.", "Customer", "Invoice Date", "Termin (TOP)", "Due Date", "Jasa Kirim", "Total", "Paid", "Status"],
      invoices.map((inv) => [
        inv.invoiceNumber,
        inv.customerName,
        inv.invoiceDate,
        inv.paymentTerm || "-",
        inv.dueDate,
        inv.shippingCourier || "-",
        inv.totalAmount,
        inv.paidAmount,
        inv.status,
      ])
    );
  };

  const resetInvoiceForm = () => {
    setEditingInv(null);
    setSelectedCiId("");
    setCustomerName("");
    setCustomerId("");
    setTotalAmount("");
    setDueDate("");
    setPaymentTermId("");
    setPaymentTerm("");
    setInvoiceCurrency(baseCurrencyCode);
    setInvoiceExchangeRate(1);
    setSaleType("local");
    setEmklCost("");
    setFreightCost("");
    setTransportCost("");
    setAdjust({ ...noAdjustments, applyVat: true });
    setSalesOrderId("");
    setInvoiceBankAccountId("");
    setShippingCourier("");
    setCustomCourierMode(false);
    setInvoiceNotes("");
    setFormError(null);
  };

  const applyCommercialInvoice = React.useCallback(
    (ci: TradeInvoice) => {
      setSelectedCiId(ci.id);
      if (ci.salesOrderId) setSalesOrderId(ci.salesOrderId);
      setCustomerId(ci.customerId || "");
      setCustomerName(ci.customerName || "");
      setTotalAmount(String(ci.subtotal > 0 ? ci.subtotal : ci.total || 0));
      const nextType: "local" | "export" =
        ci.saleType === "export" || ci.vatExempt || (ci.currency && ci.currency !== "IDR")
          ? "export"
          : "local";
      setSaleType(nextType);
      setAdjust({
        ...noAdjustments,
        applyVat: !ci.vatExempt && nextType === "local",
        additionalCost: ci.additionalCost || 0,
      });
      setEmklCost(ci.emklCost ? String(ci.emklCost) : "");
      setFreightCost(ci.freightCost ? String(ci.freightCost) : "");
      setTransportCost(ci.transportCost ? String(ci.transportCost) : "");
      void applyInvoiceCurrency(ci.currency || baseCurrencyCode);
      if (ci.bankAccountId) setInvoiceBankAccountId(ci.bankAccountId);
      if (ci.paymentTermId || ci.paymentTerm) {
        const matched = paymentTerms.find(
          (t) => (ci.paymentTermId && t.id === ci.paymentTermId) || (ci.paymentTerm && t.name === ci.paymentTerm)
        );
        if (matched) {
          setPaymentTermId(matched.id);
          setPaymentTerm(matched.name);
          setDueDate(calcDueDate(matched.days));
        } else if (ci.paymentTerm) {
          setPaymentTerm(ci.paymentTerm);
          setDueDate(calcDueDate(parseDaysFromTerm(ci.paymentTerm)));
        }
      }
      setInvoiceNotes(`Ref CI: ${ci.number}${ci.notes ? ` — ${ci.notes}` : ""}`);
    },
    [applyInvoiceCurrency, baseCurrencyCode, paymentTerms]
  );

  React.useEffect(() => {
    if (fromCiHandledRef.current || typeof window === "undefined") return;
    const fromCiId = new URLSearchParams(window.location.search).get("fromCiId");
    if (!fromCiId) return;
    fromCiHandledRef.current = true;
    tradeInvoicesApi
      .get(fromCiId)
      .then((res) => {
        if (!res.data || res.data.status === "cancelled") return;
        resetInvoiceForm();
        applyCommercialInvoice(res.data);
        setIsIssueOpen(true);
      })
      .catch(() => undefined);
    const url = new URL(window.location.href);
    url.searchParams.delete("fromCiId");
    window.history.replaceState(null, "", url.pathname + url.search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyCommercialInvoice]);

  const openEditInvoice = (inv: InvoiceItem) => {
    setEditingInv(inv);
    setCustomerName(inv.customerName);
    setCustomerId(inv.customerId || "");
    setTotalAmount(String(inv.subtotal && inv.subtotal > 0 ? inv.subtotal : inv.totalAmount));
    setDueDate(inv.dueDate || "");
    setPaymentTermId(inv.paymentTermId || "");
    setPaymentTerm(inv.paymentTerm || "");
    setInvoiceCurrency(inv.currency || "IDR");
    setInvoiceExchangeRate(inv.exchangeRate || 1);
    setSaleType(inv.saleType === "export" ? "export" : "local");
    setEmklCost(inv.emklCost ? String(inv.emklCost) : "");
    setFreightCost(inv.freightCost ? String(inv.freightCost) : "");
    setTransportCost(inv.transportCost ? String(inv.transportCost) : "");
    setAdjust({
      ...noAdjustments,
      discountType: "amount",
      discountValue: inv.discountAmount || 0,
      additionalCost: inv.additionalCost || 0,
      // Keep the sub-rupiah rounding that matched the invoice to its Sales Order.
      roundTo: inv.roundingAmount && Math.abs(inv.roundingAmount) < 1 && Number.isInteger(inv.totalAmount) ? 1 : 0,
      vatRate: inv.vatRate || undefined,
      applyVat: Boolean(inv.vatAmount && inv.vatAmount > 0),
      vatOtherValueBase: inv.vatOtherValueBase ?? true,
    });
    setSalesOrderId(inv.salesOrderId || "");
    setInvoiceBankAccountId(inv.bankAccountId || "");
    const courier = (inv.shippingCourier || "").trim();
    setShippingCourier(courier);
    setCustomCourierMode(Boolean(courier && !shippingMethodValues.includes(courier)));
    setInvoiceNotes(inv.notes || "");
    setFormError(null);
    setIsIssueOpen(true);
  };

  /** Salin faktur lama menjadi draft baru (repeat order); tanggal dan referensi SO tidak ikut. */
  const openDuplicateInvoice = (inv: InvoiceItem) => {
    openEditInvoice(inv);
    setEditingInv(null);
    setSalesOrderId("");
    const term = paymentTerms.find((t) => t.id === inv.paymentTermId);
    setDueDate(term ? calcDueDate(term.days) : "");
    void applyInvoiceCurrency(inv.currency || baseCurrencyCode);
  };

  const handleIssueInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName) {
      setFormError("Pilih customer dari Master Pelanggan.");
      return;
    }
    if (!totalAmount) return;

    setIsSubmitting(true);
    setFormError(null);
    try {
      const payload = {
        customerId: customerId || undefined,
        customerName,
        totalAmount: Number(totalAmount),
        ...adjustmentPayload(adjust),
        saleType,
        emklCost: Number(emklCost) > 0 ? Number(emklCost) : undefined,
        freightCost: Number(freightCost) > 0 ? Number(freightCost) : undefined,
        transportCost: Number(transportCost) > 0 ? Number(transportCost) : undefined,
        dueDate,
        currency: invoiceCurrency || undefined,
        exchangeRate:
          invoiceCurrency && invoiceCurrency !== "IDR" && invoiceExchangeRate > 0
            ? invoiceExchangeRate
            : undefined,
        salesOrderId: salesOrderId || undefined,
        paymentTermId: paymentTermId || undefined,
        paymentTerm: paymentTerm || undefined,
        bankAccountId: invoiceBankAccountId || undefined,
        shippingCourier: shippingCourier.trim() || undefined,
        notes: invoiceNotes.trim() || undefined,
      };
      if (editingInv) {
        const res = await salesApi.updateInvoice(editingInv.id, payload);
        setNotice(
          res.data?.status === "revised"
            ? `Faktur ${res.data.invoiceNumber} berhasil direvisi (status: Revised). Kirim ulang untuk approval.`
            : `Draft faktur ${res.data?.invoiceNumber || editingInv.invoiceNumber} diperbarui.`
        );
      } else {
        const res = await salesApi.createInvoice(payload);
        setNotice(`Draft faktur ${res.data?.invoiceNumber || ""} berhasil dibuat. Periksa lalu kirim untuk approval.`);
      }
      fetchInvoices();
      setIsIssueOpen(false);
      resetInvoiceForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan invoice");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitInvoice = async (inv: InvoiceItem) => {
    const ok = await confirm({
      title: "Kirim Faktur untuk Approval",
      message: `Kirim ${inv.invoiceNumber} ke Approval Engine? Setelah dikirim, faktur tidak dapat di-edit.`,
      confirmText: "Kirim Sekarang",
    });
    if (!ok) return;
    setActingId(inv.id);
    try {
      const res = await salesApi.submitInvoice(inv.id);
      const st = res.data?.status || "pending_approval";
      setNotice(
        st === "approved"
          ? `Faktur ${inv.invoiceNumber} langsung disetujui dan diposting ke jurnal GL.`
          : `Faktur ${inv.invoiceNumber} dikirim ke antrean approval.`
      );
      setSelectedInv(null);
      fetchInvoices();
    } catch (err) {
      await alert({ title: "Gagal Mengirim Faktur", message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });
    } finally {
      setActingId(null);
    }
  };

  const handleApproveInvoice = async (inv: InvoiceItem) => {
    const ok = await confirm({
      title: "Setujui Faktur Penjualan",
      message: `Setujui faktur ${inv.invoiceNumber}?`,
      confirmText: "Setujui",
    });
    if (!ok) return;
    setActingId(inv.id);
    try {
      await salesApi.approveInvoice(inv.id);
      setNotice(`Faktur ${inv.invoiceNumber} disetujui.`);
      setSelectedInv(null);
      fetchInvoices();
    } catch (err) {
      await alert({ title: "Gagal Menyetujui", message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });
    } finally {
      setActingId(null);
    }
  };

  const handleRejectInvoice = async (inv: InvoiceItem) => {
    const reason = await prompt({
      title: `Tolak Faktur ${inv.invoiceNumber}`,
      message: "Masukkan alasan penolakan:",
      variant: "destructive",
      confirmText: "Tolak Faktur",
    });
    if (reason === null) return;
    setActingId(inv.id);
    try {
      await salesApi.rejectInvoice(inv.id, reason);
      setNotice(`Faktur ${inv.invoiceNumber} ditolak.`);
      setSelectedInv(null);
      fetchInvoices();
    } catch (err) {
      await alert({ title: "Gagal Menolak", message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });
    } finally {
      setActingId(null);
    }
  };

  const openPayDialog = async (inv: InvoiceItem) => {
    setPayTarget(inv);
    setPayAmount(Math.round(inv.outstanding * 100) / 100);
    setPayBankAccountId("");
    setPayBankOpt(undefined);
    const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
    setPayDate(todayStr);
    const invCurr = (inv.currency || "IDR").toUpperCase();
    setPayRate(invCurr === "IDR" ? 1 : inv.exchangeRate || 16000);
    setPayMethod("Transfer");
    setPayRefNo("");
    setPayNotes("");
    setPayError(null);
    if (invCurr !== "IDR" && (!inv.exchangeRate || inv.exchangeRate <= 1)) {
      try {
        const r = await currencyApi.convert(1, invCurr, todayStr);
        if (r.data?.rateToBase) setPayRate(r.data.rateToBase);
      } catch {
        // fallback keeps 16000
      }
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || payAmount <= 0) return;
    if (!payBankAccountId) {
      setPayError("Rekening Kas / Bank tujuan wajib dipilih.");
      return;
    }
    // Sisa tagihan bisa berpecahan (mis. 8324,01) sementara tampilan membulatkan ke 8.325.
    // Selisih di bawah 1 satuan dianggap "lunas" dan dipakai nilai sisa yang sebenarnya.
    const maxPay = Math.round(payTarget.outstanding * 100) / 100;
    let amountToPay = payAmount;
    if (amountToPay > maxPay && amountToPay - maxPay < 1) amountToPay = maxPay;
    if (amountToPay > maxPay) {
      setPayError(`Jumlah melebihi sisa tagihan (${maxPay.toLocaleString("id-ID", { maximumFractionDigits: 2 })}).`);
      return;
    }
    setIsPaying(true);
    setPayError(null);
    try {
      const invCurr = (payTarget.currency || "IDR").toUpperCase();
      const acctCurr = (payBankOpt?.currency || "IDR").toUpperCase();
      await salesApi.recordInvoicePayment(payTarget.id, {
        amount: amountToPay,
        cashBankAccountId: payBankAccountId,
        date: payDate,
        exchangeRate: invCurr !== "IDR" || acctCurr !== "IDR" ? payRate : 1,
        amountIdr: invCurr !== "IDR" && acctCurr === "IDR" ? Math.round(amountToPay * payRate) : undefined,
        paymentMethod: payMethod,
        referenceNo: payRefNo,
        notes: payNotes,
      });
      setPayTarget(null);
      fetchInvoices();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Gagal mencatat pembayaran.");
    } finally {
      setIsPaying(false);
    }
  };

  const openHistoryDialog = async (inv: InvoiceItem) => {
    setHistoryTarget(inv);
    setLoadingPayments(true);
    try {
      const res = await salesApi.listInvoicePayments(inv.id);
      setPayments(res.data || []);
    } catch {
      setPayments([]);
    } finally {
      setLoadingPayments(false);
    }
  };

  const handleCancelPayment = async (p: InvoicePaymentItem) => {
    if (!historyTarget) return;
    const reason = await prompt({
      title: `Batalkan Pembayaran ${p.number}`,
      message: "Alasan pembatalan pembayaran (voucher akan di-void & sisa tagihan dipulihkan):",
      variant: "destructive",
      confirmText: "Batalkan Pembayaran",
    });
    if (!reason || !reason.trim()) return;
    try {
      await salesApi.cancelInvoicePayment(historyTarget.id, p.id, reason.trim());
      fetchInvoices();
      const res = await salesApi.listInvoicePayments(historyTarget.id);
      setPayments(res.data || []);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Gagal membatalkan pembayaran.");
    }
  };

  const columns: Column<InvoiceItem>[] = [
    {
      key: "invoiceNumber",
      header: "Invoice No.",
      sortable: true,
      render: (inv) => <span className="font-mono text-xs font-bold text-brand-primary">{inv.invoiceNumber}</span>,
    },
    {
      key: "customerName",
      header: "Customer",
      sortable: true,
      render: (inv) => <span className="text-xs font-semibold text-foreground">{inv.customerName}</span>,
    },
    {
      key: "invoiceDate",
      header: "Invoice Date",
      render: (inv) => <span className="text-xs text-muted-foreground">{inv.invoiceDate}</span>,
    },
    {
      key: "paymentTerm",
      header: "Term (TOP)",
      render: (inv) => (
        <span className="text-xs font-medium text-foreground">
          {inv.paymentTerm || <span className="text-muted-foreground italic">-</span>}
        </span>
      ),
    },
    {
      key: "dueDate",
      header: "Due Date",
      render: (inv) => <span className="text-xs font-medium text-foreground">{inv.dueDate}</span>,
    },
    {
      key: "shippingCourier",
      header: "Courier",
      render: (inv) =>
        inv.shippingCourier ? (
          <span className="inline-flex items-center gap-1 text-xs text-foreground">
            <Truck className="h-3 w-3 text-muted-foreground shrink-0" />
            <span>{inv.shippingCourier}</span>
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">-</span>
        ),
    },
    {
      key: "totalAmount",
      header: "Invoice Total",
      align: "right",
      sortable: true,
      render: (inv) => <MoneyDisplay amount={inv.totalAmount} keepCents highlight className="text-xs font-bold" />,
    },
    {
      key: "vatAmount",
      header: "VAT",
      align: "right",
      render: (inv) =>
        inv.vatAmount ? <MoneyDisplay amount={inv.vatAmount} keepCents className="text-xs" /> : <span className="text-xs text-muted-foreground">-</span>,
    },
    {
      key: "outstanding",
      header: "Outstanding",
      align: "right",
      render: (inv) => (
        <MoneyDisplay
          amount={inv.outstanding}
          keepCents
          className={`text-xs font-bold ${inv.outstanding > 0 ? "text-rose-600" : "text-emerald-600"}`}
        />
      ),
    },
    withApprovalBy("sales_invoice", {
      key: "status",
      header: "Payment Status",
      render: (inv) => <StatusBadge status={inv.status} />,
    }),
    createdByColumn<InvoiceItem>(),
    {
      key: "id",
      header: "Actions",
      render: (inv) => {
        const s = (inv.status || "").toLowerCase();
        const isDraft = s === "draft";
        const isRevised = s === "revised";
        const isRejected = s === "rejected";
        const isPayable = ["approved", "pending", "partial", "overdue"].includes(s) && inv.outstanding > 0;
        return (
          <div className="flex items-center gap-1.5">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setSelectedInv(inv)}
              className="h-7 w-7 text-muted-foreground hover:text-brand-primary"
              title="Detail & Timeline Approval"
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
            {(isDraft || isRevised || isRejected) && (
              <Button
                size="icon"
                variant="ghost"
                onClick={() => openEditInvoice(inv)}
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                title={isRejected ? "Revisi Faktur" : "Edit Faktur"}
              >
                <Edit className="h-3.5 w-3.5" />
              </Button>
            )}
            <Button
              size="icon"
              variant="ghost"
              onClick={() => openDuplicateInvoice(inv)}
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              title="Salin / Duplikat Faktur"
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
            {(isDraft || isRevised) && (
              <Button
                size="sm"
                variant="outline"
                disabled={actingId === inv.id}
                onClick={() => handleSubmitInvoice(inv)}
                className="h-7 gap-1 text-[11px] font-semibold text-brand-primary border-brand-primary/30 hover:bg-brand-tint"
              >
                <Send className="h-3 w-3" /> Kirim
              </Button>
            )}
            {isPayable ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => openPayDialog(inv)}
                className="h-7 gap-1 text-[11px] font-bold"
              >
                <Wallet className="h-3 w-3" /> Bayar
              </Button>
            ) : s === "paid" || (["approved", "pending", "partial", "overdue"].includes(s) && inv.outstanding <= 0) ? (
              <span className="text-[11px] text-emerald-600 font-semibold">Paid</span>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => openHistoryDialog(inv)}
              className="h-7 gap-1 text-[11px]"
              title="Riwayat Pembayaran"
            >
              <History className="h-3 w-3" /> Riwayat
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setPrintTarget(inv)}
              className="h-7 gap-1 text-[11px]"
              title="Cetak / simpan PDF"
            >
              <Printer className="h-3 w-3" /> PDF
            </Button>
            <Button
              asChild
              size="sm"
              variant="ghost"
              className="h-7 gap-1 text-[11px] text-brand-primary"
              title="Print 1 Paket (Invoice, Faktur Pajak, Surat Jalan, Kuitansi)"
            >
              <Link href={`/sales/invoices/${inv.id}/print-package`}>
                <Package className="h-3 w-3" /> Paket
              </Link>
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoice"
        description="Track customer invoices, due dates and payment status."
      >
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleExport}>
          <Download className="h-3.5 w-3.5" /> Export
        </Button>
        <Button
          variant="gradient"
          size="sm"
          className="h-9 gap-1.5 text-xs font-semibold"
          onClick={() => {
            resetInvoiceForm();
            setIsIssueOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" /> Buat Draft Invoice
        </Button>
      </PageHeader>

      {notice && (
        <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-emerald-700 hover:text-emerald-950">×</button>
        </div>
      )}

      {loadError && (
        <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-foreground">Sale Type:</span>
        <select
          aria-label="Filter jenis penjualan"
          value={saleTypeFilter}
          onChange={(e) => setSaleTypeFilter(e.target.value as "" | "local" | "export")}
          className="h-8 rounded-lg border border-border bg-white px-2.5 text-xs text-foreground shadow-xs"
        >
          <option value="">All (Local &amp; Export)</option>
          <option value="local">Local</option>
          <option value="export">Export</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        data={invoices}
        searchKey="invoiceNumber"
        searchPlaceholder="Search invoice number or customer..."
      />

      <GlobalModal
        open={isIssueOpen}
        onOpenChange={(open) => {
          setIsIssueOpen(open);
          if (!open) resetInvoiceForm();
        }}
        size="xl"
        title={
          editingInv
            ? `${editingInv.status === "rejected" ? "Revisi" : "Edit"} Faktur (${editingInv.invoiceNumber})`
            : "Buat Draft Invoice"
        }
      >
          <form onSubmit={handleIssueInvoice} className="space-y-4">
            {formError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {formError}
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Sales Order (optional)</label>
              <SearchSelect
                value={salesOrderId}
                onChange={(e) => {
                  const so = salesOrders.find((s) => s.id === e.target.value);
                  setSalesOrderId(e.target.value);
                  if (so) {
                    setCustomerName(so.customerName);
                    setCustomerId(so.customerId || "");
                    const tax = orderTax(so);
                    setTotalAmount(String(tax.dpp));
                    const nextType: "local" | "export" =
                      so.saleType === "export" || (so.currency && so.currency !== "IDR")
                        ? "export"
                        : "local";
                    setSaleType(nextType);
                    setAdjust(tax.adjust);
                    setEmklCost(so.emklCost ? String(so.emklCost) : "");
                    setFreightCost(so.freightCost ? String(so.freightCost) : "");
                    setTransportCost(so.transportCost ? String(so.transportCost) : "");
                    void applyInvoiceCurrency(so.currency || baseCurrencyCode);
                    const courier = (so.shippingCourier || "").trim();
                    setShippingCourier(courier);
                    setCustomCourierMode(
                      Boolean(courier && !shippingMethodValues.includes(courier))
                    );
                    if (so.paymentTerm) {
                      setPaymentTerm(so.paymentTerm);
                      const matched = paymentTerms.find((t) => t.name === so.paymentTerm || t.id === so.paymentTermId);
                      if (matched) {
                        setPaymentTermId(matched.id);
                        setDueDate(calcDueDate(matched.days));
                      } else {
                        const days = parseDaysFromTerm(so.paymentTerm);
                        setDueDate(calcDueDate(days));
                      }
                    }
                  }
                }}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm"
              >
                <option value="">No Sales Order reference</option>
                {salesOrders.map((so) => (
                  <option key={so.id} value={so.id}>
                    {so.orderNumber} · {so.customerName} {so.paymentTerm ? `(${so.paymentTerm})` : ""}
                  </option>
                ))}
              </SearchSelect>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Commercial Invoice / CI (optional)</label>
              <SearchSelect
                value={selectedCiId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedCiId(id);
                  const ci = commercialInvoices.find((x) => x.id === id);
                  if (ci) applyCommercialInvoice(ci);
                }}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm"
              >
                <option value="">No Commercial Invoice reference</option>
                {commercialInvoices.map((ci) => (
                  <option key={ci.id} value={ci.id}>
                    {ci.number} · {ci.customerName} ({ci.currency} {(ci.total || 0).toLocaleString("id-ID")})
                  </option>
                ))}
              </SearchSelect>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Customer</label>
              <SearchableCustomerSelect
                value={customerId}
                onChange={(c) => {
                  setCustomerId(c?.id ?? "");
                  setCustomerName(c?.name ?? "");
                  if (c) {
                    const nextType: "local" | "export" =
                      c.saleType === "export" || (c.currencyCode && c.currencyCode !== "IDR")
                        ? "export"
                        : "local";
                    setSaleType(nextType);
                    setAdjust((prev) => ({ ...prev, applyVat: nextType === "local" }));
                  }
                  void applyInvoiceCurrency(c?.currencyCode || baseCurrencyCode);
                  // TOP mengikuti pelanggan (Master TOP), tetap bisa diubah.
                  if (c?.paymentTermId) {
                    const term = paymentTerms.find((t) => t.id === c.paymentTermId);
                    if (term) {
                      setPaymentTermId(term.id);
                      setPaymentTerm(term.name);
                      setDueDate(calcDueDate(term.days));
                    }
                  }
                }}
              />
              {!customerId && customerName && (
                <p className="text-[11px] text-amber-700">Nama dari Sales Order: {customerName} (belum tertaut ke Master Pelanggan). Pilih pelanggan di atas untuk menautkan.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Term of Payment (TOP)</label>
              <SearchSelect
                value={paymentTermId}
                onChange={(e) => {
                  const term = paymentTerms.find((t) => t.id === e.target.value);
                  setPaymentTermId(e.target.value);
                  if (term) {
                    setPaymentTerm(term.name);
                    setDueDate(calcDueDate(term.days));
                  } else {
                    setPaymentTerm("");
                  }
                }}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm"
              >
                <option value="">Select payment term...</option>
                {paymentTerms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.days} hari)
                  </option>
                ))}
              </SearchSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Currency</label>
                <select
                  value={invoiceCurrency}
                  onChange={(e) => void applyInvoiceCurrency(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm"
                >
                  <CurrencyOptions value={invoiceCurrency} />
                </select>
              </div>
              {invoiceCurrency !== "IDR" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">{invoiceCurrency} to IDR rate</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={invoiceExchangeRate || ""}
                    onChange={(e) => setInvoiceExchangeRate(parseFloat(e.target.value) || 0)}
                    placeholder="Filled from daily rate"
                  />
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Sale Type</label>
              <select
                value={saleType}
                onChange={(e) => {
                  const next = e.target.value as "local" | "export";
                  setSaleType(next);
                  setAdjust((prev) => ({ ...prev, applyVat: next === "local" }));
                }}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm"
              >
                <option value="local">Local (VAT on automatically)</option>
                <option value="export">Export (VAT-free by default)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Amount before discount (Subtotal)</label>
              <Input type="number" value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} placeholder="0" required />
            </div>
            <InvoiceAdjustmentsFields
              subtotal={Number(totalAmount) || 0}
              value={adjust}
              onChange={setAdjust}
              additionalLabel="Ongkir / biaya tambahan lainnya"
              currency={invoiceCurrency}
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-border/80 bg-slate-50/50 p-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">EMKL Cost ({invoiceCurrency})</label>
                <Input
                  type="number"
                  min={0}
                  step="any"
                  value={emklCost}
                  onChange={(e) => setEmklCost(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Freight Cost ({invoiceCurrency})</label>
                <Input
                  type="number"
                  min={0}
                  step="any"
                  value={freightCost}
                  onChange={(e) => setFreightCost(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Transport Cost ({invoiceCurrency})</label>
                <Input
                  type="number"
                  min={0}
                  step="any"
                  value={transportCost}
                  onChange={(e) => setTransportCost(e.target.value)}
                  placeholder="0"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Due Date</label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Courier / Forwarder (optional)</label>
              {shippingMethods.length > 0 && (
                <SearchSelect
                  value={
                    customCourierMode
                      ? "__custom__"
                      : shippingMethodValues.includes(shippingCourier)
                        ? shippingCourier
                        : ""
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "__custom__") {
                      setCustomCourierMode(true);
                    } else {
                      setCustomCourierMode(false);
                      setShippingCourier(val);
                    }
                  }}
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground shadow-xs"
                >
                  <option value="">Select courier (optional)...</option>
                  {shippingMethodValues.map((val) => (
                    <option key={val} value={val}>
                      {val}
                    </option>
                  ))}
                  <option value="__custom__">Other (type manually)...</option>
                </SearchSelect>
              )}
              {(customCourierMode || shippingMethods.length === 0) && (
                <Input
                  value={shippingCourier}
                  onChange={(e) => setShippingCourier(e.target.value)}
                  placeholder="e.g. JNE / Factory truck / Self pickup"
                />
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Payment Bank Account (optional)</label>
              <SearchSelect
                value={invoiceBankAccountId}
                onChange={(e) => setInvoiceBankAccountId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm"
              >
                <option value="">Automatic (Company / Currency default)</option>
                {bankAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.bankName} — {acc.accountNumber} ({acc.currency})
                  </option>
                ))}
              </SearchSelect>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Invoice Note (optional)</label>
              <Input
                value={invoiceNotes}
                onChange={(e) => setInvoiceNotes(e.target.value)}
                placeholder="Leave empty to use the company default note"
              />
            </div>
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsIssueOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isSubmitting}>
                {isSubmitting
                  ? "Menyimpan..."
                  : editingInv
                  ? editingInv.status === "rejected"
                    ? "Simpan Revisi"
                    : "Simpan Perubahan"
                  : "Simpan Draft"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      <GlobalModal
        open={!!selectedInv}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedInv(null);
            setActiveApproval(null);
          }
        }}
        size="2xl"
        title={selectedInv ? `Invoice Detail ${selectedInv.invoiceNumber}` : "Invoice Detail"}
      >
        {selectedInv && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl border border-border bg-slate-50/70 p-3">
              <div>
                <div className="text-muted-foreground">Customer</div>
                <div className="font-semibold text-foreground">{selectedInv.customerName}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Total Amount</div>
                <div className="font-bold text-foreground">
                  <MoneyDisplay amount={selectedInv.totalAmount} keepCents currency={selectedInv.currency || "IDR"} />
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Status</div>
                <div className="mt-0.5"><StatusBadge status={selectedInv.status} /></div>
              </div>
            </div>
            <ApprovalTimeline
              documentType="sales_invoice"
              documentId={selectedInv.id}
              creatorName={selectedInv.createdByEmail}
              creatorEmail={selectedInv.createdByEmail}
              createdAt={selectedInv.invoiceDate}
              currentStatus={selectedInv.status}
              rejectionReason={selectedInv.rejectionReason}
              onRequestLoaded={setActiveApproval}
            />
            <GlobalModalFooter className="gap-2">
              <Button variant="outline" size="sm" onClick={() => setSelectedInv(null)}>
                Tutup
              </Button>
              {["draft", "revised", "rejected"].includes((selectedInv.status || "").toLowerCase()) && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1"
                  onClick={() => {
                    const inv = selectedInv;
                    setSelectedInv(null);
                    openEditInvoice(inv);
                  }}
                >
                  <Edit className="h-3.5 w-3.5" />
                  {(selectedInv.status || "").toLowerCase() === "rejected" ? "Revisi Faktur" : "Edit"}
                </Button>
              )}
              {["draft", "revised"].includes((selectedInv.status || "").toLowerCase()) && (
                <Button
                  variant="gradient"
                  size="sm"
                  disabled={actingId === selectedInv.id}
                  className="gap-1"
                  onClick={() => handleSubmitInvoice(selectedInv)}
                >
                  <Send className="h-3.5 w-3.5" /> Kirim untuk Approval
                </Button>
              )}
              {(selectedInv.status || "").toLowerCase() === "pending_approval" &&
                canUserApprove(
                  currentUser?.role,
                  currentUser?.email,
                  selectedInv.createdByEmail,
                  activeApproval,
                  selectedInv.status,
                  { roleName, roleNames, roleId: currentUser?.roleId, roleIds, mayApproveModule: mayApprove }
                ) && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={actingId === selectedInv.id}
                      className="gap-1 border-rose-300 text-rose-700 hover:bg-rose-50"
                      onClick={() => handleRejectInvoice(selectedInv)}
                    >
                      <X className="h-3.5 w-3.5" /> Tolak
                    </Button>
                    <Button
                      variant="gradient"
                      size="sm"
                      disabled={actingId === selectedInv.id}
                      className="gap-1"
                      onClick={() => handleApproveInvoice(selectedInv)}
                    >
                      <Check className="h-3.5 w-3.5" /> Setujui
                    </Button>
                  </>
                )}
            </GlobalModalFooter>
          </div>
        )}
      </GlobalModal>

      <GlobalModal
        open={!!payTarget}
        onOpenChange={(open) => !open && setPayTarget(null)}
        size="lg"
        title="Catat Pembayaran Penjualan"
      >
          {payTarget && (
            <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
              <PeriodLockBanner date={payDate} />
              <div className="text-muted-foreground">
                <span className="font-mono font-bold text-brand-primary">{payTarget.invoiceNumber}</span>
                {" · "}
                {payTarget.customerName}
              </div>
              <div className="rounded-md bg-slate-50 p-2.5 space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Sisa Tagihan ({payTarget.currency || "IDR"})</span>
                  <MoneyDisplay amount={payTarget.outstanding} keepCents currency={payTarget.currency || "IDR"} className="font-bold text-rose-600" />
                </div>
                {(payTarget.creditedAmount || 0) > 0 && (
                  <div className="flex justify-between text-[11px] text-blue-700">
                    <span>Dipotong Nota Kredit</span>
                    <MoneyDisplay amount={payTarget.creditedAmount || 0} currency={payTarget.currency || "IDR"} />
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-foreground">Rekening Kas / Bank Tujuan *</label>
                <CashBankAccountSelect
                  value={payBankAccountId}
                  onChange={(id, opt) => {
                    setPayBankAccountId(id);
                    setPayBankOpt(opt);
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 items-start">
                <div className="space-y-1">
                  <label className="font-semibold text-foreground">Tanggal Terima *</label>
                  <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-foreground">Jumlah ({payTarget.currency || "IDR"}) *</label>
                  <Input
                    type="number"
                    step="any"
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    min={0.01}
                    required
                    className="tabular-nums"
                  />
                  {Math.abs(payTarget.outstanding - Math.round(payTarget.outstanding)) > 0.004 && (
                    <p className="text-[10px] text-muted-foreground">
                      Sisa tagihan tepatnya {payTarget.outstanding.toLocaleString("id-ID", { maximumFractionDigits: 2 })}
                    </p>
                  )}
                </div>
              </div>

              {((payTarget.currency || "IDR") !== "IDR" || (payBankOpt?.currency || "IDR") !== "IDR") && (
                <div className="rounded-md border border-blue-200 bg-blue-50 p-2.5 grid grid-cols-2 gap-2 items-end">
                  <div>
                    <label className="mb-1 block font-semibold">Kurs ke IDR *</label>
                    <Input type="number" step="0.01" value={payRate || ""} onChange={(e) => setPayRate(Number(e.target.value))} />
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Eq. IDR: <strong className="text-foreground"><MoneyDisplay amount={payAmount * payRate} /></strong>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-semibold text-foreground">Metode</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground shadow-xs"
                  >
                    <option value="Transfer">Transfer</option>
                    <option value="Tunai">Tunai</option>
                    <option value="Giro">Cek / Giro</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-foreground">No. Referensi</label>
                  <Input value={payRefNo} onChange={(e) => setPayRefNo(e.target.value)} placeholder="No. Bukti Bank" />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-foreground">Catatan</label>
                <Input value={payNotes} onChange={(e) => setPayNotes(e.target.value)} placeholder="Keterangan tambahan" />
              </div>

              {payError && <p className="text-xs text-rose-600 font-semibold">{payError}</p>}
              <GlobalModalFooter>
                <Button type="button" variant="outline" size="sm" onClick={() => setPayTarget(null)}>
                  Batal
                </Button>
                <Button type="submit" variant="gradient" disabled={isPaying} className="text-xs font-semibold">
                  {isPaying ? "Memproses..." : "Catat Pembayaran"}
                </Button>
              </GlobalModalFooter>
            </form>
          )}
        </GlobalModal>

      <GlobalModal
        open={!!historyTarget}
        onOpenChange={(open) => !open && setHistoryTarget(null)}
        size="2xl"
        title={<>Riwayat Pembayaran — {historyTarget?.invoiceNumber}</>}
      >
          <div className="max-h-80 overflow-auto text-xs erp-table-scroll">
            {loadingPayments ? (
              <p className="py-6 text-center text-muted-foreground">Memuat riwayat pembayaran...</p>
            ) : payments.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">Belum ada pembayaran tercatat untuk invoice ini.</p>
            ) : (
              <table className="erp-table w-full">
                <thead className="border-b bg-slate-50 text-left text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">No. Bukti</th>
                    <th className="px-3 py-2">Tanggal</th>
                    <th className="px-3 py-2 text-right">Nominal</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-mono font-bold text-brand-primary">{p.number}</td>
                      <td className="px-3 py-2">{p.date}</td>
                      <td className="px-3 py-2 text-right">
                        <MoneyDisplay amount={p.totalFc || p.total} keepCents currency={p.currency || "IDR"} />
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge status={p.voided ? "cancelled" : "completed"} label={p.voided ? "VOID" : "POSTED"} />
                      </td>
                      <td className="px-3 py-2 text-right">
                        {!p.voided && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 text-xs text-rose-600"
                            onClick={() => handleCancelPayment(p)}
                          >
                            <Ban className="h-3 w-3" /> Batalkan
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </GlobalModal>

      <SalesInvoicePrintDialog
        open={!!printTarget}
        onOpenChange={(o) => !o && setPrintTarget(null)}
        invoice={printTarget}
      />
    </div>
  );
}
