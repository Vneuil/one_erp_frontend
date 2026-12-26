"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  Truck,
  Trash2,
  Printer,
  Container,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { MoneyDisplay } from "@/components/shared/money-display";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { salesApi, DeliveryItem, SalesOrderItem, DeliveryLineInput } from "@/lib/api/sales";
import { qcApi, ContainerChecklistItem } from "@/lib/api/qc";
import { productsApi, ProductItem, isProductActive } from "@/lib/api/products";
import { shippingMethodsApi, ShippingMethodItem } from "@/lib/api/shipping-methods";
import { SuratJalanPrintDialog } from "@/components/sales/print/surat-jalan-print-dialog";

// A Sales Order's channel string identifies a marketplace-synced order the
// same way sales-orders/page.tsx does - those are shipped via that
// marketplace's own ready-to-ship/pickup flow (see the Sales Orders page),
// not this warehouse-delivery form.
function isMarketplaceChannel(channel?: string): boolean {
  const ch = (channel || "").toLowerCase();
  return ["tiktok", "shopee", "blibli", "lazada", "tokopedia"].some((p) => ch.includes(p));
}

export default function DeliveriesPage() {
  return (
    <React.Suspense fallback={null}>
      <DeliveriesContent />
    </React.Suspense>
  );
}

