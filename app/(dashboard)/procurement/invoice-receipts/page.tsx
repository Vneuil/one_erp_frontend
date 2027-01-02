"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Receipt, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchSelect } from "@/components/ui/search-select";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { procurementApi, InvoiceReceiptItem, PurchaseOrderItem } from "@/lib/api/procurement";
import { suppliersApi, SupplierItem } from "@/lib/api/suppliers";
import { SearchableSupplierSelect } from "@/components/procurement/searchable-supplier-select";

export default function InvoiceReceiptsPage() {
  const router = useRouter();
  const [receipts, setReceipts] = React.useState<InvoiceReceiptItem[]>([]);
  const [suppliers, setSuppliers] = React.useState<SupplierItem[]>([]);
  const [pos, setPos] = React.useState<PurchaseOrderItem[]>([]);
  const [selectedPoId, setSelectedPoId] = React.useState("");
  const [suppliersLoading, setSuppliersLoading] = React.useState(true);
  const [isNewOpen, setIsNewOpen] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [supplierId, setSupplierId] = React.useState("");
  const [supplierName, setSupplierName] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [lines, setLines] = React.useState<{ invoiceNo: string; amount: number; remarks: string }[]>([
    { invoiceNo: "", amount: 0, remarks: "" },
  ]);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const loadReceipts = React.useCallback(() => {
    procurementApi
      .listInvoiceReceipts()
      .then((res) => setReceipts(res.data || []))
      .catch((err) => {
        console.error("Failed to load invoice receipts", err);
        setLoadError("Gagal memuat tanda terima nota dari server.");
      });
  }, []);

  React.useEffect(() => {
    loadReceipts();
    setSuppliersLoading(true);
    suppliersApi
      .list({ perPage: 500 })
      .then((res) => {
        const active = (res.data || [])
          .filter((s) => s.status?.toLowerCase() !== "inactive")
          .sort((a, b) => a.name.localeCompare(b.name));
        setSuppliers(active);
      })
      .catch((err) => console.warn("Failed to load suppliers", err))
      .finally(() => setSuppliersLoading(false));
    procurementApi
      .listPurchaseOrders({ perPage: 200 })
      .then((res) =>
        setPos(
          (res.data || []).filter((po) =>
            ["approved", "partially_received", "completed"].includes((po.status || "").toLowerCase())
          )
        )
      )
      .catch(() => undefined);
  }, [loadReceipts]);

  const applyPO = (poId: string) => {
    setSelectedPoId(poId);
    if (!poId) return;
    const po = pos.find((p) => p.id === poId);
    if (!po) return;
    setSupplierId(po.supplierId);
    setSupplierName(po.supplierName);
    setLines([
      {
        invoiceNo: po.supplierRefNo || po.supplierInvoiceNumber || "",
        amount: po.totalAmount || 0,
        remarks: `Ref ${po.orderNo}`,
      },
    ]);
    if (formError) setFormError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!supplierId || !supplierName) {
      setFormError("Pilih supplier dari daftar vendor terlebih dahulu.");
      return;
    }
    if (lines.length === 0) return;

    setIsSubmitting(true);
    setFormError(null);
    try {
      const res = await procurementApi.createInvoiceReceipt({
        date: new Date().toISOString().split("T")[0],
        supplierId,
        supplierName,
        notes,
        lines,
      });
      if (!res.success || !res.data) {
        throw new Error(res.message || "Gagal membuat tanda terima nota.");
      }
      setIsNewOpen(false);
      setSelectedPoId("");
      setSupplierId("");
      setSupplierName("");
      setNotes("");
      setLines([{ invoiceNo: "", amount: 0, remarks: "" }]);
      setNotice("Tanda terima nota berhasil dibuat.");
      loadReceipts();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal membuat tanda terima nota.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns: Column<InvoiceReceiptItem>[] = [
    {
      key: "receiptNo",
      header: "TTN Number",
      sortable: true,
      render: (r) => <span className="font-mono text-xs font-bold text-brand-primary">{r.receiptNo}</span>,
    },
    {
      key: "date",
      header: "Date",
      sortable: true,
      render: (r) => <span className="text-xs text-muted-foreground">{r.date}</span>,
    },
    {
      key: "supplierName",
      header: "Supplier",
      sortable: true,
      render: (r) => <span className="text-xs font-semibold text-foreground">{r.supplierName}</span>,
    },
    {
      key: "notes",
      header: "Notes",
      render: (r) => <span className="text-xs text-muted-foreground">{r.notes || "-"}</span>,
    },
    {
      key: "id",
      header: "Total Invoices",
      render: (r) => (
        <div className="flex flex-col">
          <span className="text-xs font-semibold">{r.lines?.length || 0} Invoices</span>
          <MoneyDisplay amount={r.lines?.reduce((sum, l) => sum + l.amount, 0) || 0} className="text-xs font-bold text-emerald-600" />
        </div>
      )
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "actions",
      header: "Aksi",
      render: (r) => (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 gap-1 text-[11px] font-semibold text-brand-primary border-brand-primary/30 hover:bg-brand-tint"
          onClick={() => router.push(`/procurement/purchase-invoices?fromTtnId=${encodeURIComponent(r.id)}`)}
        >
          Buat Faktur Pembelian <ArrowRight className="h-3 w-3" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tanda Terima Nota (Invoice Receipts)"
        description="Pencatatan penerimaan dokumen tagihan fisik (invoice/nota) dari supplier sebelum diproses menjadi Purchase Invoice."
      >
        <Button
          variant="gradient"
          size="sm"
          className="h-9 gap-1.5 text-xs font-semibold"
          onClick={() => {
            setFormError(null);
            setSelectedPoId("");
            setIsNewOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" /> Buat Tanda Terima
        </Button>
      </PageHeader>

      {notice && (
        <div role="status" className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          {notice}
        </div>
      )}

      {loadError && (
        <div role="alert" className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      <DataTable
        columns={columns}
        data={receipts}
        searchKey="receiptNo"
        searchPlaceholder="Cari nomor TTN atau supplier..."
      />

      <GlobalModal
        open={isNewOpen}
        onOpenChange={(open) => {
          if (!isSubmitting) setIsNewOpen(open);
        }}
        dismissible={!isSubmitting}
        size="3xl"
        contentClassName="sm:overflow-visible"
        title={
          <span className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-brand-primary" />
            <span>Buat Tanda Terima Nota (TTN)</span>
          </span>
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
            {formError && (
              <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                {formError}
              </div>
            )}

            {pos.length > 0 && (
              <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-2.5 space-y-1">
                <label className="text-xs font-semibold text-sky-900 block">
                  Tarik dari Pesanan Pembelian (PO) (Opsional)
                </label>
                <SearchSelect
                  value={selectedPoId}
                  onChange={(e) => applyPO(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-sky-300 bg-white px-3 text-xs text-foreground shadow-xs"
                >
                  <option value="">— Isi manual atau pilih PO —</option>
                  {pos.map((po) => (
                    <option key={po.id} value={po.id}>
                      {po.orderNo} — {po.supplierName} (Rp {Number(po.totalAmount || 0).toLocaleString("id-ID")})
                    </option>
                  ))}
                </SearchSelect>
                <p className="text-[11px] text-sky-800">
                  Otomatis mengisi Supplier, No. Referensi/Invoice, Nominal, dan Keterangan PO.
                </p>
              </div>
            )}
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Supplier Name *</label>
                <SearchableSupplierSelect
                  suppliers={suppliers}
                  loading={suppliersLoading}
                  value={supplierId}
                  onChange={(sup) => {
                    setSupplierId(sup?.id || "");
                    setSupplierName(sup?.name || "");
                    if (sup && formError) setFormError(null);
                  }}
                  placeholder="Pilih / cari PT supplier..."
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Notes</label>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan tambahan..." className="text-xs" />
              </div>
            </div>

            <div className="border rounded-md p-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-foreground">Daftar Tagihan (Invoices)</label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs shrink-0"
                  onClick={() => setLines((prev) => [...prev, { invoiceNo: "", amount: 0, remarks: "" }])}
                >
                  <Plus className="h-3 w-3 mr-1" /> Tambah Baris
                </Button>
              </div>

              <div className="hidden sm:grid sm:grid-cols-[minmax(0,1.15fr)_minmax(190px,1.25fr)_minmax(0,1.25fr)_2rem] gap-2 text-[11px] font-medium text-muted-foreground px-0.5">
                <span>No. Invoice *</span>
                <span>Nominal (Rp) *</span>
                <span>Keterangan (opsional)</span>
                <span aria-hidden="true" />
              </div>

              <div className="space-y-2.5 sm:space-y-2">
                {lines.map((line, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.15fr)_minmax(190px,1.25fr)_minmax(0,1.25fr)_2rem] gap-2 items-center rounded-md border border-border/70 p-2.5 sm:border-0 sm:p-0"
                  >
                    <div className="space-y-1 sm:space-y-0">
                      <label className="block sm:hidden text-[11px] font-medium text-muted-foreground">
                        No. Invoice *
                      </label>
                      <Input
                        placeholder="No. Invoice"
                        value={line.invoiceNo}
                        onChange={(e) => {
                          const value = e.target.value;
                          setLines((prev) =>
                            prev.map((item, idx) => (idx === i ? { ...item, invoiceNo: value } : item))
                          );
                        }}
                        required
                        className="w-full text-xs"
                      />
                    </div>
                    <div className="space-y-1 sm:space-y-0">
                      <label className="block sm:hidden text-[11px] font-medium text-muted-foreground">
                        Nominal (Rp) *
                      </label>
                      <Input
                        type="number"
                        min={0}
                        step="any"
                        placeholder="Nominal (Rp)"
                        value={line.amount || ""}
                        onChange={(e) => {
                          const value = Number(e.target.value);
                          setLines((prev) =>
                            prev.map((item, idx) => (idx === i ? { ...item, amount: value } : item))
                          );
                        }}
                        required
                        className="w-full text-xs tabular-nums"
                      />
                    </div>
                    <div className="space-y-1 sm:space-y-0">
                      <label className="block sm:hidden text-[11px] font-medium text-muted-foreground">
                        Keterangan (opsional)
                      </label>
                      <Input
                        placeholder="Keterangan (opsional)"
                        value={line.remarks}
                        onChange={(e) => {
                          const value = e.target.value;
                          setLines((prev) =>
                            prev.map((item, idx) => (idx === i ? { ...item, remarks: value } : item))
                          );
                        }}
                        className="w-full text-xs"
                      />
                    </div>
                    <div className="flex justify-end sm:justify-center">
                      {lines.length > 1 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          className="text-rose-500 h-8 w-8 px-0 text-xs"
                          aria-label={`Hapus baris ${i + 1}`}
                          onClick={() => {
                            setLines((prev) => prev.filter((_, idx) => idx !== i));
                          }}
                        >
                          X
                        </Button>
                      ) : (
                        <span className="hidden sm:block w-8" aria-hidden="true" />
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border/70 text-xs">
                <span className="font-medium text-muted-foreground">Total Nominal</span>
                <MoneyDisplay
                  amount={lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0)}
                  className="text-sm font-bold text-emerald-700"
                />
              </div>
            </div>

            <GlobalModalFooter>
              <Button type="button" variant="outline" onClick={() => setIsNewOpen(false)} disabled={isSubmitting}>Batal</Button>
              <Button type="submit" variant="gradient" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Simpan Tanda Terima"}
              </Button>
            </GlobalModalFooter>
          </form>
      </GlobalModal>
    </div>
  );
}
