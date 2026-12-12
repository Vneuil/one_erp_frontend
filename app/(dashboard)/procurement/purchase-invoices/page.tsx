"use client";

import * as React from "react";
import { Plus, Wallet, History, Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { usePrompt } from "@/components/shared/confirm-modal";
import { CashBankAccountSelect } from "@/components/finance/cash-bank-account-select";
import { PeriodLockBanner } from "@/components/finance/period-lock-banner";
import { BankAccountOptionItem } from "@/lib/api/banking";
import { currencyApi } from "@/lib/api/currency";
import { InvoiceAdjustmentsFields } from "@/components/shared/invoice-adjustments";
import { InvoiceAdjustments, noAdjustments, adjustmentPayload } from "@/lib/utils/invoice-amounts";
import { procurementApi, PurchaseInvoiceItem, PurchaseInvoicePaymentItem, PurchaseOrderItem } from "@/lib/api/procurement";
import { suppliersApi, SupplierItem } from "@/lib/api/suppliers";
import { pricingApi, PaymentTermItem } from "@/lib/api/pricing";

function parseDaysFromTerm(term: string): number {
  const clean = term.toLowerCase().trim();
  if (clean === "cod" || clean === "cash" || clean === "cash on delivery") return 0;
  if (clean.startsWith("net ") || clean.startsWith("net-")) {
    const d = parseInt(clean.slice(4), 10);
    if (!isNaN(d) && d >= 0) return d;
  }
  const d = parseInt(clean, 10);
  if (!isNaN(d) && d >= 0) return d;
  return 30;
}

export default function PurchaseInvoicesPage() {
  const [invoices, setInvoices] = React.useState<PurchaseInvoiceItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [isNewOpen, setIsNewOpen] = React.useState(false);
  const [suppliers, setSuppliers] = React.useState<SupplierItem[]>([]);
  const [paymentTerms, setPaymentTerms] = React.useState<PaymentTermItem[]>([]);
  const [paymentTermId, setPaymentTermId] = React.useState("");
  const [paymentTerm, setPaymentTerm] = React.useState("");
  const [pos, setPos] = React.useState<PurchaseOrderItem[]>([]);
  const [supplierId, setSupplierId] = React.useState("");
  const [purchaseOrderId, setPurchaseOrderId] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [totalAmount, setTotalAmount] = React.useState(0);
  const [adjust, setAdjust] = React.useState<InvoiceAdjustments>(noAdjustments);
  const [formError, setFormError] = React.useState<string | null>(null);

  const prompt = usePrompt();
  const [payTarget, setPayTarget] = React.useState<PurchaseInvoiceItem | null>(null);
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

  const [historyTarget, setHistoryTarget] = React.useState<PurchaseInvoiceItem | null>(null);
  const [payments, setPayments] = React.useState<PurchaseInvoicePaymentItem[]>([]);
  const [loadingPayments, setLoadingPayments] = React.useState(false);

  const loadInvoices = React.useCallback(() => {
    setIsLoading(true);
    procurementApi
      .listPurchaseInvoices()
      .then((res) => setInvoices(res.data || []))
      .catch((err) => {
        console.error("Failed to load purchase invoices", err);
        setLoadError("Gagal memuat data invoice pembelian dari server.");
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    loadInvoices();
    pricingApi
      .listPaymentTerms()
      .then((res) => setPaymentTerms(res.data || []))
      .catch(() => undefined);
    suppliersApi
      .list({ perPage: 200 })
      .then((res) => setSuppliers(res.data || []))
      .catch((err) => console.warn("Failed to load suppliers", err));
    procurementApi
      .listPurchaseOrders({ perPage: 200 })
      .then((res) =>
        setPos(
          (res.data || []).filter((po) =>
            ["approved", "partially_received", "completed"].includes(po.status)
          )
        )
      )
      .catch((err) => console.warn("Failed to load purchase orders", err));
  }, [loadInvoices]);

  const selectedSupplier = suppliers.find((s) => s.id === supplierId);

  // POs eligible for invoicing against the currently selected supplier (or
  // all eligible POs if no supplier has been chosen yet).
  const eligiblePOs = pos.filter((po) => !supplierId || po.supplierId === supplierId);

  // Picking a PO auto-fills the supplier, total amount, TOP, and due date.
  const handleSelectPO = (id: string) => {
    setPurchaseOrderId(id);
    if (!id) return;
    const po = pos.find((p) => p.id === id);
    if (!po) return;
    setSupplierId(po.supplierId);
    setTotalAmount(po.totalAmount);
    if (po.paymentTerm) {
      setPaymentTerm(po.paymentTerm);
      if (po.paymentTermId) setPaymentTermId(po.paymentTermId);
      const days = parseDaysFromTerm(po.paymentTerm);
      const d = new Date();
      d.setDate(d.getDate() + days);
      setDueDate(d.toISOString().slice(0, 10));
    }
  };

  const handleSelectSupplier = (id: string) => {
    setSupplierId(id);
    if (!id) return;
    const sup = suppliers.find((s) => s.id === id);
    if (sup?.paymentTerm) {
      setPaymentTerm(sup.paymentTerm);
      const matched = paymentTerms.find((p) => p.name === sup.paymentTerm);
      if (matched) setPaymentTermId(matched.id);
      const days = parseDaysFromTerm(sup.paymentTerm);
      const d = new Date();
      d.setDate(d.getDate() + days);
      setDueDate(d.toISOString().slice(0, 10));
    }
  };

  const handleRecordInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || !dueDate || totalAmount <= 0) return;
    setFormError(null);
    try {
      await procurementApi.createPurchaseInvoice({
        supplierId,
        supplierName: selectedSupplier?.name,
        paymentTermId: paymentTermId || undefined,
        paymentTerm: paymentTerm || undefined,
        purchaseOrderId: purchaseOrderId || null,
        dueDate,
        totalAmount,
        ...adjustmentPayload(adjust),
      });
      loadInvoices();
      setIsNewOpen(false);
      setSupplierId("");
      setPurchaseOrderId("");
      setDueDate("");
      setTotalAmount(0);
      setAdjust(noAdjustments);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal mencatat invoice.");
    }
  };

  const openPayDialog = async (inv: PurchaseInvoiceItem) => {
    setPayTarget(inv);
    setPayAmount(inv.outstanding);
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
        // fallback
      }
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || payAmount <= 0) return;
    if (!payBankAccountId) {
      setPayError("Rekening sumber pembayaran wajib dipilih.");
      return;
    }
    setIsPaying(true);
    setPayError(null);
    try {
      const invCurr = (payTarget.currency || "IDR").toUpperCase();
      const acctCurr = (payBankOpt?.currency || "IDR").toUpperCase();
      await procurementApi.recordInvoicePayment(payTarget.id, {
        amount: payAmount,
        cashBankAccountId: payBankAccountId,
        date: payDate,
        exchangeRate: invCurr !== "IDR" || acctCurr !== "IDR" ? payRate : 1,
        amountIdr: invCurr !== "IDR" && acctCurr === "IDR" ? Math.round(payAmount * payRate) : undefined,
        paymentMethod: payMethod,
        referenceNo: payRefNo,
        notes: payNotes,
      });
      setPayTarget(null);
      loadInvoices();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Gagal mencatat pembayaran.");
    } finally {
      setIsPaying(false);
    }
  };

  const openHistoryDialog = async (inv: PurchaseInvoiceItem) => {
    setHistoryTarget(inv);
    setLoadingPayments(true);
    try {
      const res = await procurementApi.listInvoicePayments(inv.id);
      setPayments(res.data || []);
    } catch {
      setPayments([]);
    } finally {
      setLoadingPayments(false);
    }
  };

  const handleCancelPayment = async (p: PurchaseInvoicePaymentItem) => {
    if (!historyTarget) return;
    const reason = await prompt({
      title: `Batalkan Pembayaran ${p.number}`,
      message: "Alasan pembatalan pembayaran (voucher akan di-void & sisa tagihan dipulihkan):",
      variant: "destructive",
      confirmText: "Batalkan Pembayaran",
    });
    if (!reason || !reason.trim()) return;
    try {
      await procurementApi.cancelInvoicePayment(historyTarget.id, p.id, reason.trim());
      loadInvoices();
      const res = await procurementApi.listInvoicePayments(historyTarget.id);
      setPayments(res.data || []);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Gagal membatalkan pembayaran.");
    }
  };

  const columns: Column<PurchaseInvoiceItem>[] = [
    {
      key: "invoiceNumber",
      header: "No. Faktur Vendor",
      sortable: true,
      render: (vi) => <span className="font-mono text-xs font-bold text-brand-primary">{vi.invoiceNumber}</span>,
    },
    {
      key: "purchaseOrderNumber",
      header: "PO Reference",
      render: (vi) => <span className="font-mono text-xs text-brand-indigo">{vi.purchaseOrderNumber || "-"}</span>,
    },
    {
      key: "supplierName",
      header: "Vendor",
      sortable: true,
      render: (vi) => <span className="text-xs font-semibold text-foreground">{vi.supplierName}</span>,
    },
    {
      key: "paymentTerm",
      header: "Termin (TOP)",
      render: (vi) => <span className="text-xs text-foreground font-medium">{vi.paymentTerm || "-"}</span>,
    },
    {
      key: "dueDate",
      header: "Payment Due Date",
      render: (vi) => <span className="text-xs font-medium text-foreground">{vi.dueDate}</span>,
    },
    {
      key: "totalAmount",
      header: "Payable Amount",
      align: "right",
      sortable: true,
      render: (vi) => <MoneyDisplay amount={vi.totalAmount} className="text-xs font-bold" />,
    },
    {
      key: "vatAmount",
      header: "PPN",
      align: "right",
      render: (inv) =>
        inv.vatAmount ? <MoneyDisplay amount={inv.vatAmount} className="text-xs" /> : <span className="text-xs text-muted-foreground">-</span>,
    },
    {
      key: "outstanding",
      header: "Outstanding",
      align: "right",
      render: (vi) => (
        <MoneyDisplay
          amount={vi.outstanding}
          className={`text-xs font-bold ${vi.outstanding > 0 ? "text-rose-600" : "text-emerald-600"}`}
        />
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (vi) => <StatusBadge status={vi.status} />,
    },
    {
      key: "id",
      header: "Aksi",
      render: (vi) => (
        <div className="flex items-center gap-1.5">
          {vi.outstanding > 0 ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => openPayDialog(vi)}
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
            onClick={() => openHistoryDialog(vi)}
            className="h-7 gap-1 text-[11px]"
            title="Riwayat Pembayaran"
          >
            <History className="h-3 w-3" /> Riwayat
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Faktur Pembelian"
        description="Pencocokan 3 arah antara Pesanan Pembelian, Penerimaan Barang, dan faktur vendor."
      >
        <Button
          variant="gradient"
          size="sm"
          className="h-9 gap-1.5 text-xs font-semibold"
          onClick={() => setIsNewOpen(true)}
        >
          <Plus className="h-3.5 w-3.5" /> Catat Faktur Vendor
        </Button>
      </PageHeader>

      {loadError && (
        <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      {isLoading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : (
        <DataTable
          columns={columns}
          data={invoices}
          searchKey="invoiceNumber"
          searchPlaceholder="Search vendor invoice number..."
        />
      )}

      <Dialog open={isNewOpen} onOpenChange={setIsNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Catat Faktur Vendor</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRecordInvoice} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Pesanan Pembelian (opsional)</label>
              <select
                value={purchaseOrderId}
                onChange={(e) => handleSelectPO(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary"
              >
                <option value="">Tidak ada — isi manual</option>
                {eligiblePOs.map((po) => (
                  <option key={po.id} value={po.id}>
                    {po.orderNo} — {po.supplierName} ({po.status})
                  </option>
                ))}
              </select>
              {purchaseOrderId && (
                <p className="text-[11px] text-muted-foreground">
                  Vendor dan jumlah tagihan otomatis terisi dari PO ini — sesuaikan bila perlu.
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Vendor</label>
                <select
                  value={supplierId}
                  onChange={(e) => handleSelectSupplier(e.target.value)}
                  required
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary"
                >
                  <option value="">Pilih supplier...</option>
                  {suppliers
                    .filter((s) => s.status?.toLowerCase() !== "inactive" || s.id === supplierId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Term of Payment (TOP)</label>
                <select
                  value={paymentTermId}
                  onChange={(e) => {
                    const pt = paymentTerms.find((p) => p.id === e.target.value);
                    setPaymentTermId(e.target.value);
                    const name = pt ? pt.name : "";
                    setPaymentTerm(name);
                    if (name) {
                      const days = parseDaysFromTerm(name);
                      const d = new Date();
                      d.setDate(d.getDate() + days);
                      setDueDate(d.toISOString().slice(0, 10));
                    }
                  }}
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30"
                >
                  <option value="">-- Pilih TOP --</option>
                  {paymentTerms.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.name} ({pt.days} hari)
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Payment Due Date</label>
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Jumlah sebelum diskon (Subtotal)</label>
                <Input type="number" value={totalAmount} onChange={(e) => setTotalAmount(Number(e.target.value))} required />
              </div>
            </div>
            <InvoiceAdjustmentsFields subtotal={totalAmount} value={adjust} onChange={setAdjust} additionalLabel="Ongkir / biaya masuk" vatKind="input" />
            {formError && <p className="text-xs text-rose-600 font-semibold">{formError}</p>}
            <DialogFooter>
              <Button type="submit" variant="gradient" className="text-xs font-semibold">
                Record Invoice
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!payTarget} onOpenChange={(open) => !open && setPayTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Catat Pembayaran Pembelian</DialogTitle>
          </DialogHeader>
          {payTarget && (
            <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
              <PeriodLockBanner date={payDate} />
              <div className="text-muted-foreground">
                <span className="font-mono font-bold text-brand-primary">{payTarget.invoiceNumber}</span>
                {" · "}
                {payTarget.supplierName}
              </div>
              <div className="rounded-md bg-slate-50 p-2.5 space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Sisa Tagihan ({payTarget.currency || "IDR"})</span>
                  <MoneyDisplay amount={payTarget.outstanding} currency={payTarget.currency || "IDR"} className="font-bold text-rose-600" />
                </div>
                {(payTarget.creditedAmount || 0) > 0 && (
                  <div className="flex justify-between text-[11px] text-blue-700">
                    <span>Dipotong Nota Debit</span>
                    <MoneyDisplay amount={payTarget.creditedAmount || 0} currency={payTarget.currency || "IDR"} />
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-foreground">Rekening Sumber Pembayaran *</label>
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
                  <label className="font-semibold text-foreground">Tanggal Bayar *</label>
                  <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-foreground">Jumlah ({payTarget.currency || "IDR"}) *</label>
                  <Input
                    type="number"
                    step={(payTarget.currency || "IDR") === "IDR" ? "1" : "0.01"}
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    max={payTarget.outstanding}
                    min={0.01}
                    required
                  />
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
                    className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs"
                  >
                    <option value="Transfer">Transfer</option>
                    <option value="Tunai">Tunai</option>
                    <option value="Giro">Cek / Giro</option>
                    <option value="Kartu Kredit">Kartu Kredit</option>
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
              <DialogFooter>
                <Button type="button" variant="outline" size="sm" onClick={() => setPayTarget(null)}>
                  Batal
                </Button>
                <Button type="submit" variant="gradient" disabled={isPaying} className="text-xs font-semibold">
                  {isPaying ? "Memproses..." : "Catat Pembayaran"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!historyTarget} onOpenChange={(open) => !open && setHistoryTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Riwayat Pembayaran — {historyTarget?.invoiceNumber}</DialogTitle>
          </DialogHeader>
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
                        <MoneyDisplay amount={p.totalFc || p.total} currency={p.currency || "IDR"} />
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
        </DialogContent>
      </Dialog>
    </div>
  );
}
