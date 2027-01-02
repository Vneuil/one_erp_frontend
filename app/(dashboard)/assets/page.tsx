"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, RefreshCw, Search, Building2, AlertCircle, Eye, Pencil } from "lucide-react";
import { EditAssetModal } from "@/components/assets/edit-asset-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import {
  assetsApi,
  AssetItem,
  AssetFundingSource,
  ASSET_STATUS_LABELS,
  DEPRECIATION_FREQUENCIES,
  DepreciationFrequency,
  FISCAL_GROUPS,
  RESIDUAL_VALUE_BASES,
  ResidualValueBasis,
} from "@/lib/api/assets";
import { CategorySelect } from "@/components/assets/category-select";
import { procurementApi, PurchaseOrderItem } from "@/lib/api/procurement";
import { SearchSelect } from "@/components/ui/search-select";
import { useAssetCategories } from "@/components/assets/use-asset-categories";
import { GlobalModal, useConfirm } from "@/components/shared/global-modal";
import { LocationSelect } from "@/components/qc/master-pickers";

const selectClass =
  "mt-1 flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary";

const todayJakarta = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

const freqLabel = (freq?: string) => {
  switch (freq) {
    case "quarterly":
      return "Kuartalan";
    case "annually":
      return "Tahunan";
    default:
      return "Bulanan";
  }
};