function DeliveriesContent() {
  const searchParams = useSearchParams();
  const ccoIdParam = searchParams.get("ccoId") || "";

  const [deliveries, setDeliveries] = React.useState<DeliveryItem[]>([]);
  const [salesOrders, setSalesOrders] = React.useState<SalesOrderItem[]>([]);
  const [passedCcos, setPassedCcos] = React.useState<ContainerChecklistItem[]>([]);
  const [ccoLoading, setCcoLoading] = React.useState(true);
  const [allProducts, setAllProducts] = React.useState<ProductItem[]>([]);
  const productMap = React.useMemo(() => new Map(allProducts.map((p) => [p.id, p])), [allProducts]);
  const products = React.useMemo(() => allProducts.filter(isProductActive), [allProducts]);
  const [shippingMethods, setShippingMethods] = React.useState<ShippingMethodItem[]>([]);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [printTarget, setPrintTarget] = React.useState<DeliveryItem | null>(null);

  const [containerChecklistId, setContainerChecklistId] = React.useState("");
  const [salesOrderId, setSalesOrderId] = React.useState("");
  const [customerName, setCustomerName] = React.useState("");
  const [carrier, setCarrier] = React.useState("");
  const [deliveryDate, setDeliveryDate] = React.useState("");
  const [lines, setLines] = React.useState<DeliveryLineInput[]>([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const [costTarget, setCostTarget] = React.useState<DeliveryItem | null>(null);
  const [costAmount, setCostAmount] = React.useState("");
  const [costEmkl, setCostEmkl] = React.useState("");
  const [costFreight, setCostFreight] = React.useState("");
  const [costTransport, setCostTransport] = React.useState("");
  const [costCurrency, setCostCurrency] = React.useState("IDR");
  const [costExchangeRate, setCostExchangeRate] = React.useState("1");
  const [costCarrier, setCostCarrier] = React.useState("");
  const [costTracking, setCostTracking] = React.useState("");
  const [costPaidNow, setCostPaidNow] = React.useState(false);
  const [costError, setCostError] = React.useState<string | null>(null);
  const [costBusy, setCostBusy] = React.useState(false);

  const handledParamRef = React.useRef<string>("");

  const selectedCco = passedCcos.find((c) => c.id === containerChecklistId);
  const selectedOrder = salesOrders.find((so) => so.id === salesOrderId);
  const isMarketplaceOrder = isMarketplaceChannel(selectedOrder?.channel);

  const applyCcoSelection = React.useCallback((ccoId: string, list: ContainerChecklistItem[]) => {
    setContainerChecklistId(ccoId);
    const cco = list.find((item) => item.id === ccoId);
    if (cco) {
      if (cco.transporterCompany) setCarrier(cco.transporterCompany);
      if (cco.checkDate) setDeliveryDate(cco.checkDate);
    }
  }, []);

  // How much of each product on the selected order has already shipped
  // across every prior Delivery, so the form can show/enforce what's left.
  const shippedQtyByProduct = React.useMemo(() => {
    const shipped: Record<string, number> = {};
    if (!salesOrderId) return shipped;
    for (const d of deliveries) {
      if (d.salesOrderId !== salesOrderId) continue;
      for (const l of d.lines || []) {
        shipped[l.productId] = (shipped[l.productId] || 0) + l.quantity;
      }
    }
    return shipped;
  }, [deliveries, salesOrderId]);

  const remainingLines = React.useMemo(() => {
    if (!selectedOrder) return [];
    const orderedByProduct: Record<string, number> = {};
    for (const l of selectedOrder.lines || []) {
      orderedByProduct[l.productId] = (orderedByProduct[l.productId] || 0) + l.quantity;
    }
    return Object.entries(orderedByProduct).map(([productId, ordered]) => ({
      productId,
      ordered,
      remaining: Math.max(0, ordered - (shippedQtyByProduct[productId] || 0)),
    }));
  }, [selectedOrder, shippedQtyByProduct]);

  const updateLine = (index: number, patch: Partial<DeliveryLineInput>) =>
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...patch } : line)));

  const fetchDeliveries = React.useCallback(() => {
    salesApi
      .listDeliveries({ perPage: 100 })
      .then((res) => setDeliveries(res.data || []))
      .catch((err) => console.warn("Backend sales API unavailable", err));
  }, []);

  React.useEffect(() => {
    fetchDeliveries();
    salesApi
      .listOrders({ perPage: 100 })
      .then((res) => setSalesOrders(res.data || []))
      .catch((err) => console.warn("Failed to load sales orders for delivery form", err));
    productsApi
      .list({ perPage: 500 })
      .then((res) => setAllProducts(res.data || []))
      .catch((err) => console.warn("Failed to load products for delivery form", err));
    shippingMethodsApi
      .list({ perPage: 100 })
      .then((res) => setShippingMethods(res.data || []))
      .catch((err) => console.warn("Failed to load shipping methods for delivery form", err));

    setCcoLoading(true);
    qcApi
      .listContainerChecklists({ decision: "lolos" })
      .then((res) => {
        const list = (res.data || []).filter((c) => c.overallDecision === "lolos");
        setPassedCcos(list);
      })
      .catch((err) => console.warn("Failed to load passed container checklists (CCO)", err))
      .finally(() => setCcoLoading(false));
  }, [fetchDeliveries]);

  // Pre-select CCO and open modal when navigated from /qc/container?ccoId=...
  React.useEffect(() => {
    if (!ccoIdParam || ccoLoading || handledParamRef.current === ccoIdParam) return;
    const match = passedCcos.find((c) => c.id === ccoIdParam);
    if (match) {
      handledParamRef.current = ccoIdParam;
      applyCcoSelection(match.id, passedCcos);
      setFormError(null);
      setIsCreateOpen(true);
    }
  }, [ccoIdParam, ccoLoading, passedCcos, applyCcoSelection]);

  const handleCreateDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName || !salesOrderId || isMarketplaceOrder) return;
    if (
      lines.length === 0 ||
      lines.some((l) => {
        const remaining = remainingLines.find((r) => r.productId === l.productId)?.remaining ?? 0;
        return !l.productId || !Number.isFinite(l.quantity) || l.quantity <= 0 || l.quantity > remaining;
      })
    ) {
      setFormError("Isi minimal satu item dengan kuantitas yang valid dan tidak melebihi sisa kuantitas sales order.");
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      await salesApi.createDelivery({
        salesOrderId,
        ...(containerChecklistId ? { containerChecklistId } : {}),
        customerName,
        carrier,
        deliveryDate,
        lines,
      });
      fetchDeliveries();
      setIsCreateOpen(false);
      setContainerChecklistId("");
      setSalesOrderId("");
      setCustomerName("");
      setCarrier("");
      setDeliveryDate("");
      setLines([]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal membuat Surat Jalan");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openCost = (d: DeliveryItem) => {
    setCostTarget(d);
    setCostAmount("");
    setCostEmkl(d.emklCost ? String(d.emklCost) : "");
    setCostFreight(d.freightCost ? String(d.freightCost) : "");
    setCostTransport(d.transportCost ? String(d.transportCost) : "");
    setCostCurrency(d.currency || "IDR");
    setCostExchangeRate(String(d.exchangeRate || 1));
    setCostCarrier(d.carrier || "");
    setCostTracking(d.trackingNumber || "");
    setCostPaidNow(false);
    setCostError(null);
  };

  const saveCost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!costTarget) return;
    setCostBusy(true);
    setCostError(null);
    const emkl = Number(costEmkl) > 0 ? Number(costEmkl) : 0;
    const freight = Number(costFreight) > 0 ? Number(costFreight) : 0;
    const transport = Number(costTransport) > 0 ? Number(costTransport) : 0;
    const itemized = emkl + freight + transport;
    const general = Number(costAmount) > 0 ? Number(costAmount) : 0;
    const curr = (costCurrency || "IDR").toUpperCase();
    const rate = curr === "IDR" ? 1 : Number(costExchangeRate) || 1;
    try {
      await salesApi.recordShippingCost(costTarget.id, {
        amount: general > 0 ? general : itemized > 0 ? itemized : undefined,
        emklCost: emkl > 0 ? emkl : undefined,
        freightCost: freight > 0 ? freight : undefined,
        transportCost: transport > 0 ? transport : undefined,
        currency: curr,
        exchangeRate: rate,
        carrier: costCarrier,
        trackingNumber: costTracking,
        paidNow: costPaidNow,
      });
      setCostTarget(null);
      fetchDeliveries();
    } catch (err) {
      setCostError(err instanceof Error ? err.message : "Gagal menyimpan biaya kirim.");
    } finally {
      setCostBusy(false);
    }
  };

  const carrierOptions = React.useMemo(() => {
    const names = new Set<string>();
    const out: { value: string; label: string }[] = [];
    for (const sm of shippingMethods) {
      const val = sm.carrier || sm.name;
      if (val && !names.has(val)) {
        names.add(val);
        out.push({ value: val, label: `${sm.name} · ${sm.carrier || "-"}` });
      }
    }
    if (selectedCco?.transporterCompany && !names.has(selectedCco.transporterCompany)) {
      names.add(selectedCco.transporterCompany);
      out.unshift({
        value: selectedCco.transporterCompany,
        label: `${selectedCco.transporterCompany} (Dari CCO)`,
      });
    }
    return out;
  }, [shippingMethods, selectedCco]);

  const columns: Column<DeliveryItem>[] = [
    {
      key: "deliveryNumber",
      header: "No. Surat Jalan (DO)",
      sortable: true,
      render: (d) => <span className="font-mono text-xs font-bold text-brand-primary">{d.deliveryNumber}</span>,
    },
    {
      key: "ccoDocumentNo",
      header: "Ref. CCO & Kontainer",
      render: (d) =>
        d.ccoDocumentNo || d.containerNumber ? (
          <div className="text-xs space-y-0.5">
            {d.ccoDocumentNo && (
              <div className="font-mono font-semibold text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                {d.ccoDocumentNo}
              </div>
            )}
            {d.containerNumber && (
              <div className="text-[11px] text-foreground font-medium">
                {d.containerNumber}
                {d.sealNumber ? ` · Seal ${d.sealNumber}` : ""}
              </div>
            )}
            {(d.driverName || d.vehicleLicensePlate) && (
              <div className="text-[11px] text-muted-foreground">
                {[d.driverName, d.vehicleLicensePlate].filter(Boolean).join(" · ")}
              </div>
            )}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">-</span>
        ),
    },
    {
      key: "soNumber",
      header: "Sales Order Ref",
      render: (d) => <span className="font-mono text-xs text-brand-indigo">{d.soNumber || "-"}</span>,
    },
    {
      key: "customerName",
      header: "Consignee / Customer",
      sortable: true,
      render: (d) => <span className="text-xs font-semibold text-foreground">{d.customerName}</span>,
    },
    {
      key: "deliveryDate",
      header: "Delivery Date",
      render: (d) => <span className="text-xs text-muted-foreground">{d.deliveryDate}</span>,
    },
    {
      key: "carrier",
      header: "Carrier / Transporter",
      render: (d) => (
        <span className="text-xs text-foreground flex items-center gap-1.5">
          <Truck className="h-3.5 w-3.5 text-muted-foreground" /> {d.carrier || "-"}
        </span>
      ),
    },
    {
      key: "shippingCost",
      header: "Resi & Biaya Kirim",
      render: (d) => (
        <div className="text-xs space-y-0.5">
          {d.trackingNumber && <div className="font-mono">{d.trackingNumber}</div>}
          {(d.shippingCost ?? 0) > 0 ? (
            <div>
              <MoneyDisplay amount={d.shippingCost ?? 0} currency={d.currency || "IDR"} />{" "}
              <span className="text-[10px] text-muted-foreground">{d.shippingPaid ? "lunas" : "belum dibayar ke kurir"}</span>
            </div>
          ) : (
            <span className="text-muted-foreground">Belum dicatat</span>
          )}
          <button onClick={() => openCost(d)} className="text-[11px] font-semibold text-brand-primary underline cursor-pointer">
            {(d.shippingCost ?? 0) > 0 ? "Ubah resi" : "Catat biaya kirim"}
          </button>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (d) => <StatusBadge status={d.status} />,
    },
    {
      key: "id",
      header: "Aksi",
      render: (d) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 gap-1 text-xs"
          onClick={() => setPrintTarget(d)}
        >
          <Printer className="h-3.5 w-3.5" />
          Cetak Surat Jalan
        </Button>
      ),
    },
  ];

  const displayedDeliveries = React.useMemo(() => {
    if (allProducts.length === 0) return deliveries;
    return deliveries.filter((d) => {
      if (!d.lines || d.lines.length === 0) return true;
      return d.lines.every((l) => {
        if (!l.productId) return true;
        const p = productMap.get(l.productId);
        return p ? isProductActive(p) : false;
      });
    });
  }, [deliveries, allProducts, productMap]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengiriman Barang & Surat Jalan"
        description="Buat Surat Jalan / Delivery Order untuk pengiriman lokal maupun ekspor. Referensi Checklist Container (CCO) bersifat opsional."
      >
        <Button
          variant="gradient"
          size="sm"
          className="h-9 gap-1.5 text-xs font-semibold"
          onClick={() => {
            setFormError(null);
            setIsCreateOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" /> Buat Surat Jalan
        </Button>
      </PageHeader>

      <DataTable
        columns={columns}
        data={displayedDeliveries}
        searchKey="deliveryNumber"
        searchPlaceholder="Cari nomor Surat Jalan..."
      />

      {printTarget && (
        <SuratJalanPrintDialog
          key={printTarget.id}
          delivery={printTarget}
          productMap={productMap}
          onClose={() => setPrintTarget(null)}
        />
      )}

      <GlobalModal
        open={costTarget !== null}
        onOpenChange={(o) => !o && setCostTarget(null)}
        size="md"
        title={<>Resi & Biaya Kirim — {costTarget?.deliveryNumber}</>}
      >
        <form onSubmit={saveCost} className="space-y-3 text-xs">
          {costError && <p role="alert" className="text-rose-700">{costError}</p>}
          <label className="block space-y-1 font-semibold">Kurir / ekspedisi<Input value={costCarrier} onChange={(e) => setCostCarrier(e.target.value)} /></label>
          <label className="block space-y-1 font-semibold">Nomor resi<Input value={costTracking} onChange={(e) => setCostTracking(e.target.value)} /></label>
          {(costTarget?.shippingCost ?? 0) > 0 ? (
            <p className="text-muted-foreground">Biaya kirim sudah dicatat dan dijurnal; hanya kurir dan resi yang bisa diubah.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1 font-semibold">
                  Mata Uang
                  <select
                    value={costCurrency}
                    onChange={(e) => {
                      setCostCurrency(e.target.value);
                      if (e.target.value === "IDR") setCostExchangeRate("1");
                    }}
                    className="flex h-10 w-full rounded-lg border border-border bg-white px-2.5 text-xs shadow-xs"
                  >
                    <option value="IDR">IDR (Rp)</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="SGD">SGD</option>
                    <option value="CNY">CNY</option>
                  </select>
                </label>
                {costCurrency !== "IDR" && (
                  <label className="block space-y-1 font-semibold">
                    Kurs ke IDR
                    <Input
                      type="number"
                      min={1}
                      step="0.01"
                      value={costExchangeRate}
                      onChange={(e) => setCostExchangeRate(e.target.value)}
                    />
                  </label>
                )}
              </div>
              <label className="block space-y-1 font-semibold">
                Biaya kirim umum ({costCurrency})
                <Input type="number" min={0} step="any" value={costAmount} onChange={(e) => setCostAmount(e.target.value)} placeholder="Kosongkan bila dirinci di bawah" />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-md border border-border/80 bg-slate-50/50 p-2.5">
                <label className="block space-y-1 font-semibold">
                  EMKL ({costCurrency})
                  <Input type="number" min={0} step="any" value={costEmkl} onChange={(e) => setCostEmkl(e.target.value)} placeholder="0" />
                </label>
                <label className="block space-y-1 font-semibold">
                  Freight ({costCurrency})
                  <Input type="number" min={0} step="any" value={costFreight} onChange={(e) => setCostFreight(e.target.value)} placeholder="0" />
                </label>
                <label className="block space-y-1 font-semibold">
                  Transport ({costCurrency})
                  <Input type="number" min={0} step="any" value={costTransport} onChange={(e) => setCostTransport(e.target.value)} placeholder="0" />
                </label>
              </div>
              <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={costPaidNow} onChange={(e) => setCostPaidNow(e.target.checked)} /> Sudah dibayar tunai (jika tidak, dicatat sebagai hutang ke kurir)</label>
            </>
          )}
          <GlobalModalFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setCostTarget(null)}>Batal</Button>
            <Button type="submit" size="sm" disabled={costBusy}>{costBusy ? "Menyimpan..." : "Simpan"}</Button>
          </GlobalModalFooter>
        </form>
      </GlobalModal>

      <GlobalModal
        open={isCreateOpen}
        onOpenChange={(open) => {
          if (!isSubmitting) setIsCreateOpen(open);
        }}
        dismissible={!isSubmitting}
        size="lg"
        title="Buat Surat Jalan (Delivery Order)"
      >
        <form onSubmit={handleCreateDelivery} className="space-y-4">
          {formError && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {formError}
            </div>
          )}

          {/* Optional CCO Reference Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Container className="h-3.5 w-3.5 text-blue-700" />
                Referensi Checklist Container (CCO — Opsional)
              </label>
              <Link href="/qc/container" className="text-[11px] text-brand-primary font-medium hover:underline">
                Kelola CCO →
              </Link>
            </div>

            {!ccoLoading && passedCcos.length === 0 ? (
              <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 space-y-2">
                <div className="flex items-start gap-2">
                  <Container className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Tidak ada Checklist Container (CCO) berstatus Lolos.</p>
                    <p className="text-[11px] text-sky-800 mt-0.5">
                      Anda tetap dapat membuat Surat Jalan untuk pengiriman non-kontainer / lokal tanpa CCO. Untuk pengiriman kontainer ekspor, selesaikan pemeriksaan CCO terlebih dahulu.
                    </p>
                  </div>
                </div>
                <Button asChild variant="outline" size="sm" className="h-7 text-xs border-sky-300 bg-white hover:bg-sky-100">
                  <Link href="/qc/container">
                    Buka Checklist Container (CCO) <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Link>
                </Button>
              </div>
            ) : (
              <>
                <select
                  value={containerChecklistId}
                  onChange={(e) => applyCcoSelection(e.target.value, passedCcos)}
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-xs shadow-xs"
                >
                  <option value="">
                    {ccoLoading ? "Memuat Checklist Container (CCO)..." : "-- Tanpa CCO (Pengiriman Non-Kontainer / Lokal) --"}
                  </option>
                  {passedCcos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.documentNo} · {c.containerNumber} · Seal {c.sealNumber || "-"} · {c.driverName}
                    </option>
                  ))}
                </select>

                {selectedCco && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-[11px] text-emerald-950 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                    <div>
                      <span className="text-emerald-700 font-medium">No. CCO:</span>{" "}
                      <strong className="font-mono">{selectedCco.documentNo}</strong>
                    </div>
                    <div>
                      <span className="text-emerald-700 font-medium">Kontainer:</span>{" "}
                      <strong>{selectedCco.containerNumber}</strong> ({selectedCco.containerSize})
                    </div>
                    <div>
                      <span className="text-emerald-700 font-medium">No. Seal:</span>{" "}
                      <strong className="font-mono">{selectedCco.sealNumber || "-"}</strong>
                    </div>
                    <div>
                      <span className="text-emerald-700 font-medium">Pengemudi & Nopol:</span>{" "}
                      <strong>{selectedCco.driverName}</strong> ({selectedCco.vehicleLicensePlate})
                    </div>
                    <div>
                      <span className="text-emerald-700 font-medium">Transporter:</span>{" "}
                      <strong>{selectedCco.transporterCompany || "-"}</strong>
                    </div>
                    <div>
                      <span className="text-emerald-700 font-medium">Tujuan:</span>{" "}
                      <strong>{selectedCco.shipmentDestination || "-"}</strong>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">Sales Order Ref *</label>
            <select
              value={salesOrderId}
              onChange={(e) => {
                const so = salesOrders.find((s) => s.id === e.target.value);
                setSalesOrderId(e.target.value);
                if (so) setCustomerName(so.customerName);
                setLines([]);
              }}
              className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-xs shadow-xs"
              required
            >
              <option value="">Pilih Sales Order...</option>
              {salesOrders.map((so) => (
                <option key={so.id} value={so.id}>
                  {so.orderNumber} · {so.customerName}
                </option>
              ))}
            </select>
          </div>

          {isMarketplaceOrder ? (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
              Sales order ini berasal dari marketplace ({selectedOrder?.channel}). Gunakan tombol{" "}
              <strong>&quot;Mark Ready to Ship&quot;</strong> di halaman Sales Orders untuk memproses pickup lewat
              API marketplace terkait - bukan surat jalan manual.
            </div>
          ) : selectedOrder ? (
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">Item Dikirim</label>
              <div className="rounded-lg border border-border bg-slate-50/60 p-3 space-y-2">
                {lines.map((line, index) => {
                  const remaining = remainingLines.find((r) => r.productId === line.productId)?.remaining;
                  const product = products.find((p) => p.id === line.productId);
                  return (
                    <div key={index} className="grid grid-cols-[minmax(0,1fr)_90px_auto] gap-2 items-start">
                      <select
                        aria-label={`Delivery item ${index + 1}`}
                        value={line.productId}
                        required
                        className="h-9 w-full rounded-md border border-input bg-white px-2 text-xs"
                        onChange={(e) => updateLine(index, { productId: e.target.value, quantity: 0 })}
                      >
                        <option value="">Pilih produk...</option>
                        {remainingLines.filter((r) => r.remaining > 0).map((r) => {
                          const p = products.find((item) => item.id === r.productId);
                          return (
                            <option key={r.productId} value={r.productId}>
                              {p?.name || r.productId} (sisa {r.remaining})
                            </option>
                          );
                        })}
                      </select>
                      <Input
                        aria-label={`Delivery quantity ${index + 1}`}
                        type="number"
                        min="0.01"
                        max={remaining}
                        step="0.01"
                        value={line.quantity || ""}
                        onChange={(e) => updateLine(index, { quantity: e.target.valueAsNumber })}
                        required
                      />
                      <Button type="button" variant="ghost" size="sm" aria-label={`Remove delivery item ${index + 1}`} onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      {product && line.quantity > (remaining ?? 0) && (
                        <p className="col-span-3 text-[11px] text-rose-600">Melebihi sisa kuantitas ({remaining}).</p>
                      )}
                    </div>
                  );
                })}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={remainingLines.every((r) => r.remaining <= 0)}
                  onClick={() => setLines((current) => [...current, { productId: "", quantity: 0 }])}
                >
                  <Plus className="h-4 w-4 mr-1" />Add Item
                </Button>
                {remainingLines.length > 0 && remainingLines.every((r) => r.remaining <= 0) && (
                  <p className="text-xs text-muted-foreground">Sales order ini sudah dikirim sepenuhnya.</p>
                )}
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">Consignee / Customer</label>
            <Input
              value={customerName}
              disabled
              readOnly
              placeholder="Pilih Sales Order untuk mengisi otomatis"
              title="Terkunci ke pelanggan pada Sales Order yang dipilih"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Carrier / Transporter</label>
              <select
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-xs shadow-xs"
              >
                <option value="">Pilih carrier / transporter...</option>
                {carrierOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Tanggal Kirim</label>
              <Input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
            </div>
          </div>
          <GlobalModalFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="gradient"
              size="sm"
              disabled={isSubmitting || isMarketplaceOrder}
            >
              {isSubmitting ? "Menyimpan..." : "Simpan Surat Jalan"}
            </Button>
          </GlobalModalFooter>
        </form>
      </GlobalModal>
    </div>
  );
}
