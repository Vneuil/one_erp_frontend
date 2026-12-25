"use client";

import { SHOW_PRICE_IN_PRODUCT_MASTER } from "@/lib/roles";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Edit, Warehouse, History, Award, Box, Coins, PackageCheck, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatNumber } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { CountrySelect } from "@/components/shared/country-select";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import {
  productsApi,
  isProductActive,
  uniqueByName, productCategoriesApi,
  unitsOfMeasureApi,
  certificationsApi,
  CertificationItem,
  PRODUCT_ITEM_TYPES,
} from "@/lib/api/products";
import { currencyApi, CurrencyItem } from "@/lib/api/currency";
import { inventoryApi, isWarehouseActive } from "@/lib/api/inventory";
import { fetchAllPages } from "@/lib/api/pagination";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigationAccess } from "@/providers/navigation-access";
import { useConfirm, useAlert } from "@/components/shared/confirm-modal";
import { ProductUnitFields } from "@/components/shared/product-unit-fields";

export default function ProductDetailPage() {
  const params = useParams();
  return (
    <React.Suspense fallback={<p>Memuat detail barang...</p>}>
      <ProductDetail key={String(params.id)} />
    </React.Suspense>
  );
}

function ProductDetail() {
  const confirm = useConfirm();
  const alert = useAlert();
  const { canViewPrices } = useNavigationAccess();
  const params = useParams();
  const productId = params.id as string;

  const queryClient = useQueryClient();
  const productQuery = useQuery({
    queryKey: ["product", productId],
    queryFn: async () => {
      const response = await productsApi.getById(productId);
      if (!response.data) throw new Error("Barang tidak ditemukan.");
      return response.data;
    },
  });
  const stockQuery = useQuery({
    queryKey: ["product-stock", productId],
    queryFn: async () =>
      (await fetchAllPages(inventoryApi.listStockLevels)).filter((item) => item.productId === productId),
    enabled: !!productQuery.data,
  });
  const movementsQuery = useQuery({
    queryKey: ["product-movements", productId],
    queryFn: async () =>
      (await fetchAllPages(inventoryApi.listMovements))
        .filter((item) => item.productId === productId)
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
        .slice(0, 20),
    enabled: !!productQuery.data,
  });
  const categoriesQuery = useQuery({
    queryKey: ["product-categories"],
    queryFn: async () => uniqueByName((await productCategoriesApi.list()).data || []),
  });
  const unitsQuery = useQuery({
    queryKey: ["units-of-measure"],
    queryFn: async () => (await unitsOfMeasureApi.list()).data,
  });
  const warehousesQuery = useQuery({
    queryKey: ["warehouses"],
    queryFn: async () => (await fetchAllPages(inventoryApi.listWarehouses)).filter(isWarehouseActive),
  });
  const certsQuery = useQuery({
    queryKey: ["product-certifications"],
    queryFn: async () => (await certificationsApi.list()).data,
  });
  const currenciesQuery = useQuery({
    queryKey: ["currencies"],
    queryFn: async () => (await currencyApi.list()).data,
  });

  const [editFields, setEditFields] = React.useState<
    Partial<{
      sku: string;
      barcode: string;
      category: string;
      itemType: string;
      unit: string;
      density: number;
      purchaseUnit: string;
      purchaseUnitSize: number;
      grade: string;
      currency: string;
      dimensionLength: number;
      dimensionWidth: number;
      dimensionHeight: number;
      packagingType: string;
      packagingSpec: string;
      hsCode: string;
      countryOfOrigin: string;
      remarks: string;
    }>
  >({});
  const [editGrade, setEditGrade] = React.useState("");
  const [editSelectedCerts, setEditSelectedCerts] = React.useState<string[]>([]);
  const [bufferWarehouse, setBufferWarehouse] = React.useState("");
  const [bufferMin, setBufferMin] = React.useState("");
  const [bufferMax, setBufferMax] = React.useState("");
  const [bufferSaving, setBufferSaving] = React.useState(false);
  const [bufferMessage, setBufferMessage] = React.useState("");

  const saveBuffer = async () => {
    const minStock = Number(bufferMin),
      maxStock = Number(bufferMax);
    if (
      !bufferWarehouse ||
      bufferMin === "" ||
      bufferMax === "" ||
      !Number.isSafeInteger(minStock) ||
      !Number.isSafeInteger(maxStock) ||
      minStock < 0 ||
      maxStock < 0 ||
      (maxStock > 0 && minStock > maxStock)
    ) {
      setBufferMessage("Pilih gudang dan isi batas stok bulat yang valid; maksimum 0 berarti tanpa batas.");
      return;
    }
    setBufferSaving(true);
    setBufferMessage("");
    try {
      await inventoryApi.setBufferStock({ productId, warehouseId: bufferWarehouse, minStock, maxStock });
      await stockQuery.refetch();
      setBufferMessage("Safety stock berhasil disimpan.");
    } catch (error) {
      setBufferMessage(error instanceof Error ? error.message : "Gagal menyimpan safety stock.");
    } finally {
      setBufferSaving(false);
    }
  };

  const product = productQuery.data;
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [editName, setEditName] = React.useState<string | null>(null);
  const [editStatus, setEditStatus] = React.useState<string>("Active");
  const [editCostPrice, setEditCostPrice] = React.useState<string | null>(null);
  const [editSellingPrice, setEditSellingPrice] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const handleOpenEdit = React.useCallback(() => {
    if (!product) return;
    setEditFields({
      sku: product.sku,
      barcode: product.barcode || "",
      category: product.category,
      unit: product.unit,
      density: product.density || 0,
      purchaseUnit: product.purchaseUnit || "",
      purchaseUnitSize: product.purchaseUnitSize || 0,
      grade: product.grade || "",
      currency: product.currency || "IDR",
      dimensionLength: product.dimensionLength || 0,
      dimensionWidth: product.dimensionWidth || 0,
      dimensionHeight: product.dimensionHeight || 0,
      packagingType: product.packagingType || "",
      packagingSpec: product.packagingSpec || "",
      hsCode: product.hsCode || "",
      countryOfOrigin: product.countryOfOrigin || "",
      remarks: product.remarks || "",
    });
    setEditGrade(product.grade || "");
    const parsedCerts = (product.certifications || "")
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);
    setEditSelectedCerts(parsedCerts);
    setBufferWarehouse("");
    setBufferMessage("");
    setEditName(product.name);
    setEditStatus(isProductActive(product) ? "Active" : "Inactive");
    setEditCostPrice(String(product.costPrice || 0));
    setEditSellingPrice(String(product.sellingPrice || 0));
    setSaveError(null);
    setIsEditOpen(true);
  }, [product]);

  const handleToggleStatus = async () => {
    if (!product) return;
    const active = isProductActive(product);
    const ok = await confirm({
      title: active ? "Nonaktifkan Produk" : "Aktifkan Produk",
      message: active
        ? `Nonaktifkan produk "${product.name}" (${product.sku})? Produk ini akan disembunyikan dari tabel katalog aktif dan seluruh pilihan transaksi (Quotation, PO Masuk, PI, SO, PR/PO). Riwayat transaksi tetap tersimpan.`
        : `Aktifkan kembali produk "${product.name}" (${product.sku})? Produk ini akan kembali muncul di tabel katalog dan pilihan transaksi.`,
      confirmText: active ? "Nonaktifkan" : "Aktifkan",
      variant: active ? "destructive" : "default",
    });
    if (!ok) return;

    const newStatus = active ? "Inactive" : "Active";
    try {
      const res = await productsApi.setStatus(product.id, newStatus);
      queryClient.setQueryData(["product", productId], res.data);
    } catch (err) {
      await alert({
        title: "Gagal Mengubah Status",
        message: "Gagal mengubah status produk: " + (err instanceof Error ? err.message : "Kesalahan server"),
        variant: "destructive",
      });
    }
  };

  const toggleEditCert = (code: string) => {
    setEditSelectedCerts((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const costPrice = Number(editCostPrice ?? product?.costPrice ?? 0);
    const sellingPrice = Number(editSellingPrice ?? product?.sellingPrice ?? 0);
    if (!(editName ?? product?.name ?? "").trim() || !Number.isFinite(costPrice) || costPrice < 0 || !Number.isFinite(sellingPrice) || sellingPrice < 0) {
      setSaveError("Isi nama barang dan harga yang valid.");
      return;
    }
    setIsSaving(true);
    setSaveError(null);
    try {
      const certificationsStr = editSelectedCerts.join(", ");
      const response = await productsApi.update(productId, {
        name: (editName ?? product?.name ?? "").trim(),
        costPrice,
        sellingPrice,
        status: editStatus,
        grade: editGrade || undefined,
        certifications: certificationsStr || undefined,
        ...editFields,
        itemType: editFields.itemType || undefined,
      });
      queryClient.setQueryData(["product", productId], response.data);
      setIsEditOpen(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Gagal menyimpan barang.");
    } finally {
      setIsSaving(false);
    }
  };

  if (!product || productQuery.isError) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline">
          <Link href="/master-data/products">Back to Products</Link>
        </Button>
        {productQuery.isError ? (
          <div role="alert">
            <p>{productQuery.error.message}</p>
            <Button onClick={() => productQuery.refetch()}>Retry</Button>
          </div>
        ) : (
          <p role="status">Memuat detail barang...</p>
        )}
      </div>
    );
  }

  const certList = (product.certifications || "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);

  // Grade Mutu hanya relevan untuk gula kelapa; tetap tampil bila produk sudah punya grade.
  const showGrade =
    !!product?.grade || /gula|sugar/i.test(`${editName ?? product?.name ?? ""} ${editFields.category || product?.category || ""}`);
  const isPackagingCategory =
    (editFields.category || product.category || "").toLowerCase().includes("pack") ||
    (editFields.category || product.category || "").toLowerCase().includes("kemas");

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="h-8 gap-1 text-xs">
          <Link href="/master-data/products">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Products
          </Link>
        </Button>
      </div>

      <PageHeader
        title={product.name}
        description={`SKU: ${product.sku} • Barcode: ${product.barcode || "—"} • Kategori: ${product.category} • Satuan: ${product.unit}${
          product.grade ? ` • Grade: ${product.grade}` : ""
        }${product.currency ? ` • Mata Uang: ${product.currency}` : ""}`}
      >
        <StatusBadge
          status={isProductActive(product) ? "active" : "inactive"}
          label={isProductActive(product) ? "Aktif" : "Non-Aktif"}
        />
        <Button
          variant="outline"
          size="sm"
          className={`h-9 gap-1.5 text-xs font-semibold ${
            isProductActive(product)
              ? "text-rose-700 hover:bg-rose-50 border-rose-300"
              : "text-emerald-700 hover:bg-emerald-50 border-emerald-300"
          }`}
          onClick={handleToggleStatus}
        >
          <Power className="h-3.5 w-3.5" />
          {isProductActive(product) ? "Nonaktifkan Produk" : "Aktifkan Produk"}
        </Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleOpenEdit}>
          <Edit className="h-3.5 w-3.5" /> Edit Product
        </Button>
      </PageHeader>

      {/* Metric Cards (Feedback 4: completely hide prices if no permission, never show '*** Rahasia') */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground font-semibold uppercase">Total Stock</span>
            <p className="text-xl font-bold text-foreground mt-1">
              {formatNumber(product.stock)} {product.unit}
            </p>
          </CardContent>
        </Card>

        {(SHOW_PRICE_IN_PRODUCT_MASTER || canViewPrices("products")) && (
          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-muted-foreground font-semibold uppercase">Cost Price</span>
              <p className="text-xl font-bold text-foreground mt-1">
                <MoneyDisplay amount={product.costPrice} currency={product.currency || "IDR"} />
              </p>
            </CardContent>
          </Card>
        )}

        {(SHOW_PRICE_IN_PRODUCT_MASTER || canViewPrices("products")) && (
          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-muted-foreground font-semibold uppercase">Selling Price</span>
              <p className="text-xl font-bold text-brand-primary mt-1">
                <MoneyDisplay amount={product.sellingPrice} currency={product.currency || "IDR"} highlight />
              </p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground font-semibold uppercase">Safety Stock</span>
            <p className="text-xl font-bold text-foreground mt-1">
              {product.safetyStock
                ? `${formatNumber(product.safetyStock)} ${product.unit}`
                : stockQuery.isError
                ? "Tidak tersedia"
                : stockQuery.isPending
                ? "Memuat..."
                : stockQuery.data.length
                ? `${formatNumber(stockQuery.data.reduce((sum, item) => sum + item.minStock, 0))} ${product.unit}`
                : "Belum diatur"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Product Specs Card (Certifications & Packaging Specs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Certifications Overview */}
        <Card>
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Award className="h-4 w-4 text-emerald-600" />
              Sertifikasi Produk
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            {certList.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">Tanpa Sertifikasi (Non-Certified)</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {certList.map((c) => (
                  <span
                    key={c}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold uppercase bg-emerald-100 text-emerald-800 border border-emerald-200"
                  >
                    <PackageCheck className="h-3 w-3 text-emerald-600" />
                    {c}
                  </span>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Packaging or Spec Overview */}
        <Card>
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Box className="h-4 w-4 text-amber-600" />
              Spesifikasi Kemasan / Dimensi
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-2 text-xs">
            {product.dimensionLength || product.dimensionWidth || product.dimensionHeight ? (
              <div className="flex items-center justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Ukuran Dimensi (PxLxT):</span>
                <span className="font-semibold text-foreground">
                  {product.dimensionLength || 0} × {product.dimensionWidth || 0} × {product.dimensionHeight || 0} cm
                </span>
              </div>
            ) : null}

            {product.packagingType && (
              <div className="flex items-center justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Tipe Kemasan:</span>
                <span className="font-semibold text-foreground">{product.packagingType}</span>
              </div>
            )}

            {product.packagingSpec && (
              <div className="flex items-center justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Spesifikasi Gelombang / Layer:</span>
                <span className="font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded text-[11px]">
                  {product.packagingSpec}
                </span>
              </div>
            )}

            {product.remarks && (
              <div className="py-1">
                <span className="text-muted-foreground block">Catatan / Remark:</span>
                <p className="font-normal text-foreground mt-0.5">{product.remarks}</p>
              </div>
            )}

            {!product.packagingSpec && !product.dimensionLength && !product.remarks && (
              <p className="text-muted-foreground italic">Tidak ada spesifikasi kemasan khusus.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tabs View */}
      <Tabs defaultValue="warehouse">
        <TabsList>
          <TabsTrigger value="warehouse">Warehouse Breakdown</TabsTrigger>
          <TabsTrigger value="movements">Recent Stock Movements</TabsTrigger>
        </TabsList>

        <TabsContent value="warehouse">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Warehouse className="h-4 w-4 text-brand-primary" /> Stock by Warehouse
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Warehouse Name</TableHead>
                    <TableHead className="text-right">Reserved Qty</TableHead>
                    <TableHead className="text-right">Available Qty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stockQuery.isPending && (
                    <TableRow>
                      <TableCell colSpan={3}>Memuat stok gudang...</TableCell>
                    </TableRow>
                  )}
                  {stockQuery.isError && (
                    <TableRow>
                      <TableCell colSpan={3}>
                        <span role="alert">{stockQuery.error.message}</span>{" "}
                        <Button variant="outline" onClick={() => stockQuery.refetch()}>
                          Retry
                        </Button>
                      </TableCell>
                    </TableRow>
                  )}
                  {stockQuery.isSuccess && !stockQuery.data.length && (
                    <TableRow>
                      <TableCell colSpan={3}>Belum ada stok gudang untuk barang ini.</TableCell>
                    </TableRow>
                  )}
                  {!stockQuery.isError &&
                    stockQuery.data?.map((w) => (
                      <TableRow key={w.id}>
                        <TableCell className="font-semibold text-xs text-foreground">{w.warehouseName}</TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {formatNumber(w.reserved)} {product.unit}
                        </TableCell>
                        <TableCell className="text-right font-bold text-xs">
                          {formatNumber(w.available)} {product.unit}
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movements">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <History className="h-4 w-4 text-brand-primary" /> Audit Trail & Movements
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Movement Type</TableHead>
                    <TableHead>Reference Document</TableHead>
                    <TableHead>Warehouse</TableHead>
                    <TableHead>Logged By</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movementsQuery.isPending && (
                    <TableRow>
                      <TableCell colSpan={6}>Memuat mutasi stok...</TableCell>
                    </TableRow>
                  )}
                  {movementsQuery.isError && (
                    <TableRow>
                      <TableCell colSpan={6}>
                        <span role="alert">{movementsQuery.error.message}</span>{" "}
                        <Button variant="outline" onClick={() => movementsQuery.refetch()}>
                          Retry
                        </Button>
                      </TableCell>
                    </TableRow>
                  )}
                  {movementsQuery.isSuccess && !movementsQuery.data.length && (
                    <TableRow>
                      <TableCell colSpan={6}>Belum ada mutasi stok untuk barang ini.</TableCell>
                    </TableRow>
                  )}
                  {!movementsQuery.isError &&
                    movementsQuery.data?.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="text-xs text-muted-foreground">
                          {m.createdAt ? new Date(m.createdAt).toLocaleString("id-ID") : "—"}
                        </TableCell>
                        <TableCell className="text-xs font-semibold text-foreground">{m.type}</TableCell>
                        <TableCell className="font-mono text-xs text-brand-indigo">{m.reference || "—"}</TableCell>
                        <TableCell className="text-xs">{m.warehouseName || "—"}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{m.createdBy || "—"}</TableCell>
                        <TableCell
                          className={`text-right font-bold text-xs ${
                            m.quantity >= 0 ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {m.quantity > 0 ? "+" : ""}
                          {formatNumber(m.quantity)} {product.unit}
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit Dialog */}
      <GlobalModal
        open={isEditOpen}
        onOpenChange={(open) => {
          if (!isSaving && !bufferSaving) setIsEditOpen(open);
        }}
        dismissible={!isSaving && !bufferSaving}
        size="2xl"
        title="Edit Product"
        bodyClassName="space-y-4"
      >
          <form onSubmit={handleEditProduct} className="space-y-4">
            {saveError && (
              <p role="alert" className="text-sm text-rose-700">
                {saveError}
              </p>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Nama Produk *</label>
              <Input
                value={editName ?? product.name}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs font-medium">
                Kode Produk
                <Input value={product.sku} readOnly disabled className="font-mono" />
                <span className="text-[10px] text-muted-foreground">Dibuat otomatis, tidak dapat diubah.</span>
              </label>
              <label className="text-xs font-medium">
                Barcode
                <Input
                  value={editFields.barcode ?? product.barcode ?? ""}
                  onChange={(e) => setEditFields((current) => ({ ...current, barcode: e.target.value }))}
                  maxLength={100}
                />
              </label>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium">Kategori *</label>
                  <Link
                    href="/master-data/categories-units"
                    target="_blank"
                    className="text-[10px] text-brand-primary hover:underline"
                  >
                    + Kelola
                  </Link>
                </div>
                <select
                  className="h-10 w-full rounded-lg border px-3 bg-white text-xs"
                  value={editFields.category ?? product.category}
                  onChange={(e) => setEditFields((current) => ({ ...current, category: e.target.value }))}
                  required
                  disabled={categoriesQuery.isPending}
                >
                  {product.category && (
                    <option value={product.category}>{product.category}</option>
                  )}
                  {categoriesQuery.data
                    ?.filter((item) => item.name !== product.category)
                    .map((item) => (
                      <option key={item.id} value={item.name}>
                        {item.path ?? item.name}
                      </option>
                    ))}
                </select>
              </div>
              <label className="text-xs font-medium">
                Kategori 2
                <select
                  className="h-10 w-full rounded-lg border px-3 bg-white"
                  value={editFields.itemType ?? product.itemType ?? ""}
                  onChange={(e) => setEditFields((current) => ({ ...current, itemType: e.target.value }))}
                >
                  <option value="">—</option>
                  {PRODUCT_ITEM_TYPES.map((t) => (
                    <option key={t.code} value={t.code}>{t.label}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium">
                UoM / Satuan *
                <select
                  className="h-10 w-full rounded-lg border px-3 bg-white"
                  value={editFields.unit ?? product.unit}
                  onChange={(e) => setEditFields((current) => ({ ...current, unit: e.target.value }))}
                  required
                  disabled={unitsQuery.isPending || unitsQuery.isError}
                >
                  <option value={product.unit}>{product.unit}</option>
                  {unitsQuery.data
                    ?.filter((item) => (item.symbol || item.name) !== product.unit)
                    .map((item) => (
                      <option key={item.id} value={item.symbol || item.name}>
                        {item.name} ({item.symbol || item.name})
                      </option>
                    ))}
                </select>
              </label>
            </div>

            <ProductUnitFields
              unit={editFields.unit ?? product.unit}
              density={String(editFields.density ?? product.density ?? "")}
              purchaseUnit={editFields.purchaseUnit ?? product.purchaseUnit ?? ""}
              purchaseUnitSize={String(editFields.purchaseUnitSize ?? product.purchaseUnitSize ?? "")}
              onChange={(patch) =>
                setEditFields((current) => ({
                  ...current,
                  ...(patch.density !== undefined ? { density: Number(patch.density) || 0 } : {}),
                  ...(patch.purchaseUnit !== undefined ? { purchaseUnit: patch.purchaseUnit } : {}),
                  ...(patch.purchaseUnitSize !== undefined ? { purchaseUnitSize: Number(patch.purchaseUnitSize) || 0 } : {}),
                }))
              }
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {showGrade && (
              <label className="text-xs font-medium">
                Grade Mutu Gula Kelapa
                <select
                  className="h-10 w-full rounded-lg border px-3 bg-white"
                  value={editGrade}
                  onChange={(e) => setEditGrade(e.target.value)}
                >
                  <option value="">Tanpa Grade</option>
                  <option value="A">Grade A (Super/Premium)</option>
                  <option value="B">Grade B (Standar)</option>
                  <option value="C">Grade C (Off-grade/Lokal)</option>
                  <option value="Reject">Reject / Rework</option>
                </select>
              </label>
              )}

              <label className="text-xs font-medium">
                Mata Uang Acuan
                <select
                  className="h-10 w-full rounded-lg border px-3 bg-white"
                  value={editFields.currency ?? product.currency ?? "IDR"}
                  onChange={(e) => setEditFields((current) => ({ ...current, currency: e.target.value }))}
                >
                  {currenciesQuery.data?.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                  {!currenciesQuery.data?.some((c) => c.code === "IDR") && <option value="IDR">IDR</option>}
                  {!currenciesQuery.data?.some((c) => c.code === "USD") && <option value="USD">USD</option>}
                  {!currenciesQuery.data?.some((c) => c.code === "CNY") && <option value="CNY">CNY</option>}
                </select>
              </label>

              <label className="text-xs font-medium">
                Status Keaktifan
                <select
                  className="h-10 w-full rounded-lg border px-3 bg-white font-semibold"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                >
                  <option value="Active">Aktif (Tampil di Katalog &amp; Transaksi)</option>
                  <option value="Inactive">Non-Aktif (Sembunyikan dari Seluruh Tabel)</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs font-medium">
                HS Code (Ekspor / CI)
                <Input
                  value={editFields.hsCode ?? product.hsCode ?? ""}
                  onChange={(e) => setEditFields((current) => ({ ...current, hsCode: e.target.value }))}
                  placeholder="mis. 1702.90.00"
                />
              </label>
              <label className="text-xs font-medium">
                Country of Origin
                <CountrySelect
                  value={editFields.countryOfOrigin ?? product.countryOfOrigin ?? ""}
                  onChange={(name) => setEditFields((current) => ({ ...current, countryOfOrigin: name }))}
                />
              </label>
            </div>

            {(SHOW_PRICE_IN_PRODUCT_MASTER || canViewPrices("products")) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs font-medium">
                  Standard Cost Price ({editFields.currency ?? product.currency ?? "IDR"})
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={editCostPrice ?? String(product.costPrice ?? 0)}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setEditCostPrice(e.target.value)}
                    placeholder="0"
                  />
                </label>
                <label className="text-xs font-medium">
                  Standard Selling Price ({editFields.currency ?? product.currency ?? "IDR"})
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={editSellingPrice ?? String(product.sellingPrice ?? 0)}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setEditSellingPrice(e.target.value)}
                    placeholder="0"
                  />
                </label>
              </div>
            )}

            {/* Sertifikasi Selection */}
            <div className="space-y-1.5 pt-2">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5 text-emerald-600" />
                Sertifikasi Produk
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                {certsQuery.data
                  ?.filter(
                    (cert) =>
                      (cert.isActive !== false && cert.effectiveStatus !== "inactive") ||
                      editSelectedCerts.includes(cert.code)
                  )
                  .map((cert) => {
                    const isChecked = editSelectedCerts.includes(cert.code);
                    const isInactive = cert.isActive === false || cert.effectiveStatus === "inactive";
                    const isExpired = cert.effectiveStatus === "expired";
                    const isExpiring = cert.effectiveStatus === "expiring_soon";
                    return (
                      <button
                        key={cert.id}
                        type="button"
                        onClick={() => toggleEditCert(cert.code)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-all cursor-pointer ${
                          isChecked
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : isInactive
                            ? "bg-slate-100 text-slate-600 border-slate-300"
                            : "bg-white text-foreground border-border hover:border-emerald-500"
                        }`}
                      >
                        <span className="text-[10px]">{isChecked ? "✓" : "+"}</span>
                        {cert.name} ({cert.code})
                        {isInactive && (
                          <span className="text-[10px] px-1 rounded bg-slate-200 text-slate-700">Nonaktif</span>
                        )}
                        {!isInactive && isExpired && (
                          <span className="text-[10px] px-1 rounded bg-rose-100 text-rose-700">Kedaluwarsa</span>
                        )}
                        {!isInactive && isExpiring && (
                          <span className="text-[10px] px-1 rounded bg-amber-100 text-amber-800">Segera Berakhir</span>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Packaging Fields */}
            {isPackagingCategory && (
              <div className="p-3 bg-amber-50/50 rounded-lg border border-amber-200 space-y-3">
                <h4 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <Box className="h-3.5 w-3.5 text-amber-700" />
                  Spesifikasi Kemasan
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-medium">
                    Tipe Kemasan
                    <select
                      className="h-10 w-full rounded-lg border px-3 bg-white"
                      value={editFields.packagingType ?? product.packagingType ?? ""}
                      onChange={(e) => {
                        const type = e.target.value;
                        const spec = type === "Box" ? "1 Gelombang" : type === "Sak" ? "2 Layer" : "";
                        setEditFields((current) => ({ ...current, packagingType: type, packagingSpec: spec }));
                      }}
                    >
                      <option value="">-- Pilih bentuk kemasan --</option>
                      <option value="Box">Box / Karton</option>
                      <option value="Sak">Sak / Karung</option>
                      <option value="Jerigen">Jerigen</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                  </label>
                  <label className="text-xs font-medium">
                    Spesifikasi Gelombang / Layer
                    {(editFields.packagingType ?? product.packagingType) === "Box" ? (
                      <select
                        className="h-10 w-full rounded-lg border px-3 bg-white"
                        value={editFields.packagingSpec ?? product.packagingSpec ?? "1 Gelombang"}
                        onChange={(e) => setEditFields((current) => ({ ...current, packagingSpec: e.target.value }))}
                      >
                        <option value="1 Gelombang">1 Gelombang (Single Wall)</option>
                        <option value="2 Gelombang">2 Gelombang (Double Wall)</option>
                      </select>
                    ) : (editFields.packagingType ?? product.packagingType) === "Sak" ? (
                      <select
                        className="h-10 w-full rounded-lg border px-3 bg-white"
                        value={editFields.packagingSpec ?? product.packagingSpec ?? "2 Layer"}
                        onChange={(e) => setEditFields((current) => ({ ...current, packagingSpec: e.target.value }))}
                      >
                        <option value="2 Layer">2 Layer (Kraft + PE)</option>
                        <option value="3 Layer">3 Layer (Kraft + Kraft + PE)</option>
                      </select>
                    ) : (
                      <Input
                        value={editFields.packagingSpec ?? product.packagingSpec ?? ""}
                        onChange={(e) => setEditFields((current) => ({ ...current, packagingSpec: e.target.value }))}
                      />
                    )}
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="text-xs font-medium">
                    Panjang (cm)
                    <Input
                      type="number"
                      step="any"
                      min={0}
                      value={editFields.dimensionLength ?? product.dimensionLength ?? 0}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) =>
                        setEditFields((current) => ({ ...current, dimensionLength: Number(e.target.value) }))
                      }
                    />
                  </label>
                  <label className="text-xs font-medium">
                    Lebar (cm)
                    <Input
                      type="number"
                      step="any"
                      min={0}
                      value={editFields.dimensionWidth ?? product.dimensionWidth ?? 0}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) =>
                        setEditFields((current) => ({ ...current, dimensionWidth: Number(e.target.value) }))
                      }
                    />
                  </label>
                  <label className="text-xs font-medium">
                    Tinggi (cm)
                    <Input
                      type="number"
                      step="any"
                      min={0}
                      value={editFields.dimensionHeight ?? product.dimensionHeight ?? 0}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) =>
                        setEditFields((current) => ({ ...current, dimensionHeight: Number(e.target.value) }))
                      }
                    />
                  </label>
                </div>
                <label className="text-xs font-medium block">
                  Keterangan / Remark Kemasan
                  <Input
                    value={editFields.remarks ?? product.remarks ?? ""}
                    onChange={(e) => setEditFields((current) => ({ ...current, remarks: e.target.value }))}
                    placeholder="mis. Kraft coklat 150 GSM, printing logo"
                  />
                </label>
              </div>
            )}

            <GlobalModalFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving || bufferSaving}
                onClick={() => setIsEditOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isSaving || bufferSaving}>
                {isSaving ? "Menyimpan..." : "Save Changes"}
              </Button>
            </GlobalModalFooter>
          </form>

          <section className="border-t pt-4 space-y-3">
            <h3 className="font-semibold">Safety Stock per Gudang</h3>
            <p className="text-xs text-muted-foreground">
              Atur batas minimum dan maksimum per gudang. Pengaturan ini disimpan dengan tombol terpisah dan tidak
              mengubah stok fisik.
            </p>
            <fieldset
              disabled={
                bufferSaving ||
                stockQuery.isPending ||
                stockQuery.isError ||
                warehousesQuery.isPending ||
                warehousesQuery.isError
              }
              className="space-y-3"
            >
              <label className="text-xs font-medium">
                Gudang
                <select
                  className="h-10 w-full rounded-lg border px-3 bg-white"
                  value={bufferWarehouse}
                  onChange={(e) => {
                    setBufferWarehouse(e.target.value);
                    setBufferMessage("");
                    const level = stockQuery.data?.find((item) => item.warehouseId === e.target.value);
                    setBufferMin(String(level?.minStock ?? 0));
                    setBufferMax(String(level?.maxStock ?? 0));
                  }}
                >
                  <option value="">Pilih gudang</option>
                  {warehousesQuery.data?.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-medium">
                  Safety Stock / Minimum ({product.unit})
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={bufferMin}
                    onChange={(e) => setBufferMin(e.target.value)}
                  />
                </label>
                <label className="text-xs font-medium">
                  Maximum ({product.unit}, 0 = tanpa batas)
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={bufferMax}
                    onChange={(e) => setBufferMax(e.target.value)}
                  />
                </label>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={!bufferWarehouse || isSaving}
                onClick={saveBuffer}
              >
                {bufferSaving ? "Menyimpan..." : "Save Safety Stock"}
              </Button>
            </fieldset>
            {(stockQuery.isError || warehousesQuery.isError) && (
              <p role="alert" className="text-sm text-rose-700">
                Gagal memuat pengaturan gudang.{" "}
                <Button
                  variant="outline"
                  onClick={() => {
                    void stockQuery.refetch();
                    void warehousesQuery.refetch();
                  }}
                >
                  Retry
                </Button>
              </p>
            )}
            {warehousesQuery.isSuccess && !warehousesQuery.data.length && (
              <p className="text-sm">Tambahkan gudang di Inventory terlebih dahulu.</p>
            )}
            {bufferMessage && (
              <p role="status" className="text-sm text-emerald-600">
                {bufferMessage}
              </p>
            )}
          </section>
      </GlobalModal>
    </div>
  );
}
