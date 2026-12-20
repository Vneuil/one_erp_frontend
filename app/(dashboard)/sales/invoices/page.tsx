"use client";

import * as React from "react";
import { Plus, Download, Wallet, History, Ban, Printer, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { usePrompt } from "@/components/shared/confirm-modal";
import { CashBankAccountSelect } from "@/components/finance/cash-bank-account-select";
import { PeriodLockBanner } from "@/components/finance/period-lock-banner";
import { bankingApi, BankAccountItem, BankAccountOptionItem } from "@/lib/api/banking";
import { currencyApi } from "@/lib/api/currency";
import { downloadCsv } from "@/lib/utils/csv";
import { SalesInvoicePrintDialog } from "@/components/sales/print/sales-invoice-print-dialog";
import { InvoiceAdjustmentsFields } from "@/components/shared/invoice-adjustments";
import { InvoiceAdjustments, noAdjustments, adjustmentPayload } from "@/lib/utils/invoice-amounts";
import { salesApi, InvoiceItem, InvoicePaymentItem, SalesOrderItem } from "@/lib/api/sales";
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
  const [paymentTerms, setPaymentTerms] = React.useState<PaymentTermItem[]>([]);
  const [paymentTermId, setPaymentTermId] = React.useState("");
  const [paymentTerm, setPaymentTerm] = React.useState("");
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
      .listInvoices({ perPage: 100 })
      .then((res) => {
        setInvoices(res.data || []);
        setLoadError(null);
      })
      .catch((err) => {
        console.error("Failed to load sales invoices", err);
        setLoadError("Gagal memuat data invoice penjualan dari server.");
      });
  }, []);

  React.useEffect(() => {
    fetchInvoices();
    salesApi
      .listOrders({ perPage: 100 })
      .then((res) => setSalesOrders(res.data || []))
      .catch((err) => console.warn("Failed to load sales orders for invoice form", err));
    pricingApi
      .listPaymentTerms()
      .then((res) => setPaymentTerms(res.data || []))
      .catch((err) => console.warn("Failed to load payment terms", err));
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
      await salesApi.createInvoice({
        customerId: customerId || undefined,
        customerName,
        totalAmount: Number(totalAmount),
        ...adjustmentPayload(adjust),
        dueDate,
        salesOrderId: salesOrderId || undefined,
        paymentTermId: paymentTermId || undefined,
        paymentTerm: paymentTerm || undefined,
        bankAccountId: invoiceBankAccountId || undefined,
        shippingCourier: shippingCourier.trim() || undefined,
        notes: invoiceNotes.trim() || undefined,
      });
      fetchInvoices();
      setIsIssueOpen(false);
      setCustomerName("");
      setCustomerId("");
      setTotalAmount("");
      setDueDate("");
      setPaymentTermId("");
      setPaymentTerm("");
      setAdjust(noAdjustments);
      setSalesOrderId("");
      setInvoiceBankAccountId("");
      setShippingCourier("");
      setCustomCourierMode(false);
      setInvoiceNotes("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menerbitkan invoice");
    } finally {
      setIsSubmitting(false);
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
      header: "Termin (TOP)",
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
      header: "Jasa Kirim",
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
      header: "PPN",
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
    {
      key: "status",
      header: "Payment Status",
      render: (inv) => <StatusBadge status={inv.status} />,
    },
    {
      key: "id",
      header: "Aksi",
      render: (inv) => (
        <div className="flex items-center gap-1.5">
          {inv.outstanding > 0 ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => openPayDialog(inv)}
              className="h-7 gap-1 text-[11px] font-bold"
            >
              <Wallet className="h-3 w-3" /> Bayar
            </Button>
          ) : (
            <span className="text-[11px] text-emerald-600 font-semibold">Lunas</span>
          )}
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
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nota / Invoice"
        description="Pantau faktur pajak pelanggan, jatuh tempo, dan status pelunasan."
      >
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleExport}>
          <Download className="h-3.5 w-3.5" /> Export
        </Button>
        <Button
          variant="gradient"
          size="sm"
          className="h-9 gap-1.5 text-xs font-semibold"
          onClick={() => setIsIssueOpen(true)}
        >
          <Plus className="h-3.5 w-3.5" /> Issue Invoice
        </Button>
      </PageHeader>

      {loadError && (
        <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      <DataTable
        columns={columns}
        data={invoices}
        searchKey="invoiceNumber"
        searchPlaceholder="Search invoice number or customer..."
      />

      <GlobalModal open={isIssueOpen} onOpenChange={setIsIssueOpen} size="xl" title="Issue Invoice">
          <form onSubmit={handleIssueInvoice} className="space-y-4">
            {formError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {formError}
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Sales Order (opsional)</label>
              <select
                value={salesOrderId}
                onChange={(e) => {
                  const so = salesOrders.find((s) => s.id === e.target.value);
                  setSalesOrderId(e.target.value);
                  if (so) {
                    setCustomerName(so.customerName);
                    setCustomerId(so.customerId || "");
                    setTotalAmount(String(so.totalAmount));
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
                <option value="">Tanpa referensi Sales Order</option>
                {salesOrders.map((so) => (
                  <option key={so.id} value={so.id}>
                    {so.orderNumber} · {so.customerName} {so.paymentTerm ? `(${so.paymentTerm})` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Customer</label>
              <SearchableCustomerSelect
                value={customerId}
                onChange={(c) => {
                  setCustomerId(c?.id ?? "");
                  setCustomerName(c?.name ?? "");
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
              <label className="text-xs font-medium text-foreground">Termin Pembayaran (TOP)</label>
              <select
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
                <option value="">Pilih Termin Pembayaran...</option>
                {paymentTerms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.days} hari)
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Jumlah sebelum diskon (Subtotal)</label>
              <Input type="number" value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} placeholder="0" required />
            </div>
            <InvoiceAdjustmentsFields subtotal={Number(totalAmount) || 0} value={adjust} onChange={setAdjust} additionalLabel="Ongkir / biaya tambahan" />
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Due Date</label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Jasa Kirim / Ekspedisi (opsional)</label>
              {shippingMethods.length > 0 && (
                <select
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
                  <option value="">Pilih Jasa Kirim (opsional)...</option>
                  {shippingMethodValues.map((val) => (
                    <option key={val} value={val}>
                      {val}
                    </option>
                  ))}
                  <option value="__custom__">Lainnya (ketik manual)...</option>
                </select>
              )}
              {(customCourierMode || shippingMethods.length === 0) && (
                <Input
                  value={shippingCourier}
                  onChange={(e) => setShippingCourier(e.target.value)}
                  placeholder="Contoh: JNE / Truk Pabrik / Ambil Sendiri"
                />
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Rekening Bank Pembayaran (opsional)</label>
              <select
                value={invoiceBankAccountId}
                onChange={(e) => setInvoiceBankAccountId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm"
              >
                <option value="">Otomatis (Default Perusahaan / Mata Uang)</option>
                {bankAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.bankName} — {acc.accountNumber} ({acc.currency})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Catatan Invoice (opsional)</label>
              <Input
                value={invoiceNotes}
                onChange={(e) => setInvoiceNotes(e.target.value)}
                placeholder="Kosongkan untuk menggunakan catatan default perusahaan"
              />
            </div>
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsIssueOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Issue Invoice"}
              </Button>
            </GlobalModalFooter>
          </form>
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

              <div className="grid grid-cols-2 gap-2">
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
