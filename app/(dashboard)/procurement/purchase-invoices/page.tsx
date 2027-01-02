"use client";

import { createdByColumn, withApprovalBy } from "@/components/shared/people";
import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Plus, Wallet, History, Ban, Eye, Edit, Send, Check, X, Trash2 } from "lucide-react";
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
import { BankAccountOptionItem } from "@/lib/api/banking";
import { currencyApi } from "@/lib/api/currency";
import { InvoiceAdjustmentsFields } from "@/components/shared/invoice-adjustments";
import { ProcurementDocumentSet } from "@/components/procurement/procurement-document-set";
import {
  InvoiceAdjustments,
  noAdjustments,
  adjustmentPayload,
  previewInvoiceAmounts,
  purchaseOrderVatInTotal,
} from "@/lib/utils/invoice-amounts";
import { procurementApi, PurchaseInvoiceItem, PurchaseInvoicePaymentItem, PurchaseOrderItem } from "@/lib/api/procurement";
import { suppliersApi, SupplierItem } from "@/lib/api/suppliers";
import { SearchableSupplierSelect } from "@/components/procurement/searchable-supplier-select";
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
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = React.useState("");
  const [supplierSoNumber, setSupplierSoNumber] = React.useState("");
  const [pphType, setPphType] = React.useState("");
  const [pphRate, setPphRate] = React.useState(0);
  const [totalAmount, setTotalAmount] = React.useState(0);
  const [adjust, setAdjust] = React.useState<InvoiceAdjustments>(noAdjustments);
  const [formError, setFormError] = React.useState<string | null>(null);

  const prompt = usePrompt();
  const confirm = useConfirm();
  const alert = useAlert();
  const { canApprove, roleName, roleNames, roleIds } = useNavigationAccess();
  const currentUser = useAppStore((s) => s.currentUser);
  const mayApprove = canApprove("procurement");
  const [editingInv, setEditingInv] = React.useState<PurchaseInvoiceItem | null>(null);
  const [selectedInv, setSelectedInv] = React.useState<PurchaseInvoiceItem | null>(null);
  const [activeApproval, setActiveApproval] = React.useState<ApprovalRequest | null>(null);
  const [actingId, setActingId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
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

  const loadInvoices = React.useCallback((showSpinner = true) => {
    if (showSpinner) setIsLoading(true);
    procurementApi
      .listPurchaseInvoices()
      .then((res) => {
        const list = res.data || [];
        setInvoices(list);
        if (typeof window !== "undefined") {
          const targetId = new URLSearchParams(window.location.search).get("id");
          if (targetId) {
            const match = list.find((item) => item.id === targetId);
            if (match) setSelectedInv(match);
          }
        }
      })
      .catch((err) => {
        console.error("Failed to load purchase invoices", err);
        setLoadError("Gagal memuat data invoice pembelian dari server.");
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => loadInvoices(false));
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

  const ttnAppliedRef = React.useRef(false);

  const selectedSupplier = suppliers.find((s) => s.id === supplierId);

  // Prefill Create Draft modal when navigated from Tanda Terima Nota (?fromTtnId=...).
  React.useEffect(() => {
    if (ttnAppliedRef.current || typeof window === "undefined") return;
    if (suppliers.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const fromTtnId = params.get("fromTtnId");
    if (!fromTtnId) return;
    ttnAppliedRef.current = true;
    procurementApi
      .listInvoiceReceipts()
      .then((res) => {
        const ttn = (res.data || []).find((item) => item.id === fromTtnId);
        if (!ttn) return;
        setEditingInv(null);
        setPurchaseOrderId("");
        setFormError(null);
        setSupplierId(ttn.supplierId);
        const sup = suppliers.find((s) => s.id === ttn.supplierId);
        if (sup?.paymentTerm) {
          setPaymentTerm(sup.paymentTerm);
          const matched = paymentTerms.find((p) => p.name === sup.paymentTerm);
          if (matched) setPaymentTermId(matched.id);
          const days = parseDaysFromTerm(sup.paymentTerm);
          const d = new Date();
          d.setDate(d.getDate() + days);
          setDueDate(d.toISOString().slice(0, 10));
        } else {
          setDueDate(new Date().toISOString().slice(0, 10));
        }
        const invNos = (ttn.lines || [])
          .map((l) => l.invoiceNo?.trim())
          .filter(Boolean)
          .join(", ");
        const sumAmt = (ttn.lines || []).reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
        setSupplierInvoiceNumber(invNos);
        setTotalAmount(sumAmt);
        setIsNewOpen(true);
        setNotice(`Form diisi otomatis dari Tanda Terima Nota ${ttn.receiptNo}. Periksa sebelum menyimpan.`);
        params.delete("fromTtnId");
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}${window.location.hash}`;
        window.history.replaceState({}, "", nextUrl);
      })
      .catch(() => {
        ttnAppliedRef.current = false;
      });
  }, [suppliers, paymentTerms]);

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
    const poExtraCost =
      ((po.freightScheme || "").toLowerCase() === "loco" ? po.freightCost || 0 : 0) +
      (po.additionalCost || 0);
    const linesSubtotal = (po.lines || []).reduce(
      (sum, l) => sum + (l.subtotal || l.quantity * l.unitPrice),
      0
    );
    setTotalAmount(linesSubtotal > 0 ? linesSubtotal : Math.max(0, po.totalAmount - poExtraCost - purchaseOrderVatInTotal(po)));
    // A PO with PPN carries it to the invoice, on the same base (see purchaseOrderVat).
    setAdjust((prev) => ({ ...prev, additionalCost: poExtraCost, applyVat: (po.vatRate || 0) > 0, vatOtherValueBase: true }));
    if (po.paymentTerm) {
      setPaymentTerm(po.paymentTerm);
      if (po.paymentTermId) setPaymentTermId(po.paymentTermId);
      const days = parseDaysFromTerm(po.paymentTerm);
      const d = new Date();
      d.setDate(d.getDate() + days);
      setDueDate(d.toISOString().slice(0, 10));
    }
    setSupplierInvoiceNumber(po.supplierInvoiceNumber || po.supplierRefNo || "");
    setSupplierSoNumber(po.supplierSoNumber || "");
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

  const resetInvoiceForm = () => {
    setEditingInv(null);
    setSupplierId("");
    setPurchaseOrderId("");
    setPaymentTermId("");
    setPaymentTerm("");
    setDueDate("");
    setSupplierInvoiceNumber("");
    setSupplierSoNumber("");
    setPphType("");
    setPphRate(0);
    setTotalAmount(0);
    setAdjust(noAdjustments);
    setFormError(null);
  };

  const openEditInvoice = (inv: PurchaseInvoiceItem) => {
    setEditingInv(inv);
    setSupplierId(inv.supplierId);
    setPurchaseOrderId(inv.purchaseOrderId || "");
    setPaymentTermId(inv.paymentTermId || "");
    setPaymentTerm(inv.paymentTerm || "");
    setDueDate(inv.dueDate || "");
    setSupplierInvoiceNumber(inv.supplierInvoiceNumber || "");
    setSupplierSoNumber(inv.supplierSoNumber || "");
    setPphType(inv.pphType || "");
    setPphRate(inv.pphRate || 0);
    setTotalAmount(inv.subtotal && inv.subtotal > 0 ? inv.subtotal : inv.totalAmount);
    setAdjust({
      ...noAdjustments,
      discountType: "amount",
      discountValue: inv.discountAmount || 0,
      additionalCost: inv.additionalCost || 0,
      applyVat: Boolean(inv.vatAmount && inv.vatAmount > 0),
      vatOtherValueBase: inv.vatOtherValueBase ?? true,
      vatCreditable: inv.vatCreditable ?? true,
    });
    setFormError(null);
    setIsNewOpen(true);
  };

  const handleRecordInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || !dueDate || totalAmount <= 0) return;
    setFormError(null);
    try {
      const payload = {
        supplierId,
        supplierName: selectedSupplier?.name,
        paymentTermId: paymentTermId || undefined,
        paymentTerm: paymentTerm || undefined,
        purchaseOrderId: purchaseOrderId || null,
        supplierInvoiceNumber: supplierInvoiceNumber.trim() || undefined,
        supplierSoNumber: supplierSoNumber.trim() || undefined,
        pphType: pphType || undefined,
        pphRate: pphType ? pphRate : undefined,
        dueDate,
        totalAmount,
        ...adjustmentPayload(adjust),
      };
      if (editingInv) {
        const res = await procurementApi.updatePurchaseInvoice(editingInv.id, payload);
        setNotice(
          res.data?.status === "revised"
            ? `Faktur ${res.data.invoiceNumber} berhasil direvisi (status: Revised). Kirim ulang untuk approval.`
            : `Draft faktur ${res.data?.invoiceNumber || editingInv.invoiceNumber} diperbarui.`
        );
      } else {
        const res = await procurementApi.createPurchaseInvoice(payload);
        setNotice(`Draft faktur ${res.data?.invoiceNumber || ""} berhasil dibuat. Periksa lalu kirim untuk approval.`);
      }
      loadInvoices();
      setIsNewOpen(false);
      resetInvoiceForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan invoice.");
    }
  };

  const handleDeleteInvoice = async (inv: PurchaseInvoiceItem) => {
    const ok = await confirm({
      title: "Hapus Faktur Pembelian",
      message: `Yakin ingin menghapus Faktur Pembelian "${inv.invoiceNumber}"? Data yang dihapus tidak bisa dikembalikan.`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    setActingId(inv.id);
    try {
      await procurementApi.deletePurchaseInvoice(inv.id);
      setSelectedInv(null);
      loadInvoices();
      setNotice(`Faktur Pembelian "${inv.invoiceNumber}" telah dihapus.`);
    } catch (err) {
      await alert({
        title: "Gagal Menghapus Faktur",
        message: err instanceof Error ? err.message : "Kesalahan server",
        variant: "destructive",
      });
    } finally {
      setActingId(null);
    }
  };

  const handleSubmitInvoice = async (inv: PurchaseInvoiceItem) => {
    const ok = await confirm({
      title: "Kirim Faktur Pembelian untuk Approval",
      message: `Kirim ${inv.invoiceNumber} ke Approval Engine? Setelah dikirim, faktur tidak dapat di-edit.`,
      confirmText: "Kirim Sekarang",
    });
    if (!ok) return;
    setActingId(inv.id);
    try {
      const res = await procurementApi.submitPurchaseInvoice(inv.id);
      const st = res.data?.status || "pending_approval";
      setNotice(
        st === "approved"
          ? `Faktur ${inv.invoiceNumber} langsung disetujui dan diposting ke jurnal GL.`
          : `Faktur ${inv.invoiceNumber} dikirim ke antrean approval.`
      );
      setSelectedInv(null);
      loadInvoices();
    } catch (err) {
      await alert({ title: "Gagal Mengirim Faktur", message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });
    } finally {
      setActingId(null);
    }
  };

  const handleApproveInvoice = async (inv: PurchaseInvoiceItem) => {
    const ok = await confirm({
      title: "Setujui Faktur Pembelian",
      message: `Setujui faktur ${inv.invoiceNumber}?`,
      confirmText: "Setujui",
    });
    if (!ok) return;
    setActingId(inv.id);
    try {
      await procurementApi.approvePurchaseInvoice(inv.id);
      setNotice(`Faktur ${inv.invoiceNumber} disetujui.`);
      setSelectedInv(null);
      loadInvoices();
    } catch (err) {
      await alert({ title: "Gagal Menyetujui", message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });
    } finally {
      setActingId(null);
    }
  };

  const handleRejectInvoice = async (inv: PurchaseInvoiceItem) => {
    const reason = await prompt({
      title: `Tolak Faktur ${inv.invoiceNumber}`,
      message: "Masukkan alasan penolakan:",
      variant: "destructive",
      confirmText: "Tolak Faktur",
    });
    if (reason === null) return;
    setActingId(inv.id);
    try {
      await procurementApi.rejectPurchaseInvoice(inv.id, reason);
      setNotice(`Faktur ${inv.invoiceNumber} ditolak.`);
      setSelectedInv(null);
      loadInvoices();
    } catch (err) {
      await alert({ title: "Gagal Menolak", message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });
    } finally {
      setActingId(null);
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
      header: "No. Faktur Internal",
      sortable: true,
      render: (vi) => (
        <div>
          <span className="font-mono text-xs font-bold text-brand-primary">{vi.invoiceNumber}</span>
          {vi.supplierInvoiceNumber && <div className="font-mono text-[10px] text-muted-foreground">Inv Sup: {vi.supplierInvoiceNumber}</div>}
          {vi.supplierSoNumber && <div className="font-mono text-[10px] text-muted-foreground">SO Sup: {vi.supplierSoNumber}</div>}
        </div>
      ),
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
      key: "pphAmount",
      header: "PPh",
      align: "right",
      render: (inv) =>
        inv.pphAmount ? (
          <div className="text-right">
            <MoneyDisplay amount={inv.pphAmount} className="text-xs font-medium text-amber-700" />
            <div className="text-[10px] text-muted-foreground">{inv.pphType === "pph21_commission" ? "PPh 21" : inv.pphType === "pph22" ? "PPh 22" : "PPh 23"} ({inv.pphRate}%)</div>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">-</span>
        ),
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
    withApprovalBy("purchase_invoice", {
      key: "status",
      header: "Status",
      render: (vi) => <StatusBadge status={vi.status} />,
    }),
    createdByColumn<PurchaseInvoiceItem>(),
    {
      key: "id",
      header: "Aksi",
      render: (vi) => {
        const s = (vi.status || "").toLowerCase();
        const isDraft = s === "draft";
        const isRevised = s === "revised";
        const isRejected = s === "rejected";
        const isPayable = ["approved", "unpaid", "partial", "overdue"].includes(s) && vi.outstanding > 0;
        return (
          <div className="flex items-center gap-1.5">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setSelectedInv(vi)}
              className="h-7 w-7 text-muted-foreground hover:text-brand-primary"
              title="Detail & Timeline Approval"
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
            {(isDraft || isRevised || isRejected) && (
              <Button
                size="icon"
                variant="ghost"
                onClick={() => openEditInvoice(vi)}
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                title={isRejected ? "Revisi Faktur" : "Edit Faktur"}
              >
                <Edit className="h-3.5 w-3.5" />
              </Button>
            )}
            {(isDraft || isRejected) && (
              <Button
                size="icon"
                variant="ghost"
                disabled={actingId === vi.id}
                onClick={() => handleDeleteInvoice(vi)}
                className="h-7 w-7 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                title="Hapus Faktur"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
            {(isDraft || isRevised) && (
              <Button
                size="sm"
                variant="outline"
                disabled={actingId === vi.id}
                onClick={() => handleSubmitInvoice(vi)}
                className="h-7 gap-1 text-[11px] font-semibold text-brand-primary border-brand-primary/30 hover:bg-brand-tint"
              >
                <Send className="h-3 w-3" /> Kirim
              </Button>
            )}
            {isPayable ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => openPayDialog(vi)}
                className="h-7 gap-1 text-[11px] font-bold"
              >
                <Wallet className="h-3 w-3" /> Bayar
              </Button>
            ) : s === "paid" || (["approved", "unpaid", "partial", "overdue"].includes(s) && vi.outstanding <= 0) ? (
              <span className="text-[11px] text-emerald-600 font-semibold">Lunas</span>
            ) : null}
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
        );
      },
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
          onClick={() => {
            resetInvoiceForm();
            setIsNewOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" /> Buat Draft Faktur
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

      <GlobalModal
        open={isNewOpen}
        onOpenChange={(open) => {
          setIsNewOpen(open);
          if (!open) resetInvoiceForm();
        }}
        size="lg"
        title={
          editingInv
            ? `${editingInv.status === "rejected" ? "Revisi" : "Edit"} Faktur (${editingInv.invoiceNumber})`
            : "Catat Draft Faktur Vendor"
        }
      >
          <form onSubmit={handleRecordInvoice} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Pesanan Pembelian (opsional)</label>
              <SearchSelect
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
              </SearchSelect>
              {purchaseOrderId && (
                <p className="text-[11px] text-muted-foreground">
                  Vendor dan jumlah tagihan otomatis terisi dari PO ini — sesuaikan bila perlu.
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Vendor</label>
                <SearchableSupplierSelect
                  suppliers={suppliers.filter((s) => s.status?.toLowerCase() !== "inactive" || s.id === supplierId)}
                  value={supplierId}
                  placeholder="Pilih / cari supplier..."
                  onChange={(sup) => handleSelectSupplier(sup?.id || "")}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Term of Payment (TOP)</label>
                <SearchSelect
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
                </SearchSelect>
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">No. Invoice Supplier (opsional)</label>
                <Input value={supplierInvoiceNumber} onChange={(e) => setSupplierInvoiceNumber(e.target.value)} placeholder="Untuk cross-check..." />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">No. SO Supplier (opsional)</label>
                <Input value={supplierSoNumber} onChange={(e) => setSupplierSoNumber(e.target.value)} placeholder="Jika ada..." />
              </div>
            </div>
            <InvoiceAdjustmentsFields subtotal={totalAmount} value={adjust} onChange={setAdjust} additionalLabel="Ongkir / biaya masuk" vatKind="input" />
            <div className="rounded-lg border border-border bg-slate-50 p-3 space-y-2 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-foreground mb-1">Potongan PPh (opsional)</label>
                  <select
                    value={pphType}
                    onChange={(e) => {
                      const t = e.target.value;
                      setPphType(t);
                      setPphRate(t === "pph21_commission" ? 5 : t === "pph22" ? 1.5 : t === "pph23" ? 2 : 0);
                    }}
                    className="flex h-8 w-full rounded-md border border-input bg-white px-2 text-xs"
                  >
                    <option value="">Tanpa PPh</option>
                    <option value="pph21_commission">PPh 21 Komisi ((Total ÷ 2) × 5%)</option>
                    <option value="pph22">PPh 22 (default 1.5%)</option>
                    <option value="pph23">PPh 23 (default 2%)</option>
                  </select>
                </div>
                {pphType && (
                  <div>
                    <label className="block text-[11px] font-semibold text-foreground mb-1">Tarif (%)</label>
                    <Input type="number" min={0} step="0.01" value={pphRate || ""} onChange={(e) => setPphRate(Number(e.target.value) || 0)} className="h-8 text-xs" />
                  </div>
                )}
              </div>
              {pphType && (() => {
                const prev = previewInvoiceAmounts(totalAmount, adjust);
                const base = pphType === "pph21_commission" ? prev.total / 2 : (prev.taxBase || prev.total);
                const pphAmt = Math.round(((base * pphRate) / 100) * 100) / 100;
                const net = Math.max(0, prev.total - pphAmt);
                return (
                  <div className="flex flex-wrap justify-between gap-2 pt-1 border-t border-border text-[11px]">
                    <span>DPP PPh: <MoneyDisplay amount={base} /> · Potongan PPh: <strong className="text-amber-700"><MoneyDisplay amount={pphAmt} /></strong></span>
                    <span>Hutang Bersih: <strong className="text-foreground"><MoneyDisplay amount={net} /></strong></span>
                  </div>
                );
              })()}
            </div>
            {formError && <p className="text-xs text-rose-600 font-semibold">{formError}</p>}
            <GlobalModalFooter>
              <Button type="submit" variant="gradient" className="text-xs font-semibold">
                {editingInv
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
        title={selectedInv ? `Detail Faktur ${selectedInv.invoiceNumber}` : "Detail Faktur"}
      >
        {selectedInv && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl border border-border bg-slate-50/70 p-3">
              <div>
                <div className="text-muted-foreground">Vendor</div>
                <div className="font-semibold text-foreground">{selectedInv.supplierName}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Total Tagihan</div>
                <div className="font-bold text-foreground">
                  <MoneyDisplay amount={selectedInv.totalAmount} currency={selectedInv.currency || "IDR"} />
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Status</div>
                <div className="mt-0.5"><StatusBadge status={selectedInv.status} /></div>
              </div>
            </div>
            <ApprovalTimeline
              documentType="purchase_invoice"
              documentId={selectedInv.id}
              creatorName={selectedInv.createdByEmail}
              creatorEmail={selectedInv.createdByEmail}
              createdAt={selectedInv.invoiceDate}
              currentStatus={selectedInv.status}
              rejectionReason={selectedInv.rejectionReason}
              onRequestLoaded={setActiveApproval}
            />
            <ProcurementDocumentSet entityType="purchase_invoice" entityId={selectedInv.id} compact />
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
              {["draft", "rejected"].includes((selectedInv.status || "").toLowerCase()) && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={actingId === selectedInv.id}
                  className="gap-1 border-rose-200 text-rose-700 hover:bg-rose-50"
                  onClick={() => handleDeleteInvoice(selectedInv)}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Hapus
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
        title="Catat Pembayaran Pembelian"
      >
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
                    step="any"
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    max={payTarget.outstanding}
                    min={0.01}
                    required
                    className="tabular-nums"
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
        </GlobalModal>
    </div>
  );
}
