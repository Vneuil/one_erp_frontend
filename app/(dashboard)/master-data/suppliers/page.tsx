"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { ExcelImportMenu } from "@/components/shared/excel-import-menu";
import { supplierImport } from "@/lib/import/master-imports";
import Link from "next/link";
import { Plus, Download, Mail, Phone, Pencil, Trash2, Power, Building2, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { suppliersApi, supplierCodesApi, SupplierItem, SupplierCodeItem, VendorTypeOption } from "@/lib/api/suppliers";
import { pricingApi, PaymentTermItem } from "@/lib/api/pricing";
import { uniqueByName, productCategoriesApi, ProductCategoryItem } from "@/lib/api/products";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { Input } from "@/components/ui/input";
import { CitySelect } from "@/components/shared/city-select";
import { CountrySelect } from "@/components/shared/country-select";
import { downloadCsv } from "@/lib/utils/csv";
import { validateNpwpInput, validateNikInput, formatNpwp, formatNik } from "@/lib/utils/tax-id";
import { useConfirm, useAlert } from "@/components/shared/confirm-modal";
import { useRole } from "@/lib/hooks/use-role";
import { usePermission } from "@/lib/hooks/use-permission";

const DEFAULT_CITY = "Semarang";
const DEFAULT_COUNTRY = "Indonesia";
const isDomestic = (country?: string) => !country || country.trim().toLowerCase() === "indonesia";
const FALLBACK_TYPES: VendorTypeOption[] = [
  { code: "PRD", label: "Produk / Bahan Baku" },
  { code: "PCK", label: "Kemasan (Packaging)" },
  { code: "ATK", label: "Alat Tulis Kantor" },
];

function extractVendorTypeFromCode(code: string): string | null {
  const m = code.trim().toUpperCase().match(/^(?:VD-)?([A-Z]{2,4})-/);
  return m ? m[1] : null;
}

interface FormState {
  code: string;
  vendorType: string;
  batchCode: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  category: string;
  address: string;
  country: string;
  city: string;
  province: string;
  postalCode: string;
  paymentTerm: string;
  npwp: string;
  nik: string;
  status: "Active" | "Inactive";
  vendorGroup: "baru" | "lama";
  firstPurchaseDate: string;
  joinedSystemDate: string;
}

const emptyForm = (vendorType: string): FormState => ({
  code: "",
  vendorType,
  batchCode: "",
  name: "",
  contactPerson: "",
  email: "",
  phone: "",
  category: "",
  address: "",
  country: DEFAULT_COUNTRY,
  city: DEFAULT_CITY,
  province: "",
  postalCode: "",
  paymentTerm: "",
  npwp: "",
  nik: "",
  status: "Active",
  vendorGroup: "baru",
  firstPurchaseDate: "",
  joinedSystemDate: new Date().toISOString().slice(0, 10),
});

const fromItem = (s: SupplierItem): FormState => ({
  code: s.code,
  vendorType: s.vendorType || extractVendorTypeFromCode(s.code) || "",
  batchCode: s.batchCode || "",
  name: s.name,
  contactPerson: s.contactPerson || "",
  email: s.email || "",
  phone: s.phone || "",
  category: s.category || "",
  address: s.address || "",
  country: s.country || DEFAULT_COUNTRY,
  city: s.city || (isDomestic(s.country) ? DEFAULT_CITY : ""),
  province: s.province || "",
  postalCode: s.postalCode || "",
  paymentTerm: s.paymentTerm || "",
  npwp: s.npwp || "",
  nik: s.nik || "",
  status: s.status?.toLowerCase() === "inactive" ? "Inactive" : "Active",
  vendorGroup: s.vendorGroup === "baru" ? "baru" : "lama",
  firstPurchaseDate: s.firstPurchaseDate || "",
  joinedSystemDate: s.joinedSystemDate || "",
});

const selectClass =
  "flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary shadow-xs";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="font-semibold text-foreground flex items-center justify-between">
        <span>{label}</span>
        {hint && <span className="text-[10px] text-brand-primary font-normal">{hint}</span>}
      </label>
      {children}
    </div>
  );
}