export default function AssetsPage() {
  const { categories, reload: reloadCategories, labelOf: categoryLabel } = useAssetCategories();
  const confirm = useConfirm();
  const [assets, setAssets] = React.useState<AssetItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editingAssetId, setEditingAssetId] = React.useState<string | null>(null);
  const [assetPOs, setAssetPOs] = React.useState<PurchaseOrderItem[]>([]);
  const [selectedPoId, setSelectedPoId] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const [enableFiscal, setEnableFiscal] = React.useState(true);
  const [formData, setFormData] = React.useState({
    assetCode: "",
    name: "",
    category: "Machinery & Equipment",
    location: "Kantor Pusat",
    purchaseDate: todayJakarta(),
    purchasePrice: 0,
    fundingSource: "cash" as AssetFundingSource,
    // Commercial Book
    commUsefulLifeYears: 5,
    commResidualValue: 0,
    commResidualBasis: "zero_value" as ResidualValueBasis,
    commResidualNotes: "",
    commStartDate: todayJakarta(),
    commFrequency: "monthly" as DepreciationFrequency,
    // Fiscal Book
    fiscalGroup: "kel_1",
    fiscalUsefulLifeYears: 4,
    fiscalResidualValue: 0,
    fiscalStartDate: todayJakarta(),
    fiscalFrequency: "monthly" as DepreciationFrequency,
  });

  const resetForm = () => {
    const today = todayJakarta();
    setFormError(null);
    setEnableFiscal(true);
    setFormData({
      assetCode: "",
      name: "",
      category: "Machinery & Equipment",
      location: "Kantor Pusat",
      purchaseDate: today,
      purchasePrice: 0,
      fundingSource: "cash",
      commUsefulLifeYears: 5,
      commResidualValue: 0,
      commResidualBasis: "zero_value",
      commResidualNotes: "",
      commStartDate: today,
      commFrequency: "monthly",
      fiscalGroup: "kel_1",
      fiscalUsefulLifeYears: 4,
      fiscalResidualValue: 0,
      fiscalStartDate: today,
      fiscalFrequency: "monthly",
    });
  };

  const fetchAssets = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await assetsApi.listAssets({ search: search || undefined });
      setAssets(res.data || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal memuat daftar aktiva");
    } finally {
      setLoading(false);
    }
  }, [search]);

  React.useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  React.useEffect(() => {
    if (!isCreateOpen) return;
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
  }, [isCreateOpen]);

  const applyPurchaseOrder = (poId: string) => {
    setSelectedPoId(poId);
    const po = assetPOs.find((x) => x.id === poId);
    if (!po) return;
    const desc = `PO ${po.orderNo} — ${po.supplierName}`;
    setFormData((f) => ({
      ...f,
      name: f.name || desc,
      purchaseDate: po.orderDate?.slice(0, 10) || f.purchaseDate,
      commStartDate: po.orderDate?.slice(0, 10) || f.commStartDate,
      fiscalStartDate: po.orderDate?.slice(0, 10) || f.fiscalStartDate,
      purchasePrice: po.totalAmount > 0 ? po.totalAmount : f.purchasePrice,
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formData.name.trim() || formData.purchasePrice <= 0 || formData.commUsefulLifeYears <= 0) {
      setFormError("Mohon lengkapi nama aktiva, harga perolehan (> 0), dan umur ekonomis (> 0).");
      return;
    }
    if (formData.commResidualValue < 0 || formData.commResidualValue >= formData.purchasePrice) {
      setFormError("Nilai residu komersial harus >= 0 dan lebih kecil dari harga perolehan.");
      return;
    }
    if (
      enableFiscal &&
      (formData.fiscalUsefulLifeYears <= 0 ||
        formData.fiscalResidualValue < 0 ||
        formData.fiscalResidualValue >= formData.purchasePrice)
    ) {
      setFormError("Parameter buku fiskal tidak valid (umur > 0 dan 0 <= nilai residu < harga perolehan).");
      return;
    }

    try {
      setSubmitting(true);
      await assetsApi.createAsset({
        assetCode: formData.assetCode || undefined,
        name: formData.name.trim(),
        category: formData.category,
        location: formData.location,
        purchaseDate: formData.purchaseDate,
        purchasePrice: Number(formData.purchasePrice),
        usefulLifeYears: Number(formData.commUsefulLifeYears),
        fundingSource: formData.fundingSource,
        commercialBook: {
          depreciationMethod: "straight_line",
          usefulLifeYears: Number(formData.commUsefulLifeYears),
          residualValue: Number(formData.commResidualValue),
          residualValueBasis:
            formData.commResidualValue > 0 && formData.commResidualBasis === "zero_value"
              ? "estimated_resale"
              : formData.commResidualBasis,
          residualValueNotes: formData.commResidualNotes || undefined,
          depreciationStartDate: formData.commStartDate || formData.purchaseDate,
          depreciationFrequency: formData.commFrequency,
        },
        fiscalBook: enableFiscal
          ? {
              depreciationMethod: "straight_line",
              usefulLifeYears: Number(formData.fiscalUsefulLifeYears),
              residualValue: Number(formData.fiscalResidualValue),
              residualValueBasis: formData.fiscalResidualValue > 0 ? "estimated_resale" : "zero_value",
              depreciationStartDate: formData.fiscalStartDate || formData.purchaseDate,
              depreciationFrequency: formData.fiscalFrequency,
              fiscalGroup: formData.fiscalGroup || undefined,
            }
          : undefined,
      });
      setIsCreateOpen(false);
      resetForm();
      fetchAssets();
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : "Gagal menambahkan aktiva");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecalculateAll = async () => {
    const ok = await confirm({
      title: "Sinkronisasi Nilai Buku Aktiva",
      message: "Hitung ulang saldo akumulasi dan nilai buku dari histori posting penyusutan untuk semua aktiva?",
      variant: "warning",
      confirmText: "Sinkronisasi",
    });
    if (!ok) return;
    try {
      setLoading(true);
      await assetsApi.recalculateAllDepreciation();
      fetchAssets();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal menghitung ulang depresiasi");
      setLoading(false);
    }
  };

  const commDepreciable = Math.max(0, (Number(formData.purchasePrice) || 0) - (Number(formData.commResidualValue) || 0));
  const commAnnual = formData.commUsefulLifeYears > 0 ? commDepreciable / formData.commUsefulLifeYears : 0;
  const commMonthly = commAnnual / 12;

  const totalAssets = assets.length;
  const totalCost = assets.reduce((sum, a) => sum + (Number(a.purchasePrice) || 0), 0);
  const totalBookValue = assets.reduce((sum, a) => sum + (Number(a.currentBookValue) || 0), 0);
  const totalAccumDepr = assets.reduce((sum, a) => sum + (Number(a.accumulatedDepreciation) || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daftar Aktiva Tetap"
        description="Kelola master aktiva tetap, nilai residu, buku komersial & fiskal, serta inventaris perusahaan"
      >
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRecalculateAll} disabled={loading}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Sinkronkan Nilai Buku
          </Button>
          <Button
            variant="gradient"
            size="sm"
            onClick={() => {
              resetForm();
              setIsCreateOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Tambah Aktiva
          </Button>
        </div>
      </PageHeader>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Overview Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">Total Aktiva</div>
            <div className="mt-1 text-2xl font-bold text-foreground">{totalAssets}</div>
          </CardContent>
        </Card>
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">Total Harga Perolehan</div>
            <div className="mt-1 text-2xl font-bold text-foreground">
              <MoneyDisplay amount={totalCost} />
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">Total Akumulasi Penyusutan</div>
            <div className="mt-1 text-2xl font-bold text-amber-700">
              <MoneyDisplay amount={totalAccumDepr} className="text-amber-700" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">Total Nilai Buku (Komersial)</div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">
              <MoneyDisplay amount={totalBookValue} className="text-emerald-700" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cari kode, nama, atau lokasi aktiva..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Table List */}
      <Card className="overflow-hidden border-border bg-white shadow-xs">
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/60 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama Aktiva</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Umur / Frek.</th>
                <th className="px-4 py-3 text-right">Harga Perolehan</th>
                <th className="px-4 py-3 text-right">Nilai Residu</th>
                <th className="px-4 py-3 text-right">Akumulasi</th>
                <th className="px-4 py-3 text-right">Nilai Buku</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-white">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-muted-foreground">
                    Memuat data aktiva...
                  </td>
                </tr>
              ) : assets.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-muted-foreground">
                    <Building2 className="mx-auto h-8 w-8 text-muted-foreground/50 mb-2" />
                    Belum ada data aktiva tetap.
                  </td>
                </tr>
              ) : (
                assets.map((item) => {
                  const comm = item.books?.commercial;
                  const residual = comm?.residualValue ?? item.residualValue ?? 0;
                  const freq = comm?.depreciationFrequency ?? item.depreciationFrequency ?? "monthly";
                  const isActive = item.status === "In Use";
                  const isDisposed = item.status === "Disposed";
                  return (
                    <tr key={item.id} className="hover:bg-brand-tint/40 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-semibold">
                        <Link href={`/assets/${item.id}`} className="text-brand-indigo hover:text-brand-primary hover:underline">
                          {item.assetCode || "-"}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Link href={`/assets/${item.id}`} className="font-semibold text-foreground hover:text-brand-indigo hover:underline">
                          {item.name}
                        </Link>
                        <div className="text-[11px] text-muted-foreground">
                          {item.location || "-"} • {item.purchaseDate?.slice(0, 10)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {categoryLabel(item.category)}
                      </td>
                      <td className="px-4 py-3 text-xs text-foreground">
                        <div>{item.usefulLifeYears} th • {freqLabel(freq)}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {item.books?.fiscal ? `Fiskal: ${item.books.fiscal.usefulLifeYears} th` : "Hanya Komersial"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-foreground">
                        <MoneyDisplay amount={item.purchasePrice} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <MoneyDisplay amount={residual} className="text-brand-indigo" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <MoneyDisplay amount={item.accumulatedDepreciation} className="text-amber-700" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <MoneyDisplay amount={item.currentBookValue} className="text-emerald-700 font-bold" />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : isDisposed
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {ASSET_STATUS_LABELS[item.status] ?? item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                        {!isDisposed && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 text-xs"
                            onClick={() => setEditingAssetId(item.id)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                        )}
                        <Link href={`/assets/${item.id}`}>
                          <Button variant="outline" size="sm" className="h-7 gap-1 text-xs">
                            <Eye className="h-3.5 w-3.5" />
                            Detail
                          </Button>
                        </Link>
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

      {/* Modal Tambah Aktiva */}
      <GlobalModal
        open={isCreateOpen}
        onOpenChange={(next) => {
          if (!submitting) setIsCreateOpen(next);
        }}
        size="2xl"
        title="Tambah Aktiva Tetap Baru"
        description="Nilai residu dan parameter penyusutan dapat dipisahkan antara buku komersial (GL) dan buku fiskal (pajak)."
        dismissible={!submitting}
      >
        <div>

            {formError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-5">
              {/* Section 1: Master Asset & Perolehan */}
              <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  1. Informasi Perolehan (Acquisition)
                </div>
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-foreground">Kode Aktiva (Otomatis jika dikosongkan)</label>
                    <Input
                      placeholder="Otomatis berurutan, mis. AST-MCH-002"
                      value={formData.assetCode}
                      onChange={(e) => setFormData({ ...formData, assetCode: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground">Nama Aktiva *</label>
                    <Input
                      placeholder="Contoh: Mesin Produksi CNC"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                      className="mt-1"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-foreground">Kategori *</label>
                    <CategorySelect
                      value={formData.category}
                      onChange={(v) => setFormData({ ...formData, category: v })}
                      categories={categories}
                      onCategoriesChanged={reloadCategories}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground">Lokasi</label>
                    <LocationSelect value={formData.location || ""} onChange={(v) => setFormData({ ...formData, location: v })} />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-foreground">Tanggal Perolehan</label>
                    <Input
                      type="date"
                      value={formData.purchaseDate}
                      onChange={(e) => {
                        const d = e.target.value;
                        setFormData((prev) => ({
                          ...prev,
                          purchaseDate: d,
                          commStartDate: prev.commStartDate === prev.purchaseDate ? d : prev.commStartDate,
                          fiscalStartDate: prev.fiscalStartDate === prev.purchaseDate ? d : prev.fiscalStartDate,
                        }));
                      }}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground">Harga Perolehan (Rp) *</label>
                    <Input
                      type="number"
                      min="0"
                      value={formData.purchasePrice || ""}
                      onChange={(e) => setFormData({ ...formData, purchasePrice: Number(e.target.value) })}
                      required
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground">Sumber Pembiayaan</label>
                    <select
                      className={selectClass}
                      value={formData.fundingSource}
                      onChange={(e) => setFormData({ ...formData, fundingSource: e.target.value as AssetFundingSource })}
                    >
                      <option value="cash">Kas / Bank</option>
                      <option value="payable">Hutang Usaha</option>
                      <option value="equity">Modal / Ekuitas</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 2: Commercial Book */}
              <div className="space-y-3 rounded-xl border border-brand-primary/30 bg-brand-tint/50 p-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-wide text-brand-indigo">
                    2. Buku Komersial (PSAK 16 — Posting ke Buku Besar)
                  </div>
                  <span className="rounded-md bg-white border border-brand-primary/30 px-2 py-0.5 text-[11px] font-semibold text-brand-indigo">
                    Straight Line
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-foreground">Umur Ekonomis (Tahun) *</label>
                    <Input
                      type="number"
                      min="1"
                      max="100"
                      value={formData.commUsefulLifeYears}
                      onChange={(e) => setFormData({ ...formData, commUsefulLifeYears: Number(e.target.value) })}
                      required
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground">Nilai Residu (Rp)</label>
                    <Input
                      type="number"
                      min="0"
                      value={formData.commResidualValue || ""}
                      placeholder="0"
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setFormData((prev) => ({
                          ...prev,
                          commResidualValue: val,
                          commResidualBasis:
                            val === 0
                              ? "zero_value"
                              : prev.commResidualBasis === "zero_value"
                              ? "estimated_resale"
                              : prev.commResidualBasis,
                        }));
                      }}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground">Pendekatan Nilai Residu</label>
                    <select
                      className={selectClass}
                      value={formData.commResidualBasis}
                      onChange={(e) => setFormData({ ...formData, commResidualBasis: e.target.value as ResidualValueBasis })}
                    >
                      {RESIDUAL_VALUE_BASES.map((b) => (
                        <option key={b.value} value={b.value}>{b.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-foreground">Tanggal Mulai Penyusutan</label>
                    <Input
                      type="date"
                      value={formData.commStartDate}
                      onChange={(e) => setFormData({ ...formData, commStartDate: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground">Frekuensi Penyusutan</label>
                    <select
                      className={selectClass}
                      value={formData.commFrequency}
                      onChange={(e) => setFormData({ ...formData, commFrequency: e.target.value as DepreciationFrequency })}
                    >
                      {DEPRECIATION_FREQUENCIES.map((f) => (
                        <option key={f.value} value={f.value}>{f.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground">Catatan Estimasi Residu</label>
                    <Input
                      placeholder="Contoh: Estimasi tim engineering"
                      value={formData.commResidualNotes}
                      onChange={(e) => setFormData({ ...formData, commResidualNotes: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                </div>

                {/* Live Straight-Line Preview */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-lg bg-white p-3 border border-border text-xs">
                  <div>
                    <div className="text-muted-foreground">Nilai yang Disusutkan</div>
                    <div className="font-bold text-foreground"><MoneyDisplay amount={commDepreciable} /></div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Penyusutan / Tahun</div>
                    <div className="font-bold text-foreground"><MoneyDisplay amount={Math.round(commAnnual)} /></div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Penyusutan / Bulan</div>
                    <div className="font-bold text-brand-indigo"><MoneyDisplay amount={Math.round(commMonthly)} className="text-brand-indigo" /></div>
                  </div>
                </div>
              </div>

              {/* Section 3: Fiscal Book */}
              <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableFiscal}
                      onChange={(e) => setEnableFiscal(e.target.checked)}
                    />
                    3. Buku Fiskal (UU PPh — Non-GL untuk Koreksi Fiskal)
                  </label>
                </div>
                {enableFiscal && (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label className="text-xs font-semibold text-foreground">Kelompok Harta Fiskal</label>
                      <select
                        className={selectClass}
                        value={formData.fiscalGroup}
                        onChange={(e) => {
                          const grp = FISCAL_GROUPS.find((g) => g.value === e.target.value);
                          setFormData((prev) => ({
                            ...prev,
                            fiscalGroup: e.target.value,
                            fiscalUsefulLifeYears: grp && grp.years > 0 ? grp.years : prev.fiscalUsefulLifeYears,
                          }));
                        }}
                      >
                        {FISCAL_GROUPS.map((g) => (
                          <option key={g.value} value={g.value}>{g.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-foreground">Umur Fiskal (Th)</label>
                      <Input
                        type="number"
                        min="1"
                        max="100"
                        value={formData.fiscalUsefulLifeYears}
                        onChange={(e) => setFormData({ ...formData, fiscalUsefulLifeYears: Number(e.target.value) })}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-foreground">Nilai Residu Fiskal</label>
                      <Input
                        type="number"
                        min="0"
                        value={formData.fiscalResidualValue || ""}
                        placeholder="0"
                        onChange={(e) => setFormData({ ...formData, fiscalResidualValue: Number(e.target.value) || 0 })}
                        className="mt-1"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)} disabled={submitting}>
                  Batal
                </Button>
                <Button type="submit" variant="gradient" disabled={submitting}>
                  {submitting ? "Menyimpan..." : "Simpan Aktiva"}
                </Button>
              </div>
            </form>
        </div>
      </GlobalModal>
    </div>
  );
}
