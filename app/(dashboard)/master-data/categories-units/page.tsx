"use client";

import * as React from "react";
import { ExcelImportMenu } from "@/components/shared/excel-import-menu";
import { categoryImport, unitImport } from "@/lib/import/master-imports";
import { usePermission } from "@/lib/hooks/use-permission";
import { Plus, Trash2, Pencil, Tag, Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { useConfirm, useAlert } from "@/components/shared/confirm-modal";
import {
  productCategoriesApi,
  unitsOfMeasureApi,
  ProductCategoryItem,
  UnitOfMeasureItem,
} from "@/lib/api/products";

export default function CategoriesUnitsPage() {
  const { canCreate: canImportCategory } = usePermission("product-categories");
  const { canCreate: canImportUnit } = usePermission("units-of-measure");
  const confirm = useConfirm();
  const alert = useAlert();
  const [categories, setCategories] = React.useState<ProductCategoryItem[]>([]);
  const [units, setUnits] = React.useState<UnitOfMeasureItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  // Quick inline add
  const [newCategory, setNewCategory] = React.useState("");
  const [newCategoryCode, setNewCategoryCode] = React.useState("");
  const [editCategoryCode, setEditCategoryCode] = React.useState("");
  const [newCategoryParent, setNewCategoryParent] = React.useState("");
  const [editCategoryParent, setEditCategoryParent] = React.useState("");
  const [isAddingCategory, setIsAddingCategory] = React.useState(false);
  const [newUnitName, setNewUnitName] = React.useState("");
  const [newUnitSymbol, setNewUnitSymbol] = React.useState("");
  const [isAddingUnit, setIsAddingUnit] = React.useState(false);

  // Modal Edit Category
  const [editingCategory, setEditingCategory] = React.useState<ProductCategoryItem | null>(null);
  const [editCategoryName, setEditCategoryName] = React.useState("");
  const [editCategoryError, setEditCategoryError] = React.useState<string | null>(null);
  const [isEditCategorySubmitting, setIsEditCategorySubmitting] = React.useState(false);

  // Modal Edit Unit
  const [editingUnit, setEditingUnit] = React.useState<UnitOfMeasureItem | null>(null);
  const [editUnitName, setEditUnitName] = React.useState("");
  const [editUnitSymbol, setEditUnitSymbol] = React.useState("");
  const [editUnitError, setEditUnitError] = React.useState<string | null>(null);
  const [isEditUnitSubmitting, setIsEditUnitSubmitting] = React.useState(false);

  const loadData = React.useCallback(() => {
    setIsLoading(true);
    Promise.all([productCategoriesApi.list(), unitsOfMeasureApi.list()])
      .then(([catRes, unitRes]) => {
        setCategories(catRes.data || []);
        setUnits(unitRes.data || []);
      })
      .catch((err) => {
        console.error("Failed to load categories/units", err);
        setLoadError("Gagal memuat kategori & satuan dari server.");
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    setIsAddingCategory(true);
    try {
      await productCategoriesApi.create(newCategory.trim(), newCategoryCode.trim() || undefined, newCategoryParent || undefined);
      setNewCategory("");
      setNewCategoryCode("");
      loadData();
    } catch (err) {
      await alert({
        title: "Gagal Menambah Kategori",
        message: err instanceof Error ? err.message : "Gagal menambah kategori.",
        variant: "destructive",
      });
    } finally {
      setIsAddingCategory(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Kategori",
      message: "Yakin ingin menghapus kategori ini?",
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await productCategoriesApi.remove(id);
      loadData();
    } catch (err) {
      await alert({
        title: "Gagal Menghapus Kategori",
        message: err instanceof Error ? err.message : "Gagal menghapus kategori.",
        variant: "destructive",
      });
    }
  };

  const openEditCategory = (c: ProductCategoryItem) => {
    setEditingCategory(c);
    setEditCategoryName(c.name);
    setEditCategoryCode(c.code || "");
    setEditCategoryParent(c.parentId || "");
    setEditCategoryError(null);
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editCategoryName.trim()) return;
    setIsEditCategorySubmitting(true);
    setEditCategoryError(null);
    try {
      await productCategoriesApi.update(editingCategory.id, editCategoryName.trim(), editCategoryCode.trim() || undefined, editCategoryParent);
      // Jalur dan urutan pohon dihitung server.
      loadData();
      setEditingCategory(null);
    } catch (err) {
      setEditCategoryError(err instanceof Error ? err.message : "Gagal memperbarui kategori.");
    } finally {
      setIsEditCategorySubmitting(false);
    }
  };

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnitName.trim()) return;
    setIsAddingUnit(true);
    try {
      await unitsOfMeasureApi.create(newUnitName.trim(), newUnitSymbol.trim());
      setNewUnitName("");
      setNewUnitSymbol("");
      loadData();
    } catch (err) {
      await alert({
        title: "Gagal Menambah Satuan",
        message: err instanceof Error ? err.message : "Gagal menambah satuan.",
        variant: "destructive",
      });
    } finally {
      setIsAddingUnit(false);
    }
  };

  const handleDeleteUnit = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Satuan",
      message: "Yakin ingin menghapus satuan ini?",
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await unitsOfMeasureApi.remove(id);
      loadData();
    } catch (err) {
      await alert({
        title: "Gagal Menghapus Satuan",
        message: err instanceof Error ? err.message : "Gagal menghapus satuan.",
        variant: "destructive",
      });
    }
  };

  const openEditUnit = (u: UnitOfMeasureItem) => {
    setEditingUnit(u);
    setEditUnitName(u.name);
    setEditUnitSymbol(u.symbol || "");
    setEditUnitError(null);
  };

  const handleUpdateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUnit || !editUnitName.trim()) return;
    setIsEditUnitSubmitting(true);
    setEditUnitError(null);
    try {
      await unitsOfMeasureApi.update(editingUnit.id, editUnitName.trim(), editUnitSymbol.trim());
      setUnits((prev) =>
        prev.map((u) =>
          u.id === editingUnit.id ? { ...u, name: editUnitName.trim(), symbol: editUnitSymbol.trim() } : u
        )
      );
      setEditingUnit(null);
    } catch (err) {
      setEditUnitError(err instanceof Error ? err.message : "Gagal memperbarui satuan.");
    } finally {
      setIsEditUnitSubmitting(false);
    }
  };

  // Induk yang boleh dipilih: tingkat 1-2, bukan dirinya sendiri atau turunannya.
  const parentOptions = (self?: ProductCategoryItem) =>
    categories.filter(
      (c) =>
        (c.level ?? 1) < 3 &&
        (!self || (c.id !== self.id && !(c.path ?? "").startsWith(`${self.path ?? self.name} > `)))
    );
  const parentSelectCls = "h-8 rounded-lg border border-border bg-white px-2 text-xs text-foreground";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kategori Barang & Satuan Ukuran"
        description="Kelola daftar master kategori produk dan satuan ukuran (UoM) yang dipakai di seluruh katalog barang."
      >
        <ExcelImportMenu specs={[...(canImportCategory ? [categoryImport] : []), ...(canImportUnit ? [unitImport] : [])]} onImported={loadData} />
      </PageHeader>

      {loadError && (
        <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      {isLoading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Card Kategori Barang */}
          <Card className="border-border shadow-2xs">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Tag className="h-3.5 w-3.5 text-brand-primary" />
                <span>Kategori Barang</span>
              </div>
              <form onSubmit={handleAddCategory} className="flex flex-wrap items-center gap-2">
                <div className="basis-full">
                  <Input
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="Nama kategori baru..."
                    className="h-8 text-xs"
                    disabled={isAddingCategory}
                  />
                </div>
                <Input
                  value={newCategoryCode}
                  onChange={(e) => setNewCategoryCode(e.target.value.toUpperCase())}
                  placeholder="Kode (GS)"
                  maxLength={5}
                  className="h-8 text-xs w-24 shrink-0 font-mono"
                  disabled={isAddingCategory}
                />
                <select
                  value={newCategoryParent}
                  onChange={(e) => setNewCategoryParent(e.target.value)}
                  className={`${parentSelectCls} w-36 shrink-0`}
                  disabled={isAddingCategory}
                  aria-label="Kategori induk"
                >
                  <option value="">Tanpa induk</option>
                  {parentOptions().map((c) => (
                    <option key={c.id} value={c.id}>{c.path ?? c.name}</option>
                  ))}
                </select>
                <Button
                  type="submit"
                  size="sm"
                  variant="gradient"
                  className="h-8 gap-1 text-xs font-bold shrink-0"
                  disabled={isAddingCategory || !newCategory.trim()}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isAddingCategory ? "Menambah..." : "Tambah"}
                </Button>
              </form>
              <div className="space-y-1.5 max-h-80 overflow-y-auto">
                {categories.length === 0 && (
                  <p className="text-xs text-muted-foreground py-4 text-center">Belum ada kategori.</p>
                )}
                {categories.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border border-border/70 bg-slate-50/40 text-xs"
                    style={{ marginLeft: ((c.level ?? 1) - 1) * 20 }}
                  >
                    <span className="font-semibold text-foreground" title={c.path}>{c.name} <span className="ml-1 rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">{c.code}</span></span>
                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() => openEditCategory(c)}
                        className="text-muted-foreground hover:text-brand-primary cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteCategory(c.id)}
                        className="text-muted-foreground hover:text-rose-600 cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Card Satuan Ukuran (UoM) */}
          <Card className="border-border shadow-2xs">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Ruler className="h-3.5 w-3.5 text-brand-primary" />
                <span>Satuan Ukuran (UoM)</span>
              </div>
              <form onSubmit={handleAddUnit} className="flex items-center gap-2">
                <Input
                  value={newUnitName}
                  onChange={(e) => setNewUnitName(e.target.value)}
                  placeholder="Nama satuan (mis. Kilogram)"
                  className="h-8 text-xs flex-1"
                  disabled={isAddingUnit}
                />
                <Input
                  value={newUnitSymbol}
                  onChange={(e) => setNewUnitSymbol(e.target.value)}
                  placeholder="Simbol (KG)"
                  className="h-8 text-xs w-24 shrink-0"
                  disabled={isAddingUnit}
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="gradient"
                  className="h-8 gap-1 text-xs font-bold shrink-0"
                  disabled={isAddingUnit || !newUnitName.trim()}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isAddingUnit ? "Menambah..." : "Tambah"}
                </Button>
              </form>
              <div className="space-y-1.5 max-h-80 overflow-y-auto">
                {units.length === 0 && (
                  <p className="text-xs text-muted-foreground py-4 text-center">Belum ada satuan.</p>
                )}
                {units.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border border-border/70 bg-slate-50/40 text-xs"
                  >
                    <span className="font-semibold text-foreground">
                      {u.name} {u.symbol && <span className="text-muted-foreground font-normal">({u.symbol})</span>}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() => openEditUnit(u)}
                        className="text-muted-foreground hover:text-brand-primary cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteUnit(u.id)}
                        className="text-muted-foreground hover:text-rose-600 cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal Edit Category */}
      <GlobalModal
        open={Boolean(editingCategory)}
        onOpenChange={(open) => !open && setEditingCategory(null)}
        size="sm"
        title="Edit Kategori"
      >
          <form onSubmit={handleUpdateCategory} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Nama *</label>
              <Input value={editCategoryName} onChange={(e) => setEditCategoryName(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Kategori Induk</label>
              <select value={editCategoryParent} onChange={(e) => setEditCategoryParent(e.target.value)} className={`${parentSelectCls} w-full`}>
                <option value="">Tanpa induk (kategori utama)</option>
                {parentOptions(editingCategory ?? undefined).map((c) => (
                  <option key={c.id} value={c.id}>{c.path ?? c.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Kode Kategori</label>
              <Input value={editCategoryCode} onChange={(e) => setEditCategoryCode(e.target.value.toUpperCase())} maxLength={5} className="font-mono" placeholder="mis. GS" />
              <p className="text-[11px] text-muted-foreground">Awal kode produk (GS-SJ-20261221-00001). Mengubahnya tidak mengubah kode produk yang sudah ada.</p>
            </div>
            {editCategoryError && <p className="text-rose-600 font-semibold">{editCategoryError}</p>}
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingCategory(null)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isEditCategorySubmitting}>
                {isEditCategorySubmitting ? "Menyimpan..." : "Simpan"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      {/* Modal Edit Unit */}
      <GlobalModal
        open={Boolean(editingUnit)}
        onOpenChange={(open) => !open && setEditingUnit(null)}
        size="sm"
        title="Edit Satuan"
      >
          <form onSubmit={handleUpdateUnit} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Nama *</label>
              <Input value={editUnitName} onChange={(e) => setEditUnitName(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Simbol</label>
              <Input value={editUnitSymbol} onChange={(e) => setEditUnitSymbol(e.target.value)} />
            </div>
            {editUnitError && <p className="text-rose-600 font-semibold">{editUnitError}</p>}
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingUnit(null)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isEditUnitSubmitting}>
                {isEditUnitSubmitting ? "Menyimpan..." : "Simpan"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
