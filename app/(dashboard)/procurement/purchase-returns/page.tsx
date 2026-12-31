"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Plus, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { procurementApi, PurchaseReturnItem, GoodsReceiptItem, GoodsReceiptLineItem } from "@/lib/api/procurement";

const PPH_OPTIONS = [
  { value: "", label: "Tanpa PPh", defaultRate: 0 },
  { value: "pph21_commission", label: "PPh 21 Komisi ((Total ÷ 2) × 5%)", defaultRate: 5 },
  { value: "pph22", label: "PPh 22 (default 1.5%)", defaultRate: 1.5 },
  { value: "pph23", label: "PPh 23 (default 2%)", defaultRate: 2 },
];

const NON_RETURNABLE_GR_STATUSES = new Set(["draft", "cancelled", "rejected"]);

export default function PurchaseReturnsPage() {
  const [returns, setReturns] = React.useState<PurchaseReturnItem[]>([]);
  const [receipts, setReceipts] = React.useState<GoodsReceiptItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [isNewOpen, setIsNewOpen] = React.useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = React.useState("");
  const [selectedProductId, setSelectedProductId] = React.useState("");
  const [quantity, setQuantity] = React.useState(1);
  const [unitPrice, setUnitPrice] = React.useState(0);
  const [reason, setReason] = React.useState("");
  const [applyPph, setApplyPph] = React.useState(false);
  const [pphType, setPphType] = React.useState("pph23");
  const [pphRate, setPphRate] = React.useState(2);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const loadData = React.useCallback(() => {
    setIsLoading(true);
    Promise.all([
      procurementApi.listPurchaseReturns({ perPage: 200 }),
      procurementApi.listGoodsReceipts({ perPage: 200 }),
    ])
      .then(([retRes, grRes]) => {
        setReturns(retRes.data || []);
        setReceipts(grRes.data || []);
      })
      .catch((err) => {
        console.error("Failed to load purchase returns", err);
        setLoadError("Gagal memuat data retur pembelian dari server.");
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  // Compute total returned quantity per (goodsReceiptId, productId) from loaded returns.
  const returnedMap = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const ret of returns) {
      const st = (ret.status || "").toLowerCase();
      if (st === "cancelled" || st === "rejected" || st === "voided") continue;
      for (const line of ret.lines || []) {
        const key = `${ret.goodsReceiptId}:${line.productId}`;
        map.set(key, (map.get(key) || 0) + (line.quantity || 0));
      }
    }
    return map;
  }, [returns]);

  const getLineReturnable = React.useCallback(
    (grId: string, line: GoodsReceiptLineItem) => {
      const received = line.quantityReceived || 0;
      const returned = returnedMap.get(`${grId}:${line.productId}`) || 0;
      const returnable = Math.max(0, Math.round((received - returned) * 1000) / 1000);
      return { received, returned, returnable };
    },
    [returnedMap]
  );

  const returnableReceipts = React.useMemo(
    () =>
      receipts.filter((gr) => {
        const st = (gr.status || "").toLowerCase();
        if (NON_RETURNABLE_GR_STATUSES.has(st)) return false;
        return (gr.lines || []).some((line) => getLineReturnable(gr.id, line).returnable > 0);
      }),
    [receipts, getLineReturnable]
  );

  const selectedReceipt = returnableReceipts.find((r) => r.id === selectedReceiptId);
  const returnableLines = React.useMemo(() => {
    if (!selectedReceipt) return [];
    return (selectedReceipt.lines || [])
      .map((line) => ({
        line,
        ...getLineReturnable(selectedReceipt.id, line),
      }))
      .filter((entry) => entry.returnable > 0);
  }, [selectedReceipt, getLineReturnable]);

  const selectedLineEntry =
    returnableLines.find((entry) => entry.line.productId === selectedProductId) || returnableLines[0];
  const maxReturnable = selectedLineEntry?.returnable ?? 0;

  const handleReceiptChange = (nextReceiptId: string) => {
    setSelectedReceiptId(nextReceiptId);
    setFormError(null);
    const gr = returnableReceipts.find((r) => r.id === nextReceiptId);
    if (!gr) {
      setSelectedProductId("");
      setQuantity(1);
      setUnitPrice(0);
      return;
    }
    const eligibleLines = (gr.lines || []).filter(
      (line) => getLineReturnable(gr.id, line).returnable > 0
    );
    setSelectedProductId(eligibleLines[0]?.productId || "");
    setQuantity(1);
    setUnitPrice(0);
  };

  const handleProductChange = (nextProductId: string) => {
    setSelectedProductId(nextProductId);
    setFormError(null);
    setQuantity(1);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedReceipt || !selectedLineEntry) {
      setFormError("Pilih penerimaan barang dan produk yang masih dapat diretur.");
      return;
    }
    if (quantity < 1) {
      setFormError("Qty retur minimal 1.");
      return;
    }
    if (quantity > maxReturnable) {
      setFormError(
        `Qty retur (${quantity}) melebihi sisa yang dapat diretur (${maxReturnable}).`
      );
      return;
    }
    if (unitPrice < 0) {
      setFormError("Harga satuan tidak boleh negatif.");
      return;
    }
    if (!reason.trim()) {
      setFormError("Alasan retur wajib diisi.");
      return;
    }
    setIsSubmitting(true);
    try {
      await procurementApi.createPurchaseReturn({
        goodsReceiptId: selectedReceipt.id,
        reason: reason.trim(),
        applyPph,
        pphType: applyPph ? pphType : undefined,
        pphRate: applyPph ? pphRate : undefined,
        lines: [{ productId: selectedLineEntry.line.productId, quantity, unitPrice }],
      });
      loadData();
      setIsNewOpen(false);
      setSelectedReceiptId("");
      setSelectedProductId("");
      setQuantity(1);
      setUnitPrice(0);
      setReason("");
      setApplyPph(false);
      setPphType("pph23");
      setPphRate(2);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal mencatat retur pembelian.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns: Column<PurchaseReturnItem>[] = [
    {
      key: "returnNo",
      header: "No. Retur",
      render: (r) => <span className="font-mono text-xs font-bold text-brand-primary">{r.returnNo}</span>,
    },
    {
      key: "supplierName",
      header: "Vendor",
      render: (r) => <span className="text-xs font-semibold text-foreground">{r.supplierName}</span>,
    },
    {
      key: "returnDate",
      header: "Tanggal Retur",
      render: (r) => <span className="text-xs text-muted-foreground">{r.returnDate}</span>,
    },
    {
      key: "reason",
      header: "Alasan",
      render: (r) => <span className="text-xs text-foreground">{r.reason || "-"}</span>,
    },
    {
      key: "totalAmount",
      header: "Nilai Retur",
      align: "right",
      render: (r) => <MoneyDisplay amount={r.totalAmount} className="text-xs font-bold text-rose-600" />,
    },
    {
      key: "pphAmount",
      header: "PPh",
      align: "right",
      render: (r) =>
        r.pphAmount ? (
          <div className="text-right">
            <MoneyDisplay amount={r.pphAmount} className="text-xs font-medium text-amber-700" />
            <div className="text-[10px] text-muted-foreground">{r.pphType === "pph21_commission" ? "PPh 21" : r.pphType === "pph22" ? "PPh 22" : "PPh 23"}</div>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">-</span>
        ),
    },
    {
      key: "creditedAmount",
      header: "Didebitkan ke Tagihan",
      align: "right",
      render: (r) => (r.creditedAmount ? <span className="text-xs"><MoneyDisplay amount={r.creditedAmount} />{r.vatAmount ? <span className="text-[10px] text-muted-foreground"> (PPN <MoneyDisplay amount={r.vatAmount} />)</span> : null}</span> : <span className="text-xs text-muted-foreground">-</span>),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Retur Pembelian (Purchase Return)"
        description="Kembalikan barang yang sudah diterima (Penerimaan Barang) ke vendor - misalnya rusak atau salah kirim."
      >
        <Button
          variant="gradient"
          size="sm"
          className="h-9 gap-1.5 text-xs font-semibold"
          onClick={() => setIsNewOpen(true)}
        >
          <Plus className="h-3.5 w-3.5" /> Buat Retur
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
          data={returns}
          searchKey="returnNo"
          searchPlaceholder="Cari nomor retur..."
        />
      )}

      <GlobalModal
        open={isNewOpen}
        onOpenChange={setIsNewOpen}
        size="lg"
        title={<span className="flex items-center gap-1.5"><Undo2 className="h-4 w-4 text-brand-primary" /> Buat Retur Pembelian</span>}
      >
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Penerimaan Barang</label>
              <SearchSelect
                value={selectedReceiptId}
                onChange={(e) => handleReceiptChange(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm disabled:opacity-60"
                disabled={returnableReceipts.length === 0}
                required
              >
                {returnableReceipts.length === 0 ? (
                  <option value="">Tidak ada penerimaan barang yang dapat diretur</option>
                ) : (
                  <>
                    <option value="">Pilih Penerimaan Barang...</option>
                    {returnableReceipts.map((gr) => (
                      <option key={gr.id} value={gr.id}>
                        {gr.receiptNo} · {gr.receivedDate}
                      </option>
                    ))}
                  </>
                )}
              </SearchSelect>
            </div>
            {selectedReceipt && returnableLines.length > 1 && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Produk yang Diretur</label>
                <SearchSelect
                  value={selectedLineEntry?.line.productId || ""}
                  onChange={(e) => handleProductChange(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm"
                  required
                >
                  {returnableLines.map((entry) => (
                    <option key={entry.line.productId} value={entry.line.productId}>
                      {entry.line.productName || entry.line.productCode || entry.line.productId} (Sisa: {entry.returnable})
                    </option>
                  ))}
                </SearchSelect>
              </div>
            )}
            {selectedLineEntry && (
              <div className="rounded-lg bg-slate-50 border border-border px-3 py-2 text-xs grid grid-cols-2 gap-y-1 gap-x-3">
                <div className="col-span-2 flex justify-between gap-2">
                  <span className="text-muted-foreground">Produk</span>
                  <span className="font-semibold text-foreground text-right">
                    {selectedLineEntry.line.productName || selectedLineEntry.line.productCode || selectedLineEntry.line.productId}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Diterima</span>
                  <span className="font-medium text-foreground">{selectedLineEntry.received}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Sudah Diretur</span>
                  <span className="font-medium text-foreground">{selectedLineEntry.returned}</span>
                </div>
                <div className="col-span-2 flex justify-between border-t border-border/70 pt-1">
                  <span className="text-muted-foreground">Sisa Dapat Diretur</span>
                  <span className="font-bold text-emerald-700">{selectedLineEntry.returnable}</span>
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Qty Diretur</label>
                <Input
                  type="number"
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(Number(e.target.value));
                    setFormError(null);
                  }}
                  required
                  min={1}
                  max={selectedLineEntry ? maxReturnable : undefined}
                />
                {selectedLineEntry && quantity > maxReturnable && (
                  <p className="text-[11px] text-rose-600 font-medium">
                    Maksimal qty retur: {maxReturnable}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Harga Satuan</label>
                <Input
                  type="number"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(Number(e.target.value))}
                  min={0}
                  placeholder="Kosong = harga pesanan"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Alasan Retur *</label>
              <Input
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setFormError(null);
                }}
                placeholder="Barang rusak, salah kirim, dll."
                required
              />
            </div>
            <div className="rounded-lg border border-border bg-slate-50 p-3 space-y-2 text-xs">
              <label className="flex items-center gap-2 font-semibold text-foreground cursor-pointer">
                <input type="checkbox" checked={applyPph} onChange={(e) => setApplyPph(e.target.checked)} />
                Sertakan Potongan / Pembalikan PPh pada Retur
              </label>
              {applyPph && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-muted-foreground mb-1">Jenis PPh</label>
                    <SearchSelect
                      value={pphType}
                      onChange={(e) => {
                        const next = e.target.value;
                        setPphType(next);
                        const opt = PPH_OPTIONS.find((o) => o.value === next);
                        if (opt) setPphRate(opt.defaultRate);
                      }}
                      className="flex h-8 w-full rounded-md border border-input bg-white px-2 text-xs"
                    >
                      {PPH_OPTIONS.filter((o) => o.value).map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </SearchSelect>
                  </div>
                  <div>
                    <label className="block text-[11px] text-muted-foreground mb-1">Tarif (%)</label>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={pphRate || ""}
                      onChange={(e) => setPphRate(Number(e.target.value) || 0)}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>
            {formError && <p className="text-xs text-rose-600 font-semibold">{formError}</p>}
            <GlobalModalFooter>
              <Button
                type="submit"
                variant="gradient"
                disabled={isSubmitting || returnableReceipts.length === 0 || (!!selectedLineEntry && (quantity < 1 || quantity > maxReturnable))}
                className="text-xs font-semibold"
              >
                {isSubmitting ? "Menyimpan..." : "Buat Retur"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
