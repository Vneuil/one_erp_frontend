"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Plus, Wallet2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { CashBankAccountSelect } from "@/components/finance/cash-bank-account-select";
import { procurementApi, PurchaseDownPaymentItem, PurchaseOrderItem } from "@/lib/api/procurement";

const DP_ELIGIBLE_PO_STATUSES = new Set(["approved", "partially_received", "completed"]);

export default function DownPaymentsPage() {
  const [downPayments, setDownPayments] = React.useState<PurchaseDownPaymentItem[]>([]);
  const [purchaseOrders, setPurchaseOrders] = React.useState<PurchaseOrderItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [isNewOpen, setIsNewOpen] = React.useState(false);
  const [selectedPoId, setSelectedPoId] = React.useState("");
  const [amount, setAmount] = React.useState(0);
  const [paymentMethod, setPaymentMethod] = React.useState("Transfer Bank");
  const [cashBankAccountId, setCashBankAccountId] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const loadData = React.useCallback(() => {
    setIsLoading(true);
    Promise.all([
      procurementApi.listDownPayments({ perPage: 200 }),
      procurementApi.listPurchaseOrders({ perPage: 200 }),
    ])
      .then(([dpRes, poRes]) => {
        setDownPayments(dpRes.data || []);
        setPurchaseOrders(poRes.data || []);
      })
      .catch((err) => {
        console.error("Failed to load down payments", err);
        setLoadError("Gagal memuat data uang muka dari server.");
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const dpTotalByPo = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const dp of downPayments) {
      if ((dp.status || "").toLowerCase() === "voided") continue;
      map.set(dp.purchaseOrderId, (map.get(dp.purchaseOrderId) || 0) + (dp.amount || 0));
    }
    return map;
  }, [downPayments]);

  const eligiblePurchaseOrders = React.useMemo(
    () =>
      purchaseOrders.filter((po) => {
        if (!DP_ELIGIBLE_PO_STATUSES.has((po.status || "").toLowerCase())) return false;
        const used = dpTotalByPo.get(po.id) || 0;
        const remaining = Math.max(0, Math.round((po.totalAmount - used) * 100) / 100);
        return remaining > 0;
      }),
    [purchaseOrders, dpTotalByPo]
  );

  const selectedPo = eligiblePurchaseOrders.find((po) => po.id === selectedPoId);
  const existingDpAmount = selectedPo ? dpTotalByPo.get(selectedPo.id) || 0 : 0;
  const remainingPoCapacity = selectedPo
    ? Math.max(0, Math.round((selectedPo.totalAmount - existingDpAmount) * 100) / 100)
    : 0;
  const exceedsPoCapacity = !!selectedPo && amount > remainingPoCapacity + 0.005;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedPo) {
      setFormError("Pilih Pesanan Pembelian yang sudah disetujui dan masih memiliki sisa nilai.");
      return;
    }
    if (amount <= 0) {
      setFormError("Jumlah uang muka harus lebih dari 0.");
      return;
    }
    if (amount > remainingPoCapacity + 0.005) {
      setFormError(
        `Jumlah uang muka melebihi sisa nilai PO (maksimal ${remainingPoCapacity.toLocaleString("id-ID")} dari total PO ${selectedPo.totalAmount.toLocaleString("id-ID")}).`
      );
      return;
    }
    setIsSubmitting(true);
    try {
      await procurementApi.createDownPayment({
        purchaseOrderId: selectedPo.id,
        supplierId: selectedPo.supplierId,
        supplierName: selectedPo.supplierName,
        amount,
        paymentMethod,
        cashBankAccountId: paymentMethod === "Transfer Bank" && cashBankAccountId ? cashBankAccountId : undefined,
        notes,
      });
      loadData();
      setIsNewOpen(false);
      setSelectedPoId("");
      setAmount(0);
      setCashBankAccountId("");
      setNotes("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal mencatat uang muka.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns: Column<PurchaseDownPaymentItem>[] = [
    {
      key: "dpNumber",
      header: "No. Uang Muka",
      render: (dp) => <span className="font-mono text-xs font-bold text-brand-primary">{dp.dpNumber}</span>,
    },
    {
      key: "purchaseOrderNumber",
      header: "PO Reference",
      render: (dp) => <span className="font-mono text-xs text-brand-indigo">{dp.purchaseOrderNumber || "-"}</span>,
    },
    {
      key: "supplierName",
      header: "Vendor",
      render: (dp) => <span className="text-xs font-semibold text-foreground">{dp.supplierName}</span>,
    },
    {
      key: "paymentDate",
      header: "Tanggal Bayar",
      render: (dp) => <span className="text-xs text-muted-foreground">{dp.paymentDate}</span>,
    },
    {
      key: "amount",
      header: "Jumlah DP",
      align: "right",
      render: (dp) => <MoneyDisplay amount={dp.amount} className="text-xs font-bold" />,
    },
    {
      key: "remainingAmount",
      header: "Sisa Belum Terpakai",
      align: "right",
      render: (dp) => (
        <MoneyDisplay
          amount={dp.remainingAmount}
          className={`text-xs font-bold ${dp.remainingAmount > 0 ? "text-amber-600" : "text-emerald-600"}`}
        />
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (dp) => <StatusBadge status={dp.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Uang Muka Pembelian (Down Payment)"
        description="Catat pembayaran awal ke vendor terhadap Pesanan Pembelian sebelum invoice final terbit."
      >
        <Button
          variant="gradient"
          size="sm"
          className="h-9 gap-1.5 text-xs font-semibold"
          onClick={() => setIsNewOpen(true)}
        >
          <Plus className="h-3.5 w-3.5" /> Catat Uang Muka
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
          data={downPayments}
          searchKey="dpNumber"
          searchPlaceholder="Cari nomor uang muka..."
        />
      )}

      <GlobalModal
        open={isNewOpen}
        onOpenChange={setIsNewOpen}
        size="lg"
        title={<span className="flex items-center gap-1.5"><Wallet2 className="h-4 w-4 text-brand-primary" /> Catat Uang Muka Pembelian</span>}
      >
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Pesanan Pembelian</label>
              <SearchSelect
                value={selectedPoId}
                onChange={(e) => {
                  setSelectedPoId(e.target.value);
                  setFormError(null);
                }}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm disabled:opacity-60"
                disabled={eligiblePurchaseOrders.length === 0}
                required
              >
                {eligiblePurchaseOrders.length === 0 ? (
                  <option value="">Tidak ada PO disetujui dengan sisa nilai DP</option>
                ) : (
                  <>
                    <option value="">Pilih Pesanan Pembelian...</option>
                    {eligiblePurchaseOrders.map((po) => (
                      <option key={po.id} value={po.id}>
                        {po.orderNo} · {po.supplierName}
                      </option>
                    ))}
                  </>
                )}
              </SearchSelect>
            </div>
            {selectedPo && (
              <div className="text-xs px-3 py-2 rounded-lg bg-slate-50 border border-border space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total PO</span>
                  <MoneyDisplay amount={selectedPo.totalAmount} currency={selectedPo.currency} className="font-semibold" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">DP Sudah Tercatat</span>
                  <MoneyDisplay amount={existingDpAmount} currency={selectedPo.currency} className="font-medium text-amber-700" />
                </div>
                <div className="flex justify-between border-t border-border/70 pt-1">
                  <span className="text-muted-foreground">Maksimal DP Dapat Dicatat</span>
                  <MoneyDisplay amount={remainingPoCapacity} currency={selectedPo.currency} className="font-bold text-emerald-700" />
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Jumlah Uang Muka</label>
                <Input
                  type="number"
                  value={amount}
                  onChange={(e) => {
                    setAmount(Number(e.target.value));
                    setFormError(null);
                  }}
                  required
                  min={1}
                  max={selectedPo ? remainingPoCapacity : undefined}
                />
                {exceedsPoCapacity && (
                  <p className="text-[11px] text-rose-600 font-medium">
                    Melebihi sisa maksimal DP ({remainingPoCapacity.toLocaleString("id-ID")}).
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Metode Pembayaran</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => {
                    setPaymentMethod(e.target.value);
                    if (e.target.value !== "Transfer Bank") setCashBankAccountId("");
                  }}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm"
                >
                  <option>Transfer Bank</option>
                  <option>Cash</option>
                  <option>Giro</option>
                </select>
              </div>
            </div>
            {paymentMethod === "Transfer Bank" && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Rekening Bank Pengirim</label>
                <CashBankAccountSelect
                  filterType="bank"
                  filterCurrency={selectedPo?.currency || ""}
                  value={cashBankAccountId}
                  onChange={(id) => setCashBankAccountId(id)}
                  placeholder="-- Pilih Rekening Bank --"
                />
              </div>
            )}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Catatan (opsional)</label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Referensi bukti transfer, dll." />
            </div>
            {formError && <p className="text-xs text-rose-600 font-semibold">{formError}</p>}
            <GlobalModalFooter>
              <Button
                type="submit"
                variant="gradient"
                disabled={isSubmitting || eligiblePurchaseOrders.length === 0 || exceedsPoCapacity}
                className="text-xs font-semibold"
              >
                {isSubmitting ? "Menyimpan..." : "Catat Uang Muka"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