export default function SuppliersPage() {
  const confirm = useConfirm();
  const alert = useAlert();
  const { canCreate: canCreateSupplier, canEdit: canEditSupplier, canDelete: canDeleteSupplier } = usePermission("suppliers");
  const canManageMasterData = canEditSupplier;

  const [suppliers, setSuppliers] = React.useState<SupplierItem[]>([]);
  const [vendorTypes, setVendorTypes] = React.useState<VendorTypeOption[]>(FALLBACK_TYPES);
  const [paymentTerms, setPaymentTerms] = React.useState<PaymentTermItem[]>([]);
  const [categories, setCategories] = React.useState<ProductCategoryItem[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<FormState>(emptyForm("PRD"));
  const [saving, setSaving] = React.useState(false);

  // Quick Add Vendor Code modal state
  const [addCodeOpen, setAddCodeOpen] = React.useState(false);
  const [targetSupplier, setTargetSupplier] = React.useState<SupplierItem | null>(null);
  const [newCodeType, setNewCodeType] = React.useState("PRD");
  const [newBatchCode, setNewBatchCode] = React.useState("");
  const [newCodeDesc, setNewCodeDesc] = React.useState("");
  const [isAddingCode, setIsAddingCode] = React.useState(false);
  const [addCodeError, setAddCodeError] = React.useState<string | null>(null);

  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  const fetchSuppliers = React.useCallback(() => {
    suppliersApi
      .list({ perPage: 200 })
      .then((res) => setSuppliers(res.data || []))
      .catch((err) => {
        console.error("Failed to load supplier", err);
        setLoadError("Gagal memuat data vendor dari server.");
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    fetchSuppliers();
    suppliersApi.types().then((r) => r.data?.length && setVendorTypes(r.data)).catch(() => undefined);
    pricingApi.listPaymentTerms().then((r) => setPaymentTerms(r.data || [])).catch(() => undefined);
    productCategoriesApi.list().then((r) => setCategories(uniqueByName(r.data || []))).catch(() => undefined);
  }, [fetchSuppliers]);

  const openCreate = () => {
    setEditingId(null);
    const initial = emptyForm("");
    initial.vendorType = "";
    if (categories.length > 0) {
      initial.category = categories[0].name;
    }
    setForm(initial);
    setDialogOpen(true);
  };

  const openEdit = (s: SupplierItem) => {
    setEditingId(s.id);
    setForm(fromItem(s));
    setDialogOpen(true);
  };

  const openAddCode = (s: SupplierItem) => {
    setTargetSupplier(s);
    setNewCodeType(vendorTypes[0]?.code || "PRD");
    setNewBatchCode(s.batchCode || "");
    setNewCodeDesc("");
    setAddCodeError(null);
    setAddCodeOpen(true);
  };

  const handleAddCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetSupplier) return;
    setIsAddingCode(true);
    setAddCodeError(null);
    try {
      await supplierCodesApi.create({
        supplierId: targetSupplier.id,
        vendorType: newCodeType,
        batchCode: newBatchCode.trim() || undefined,
        description: newCodeDesc.trim() || undefined,
      });
      setAddCodeOpen(false);
      fetchSuppliers();
    } catch (err) {
      setAddCodeError(err instanceof Error ? err.message : "Gagal menambahkan kode vendor.");
    } finally {
      setIsAddingCode(false);
    }
  };

  const editingSupplier = React.useMemo(() => {
    return suppliers.find((s) => s.id === editingId) || null;
  }, [suppliers, editingId]);

  const editingSupplierCodes: SupplierCodeItem[] = React.useMemo(() => {
    if (!editingSupplier) return [];
    if (editingSupplier.codes && editingSupplier.codes.length > 0) {
      return editingSupplier.codes;
    }
    if (editingSupplier.code) {
      return [
        {
          id: editingSupplier.id,
          supplierId: editingSupplier.id,
          code: editingSupplier.code,
          batchCode: editingSupplier.batchCode,
          vendorType: editingSupplier.vendorType || "",
          status: editingSupplier.status,
        },
      ];
    }
    return [];
  }, [editingSupplier]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const npwpErr = validateNpwpInput(form.npwp);
    if (npwpErr) {
      await alert({ title: "Format NPWP Tidak Valid", message: npwpErr, variant: "destructive" });
      return;
    }
    const nikErr = validateNikInput(form.nik);
    if (nikErr) {
      await alert({ title: "Format NIK Tidak Valid", message: nikErr, variant: "destructive" });
      return;
    }
    setSaving(true);
    const payload = {
      name: form.name,
      contactPerson: form.contactPerson,
      email: form.email,
      phone: form.phone,
      address: form.address,
      country: form.country || DEFAULT_COUNTRY,
      city: form.city.trim() || (isDomestic(form.country) ? DEFAULT_CITY : ""),
      province: form.province,
      postalCode: form.postalCode,
      paymentTerm: form.paymentTerm,
      npwp: form.npwp,
      nik: form.nik,
      category: form.category,
      vendorGroup: form.vendorGroup,
      firstPurchaseDate: form.firstPurchaseDate,
      joinedSystemDate: form.joinedSystemDate || undefined,
    };
    try {
      if (editingId) {
        const res = await suppliersApi.update(editingId, {
          ...payload,
          ...(canManageMasterData ? { status: form.status } : {}),
        });
        setSuppliers((prev) => prev.map((s) => (s.id === editingId ? { ...s, ...res.data } : s)));
      } else {
        const typeLabel = vendorTypes.find((t) => t.code === form.vendorType)?.label;
        const batchCode = form.batchCode.trim().toUpperCase();
        await suppliersApi.create({
          ...payload,
          category: typeLabel || payload.category || "Raw Materials",
          vendorType: form.vendorType || undefined,
          batchCode: batchCode || undefined,
        });
        fetchSuppliers();
      }
      setDialogOpen(false);
      setEditingId(null);
    } catch (err) {
      await alert({
        title: editingId ? "Gagal Memperbarui Vendor" : "Gagal Menambahkan Vendor",
        message: err instanceof Error ? err.message : "Kesalahan server",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (s: SupplierItem) => {
    const activating = s.status?.toLowerCase() !== "active";
    const ok = await confirm({
      title: activating ? "Aktifkan Vendor" : "Nonaktifkan Vendor",
      message: activating
        ? `Aktifkan kembali ${s.name}?`
        : `Nonaktifkan ${s.name}? Vendor tidak bisa dipilih untuk PR/PO baru, riwayat transaksi tetap tersimpan.`,
      confirmText: activating ? "Aktifkan" : "Nonaktifkan",
    });
    if (!ok) return;
    try {
      const res = await suppliersApi.setStatus(s.id, activating ? "Active" : "Inactive");
      setSuppliers((prev) => prev.map((x) => (x.id === s.id ? { ...x, ...res.data } : x)));
    } catch (err) {
      await alert({ title: "Gagal Mengubah Status", message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });
    }
  };

  const handleDelete = async (s: SupplierItem) => {
    const ok = await confirm({
      title: "Hapus Vendor",
      message: `Hapus ${s.name} beserta kode vendornya? Gunakan Nonaktifkan bila vendor pernah bertransaksi.`,
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await suppliersApi.delete(s.id);
      setSuppliers((prev) => prev.filter((x) => x.id !== s.id));
    } catch (err) {
      await alert({ title: "Gagal Menghapus Vendor", message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });
    }
  };

  const handleExport = () => {
    downloadCsv(
      "vendor.csv",
      ["Kode", "Nama", "Tipe", "Kategori", "NPWP", "NIK", "Contact Person", "Email", "Telepon", "Negara", "Kota", "Alamat", "Payment Term", "Status"],
      suppliers.map((s) => [s.code, s.name, s.vendorType ?? "", s.category, s.npwp ?? "", s.nik ?? "", s.contactPerson, s.email, s.phone, s.country ?? "Indonesia", s.city ?? "", s.address ?? "", s.paymentTerm ?? "", s.status])
    );
  };

  const columns: Column<SupplierItem>[] = [
    {
      key: "code",
      header: "Kode Vendor",
      sortable: true,
      render: (s) => {
        const codes =
          s.codes && s.codes.length > 0
            ? s.codes
            : s.code
            ? [{ id: s.id, code: s.code, batchCode: s.batchCode, vendorType: s.vendorType, status: s.status }]
            : [];
        return (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1">
              {codes.length === 0 ? (
                <span className="text-[11px] text-muted-foreground italic">Belum ada kode</span>
              ) : (
                codes.map((c) => (
                  <span
                    key={c.id || c.code}
                    className="inline-flex items-center gap-1 font-mono text-xs font-bold text-brand-primary bg-brand-primary/10 px-1.5 py-0.5 rounded border border-brand-primary/20"
                    title={c.vendorType ? `Tipe: ${c.vendorType}` : undefined}
                  >
                    {c.code}
                    {c.batchCode && (
                      <span className="text-[10px] text-emerald-800 bg-emerald-50 px-1 rounded border border-emerald-200">
                        {c.batchCode}
                      </span>
                    )}
                  </span>
                ))
              )}
            </div>
            <button
              type="button"
              onClick={() => openAddCode(s)}
              className="text-[10px] text-brand-primary hover:underline font-semibold flex items-center gap-0.5"
            >
              + Tambah Kode
            </button>
          </div>
        );
      },
    },
    {
      key: "name",
      header: "Nama Vendor",
      sortable: true,
      render: (s) => (
        <div>
          <p className="font-semibold text-xs text-foreground">{s.name}</p>
          <span className="text-[11px] text-muted-foreground">{s.category}</span>
        </div>
      ),
    },
    {
      key: "contact",
      header: "Kontak",
      render: (s) => (
        <div className="space-y-0.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5"><Mail className="h-3 w-3" /> {s.email || "-"}</div>
          <div className="flex items-center gap-1.5"><Phone className="h-3 w-3" /> {s.phone || "-"}</div>
        </div>
      ),
    },
    {
      key: "paymentTerm",
      header: "Payment Term",
      render: (s) => <span className="text-xs font-medium text-foreground">{s.paymentTerm || "-"}</span>,
    },
    {
      key: "npwp",
      header: "NPWP / NIK",
      render: (s) => (
        <div className="text-[11px] font-mono text-foreground">
          {s.npwp ? (
            <span>{formatNpwp(s.npwp)}</span>
          ) : s.nik ? (
            <span className="text-muted-foreground">NIK {formatNik(s.nik)}</span>
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </div>
      ),
    },
    {
      key: "city",
      header: "Negara / Kota",
      render: (s) => (
        <span className="text-xs text-muted-foreground">
          {isDomestic(s.country) ? s.city || DEFAULT_CITY : [s.city, s.country].filter(Boolean).join(", ")}
          {s.address && <span className="block text-[11px] text-muted-foreground max-w-56 truncate" title={s.address}>{s.address}</span>}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (s) => <StatusBadge status={s.status?.toLowerCase() === "active" ? "active" : "inactive"} />,
    },
    {
      key: "id",
      header: "Aksi",
      render: (s) => {
        const active = s.status?.toLowerCase() === "active";
        return (
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" onClick={() => openEdit(s)} className="h-7 px-2 text-[11px] gap-1">
              <Pencil className="h-3 w-3" /> <span>Edit</span>
            </Button>
            {canManageMasterData && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleToggleStatus(s)}
                className={
                  active
                    ? "h-7 px-2 text-[11px] gap-1 border-amber-200 text-amber-800 hover:bg-amber-50"
                    : "h-7 px-2 text-[11px] gap-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                }
              >
                <Power className="h-3 w-3" /> <span>{active ? "Nonaktifkan" : "Aktifkan"}</span>
              </Button>
            )}
            {canDeleteSupplier && (
              <Button size="sm" variant="outline" onClick={() => handleDelete(s)} className="h-7 px-2 text-[11px] gap-1 border-rose-200 text-rose-700 hover:bg-rose-50">
                <Trash2 className="h-3 w-3" /> <span>Hapus</span>
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const codePreview = `${form.vendorType || "XXX"}-#####`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Vendor"
        description="Kelola profil vendor/pemasok, payment term, dan status aktif. Satu vendor dapat memiliki beberapa kode vendor (PRD/PCK/ATK)."
      >
        {canCreateSupplier && <ExcelImportMenu specs={[supplierImport]} onImported={fetchSuppliers} />}
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleExport}>
          <Download className="h-3.5 w-3.5" /> Ekspor
        </Button>
        {canCreateSupplier && (
          <Button onClick={openCreate} variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-semibold">
            <Plus className="h-3.5 w-3.5" /> Tambah Vendor
          </Button>
        )}
      </PageHeader>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <Link
          href="/master-data/suppliers"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-primary text-white shadow-xs"
        >
          <Building2 className="h-3.5 w-3.5" />
          Profil Perusahaan Vendor
          <span className="ml-1 text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full">{suppliers.length}</span>
        </Link>
        <Link
          href="/master-data/supplier-codes"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <Tag className="h-3.5 w-3.5" />
          Kelola Kode Vendor
        </Link>
      </div>

      {loadError && (
        <div role="alert" className="m-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}
      {isLoading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : (
        <DataTable
          columns={columns}
          data={suppliers}
          isLoading={isLoading}
          searchKey="name"
          searchKeys={["name", "category", "code", "contactPerson"]}
          searchPlaceholder="Cari vendor berdasarkan nama atau kategori..."
        />
      )}

      {/* Modal Tambah / Edit Profil Vendor */}
      <GlobalModal
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        size="lg"
        title={editingId ? "Edit Profil Vendor" : "Tambah Vendor Baru"}
      >
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <Field label="Nama Vendor / Perusahaan *">
              <Input
                value={form.name}
                onChange={(e) => set({ name: e.target.value })}
                placeholder="PT / CV / UD Nama Vendor"
                required
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Contact Person">
                <Input
                  value={form.contactPerson}
                  onChange={(e) => set({ contactPerson: e.target.value })}
                  placeholder="Nama PIC"
                />
              </Field>
              {editingId && (
                <Field label="Kategori Pasokan">
                  <SearchSelect
                    className={selectClass}
                    value={form.category}
                    onChange={(e) => set({ category: e.target.value })}
                  >
                    <option value="">— Pilih Kategori dari Master —</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                    {form.category && !categories.some((c) => c.name === form.category) && (
                      <option value={form.category}>{form.category}</option>
                    )}
                  </SearchSelect>
                  {categories.length === 0 && (
                    <p className="text-[10px] text-muted-foreground">
                      Belum ada Kategori. Tambahkan di Master Data › Kategori &amp; Satuan.
                    </p>
                  )}
                </Field>
              )}
              <Field label="Grup Vendor" hint="diatur manual">
                <select className={selectClass} value={form.vendorGroup} onChange={(e) => set({ vendorGroup: e.target.value as "baru" | "lama" })}>
                  <option value="baru">Vendor Baru</option>
                  <option value="lama">Vendor Lama</option>
                </select>
              </Field>
            </div>

            {!editingId && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Kategori Vendor (Kode)" hint={`kode otomatis: ${codePreview}`}>
                  <SearchSelect className={selectClass} value={form.vendorType} onChange={(e) => set({ vendorType: e.target.value })}>
                    <option value="">Tanpa kode dulu</option>
                    {vendorTypes.map((t) => (
                      <option key={t.code} value={t.code}>{t.code} — {t.label}</option>
                    ))}
                  </SearchSelect>
                </Field>
                <Field label="Kode Traceability Supplier" hint="2-4 huruf, opsional">
                  <Input
                    value={form.batchCode}
                    onChange={(e) => set({ batchCode: e.target.value.toUpperCase() })}
                    maxLength={4}
                    placeholder="cth: PW"
                    className="font-mono uppercase font-bold"
                  />
                </Field>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Tanggal Masuk Sistem">
                <Input type="date" value={form.joinedSystemDate} onChange={(e) => set({ joinedSystemDate: e.target.value })} />
              </Field>
              <Field label="Tanggal First Purchase" hint="opsional">
                <Input type="date" value={form.firstPurchaseDate} onChange={(e) => set({ firstPurchaseDate: e.target.value })} />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Email">
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => set({ email: e.target.value })}
                  placeholder="email@vendor.com"
                />
              </Field>
              <Field label="Telepon">
                <Input
                  value={form.phone}
                  onChange={(e) => set({ phone: e.target.value })}
                  placeholder="0812xxxx / +62"
                />
              </Field>
            </div>

            <Field label="Payment Term">
              <SearchSelect className={selectClass} value={form.paymentTerm} onChange={(e) => set({ paymentTerm: e.target.value })}>
                <option value="">— Pilih payment term —</option>
                {paymentTerms.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name} ({p.days} hari)
                  </option>
                ))}
                {form.paymentTerm && !paymentTerms.some((p) => p.name === form.paymentTerm) && (
                  <option value={form.paymentTerm}>{form.paymentTerm}</option>
                )}
              </SearchSelect>
              {paymentTerms.length === 0 && (
                <p className="text-[10px] text-muted-foreground">Belum ada Payment Term. Tambahkan di Master Data › Term of Payment (TOP).</p>
              )}
            </Field>

            <Field label="Negara" hint="default Indonesia">
              <CountrySelect
                value={form.country}
                onChange={(name) => set({ country: name, city: isDomestic(name) ? form.city || DEFAULT_CITY : form.city === DEFAULT_CITY ? "" : form.city })}
              />
            </Field>

            <Field label="Kota" hint={isDomestic(form.country) ? "default Semarang" : undefined}>
              <CitySelect country={form.country} value={form.city} onChange={(city) => set({ city })} />
            </Field>

            <Field label="Alamat">
              <Input value={form.address} onChange={(e) => set({ address: e.target.value })} placeholder="Nama jalan, nomor, kawasan" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Provinsi (Opsional)">
                <Input value={form.province} onChange={(e) => set({ province: e.target.value })} placeholder="Jawa Tengah" />
              </Field>
              <Field label="Kode Pos (Opsional)">
                <Input value={form.postalCode} onChange={(e) => set({ postalCode: e.target.value })} inputMode="numeric" maxLength={10} />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="NPWP">
                <Input value={form.npwp} onChange={(e) => set({ npwp: e.target.value })} placeholder="15 atau 16 digit" inputMode="numeric" maxLength={25} />
                {form.npwp.trim() && <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{formatNpwp(form.npwp)}</p>}
              </Field>
              <Field label="NIK">
                <Input value={form.nik} onChange={(e) => set({ nik: e.target.value })} placeholder="16 digit (jika tanpa NPWP)" inputMode="numeric" maxLength={25} />
                {form.nik.trim() && <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{formatNik(form.nik)}</p>}
              </Field>
            </div>

            {editingId && canManageMasterData && (
              <Field label="Status Vendor" hint="khusus Manager / Admin">
                <select
                  className={selectClass}
                  value={form.status}
                  onChange={(e) => set({ status: e.target.value === "Inactive" ? "Inactive" : "Active" })}
                >
                  <option value="Active">Active (Aktif)</option>
                  <option value="Inactive">Inactive (Nonaktif)</option>
                </select>
              </Field>
            )}

            {/* Bagian Kode Vendor Terkait */}
            {editingId ? (
              <div className="rounded-lg border border-border bg-slate-50/70 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-semibold text-xs text-foreground">
                    <Tag className="h-4 w-4 text-brand-primary" />
                    <span>Kode Vendor Terkait</span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {editingSupplierCodes.length} kode terdaftar
                  </span>
                </div>

                {editingSupplierCodes.length === 0 ? (
                  <div className="rounded-md border border-dashed border-border bg-white p-3 text-center text-xs text-muted-foreground">
                    Belum ada kode vendor untuk vendor ini.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {editingSupplierCodes.map((c) => (
                      <div
                        key={c.id || c.code}
                        className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-border text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-xs text-brand-primary bg-brand-primary/10 px-2 py-0.5 rounded border border-brand-primary/20">
                            {c.code}
                          </span>
                          {c.batchCode && (
                            <span className="font-mono text-[10px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                              {c.batchCode}
                            </span>
                          )}
                          <span className="text-[11px] text-muted-foreground">
                            {c.vendorType ? `Tipe: ${c.vendorType}` : ""}
                          </span>
                          {c.description && (
                            <span className="text-[11px] text-muted-foreground italic truncate max-w-[160px]">
                              — {c.description}
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            c.status?.toLowerCase() === "active"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-600 border border-slate-200"
                          }`}
                        >
                          {c.status?.toLowerCase() === "active" ? "Aktif" : "Non-Aktif"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (editingSupplier) {
                        openAddCode(editingSupplier);
                      }
                    }}
                    className="h-7 text-xs gap-1 font-semibold text-brand-primary border-brand-primary/30 hover:bg-brand-primary/5"
                  >
                    <Plus className="h-3 w-3" /> Tambah Kode Vendor
                  </Button>
                  <Link
                    href="/master-data/supplier-codes"
                    className="text-[11px] text-muted-foreground hover:text-brand-primary hover:underline flex items-center gap-1"
                  >
                    Kelola di Master Kode Vendor →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-slate-50/70 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-semibold text-xs text-foreground">
                    <Tag className="h-3.5 w-3.5 text-brand-primary" />
                    <span>Kode Vendor</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground">Dikelola terpisah</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Kode vendor awal &amp; kode traceability langsung dibuat saat vendor disimpan bila <strong>Kategori Vendor (Kode)</strong> dipilih.
                  Satu vendor dapat memiliki beberapa kode (mis. PRD, PCK, ATK) — kode tambahan dapat ditambahkan melalui tombol <strong>+ Tambah Kode</strong> pada tabel atau menu <strong>Kelola Kode Vendor</strong>.
                </p>
              </div>
            )}

            <GlobalModalFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm" className="font-semibold" disabled={saving}>
                {editingId ? "Simpan Perubahan" : "Simpan Vendor"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      {/* Modal Quick Add Kode Vendor ke Vendor Ini */}
      <GlobalModal
        open={addCodeOpen}
        onOpenChange={setAddCodeOpen}
        size="md"
        title={<span className="flex items-center gap-2"><Tag className="h-4 w-4 text-brand-primary" />
              Tambah Kode Vendor Baru</span>}
      >
          {targetSupplier && (
            <form onSubmit={handleAddCodeSubmit} className="space-y-4 text-xs">
              <div className="rounded-lg bg-muted/40 p-3 border border-border/60 text-xs">
                <p className="text-[11px] text-muted-foreground">Vendor / Perusahaan:</p>
                <p className="font-semibold text-foreground text-sm flex items-center gap-1.5 mt-0.5">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  {targetSupplier.name}
                </p>
                {targetSupplier.category && (
                  <span className="inline-block mt-1 text-[10px] text-muted-foreground bg-white px-2 py-0.5 rounded border border-border">
                    {targetSupplier.category}
                  </span>
                )}
                <div className="mt-2 pt-2 border-t border-border/60">
                  <span className="text-[10px] text-muted-foreground font-medium">Kode terdaftar:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {(!targetSupplier.codes || targetSupplier.codes.length === 0) ? (
                      <span className="text-[10px] text-muted-foreground italic">
                        {targetSupplier.code ? (
                          <span className="font-mono text-[10px] font-bold text-brand-primary bg-white px-1.5 py-0.5 rounded border border-border">
                            {targetSupplier.code}
                          </span>
                        ) : "Belum ada kode"}
                      </span>
                    ) : (
                      targetSupplier.codes.map((c) => (
                        <span key={c.id || c.code} className="font-mono text-[10px] font-bold text-brand-primary bg-white px-1.5 py-0.5 rounded border border-border">
                          {c.code} {c.batchCode ? `(${c.batchCode})` : ""}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {addCodeError && (
                <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {addCodeError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <Field label="Tipe Vendor *" hint="menentukan prefix">
                  <SearchSelect
                    className={selectClass}
                    value={newCodeType}
                    onChange={(e) => setNewCodeType(e.target.value)}
                    required
                  >
                    {vendorTypes.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.code} — {t.label}
                      </option>
                    ))}
                  </SearchSelect>
                </Field>
                <Field label="Kode Vendor" hint="otomatis">
                  <Input value="" readOnly disabled placeholder={`${newCodeType}-00001`} className="font-mono uppercase" />
                </Field>
              </div>

              <Field label="Kode Traceability Supplier" hint="2-4 huruf (cth: PW)">
                <Input
                  value={newBatchCode}
                  onChange={(e) => setNewBatchCode(e.target.value.toUpperCase())}
                  maxLength={4}
                  placeholder="E.G. PW"
                  className="font-mono uppercase font-bold"
                />
              </Field>

              <Field label="Keterangan / Deskripsi (Opsional)">
                <Input
                  value={newCodeDesc}
                  onChange={(e) => setNewCodeDesc(e.target.value)}
                  placeholder="Cth: Suplai Gula Kelapa Organik / Kemasan Pouch"
                />
              </Field>

              <GlobalModalFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setAddCodeOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="gradient" size="sm" className="font-semibold" disabled={isAddingCode}>
                  {isAddingCode ? "Menyimpan..." : "Simpan Kode"}
                </Button>
              </GlobalModalFooter>
            </form>
          )}
        </GlobalModal>
    </div>
  );
}
