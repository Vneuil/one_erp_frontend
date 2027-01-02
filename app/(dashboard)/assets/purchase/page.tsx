"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, ArrowDownRight, ArrowUpRight, Search, Building2, AlertCircle, Pencil } from "lucide-react";
import { EditAssetModal } from "@/components/assets/edit-asset-modal";
import { CategorySelect } from "@/components/assets/category-select";
import { useAssetCategories } from "@/components/assets/use-asset-categories";
import { GlobalModal, useConfirm } from "@/components/shared/global-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import {
  assetsApi,
  AssetItem,
  AssetFundingSource,
  DEPRECIATION_FREQUENCIES,
  DepreciationFrequency,
  FISCAL_GROUPS,
  RESIDUAL_VALUE_BASES,
  ResidualValueBasis,
} from "@/lib/api/assets";
import { procurementApi, PurchaseOrderItem } from "@/lib/api/procurement";
import { SearchSelect } from "@/components/ui/search-select";
import { LocationSelect } from "@/components/qc/master-pickers";

const selectClass =
  "mt-1 flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary";

const todayJakarta = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

export default function AssetPurchasePage() {
  const { categories, reload: reloadCategories, labelOf: categoryLabel } = useAssetCategories();
  const confirm = useConfirm();
  const [assets, setAssets] = React.useState<AssetItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [editingAssetId, setEditingAssetId] = React.useState<string | null>(null);

  const [isBuyOpen, setIsBuyOpen] = React.useState(false);
  const [buySubmitting, setBuySubmitting] = React.useState(false);
  const [assetPOs, setAssetPOs] = React.useState<PurchaseOrderItem[]>([]);
  const [selectedPoId, setSelectedPoId] = React.useState("");
  const [enableFiscal, setEnableFiscal] = React.useState(true);
  const [buyForm, setBuyForm] = React.useState({
    assetCode: "",
    name: "",
    category: "Machinery & Equipment",
    location: "Kantor Pusat",
    purchaseDate: todayJakarta(),
    purchasePrice: 0,
    usefulLifeYears: 5,
    residualValue: 0,
    residualValueBasis: "zero_value" as ResidualValueBasis,
    depreciationStartDate: todayJakarta(),
    depreciationFrequency: "monthly" as DepreciationFrequency,
    fundingSource: "cash" as AssetFundingSource,
    fiscalGroup: "kel_1",
    fiscalUsefulLifeYears: 4,
    fiscalResidualValue: 0,
    fiscalStartDate: todayJakarta(),
    fiscalFrequency: "monthly" as DepreciationFrequency,
  });

  const [isSellOpen, setIsSellOpen] = React.useState(false);
  const [sellSubmitting, setSellSubmitting] = React.useState(false);
  const [selectedAsset, setSelectedAsset] = React.useState<AssetItem | null>(null);
  const [sellForm, setSellForm] = React.useState({
    proceeds: 0,
    receivedIn: "cash" as "cash" | "receivable",
    buyerName: "",
    date: todayJakarta(),
    notes: "",
  });

  const fetchAssets = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await assetsApi.listAssets({ search: search || undefined });
      setAssets(res.data || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal memuat transaksi aktiva");
    } finally {
      setLoading(false);
    }
  }, [search]);

  React.useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  React.useEffect(() => {
    if (!isBuyOpen) return;
    procurementApi
      .listPurchaseOrders({ perPage: 200 })
      .then((res) => {
        const eligible = (res.data || []).filter((po) =>
          ["approved", "partially_received", "completed"].includes((po.status || "").toLowerCase())
        );
        eligible.sort((a, b) => {
          const af = a.category === "fixed_asset" ? 0 : 1;
          const bf = b.category === "fixed_asset" ? 0 : 1;
          return af - bf;
        });
        setAssetPOs(eligible);
      })
      .catch(() => undefined);
  }, [isBuyOpen]);

  const applyPurchaseOrder = (poId: string) => {
    setSelectedPoId(poId);
    const po = assetPOs.find((x) => x.id === poId);
    if (!po) return;
    const d = po.orderDate?.slice(0, 10) || todayJakarta();
    setBuyForm((f) => ({
      ...f,
      name: f.name || `PO ${po.orderNo} — ${po.supplierName}`,
      purchaseDate: d,
      depreciationStartDate: d,
      fiscalStartDate: d,
      purchasePrice: po.totalAmount > 0 ? po.totalAmount : f.purchasePrice,
    }));
  };

  const handleBuy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyForm.name || buyForm.purchasePrice <= 0 || buyForm.usefulLifeYears <= 0) {
      setError("Mohon lengkapi formulir pembelian aktiva dengan benar.");
      return;
    }
    try {
      setBuySubmitting(true);
      await assetsApi.createAsset({
        assetCode: buyForm.assetCode || undefined,
        name: buyForm.name,
        category: buyForm.category,
        location: buyForm.location,
        purchaseDate: buyForm.purchaseDate,
        purchasePrice: buyForm.purchasePrice,
        usefulLifeYears: buyForm.usefulLifeYears,
        fundingSource: buyForm.fundingSource,
        commercialBook: {
          depreciationMethod: "straight_line",
          usefulLifeYears: buyForm.usefulLifeYears,
          residualValue: buyForm.residualValue,
          residualValueBasis:
            buyForm.residualValue > 0 && buyForm.residualValueBasis === "zero_value"
              ? "estimated_resale"
              : buyForm.residualValueBasis,
          depreciationStartDate: buyForm.depreciationStartDate || buyForm.purchaseDate,
          depreciationFrequency: buyForm.depreciationFrequency,
        },
        fiscalBook: enableFiscal
          ? {
              depreciationMethod: "straight_line",
              usefulLifeYears: Number(buyForm.fiscalUsefulLifeYears),
              residualValue: Number(buyForm.fiscalResidualValue),
              residualValueBasis: buyForm.fiscalResidualValue > 0 ? "estimated_resale" : "zero_value",
              depreciationStartDate: buyForm.fiscalStartDate || buyForm.purchaseDate,
              depreciationFrequency: buyForm.fiscalFrequency,
              fiscalGroup: buyForm.fiscalGroup || undefined,
            }
          : undefined,
      });
      setIsBuyOpen(false);
      setSelectedPoId("");
      const today = todayJakarta();
      setEnableFiscal(true);
      setBuyForm({
        assetCode: "",
        name: "",
        category: "Machinery & Equipment",
        location: "Kantor Pusat",
        purchaseDate: today,
        purchasePrice: 0,
        usefulLifeYears: 5,
        residualValue: 0,
        residualValueBasis: "zero_value",
        depreciationStartDate: today,
        depreciationFrequency: "monthly",
        fundingSource: "cash",
        fiscalGroup: "kel_1",
        fiscalUsefulLifeYears: 4,
        fiscalResidualValue: 0,
        fiscalStartDate: today,
        fiscalFrequency: "monthly",
      });
      fetchAssets();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal mencatat pembelian aktiva");
    } finally {
      setBuySubmitting(false);
    }
  };

  const handlePostAcquisition = async (asset: AssetItem) => {
    const ok = await confirm({
      title: "Posting Perolehan Aktiva",
      message: `Posting jurnal perolehan untuk ${asset.assetCode} (${asset.name}) dari Kas / Bank?`,
      confirmText: "Posting Perolehan",
    });
    if (!ok) return;
    try {
      await assetsApi.postAcquisition(asset.id, "cash");
      fetchAssets();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal memposting perolehan aktiva");
    }
  };

  const handleOpenSell = (asset: AssetItem) => {
    setSelectedAsset(asset);
    setSellForm({
      proceeds: Number(asset.currentBookValue) || 0,
      receivedIn: "cash",
      buyerName: "",
      date: todayJakarta(),
      notes: "",
    });
    setIsSellOpen(true);
  };

  const handleSell = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsset) return;
    try {
      setSellSubmitting(true);
      await assetsApi.disposeAsset(selectedAsset.id, {
        proceeds: Number(sellForm.proceeds),
        receivedIn: sellForm.receivedIn,
        buyerName: sellForm.buyerName || undefined,
        date: sellForm.date || undefined,
        notes: sellForm.notes || undefined,
      });
      setIsSellOpen(false);
      setSelectedAsset(null);
      fetchAssets();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal memproses pelepasan/penjualan aktiva");
    } finally {
      setSellSubmitting(false);
    }
  };

  const activeAssets = assets.filter((a) => a.status !== "Disposed");
  const disposedAssets = assets.filter((a) => a.status === "Disposed");
  const totalPurchaseValue = assets.reduce((sum, a) => sum + (Number(a.purchasePrice) || 0), 0);
  const totalDisposalProceeds = disposedAssets.reduce((sum, a) => sum + (Number(a.disposalProceeds) || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pembelian & Penjualan Aktiva"
        description="Pencatatan perolehan aset baru dan pelepasan atau penjualan aktiva tetap"
      >
        <div className="flex items-center gap-2">
          <Button variant="gradient" size="sm" onClick={() => setIsBuyOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Beli / Catat Aktiva Baru
          </Button>
        </div>
      </PageHeader>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">Total Transaksi Aktiva</div>
            <div className="mt-1 text-2xl font-bold text-foreground">{assets.length}</div>
          </CardContent>
        </Card>
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">Aktiva Aktif</div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">{activeAssets.length}</div>
          </CardContent>
        </Card>
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">Total Nilai Perolehan</div>
            <div className="mt-1 text-2xl font-bold text-foreground">
              <MoneyDisplay amount={totalPurchaseValue} />
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">Hasil Penjualan Aktiva</div>
            <div className="mt-1 text-2xl font-bold text-brand-indigo">
              <MoneyDisplay amount={totalDisposalProceeds} className="text-brand-indigo" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter / Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cari kode atau nama aktiva..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Main Table */}
      <Card className="overflow-hidden border-border bg-white shadow-xs">
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/60 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama Aktiva</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Tgl Perolehan</th>
                <th className="px-4 py-3 text-right">Harga Beli</th>
                <th className="px-4 py-3 text-right">Nilai Residu</th>
                <th className="px-4 py-3 text-right">Nilai Buku</th>
                <th className="px-4 py-3 text-center">Status Transaksi</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-white">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-muted-foreground">
                    Memuat data...
                  </td>
                </tr>
              ) : assets.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-muted-foreground">
                    <Building2 className="mx-auto h-8 w-8 text-muted-foreground/50 mb-2" />
                    Belum ada riwayat transaksi aktiva.
                  </td>
                </tr>
              ) : (
                assets.map((item) => {
                  const isDisposed = item.status === "Disposed";
                  const residual = item.books?.commercial?.residualValue ?? item.residualValue ?? 0;
                  return (
                    <tr key={item.id} className="hover:bg-brand-tint/40 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-semibold">
                        <Link href={`/assets/${item.id}`} className="text-brand-indigo hover:text-brand-primary hover:underline">
                          {item.assetCode || "-"}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-semibold text-foreground">{item.name}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{categoryLabel(item.category)}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {item.purchaseDate ? item.purchaseDate.slice(0, 10) : "-"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <MoneyDisplay amount={item.purchasePrice} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <MoneyDisplay amount={residual} className="text-brand-indigo" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <MoneyDisplay amount={item.currentBookValue} className="text-emerald-700" />
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isDisposed ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
                            <ArrowDownRight className="h-3 w-3" />
                            Terjual ({item.disposedAt?.slice(0, 10)})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <ArrowUpRight className="h-3 w-3" />
                            {item.status === "Maintenance" ? "Perawatan" : "Aktif Digunakan"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        {!isDisposed && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1 text-xs"
                              onClick={() => setEditingAssetId(item.id)}
                            >
                              <Pencil className="h-3 w-3" /> Edit
                            </Button>
                            {!item.acquisitionPosted && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs text-brand-indigo border-brand-primary/30 hover:bg-brand-tint"
                                onClick={() => handlePostAcquisition(item)}
                              >
                                Post Perolehan
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs text-rose-700 border-rose-200 hover:bg-rose-50 hover:text-rose-800"
                              onClick={() => handleOpenSell(item)}
                            >
                              Jual / Lepas
                            </Button>
                          </>
                        )}
                        {isDisposed && (
                          <span className="text-xs text-muted-foreground">
                            Hasil: <MoneyDisplay amount={item.disposalProceeds || 0} />
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <EditAssetModal
        assetId={editingAssetId}
        open={Boolean(editingAssetId)}
        onClose={() => setEditingAssetId(null)}
        onSaved={fetchAssets}
      />

      {/* Modal Beli Aktiva Baru */}
      <GlobalModal
        open={isBuyOpen}
        onOpenChange={(next) => {
          if (!buySubmitting) setIsBuyOpen(next);
        }}
        size="lg"
        title="Pencatatan Pembelian Aktiva Baru"
        dismissible={!buySubmitting}
      >
        <div>
            <form onSubmit={handleBuy} className="space-y-4">
              {assetPOs.length > 0 && (
                <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-2.5 space-y-1">
                  <label className="text-xs font-semibold text-sky-900 block">Tarik dari PO Pembelian Aset (Opsional)</label>
                  <SearchSelect
                    value={selectedPoId}
                    onChange={(e) => applyPurchaseOrder(e.target.value)}
                    className="flex h-9 w-full rounded-lg border border-sky-300 bg-white px-3 text-xs text-foreground shadow-xs"
                  >
                    <option value="">— Isi manual atau pilih PO —</option>
                    {assetPOs.map((po) => (
                      <option key={po.id} value={po.id}>
                        {po.category === "fixed_asset" ? "[Aset] " : ""}
                        {po.orderNo} · {po.supplierName} — Rp {(po.totalAmount || 0).toLocaleString("id-ID")}
                      </option>
                    ))}
                  </SearchSelect>
                </div>
              )}
              <div>
                <label className="text-xs font-semibold text-foreground">Kode Aktiva (Opsional)</label>
                <Input
                  placeholder="Contoh: AST-2025-001"
                  value={buyForm.assetCode}
                  onChange={(e) => setBuyForm({ ...buyForm, assetCode: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Nama Aktiva *</label>
                <Input
                  placeholder="Contoh: Mesin Produksi Laser"
                  value={buyForm.name}
                  onChange={(e) => setBuyForm({ ...buyForm, name: e.target.value })}
                  required
                  className="mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Kategori *</label>
                  <CategorySelect
                      value={buyForm.category}
                      onChange={(v) => setBuyForm({ ...buyForm, category: v })}
                      categories={categories}
                      onCategoriesChanged={reloadCategories}
                    />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Lokasi</label>
                  <LocationSelect value={buyForm.location || ""} onChange={(v) => setBuyForm({ ...buyForm, location: v })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Tanggal Pembelian</label>
                  <Input
                    type="date"
                    value={buyForm.purchaseDate}
                    onChange={(e) => setBuyForm({ ...buyForm, purchaseDate: e.target.value, depreciationStartDate: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Umur Ekonomis (Tahun)</label>
                  <Input
                    type="number"
                    min="1"
                    max="100"
                    value={buyForm.usefulLifeYears}
                    onChange={(e) => setBuyForm({ ...buyForm, usefulLifeYears: Number(e.target.value) })}
                    required
                    className="mt-1"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Harga Beli / Perolehan (Rp) *</label>
                  <Input
                    type="number"
                    min="0"
                    value={buyForm.purchasePrice || ""}
                    onChange={(e) => setBuyForm({ ...buyForm, purchasePrice: Number(e.target.value) })}
                    required
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Nilai Residu (Rp)</label>
                  <Input
                    type="number"
                    min="0"
                    value={buyForm.residualValue || ""}
                    placeholder="0"
                    onChange={(e) => setBuyForm({ ...buyForm, residualValue: Number(e.target.value) || 0 })}
                    className="mt-1"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Pendekatan Nilai Residu</label>
                  <select
                    className={selectClass}
                    value={buyForm.residualValueBasis}
                    onChange={(e) => setBuyForm({ ...buyForm, residualValueBasis: e.target.value as ResidualValueBasis })}
                  >
                    {RESIDUAL_VALUE_BASES.map((b) => (
                      <option key={b.value} value={b.value}>{b.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Frekuensi Penyusutan</label>
                  <select
                    className={selectClass}
                    value={buyForm.depreciationFrequency}
                    onChange={(e) => setBuyForm({ ...buyForm, depreciationFrequency: e.target.value as DepreciationFrequency })}
                  >
                    {DEPRECIATION_FREQUENCIES.map((f) => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Sumber Pembiayaan</label>
                <select
                  className={selectClass}
                  value={buyForm.fundingSource}
                  onChange={(e) => setBuyForm({ ...buyForm, fundingSource: e.target.value as AssetFundingSource })}
                >
                  <option value="cash">Kas / Bank Langsung</option>
                  <option value="payable">Hutang Usaha (Kredit)</option>
                  <option value="equity">Setoran Modal / Ekuitas</option>
                </select>
              </div>
              <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-3">
                <label className="flex items-center gap-2 text-xs font-bold text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableFiscal}
                    onChange={(e) => setEnableFiscal(e.target.checked)}
                    className="h-3.5 w-3.5 accent-brand-primary"
                  />
                  Aktifkan Buku Fiskal (Pajak)
                </label>
                {enableFiscal && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-foreground">Kelompok Fiskal</label>
                      <select
                        className={selectClass}
                        value={buyForm.fiscalGroup}
                        onChange={(e) => {
                          const g = FISCAL_GROUPS.find((x) => x.value === e.target.value);
                          setBuyForm({
                            ...buyForm,
                            fiscalGroup: e.target.value,
                            ...(g ? { fiscalUsefulLifeYears: g.years } : {}),
                          });
                        }}
                      >
                        {FISCAL_GROUPS.map((g) => (
                          <option key={g.value} value={g.value}>{g.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-foreground">Umur Fiskal (Tahun)</label>
                      <Input
                        type="number"
                        min="1"
                        max="100"
                        value={buyForm.fiscalUsefulLifeYears}
                        onChange={(e) => setBuyForm({ ...buyForm, fiscalUsefulLifeYears: Number(e.target.value) })}
                        className="mt-1"
                      />
                    </div>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setIsBuyOpen(false)} disabled={buySubmitting}>
                  Batal
                </Button>
                <Button type="submit" variant="gradient" disabled={buySubmitting}>
                  {buySubmitting ? "Menyimpan..." : "Posting Pembelian"}
                </Button>
              </div>
            </form>
        </div>
      </GlobalModal>

      {/* Modal Jual / Lepas Aktiva */}
      <GlobalModal
        open={isSellOpen && Boolean(selectedAsset)}
        onOpenChange={(next) => {
          if (!sellSubmitting) setIsSellOpen(next);
        }}
        size="md"
        title="Jual / Lepas Aktiva"
        description={
          selectedAsset
            ? `${selectedAsset.name} (${selectedAsset.assetCode || "Tanpa Kode"}) — Nilai Buku Saat Ini: Rp ${Number(selectedAsset.currentBookValue).toLocaleString("id-ID")}`
            : undefined
        }
        dismissible={!sellSubmitting}
      >
        {selectedAsset && (
          <div>
            <form onSubmit={handleSell} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground">Harga Jual / Nilai Pelepasan (Rp) *</label>
                <Input
                  type="number"
                  min="0"
                  value={sellForm.proceeds || ""}
                  onChange={(e) => setSellForm({ ...sellForm, proceeds: Number(e.target.value) })}
                  required
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Metode Penerimaan</label>
                <select
                  className={selectClass}
                  value={sellForm.receivedIn}
                  onChange={(e) => setSellForm({ ...sellForm, receivedIn: e.target.value as "cash" | "receivable" })}
                >
                  <option value="cash">Kas / Bank Tunai</option>
                  <option value="receivable">Piutang Usaha</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Nama Pembeli (Opsional)</label>
                <Input
                  placeholder="Contoh: PT Pembeli Utama"
                  value={sellForm.buyerName}
                  onChange={(e) => setSellForm({ ...sellForm, buyerName: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Tanggal Pelepasan</label>
                <Input
                  type="date"
                  value={sellForm.date}
                  onChange={(e) => setSellForm({ ...sellForm, date: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Keterangan / Alasan</label>
                <Input
                  placeholder="Contoh: Dijual karena peremajaan unit"
                  value={sellForm.notes}
                  onChange={(e) => setSellForm({ ...sellForm, notes: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setIsSellOpen(false)} disabled={sellSubmitting}>
                  Batal
                </Button>
                <Button type="submit" variant="destructive" disabled={sellSubmitting}>
                  {sellSubmitting ? "Memproses..." : "Konfirmasi Jual / Lepas"}
                </Button>
              </div>
            </form>
        </div>
        )}
      </GlobalModal>
    </div>
  );
}
