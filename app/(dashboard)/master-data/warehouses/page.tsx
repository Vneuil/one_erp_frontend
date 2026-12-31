"use client";

import * as React from "react";
import { ExcelImportMenu } from "@/components/shared/excel-import-menu";
import { warehouseImport } from "@/lib/import/master-imports";
import { usePermission } from "@/lib/hooks/use-permission";
import { Plus, MapPin, Pencil, Trash2, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { inventoryApi, WarehouseItem, isWarehouseActive } from "@/lib/api/inventory";
import { useConfirm, useAlert } from "@/components/shared/confirm-modal";

export default function WarehousesPage() {
  const { canCreate: canImport } = usePermission("warehouse");
  const confirm = useConfirm();
  const alert = useAlert();
  const [warehouses, setWarehouses] = React.useState<WarehouseItem[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<"active" | "inactive" | "all">("active");
  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editCode, setEditCode] = React.useState("");
  const [editName, setEditName] = React.useState("");
  const [editAddress, setEditAddress] = React.useState("");
  const [editIsActive, setEditIsActive] = React.useState(true);
  const [isEditSubmitting, setIsEditSubmitting] = React.useState(false);
  const [editFormError, setEditFormError] = React.useState<string | null>(null);

  const fetchWarehouses = React.useCallback(() => {
    inventoryApi
      .listWarehouses({ perPage: 100, includeInactive: true })
      .then((res) => setWarehouses(res.data || []))
      .catch((err) => console.warn("Backend inventory API unavailable", err));
  }, []);

  React.useEffect(() => {
    fetchWarehouses();
  }, [fetchWarehouses]);

  const activeCount = React.useMemo(() => warehouses.filter(isWarehouseActive).length, [warehouses]);
  const inactiveCount = React.useMemo(() => warehouses.filter((w) => !isWarehouseActive(w)).length, [warehouses]);

  const displayedWarehouses = React.useMemo(() => {
    if (statusFilter === "active") return warehouses.filter(isWarehouseActive);
    if (statusFilter === "inactive") return warehouses.filter((w) => !isWarehouseActive(w));
    return warehouses;
  }, [warehouses, statusFilter]);

  const handleAddWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    setIsSubmitting(true);
    setFormError(null);
    try {
      await inventoryApi.createWarehouse({ name, address, isActive: true });
      fetchWarehouses();
      setIsAddOpen(false);
      setName("");
      setAddress("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menambahkan gudang");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditWarehouse = (wh: WarehouseItem) => {
    setEditingId(wh.id);
    setEditFormError(null);
    setEditCode(wh.code);
    setEditName(wh.name);
    setEditAddress(wh.address || "");
    setEditIsActive(wh.isActive);
    setIsEditOpen(true);
  };

  const handleUpdateWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !editName) return;
    setIsEditSubmitting(true);
    setEditFormError(null);
    try {
      const res = await inventoryApi.updateWarehouse(editingId, {
        name: editName,
        address: editAddress,
        isActive: editIsActive,
      });
      const updated = res.data;
      setWarehouses((prev) =>
        prev.map((wh) =>
          wh.id === editingId
            ? { ...wh, ...updated, code: updated?.code ?? editCode, name: updated?.name ?? editName, address: updated?.address ?? editAddress, isActive: updated?.isActive ?? editIsActive }
            : wh
        )
      );
      setIsEditOpen(false);
      setEditingId(null);
    } catch (err) {
      setEditFormError(err instanceof Error ? err.message : "Gagal memperbarui gudang");
    } finally {
      setIsEditSubmitting(false);
    }
  };

  const handleToggleStatus = async (wh: WarehouseItem) => {
    const active = isWarehouseActive(wh);
    const ok = await confirm({
      title: active ? "Nonaktifkan Gudang" : "Aktifkan Gudang",
      message: active
        ? `Nonaktifkan gudang "${wh.name}" (${wh.code})? Semua stok, transaksi, laporan terkait gudang ini akan disembunyikan dan gudang akan dihilangkan dari seluruh pilihan dropdown. Riwayat tetap tersimpan aman dan dapat dipulihkan jika diaktifkan kembali.`
        : `Aktifkan kembali gudang "${wh.name}" (${wh.code})? Gudang beserta stok dan riwayat terkait akan kembali tampil dan dapat dipilih pada dropdown.`,
      confirmText: active ? "Nonaktifkan" : "Aktifkan",
      variant: active ? "destructive" : "default",
    });
    if (!ok) return;

    const newActive = !active;
    try {
      const res = await inventoryApi.setWarehouseStatus(wh.id, newActive);
      const updated = res.data;
      setWarehouses((prev) =>
        prev.map((item) =>
          item.id === wh.id ? { ...item, ...updated, isActive: updated?.isActive ?? newActive } : item
        )
      );
    } catch (err) {
      await alert({
        title: "Gagal Mengubah Status Gudang",
        message: err instanceof Error ? err.message : "Kesalahan server",
        variant: "destructive",
      });
    }
  };

  const handleDeleteWarehouse = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Gudang",
      message: "Yakin ingin menghapus gudang ini?",
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await inventoryApi.deleteWarehouse(id);
      setWarehouses((prev) => prev.filter((wh) => wh.id !== id));
    } catch (err) {
      await alert({
        title: "Gagal Menghapus Gudang",
        message: err instanceof Error ? err.message : "Kesalahan server",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Gudang"
        description="Atur gudang dan lokasi penyimpanan. Kode gudang: GDG 01, GDG 02, ..."
      >
        {canImport && <ExcelImportMenu specs={[warehouseImport]} onImported={fetchWarehouses} />}
        <Button
          variant="gradient"
          size="sm"
          className="h-9 gap-1.5 text-xs font-semibold"
          onClick={() => setIsAddOpen(true)}
        >
          <Plus className="h-3.5 w-3.5" /> Add Warehouse
        </Button>
      </PageHeader>

      {/* Filter Keaktifan Gudang */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setStatusFilter("active")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              statusFilter === "active"
                ? "bg-white text-emerald-800 shadow-xs border border-emerald-200"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Gudang Aktif ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("inactive")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              statusFilter === "inactive"
                ? "bg-white text-rose-800 shadow-xs border border-rose-200"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Non-Aktif ({inactiveCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              statusFilter === "all"
                ? "bg-white text-brand-primary shadow-xs border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Semua ({warehouses.length})
          </button>
        </div>
        {statusFilter === "active" && inactiveCount > 0 && (
          <span className="text-xs text-muted-foreground">
            {inactiveCount} gudang non-aktif disembunyikan dari operasional & dropdown
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {displayedWarehouses.map((wh) => {
          const active = isWarehouseActive(wh);
          return (
          <Card
            key={wh.id}
            className={`hover:border-brand-primary/40 transition-all flex flex-col ${
              !active ? "bg-slate-50/80 opacity-80 border-dashed" : ""
            }`}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-brand-primary bg-brand-tint px-2 py-0.5 rounded">
                  {wh.code}
                </span>
                <StatusBadge
                  status={active ? "active" : "inactive"}
                  label={active ? "Aktif" : "Non-Aktif"}
                />
              </div>
              <CardTitle className="text-base font-bold mt-2">{wh.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-muted-foreground flex-1 flex flex-col">
              <div className="flex items-start gap-2 flex-1">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                <span className="line-clamp-2">{wh.address || "-"}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openEditWarehouse(wh)}
                  className="h-7 px-2 text-[11px] gap-1"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Edit</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleToggleStatus(wh)}
                  className={`h-7 px-2 text-[11px] gap-1 ${
                    active
                      ? "border-amber-200 text-amber-800 hover:bg-amber-50"
                      : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                  }`}
                >
                  <Power className="h-3 w-3" />
                  <span>{active ? "Nonaktifkan" : "Aktifkan"}</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleDeleteWarehouse(wh.id)}
                  className="h-7 px-2 text-[11px] gap-1 border-rose-200 text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Hapus</span>
                </Button>
              </div>
            </CardContent>
          </Card>
          );
        })}

        {displayedWarehouses.length === 0 && (
          <div className="col-span-full p-8 text-center text-xs text-muted-foreground/60 border border-dashed border-border rounded-lg">
            {statusFilter === "inactive"
              ? "Tidak ada gudang non-aktif."
              : statusFilter === "active" && warehouses.length > 0
              ? "Semua gudang sedang non-aktif. Buka tab Non-Aktif atau Semua untuk mengaktifkan kembali."
              : 'Belum ada gudang. Klik "Add Warehouse" untuk membuat yang pertama.'}
          </div>
        )}
      </div>

      <GlobalModal open={isAddOpen} onOpenChange={setIsAddOpen} size="lg" title="Add Warehouse">
          <form onSubmit={handleAddWarehouse} className="space-y-4 text-xs">
            {formError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                {formError}
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Kode Gudang</label>
              <Input value="" readOnly disabled placeholder="Otomatis: WH-01, WH-02, ..." className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Name *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jakarta Distribution Hub" required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Address</label>
              <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Alamat gudang" />
            </div>
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Add Warehouse"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      <GlobalModal open={isEditOpen} onOpenChange={setIsEditOpen} size="lg" title="Edit Warehouse">
          <form onSubmit={handleUpdateWarehouse} className="space-y-4 text-xs">
            {editFormError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                {editFormError}
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Kode Gudang</label>
              <Input value={editCode} readOnly disabled className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Name *</label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Address</label>
              <Input value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <input
                id="edit-warehouse-active"
                type="checkbox"
                checked={editIsActive}
                onChange={(e) => setEditIsActive(e.target.checked)}
                className="h-3.5 w-3.5"
              />
              <label htmlFor="edit-warehouse-active" className="text-xs font-medium text-foreground">
                Aktif (hilangkan centang untuk menyembunyikan gudang dari operasional & dropdown)
              </label>
            </div>
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isEditSubmitting}>
                {isEditSubmitting ? "Menyimpan..." : "Save Changes"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
