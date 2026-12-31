"use client";

import { TableReportDialog } from "@/components/reports/table-report-dialog";
import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { ExcelImportMenu } from "@/components/shared/excel-import-menu";
import { customerImport } from "@/lib/import/master-imports";
import { Printer, Plus, Download, Mail, Phone, Pencil, Trash2, Power, X, ChevronDown, ChevronRight, Globe, Check, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { customersApi, CustomerItem, CustomerAddress, CustomerType, CUSTOMER_TYPE_OPTIONS, CountryItem, CityItem, NIL_UUID } from "@/lib/api/customers";
import { currencyApi, CurrencyItem } from "@/lib/api/currency";
import { pricingApi, PaymentTermItem, CustomerTypeItem } from "@/lib/api/pricing";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { downloadCsv } from "@/lib/utils/csv";
import { validateNpwpInput, validateNikInput, formatNpwp, formatNik } from "@/lib/utils/tax-id";
import { useConfirm, useAlert } from "@/components/shared/confirm-modal";
import { useRole } from "@/lib/hooks/use-role";
import { usePermission } from "@/lib/hooks/use-permission";
import { CitySelect } from "@/components/shared/city-select";

const DEFAULT_CITY = "Semarang";
const LEGACY_CITY = "__legacy";
const LEGACY_COUNTRY = "__legacy_country";

function extractCustomerTypeFromCode(code: string): CustomerType | null {
  const m = code.trim().toUpperCase().match(/^(MIX|B2BC|B2B|B2C)-/);
  if (!m) return null;
  return m[1] === "B2BC" || m[1] === "MIX" ? "B2B&B2C" : (m[1] as CustomerType);
}

const CUSTOMER_TYPE_LABEL: Record<CustomerType, string> = { B2B: "Perusahaan (B2B)", B2C: "Perorangan (B2C)", "B2B&B2C": "Campuran (B2B & B2C)" };

interface FormState {
  code: string;
  customerType: CustomerType;
  customerTypeId: string;
  customerTypeName: string;
  paymentTermId: string;
  paymentTermName: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  countryId: string;
  countryName: string;
  currencyId: string;
  currencyCode: string;
  saleType: "local" | "export";
  cityId: string;
  province: string;
  postalCode: string;
  npwp: string;
  nik: string;
  contactPerson: string;
  contactPhone: string;
  contactMobile: string;
  contactWhatsapp: string;
  shippingAddresses: CustomerAddress[];
  status: "Active" | "Inactive";
}

// A new delivery address starts in the customer's own country.
const blankAddress = (countryId: string, countryName: string): CustomerAddress => ({ label: "", shipToParty: "", address: "", city: countryId ? "" : DEFAULT_CITY, province: "", postalCode: "", countryId, countryName, isDefault: false });

const emptyForm = (): FormState => ({
  code: "",
  customerType: "B2B",
  customerTypeId: "",
  customerTypeName: "",
  paymentTermId: "",
  paymentTermName: "",
  name: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  countryId: "",
  countryName: "",
  currencyId: "",
  currencyCode: "",
  saleType: "local",
  cityId: "",
  province: "",
  postalCode: "",
  npwp: "",
  nik: "",
  contactPerson: "",
  contactPhone: "",
  contactMobile: "",
  contactWhatsapp: "",
  shippingAddresses: [],
  status: "Active",
});

const fromItem = (c: CustomerItem): FormState => ({
  code: c.code,
  customerType: c.customerType || extractCustomerTypeFromCode(c.code) || "B2B",
  customerTypeId: c.customerTypeId || "",
  customerTypeName: c.customerTypeName || "",
  paymentTermId: c.paymentTermId || "",
  paymentTermName: c.paymentTermName || "",
  name: c.name,
  email: c.email || "",
  phone: c.phone || "",
  address: c.address || "",
  city: c.city || "",
  countryId: c.countryId || "",
  countryName: c.countryName || "",
  currencyId: c.currencyId || "",
  currencyCode: c.currencyCode || "",
  saleType: c.saleType === "export" ? "export" : "local",
  cityId: c.cityId || "",
  province: c.province || "",
  postalCode: c.postalCode || "",
  npwp: c.npwp || "",
  nik: c.nik || "",
  contactPerson: c.contactPerson || "",
  contactPhone: c.contactPhone || "",
  contactMobile: c.contactMobile || "",
  contactWhatsapp: c.contactWhatsapp || "",
  shippingAddresses: c.shippingAddresses || [],
  status: c.status?.toLowerCase() === "inactive" ? "Inactive" : "Active",
});

const yearOf = (iso?: string) => (iso ? String(new Date(iso).getFullYear()) : "");
const formatDate = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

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

/** NIK disembunyikan sampai diminta (data pribadi; jarang relevan untuk ekspor). */
function NikValue({ nik }: { nik: string }) {
  const [shown, setShown] = React.useState(false);
  return (
    <button
      type="button"
      className="text-muted-foreground hover:text-foreground"
      aria-pressed={shown}
      onClick={(e) => {
        e.stopPropagation();
        setShown((v) => !v);
      }}
    >
      {shown ? `NIK ${formatNik(nik)}` : "NIK •••• (tampilkan)"}
    </button>
  );
}

export default function CustomersPage() {
  const confirm = useConfirm();
  const alert = useAlert();
  const { canCreate: canCreateCustomer, canEdit: canEditCustomer, canDelete: canDeleteCustomer } = usePermission("customers");
  const canManageMasterData = canEditCustomer;
  const isSuperAdmin = canDeleteCustomer;

  const [customers, setCustomers] = React.useState<CustomerItem[]>([]);
  // Filter tahun pendaftaran untuk melacak buyer baru per tahun.
  const [createdYear, setCreatedYear] = React.useState("");
  const [paymentTerms, setPaymentTerms] = React.useState<PaymentTermItem[]>([]);
  const [customerTypes, setCustomerTypes] = React.useState<CustomerTypeItem[]>([]);
  const [countries, setCountries] = React.useState<CountryItem[]>([]);
  const [currencies, setCurrencies] = React.useState<CurrencyItem[]>([]);
  const [countryDialogOpen, setCountryDialogOpen] = React.useState(false);
  const [cities, setCities] = React.useState<CityItem[]>([]);
  const [cityDialogOpen, setCityDialogOpen] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [showNik, setShowNik] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<FormState>(emptyForm());
  const [showAddressDetails, setShowAddressDetails] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));
  // Perusahaan atau campuran: wajib contact person.
  const isB2B = form.customerType === "B2B" || form.customerType === "B2B&B2C";

  const fetchCustomers = React.useCallback(() => {
    customersApi
      .list({ perPage: 200 })
      .then((res) => setCustomers(res.data || []))
      .catch((err) => {
        console.error("Failed to load pelanggan", err);
        setLoadError("Gagal memuat data pelanggan dari server.");
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    fetchCustomers();
    pricingApi.listPaymentTerms().then((res) => setPaymentTerms(res.data || [])).catch(() => {});
    customersApi.listCities().then((res) => setCities(res.data || [])).catch(() => {});
    customersApi.listCountries().then((res) => setCountries(res.data || [])).catch(() => {});
    currencyApi.list().then((res) => setCurrencies(res.data || [])).catch(() => {});
    pricingApi.listCustomerTypes().then((res) => setCustomerTypes(res.data || [])).catch(() => {});
  }, [fetchCustomers]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setShowAddressDetails(false);
    setShowNik(false);
    setDialogOpen(true);
  };

  const openEdit = (c: CustomerItem) => {
    setEditingId(c.id);
    setForm(fromItem(c));
    setShowAddressDetails(Boolean(c.address || c.province || c.postalCode));
    setShowNik(false);
    setDialogOpen(true);
  };

  const setAddress = (i: number, patch: Partial<CustomerAddress>) =>
    setForm((f) => ({
      ...f,
      shippingAddresses: f.shippingAddresses.map((a, idx) => {
        if (idx === i) return { ...a, ...patch };
        return patch.isDefault ? { ...a, isDefault: false } : a;
      }),
    }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isB2B && !form.contactPerson.trim()) {
      await alert({ title: "Data belum lengkap", message: "Pelanggan B2B wajib mengisi nama Contact Person.", variant: "destructive" });
      return;
    }
    if (isB2B && !(form.contactPhone.trim() || form.contactMobile.trim() || form.contactWhatsapp.trim())) {
      await alert({ title: "Data belum lengkap", message: "Isi minimal satu: No. Telp, No. HP, atau WhatsApp.", variant: "destructive" });
      return;
    }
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
    if (form.shippingAddresses.some((a) => a.address.trim() && !a.countryId && !a.countryName)) {
      await alert({ title: "Data belum lengkap", message: "Negara wajib diisi pada setiap alamat kirim.", variant: "destructive" });
      return;
    }
    setSaving(true);
    const payload = {
      customerType: form.customerType,
      customerTypeId: form.customerTypeId || undefined,
      customerTypeName: form.customerTypeName || undefined,
      paymentTermId: form.paymentTermId || undefined,
      paymentTermName: form.paymentTermName || undefined,
      name: form.name,
      email: form.email,
      phone: form.phone,
      address: form.address,
      city: form.city.trim(),
      cityId: form.cityId || (editingId ? NIL_UUID : undefined),
      // Create: omit when empty. Update: nil UUID clears a previously chosen country.
      countryId: form.countryId || (editingId ? NIL_UUID : undefined),
      countryName: form.countryName,
      currencyId: form.currencyId || (editingId ? NIL_UUID : undefined),
      currencyCode: form.currencyCode,
      saleType: form.saleType,
      province: form.province,
      postalCode: form.postalCode,
      npwp: form.npwp,
      nik: form.nik,
      contactPerson: form.contactPerson,
      contactPhone: form.contactPhone,
      contactMobile: form.contactMobile,
      contactWhatsapp: form.contactWhatsapp,
      shippingAddresses: form.shippingAddresses.filter((a) => a.address.trim()),
    };
    try {
      if (editingId) {
        const res = await customersApi.update(editingId, {
          ...payload,
          ...(canManageMasterData ? { status: form.status } : {}),
        });
        setCustomers((prev) => prev.map((c) => (c.id === editingId ? { ...c, ...res.data } : c)));
      } else {
        await customersApi.create(payload);
        fetchCustomers();
      }
      setDialogOpen(false);
      setEditingId(null);
    } catch (err) {
      await alert({
        title: editingId ? "Gagal Memperbarui Pelanggan" : "Gagal Menambahkan Pelanggan",
        message: err instanceof Error ? err.message : "Kesalahan server",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (c: CustomerItem) => {
    const activating = c.status?.toLowerCase() !== "active";
    const ok = await confirm({
      title: activating ? "Aktifkan Pelanggan" : "Nonaktifkan Pelanggan",
      message: activating ? `Aktifkan kembali ${c.name}?` : `Nonaktifkan ${c.name}? Riwayat transaksi tetap tersimpan.`,
      confirmText: activating ? "Aktifkan" : "Nonaktifkan",
    });
    if (!ok) return;
    try {
      const res = await customersApi.setStatus(c.id, activating ? "Active" : "Inactive");
      setCustomers((prev) => prev.map((x) => (x.id === c.id ? { ...x, ...res.data } : x)));
    } catch (err) {
      await alert({ title: "Gagal Mengubah Status", message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });
    }
  };

  const handleDelete = async (c: CustomerItem) => {
    const ok = await confirm({
      title: "Hapus Pelanggan",
      message: `Hapus ${c.name} secara permanen? Gunakan Nonaktifkan bila pelanggan pernah bertransaksi.`,
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await customersApi.delete(c.id);
      setCustomers((prev) => prev.filter((x) => x.id !== c.id));
    } catch (err) {
      await alert({ title: "Gagal Menghapus Pelanggan", message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });
    }
  };

  const [printOpen, setPrintOpen] = React.useState(false);
  const createdYears = Array.from(new Set(customers.map((c) => yearOf(c.createdAt)).filter(Boolean))).sort().reverse();
  const visibleCustomers = createdYear ? customers.filter((c) => yearOf(c.createdAt) === createdYear) : customers;

  const handleExport = () => {
    downloadCsv(
      "pelanggan.csv",
      ["Kode", "Kategori", "Jenis Pelanggan", "Termin Pembayaran (TOP)", "Nama", "NPWP", "NIK", "Contact Person", "Email", "Telepon", "HP", "WhatsApp", "Kota", "Negara", "Mata Uang", "Status", "Tanggal Dibuat"],
      visibleCustomers.map((c) => [c.code, c.customerType, c.customerTypeName ?? "", c.paymentTermName ?? "", c.name, c.npwp ?? "", c.nik ?? "", c.contactPerson ?? "", c.email, c.contactPhone ?? c.phone, c.contactMobile ?? "", c.contactWhatsapp ?? "", c.city ?? "", c.countryName ?? "", c.currencyCode ?? "", c.status, c.createdAt ? formatDate(c.createdAt) : ""])
    );
  };

  const columns: Column<CustomerItem>[] = [
    {
      key: "code",
      header: "Kode",
      sortable: true,
      render: (c) => <span className="font-mono text-xs font-bold text-brand-primary">{c.code}</span>,
    },
    {
      key: "name",
      header: "Nama Pelanggan",
      sortable: true,
      render: (c) => (
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-xs text-foreground">{c.name}</span>
            {c.customerTypeName && (
              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-blue-50 text-blue-700 border border-blue-200">
                {c.customerTypeName}
              </span>
            )}
          </div>
          <span className="text-[11px] text-muted-foreground">
            {CUSTOMER_TYPE_LABEL[c.customerType] ?? c.customerType}
          </span>
        </div>
      ),
    },
    {
      key: "paymentTermName",
      header: "Termin (TOP)",
      render: (c) => (
        <span className="text-xs font-medium text-foreground">
          {c.paymentTermName || "-"}
        </span>
      ),
    },
    {
      key: "contact",
      header: "Kontak",
      render: (c) => (
        <div className="space-y-0.5 text-xs text-muted-foreground">
          {c.contactPerson && <div className="font-medium text-foreground">{c.contactPerson}</div>}
          <div className="flex items-center gap-1.5"><Mail className="h-3 w-3" /> {c.email || "-"}</div>
          <div className="flex items-center gap-1.5"><Phone className="h-3 w-3" /> {c.contactMobile || c.contactPhone || c.phone || "-"}</div>
        </div>
      ),
    },
    {
      key: "npwp",
      header: "NPWP / NIK",
      render: (c) => (
        <div className="text-[11px] font-mono text-foreground">
          {c.npwp ? (
            <span>{formatNpwp(c.npwp)}</span>
          ) : c.nik ? (
            <NikValue nik={c.nik} />
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </div>
      ),
    },
    {
      key: "city",
      header: "Kota",
      render: (c) => <span className="text-xs text-muted-foreground">{c.city || "-"}</span>,
    },
    {
      key: "countryName",
      header: "Negara",
      render: (c) => <span className="text-xs text-muted-foreground">{c.countryName || "-"}</span>,
    },
    {
      key: "currencyCode",
      header: "Mata Uang / Jenis",
      render: (c) => (
        <div className="flex flex-col items-start gap-1">
          {c.currencyCode ? (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[10px] font-bold bg-brand-tint text-brand-primary">
              {c.currencyCode}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">-</span>
          )}
          <span
            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold ${
              c.saleType === "export"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
            }`}
          >
            {c.saleType === "export" ? "Ekspor" : "Lokal"}
          </span>
        </div>
      ),
    },
    {
      key: "shipping",
      header: "Alamat Kirim",
      render: (c) => <span className="text-xs text-muted-foreground">{c.shippingAddresses?.length ?? 0} alamat</span>,
    },
    {
      key: "createdAt",
      header: "Tgl Dibuat",
      sortable: true,
      render: (c) => <span className="text-xs text-muted-foreground whitespace-nowrap">{c.createdAt ? formatDate(c.createdAt) : "-"}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (c) => <StatusBadge status={c.status?.toLowerCase() === "active" ? "active" : "inactive"} />,
    },
    {
      key: "id",
      header: "Aksi",
      render: (c) => {
        const active = c.status?.toLowerCase() === "active";
        return (
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" onClick={() => openEdit(c)} className="h-7 px-2 text-[11px] gap-1">
              <Pencil className="h-3 w-3" /> <span>Edit</span>
            </Button>
            {canManageMasterData && (
              <Button size="sm" variant="outline" onClick={() => handleToggleStatus(c)} className="h-7 px-2 text-[11px] gap-1">
                <Power className="h-3 w-3" /> <span>{active ? "Nonaktifkan" : "Aktifkan"}</span>
              </Button>
            )}
            {isSuperAdmin && (
              <Button size="sm" variant="outline" onClick={() => handleDelete(c)} className="h-7 px-2 text-[11px] gap-1 border-rose-200 text-rose-700 hover:bg-rose-50">
                <Trash2 className="h-3 w-3" /> <span>Hapus</span>
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Master Pelanggan" description="Kelola pelanggan B2B (perusahaan) dan B2C (perorangan), kontak, dan alamat pengiriman.">
        {canCreateCustomer && <ExcelImportMenu specs={[customerImport]} onImported={fetchCustomers} />}
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={() => setPrintOpen(true)}>
          <Printer className="h-3.5 w-3.5" /> Cetak Daftar
        </Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleExport}>
          <Download className="h-3.5 w-3.5" /> Ekspor
        </Button>
        {canCreateCustomer && (
          <Button onClick={openCreate} variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-semibold">
            <Plus className="h-3.5 w-3.5" /> Tambah Pelanggan
          </Button>
        )}
      </PageHeader>

      <TableReportDialog<CustomerItem>
        open={printOpen}
        onOpenChange={setPrintOpen}
        title="Daftar Pelanggan"
        subtitle={createdYear ? `Buyer baru tahun ${createdYear}` : "Semua pelanggan"}
        rows={[...visibleCustomers].sort((a, b) => a.name.localeCompare(b.name))}
        columns={[
          { header: "No", value: (_, i) => i + 1 },
          { header: "Kode", value: (c) => c.code },
          { header: "Nama Pelanggan", value: (c) => c.name },
          { header: "Contact Person", value: (c) => c.contactPerson || "-" },
          { header: "Telepon / HP", value: (c) => c.contactPhone || c.contactMobile || c.phone || "-" },
          { header: "Email", value: (c) => c.email || "-" },
          { header: "Kota", value: (c) => c.city || "-" },
          { header: "Negara", value: (c) => c.countryName || "-" },
          { header: "TOP", value: (c) => c.paymentTermName || "-" },
          { header: "Status", value: (c) => c.status || "-" },
        ]}
      />

      {loadError && (
        <div role="alert" className="m-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}
      {isLoading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : (
        <>
        <div className="flex items-center gap-2 px-3 pt-3 text-xs">
          <label className="font-semibold text-foreground" htmlFor="customer-year">Buyer baru tahun</label>
          <SearchSelect id="customer-year" value={createdYear} onChange={(e) => setCreatedYear(e.target.value)} className="h-8 rounded-lg border border-border bg-white px-2">
            <option value="">Semua tahun</option>
            {createdYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </SearchSelect>
          <span className="text-muted-foreground">{visibleCustomers.length} pelanggan</span>
        </div>
        <DataTable columns={columns} data={visibleCustomers} isLoading={isLoading} searchKey="name" searchPlaceholder="Cari pelanggan berdasarkan nama atau kode..." />
        </>
      )}

      <GlobalModal
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        size="xl"
        title={editingId ? "Edit Pelanggan" : "Tambah Pelanggan Baru"}
      >
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tipe Pelanggan *" hint="menentukan awalan kode">
                <select
                  value={form.customerType}
                  onChange={(e) => set({ customerType: e.target.value as CustomerType })}
                  className="flex h-9 w-full rounded-lg border border-border bg-white px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  required
                >
                  {CUSTOMER_TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Kode Pelanggan" hint="otomatis">
                <Input
                  value={editingId ? form.code : ""}
                  readOnly
                  disabled
                  placeholder="Dibuat otomatis, mis. B2B-0001"
                  className="font-mono"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Jenis Pelanggan" hint="Master Jenis Pelanggan">
                <SearchSelect
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary shadow-xs"
                  value={form.customerTypeId}
                  onChange={(e) => {
                    const ct = customerTypes.find((x) => x.id === e.target.value);
                    set({
                      customerTypeId: e.target.value,
                      customerTypeName: ct ? ct.name : "",
                    });
                  }}
                >
                  <option value="">-- Pilih Jenis Pelanggan --</option>
                  {customerTypes.map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.name}
                    </option>
                  ))}
                </SearchSelect>
              </Field>
              <Field label="Default Termin Pembayaran (TOP)" hint="Master TOP">
                <SearchSelect
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary shadow-xs"
                  value={form.paymentTermId}
                  onChange={(e) => {
                    const pt = paymentTerms.find((x) => x.id === e.target.value);
                    set({
                      paymentTermId: e.target.value,
                      paymentTermName: pt ? pt.name : "",
                    });
                  }}
                >
                  <option value="">-- Pilih TOP --</option>
                  {paymentTerms.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.name} ({pt.days} hari)
                    </option>
                  ))}
                </SearchSelect>
              </Field>
            </div>
            <Field label={isB2B ? "Nama Perusahaan *" : "Nama Lengkap *"}>
              <Input value={form.name} onChange={(e) => set({ name: e.target.value })} required />
            </Field>

            {isB2B && (
              <fieldset className="rounded-lg border border-border p-3 space-y-3">
                <legend className="px-1 font-semibold text-foreground">Contact Person (wajib B2B)</legend>
                <Field label="Nama CP *">
                  <Input value={form.contactPerson} onChange={(e) => set({ contactPerson: e.target.value })} />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Field label="No. Telp">
                    <Input value={form.contactPhone} onChange={(e) => set({ contactPhone: e.target.value })} inputMode="tel" />
                  </Field>
                  <Field label="No. HP">
                    <Input value={form.contactMobile} onChange={(e) => set({ contactMobile: e.target.value })} inputMode="tel" />
                  </Field>
                  <Field label="WhatsApp">
                    <Input value={form.contactWhatsapp} onChange={(e) => set({ contactWhatsapp: e.target.value })} inputMode="tel" />
                  </Field>
                </div>
                <p className="text-[10px] text-muted-foreground">Isi minimal satu nomor.</p>
              </fieldset>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Email">
                <Input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} />
              </Field>
              {!isB2B && (
                <Field label="Telepon / HP">
                  <Input value={form.phone} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" />
                </Field>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Negara" hint="Master Negara">
                <div className="flex gap-2">
                  <SearchSelect
                    className="flex h-10 w-full min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary shadow-xs"
                    value={form.countryId}
                    onChange={(e) => {
                      const co = countries.find((x) => x.id === e.target.value);
                      // A city only makes sense inside its own country, so changing country clears it.
                      // Default currency follows the selected country's mapped currency.
                      const isForeign =
                        Boolean(co?.currencyCode && co.currencyCode.toUpperCase() !== "IDR") ||
                        Boolean(co?.name && !co.name.toLowerCase().includes("indonesia"));
                      set({
                        countryId: e.target.value,
                        countryName: co ? co.name : "",
                        cityId: "",
                        city: "",
                        currencyId: co?.currencyId || "",
                        currencyCode: co?.currencyCode || "",
                        ...(co ? { saleType: isForeign ? "export" : "local" } : {}),
                      });
                    }}
                  >
                    <option value="">-- Pilih Negara --</option>
                    {countries.map((co) => (
                      <option key={co.id} value={co.id}>
                        {co.name}{co.currencyCode ? ` (${co.currencyCode})` : ""}
                      </option>
                    ))}
                  </SearchSelect>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 w-10 shrink-0 p-0"
                    aria-label="Kelola daftar negara"
                    title="Kelola daftar negara"
                    onClick={() => setCountryDialogOpen(true)}
                  >
                    <Globe className="h-4 w-4" />
                  </Button>
                </div>
              </Field>
              <Field label="Kota" hint="sesuai negara">
                <div className="flex gap-2">
                  <SearchSelect
                    className="flex h-10 w-full min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                    value={form.cityId || (form.city ? LEGACY_CITY : "")}
                    disabled={!form.countryId && !form.city}
                    onChange={(e) => {
                      if (e.target.value === LEGACY_CITY) return;
                      const ci = cities.find((x) => x.id === e.target.value);
                      set({ cityId: e.target.value, city: ci ? ci.name : "" });
                    }}
                  >
                    <option value="">{form.countryId ? "-- Pilih Kota --" : "-- Pilih Negara dulu --"}</option>
                    {!form.cityId && form.city && <option value={LEGACY_CITY}>{form.city} (belum di master)</option>}
                    {cities.filter((ci) => ci.countryId === form.countryId).map((ci) => (
                      <option key={ci.id} value={ci.id}>{ci.name}</option>
                    ))}
                  </SearchSelect>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 w-10 shrink-0 p-0"
                    aria-label="Kelola daftar kota"
                    title={form.countryId ? "Kelola daftar kota" : "Pilih negara dulu"}
                    disabled={!form.countryId}
                    onClick={() => setCityDialogOpen(true)}
                  >
                    <Building2 className="h-4 w-4" />
                  </Button>
                </div>
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Default Mata Uang" hint="otomatis dari negara">
                <select
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary shadow-xs"
                  value={form.currencyId || (form.currencyCode ? `__code:${form.currencyCode}` : "")}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) {
                      set({ currencyId: "", currencyCode: "" });
                      return;
                    }
                    if (val.startsWith("__code:")) {
                      return;
                    }
                    const cur = currencies.find((x) => x.id === val);
                    set({
                      currencyId: val,
                      currencyCode: cur ? cur.code : "",
                      ...(cur ? { saleType: cur.code.toUpperCase() !== "IDR" ? "export" : "local" } : {}),
                    });
                  }}
                >
                  <option value="">-- Ikuti Default Perusahaan / Negara --</option>
                  {!form.currencyId && form.currencyCode && (
                    <option value={`__code:${form.currencyCode}`}>{form.currencyCode}</option>
                  )}
                  {currencies
                    .filter((cur) => cur.isActive !== false)
                    .map((cur) => (
                      <option key={cur.id} value={cur.id}>
                        {cur.code} — {cur.name}{cur.symbol ? ` (${cur.symbol})` : ""}
                      </option>
                    ))}
                </select>
                {form.countryId && !countries.find((co) => co.id === form.countryId)?.currencyId && (
                  <p className="text-[10px] text-amber-700 mt-0.5">
                    Negara ini belum dihubungkan ke mata uang. Atur melalui tombol Kelola Daftar Negara.
                  </p>
                )}
              </Field>
              <Field label="Kategori Penjualan" hint="default PPN Lokal / Ekspor">
                <select
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary shadow-xs"
                  value={form.saleType}
                  onChange={(e) => set({ saleType: e.target.value === "export" ? "export" : "local" })}
                >
                  <option value="local">Lokal (PPN aktif default)</option>
                  <option value="export">Ekspor (bebas PPN default)</option>
                </select>
              </Field>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/20 p-2.5 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowAddressDetails((v) => !v)}
                className="flex w-full items-center justify-between text-left text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                <span>Tambah Alamat {isB2B ? "Kantor" : ""}, Provinsi &amp; Kode Pos (Opsional)</span>
                {showAddressDetails ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </button>
              {showAddressDetails && (
                <div className="space-y-3 pt-1">
                  <Field label={isB2B ? "Alamat Kantor (Opsional)" : "Alamat (Opsional)"}>
                    <Textarea value={form.address} onChange={(e) => set({ address: e.target.value })} placeholder="Alamat lengkap (Enter untuk baris baru)" rows={3} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Provinsi (Opsional)">
                      <Input value={form.province} onChange={(e) => set({ province: e.target.value })} placeholder="Jawa Tengah" />
                    </Field>
                    <Field label="Kode Pos (Opsional)">
                      <Input value={form.postalCode} onChange={(e) => set({ postalCode: e.target.value })} inputMode="numeric" maxLength={10} />
                    </Field>
                  </div>
                </div>
              )}
            </div>

            <fieldset className="rounded-lg border border-border p-3 space-y-3">
              <legend className="px-1 font-semibold text-foreground">Alamat Kirim (gudang / produksi)</legend>
              <p className="text-[10px] text-muted-foreground">
                Bila berbeda dari alamat kantor. Alamat ini muncul sebagai pilihan saat membuat Sales Order.
              </p>
              {form.shippingAddresses.map((a, i) => (
                <div key={i} className="rounded-md bg-muted/40 p-2 space-y-2">
                  <div className="flex items-center gap-2">
                    <Input placeholder="Label (cth: Gudang Cikarang)" value={a.label} onChange={(e) => setAddress(i, { label: e.target.value })} />
                    <label className="flex items-center gap-1 whitespace-nowrap">
                      <input type="checkbox" checked={a.isDefault} onChange={(e) => setAddress(i, { isDefault: e.target.checked })} /> Utama
                    </label>
                    <Button type="button" size="sm" variant="outline" aria-label="Hapus alamat" onClick={() => set({ shippingAddresses: form.shippingAddresses.filter((_, idx) => idx !== i) })}>
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                  <Input placeholder="Ship to party (nama penerima barang, bila bukan pelanggan ini)" aria-label="Ship to party" value={a.shipToParty ?? ""} onChange={(e) => setAddress(i, { shipToParty: e.target.value })} />
                  <Textarea placeholder="Ship to address (Enter untuk baris baru)" aria-label="Ship to address" rows={3} value={a.address} onChange={(e) => setAddress(i, { address: e.target.value })} />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <CitySelect country={a.countryName || "Indonesia"} value={a.city ?? ""} onChange={(v) => setAddress(i, { city: v })} />
                    <Input placeholder="Provinsi (opsional)" value={a.province ?? ""} onChange={(e) => setAddress(i, { province: e.target.value })} />
                    <Input placeholder="Kode Pos" value={a.postalCode ?? ""} inputMode="numeric" maxLength={10} onChange={(e) => setAddress(i, { postalCode: e.target.value })} />
                  </div>
                  <SearchSelect
                    aria-label="Negara alamat kirim"
                    required={Boolean(a.address.trim())}
                    value={a.countryId || (a.countryName ? LEGACY_COUNTRY : "")}
                    onChange={(e) => {
                      if (e.target.value === LEGACY_COUNTRY) return;
                      const co = countries.find((x) => x.id === e.target.value);
                      setAddress(i, { countryId: e.target.value, countryName: co ? co.name : "" });
                    }}
                    className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30"
                  >
                    <option value="">-- Pilih Negara * --</option>
                    {!a.countryId && a.countryName && <option value={LEGACY_COUNTRY}>{a.countryName}</option>}
                    {countries.map((co) => (
                      <option key={co.id} value={co.id}>{co.name}</option>
                    ))}
                  </SearchSelect>
                  <div className="grid grid-cols-2 gap-2">
                    <Input placeholder="Penerima" value={a.recipientName ?? ""} onChange={(e) => setAddress(i, { recipientName: e.target.value })} />
                    <Input placeholder="Telepon penerima" value={a.phone ?? ""} onChange={(e) => setAddress(i, { phone: e.target.value })} />
                  </div>
                </div>
              ))}
              <Button type="button" size="sm" variant="outline" onClick={() => set({ shippingAddresses: [...form.shippingAddresses, blankAddress(form.countryId, form.countryName)] })} className="gap-1">
                <Plus className="h-3 w-3" /> Tambah Alamat Kirim
              </Button>
            </fieldset>

            {editingId && canManageMasterData && (
              <Field label="Status Pelanggan" hint="khusus Manager / Admin">
                <select
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary shadow-xs"
                  value={form.status}
                  onChange={(e) => set({ status: e.target.value === "Inactive" ? "Inactive" : "Active" })}
                >
                  <option value="Active">Active (Aktif)</option>
                  <option value="Inactive">Inactive (Nonaktif)</option>
                </select>
              </Field>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="NPWP">
                <Input value={form.npwp} onChange={(e) => set({ npwp: e.target.value })} inputMode="numeric" maxLength={25} placeholder="15 atau 16 digit" />
                {form.npwp.trim() && <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{formatNpwp(form.npwp)}</p>}
              </Field>
              {showNik ? (
                <Field label="NIK">
                  <Input value={form.nik} onChange={(e) => set({ nik: e.target.value })} inputMode="numeric" maxLength={25} placeholder="16 digit" />
                  {form.nik.trim() && <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{formatNik(form.nik)}</p>}
                  <button type="button" className="text-[11px] text-brand-primary mt-1" onClick={() => setShowNik(false)}>Sembunyikan NIK</button>
                </Field>
              ) : (
                <div className="self-end pb-2">
                  <button type="button" className="text-[11px] text-brand-primary" onClick={() => setShowNik(true)}>
                    Tampilkan NIK{form.nik.trim() ? " (terisi)" : ""}
                  </button>
                </div>
              )}
            </div>

            <GlobalModalFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setDialogOpen(false)}>Batal</Button>
              <Button type="submit" variant="gradient" size="sm" className="font-semibold" disabled={saving}>
                {editingId ? "Simpan Perubahan" : "Simpan Pelanggan"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      <CityManagerDialog
        open={cityDialogOpen}
        onOpenChange={setCityDialogOpen}
        country={countries.find((c) => c.id === form.countryId) ?? null}
        cities={cities}
        setCities={setCities}
        onRenamed={(id, name) => {
          setForm((f) => (f.cityId === id ? { ...f, city: name } : f));
          setCustomers((prev) => prev.map((c) => (c.cityId === id ? { ...c, city: name } : c)));
        }}
        onDeleted={(id) => setForm((f) => (f.cityId === id ? { ...f, cityId: "", city: "" } : f))}
        onCreated={(ci) => setForm((f) => (f.cityId || f.countryId !== ci.countryId ? f : { ...f, cityId: ci.id, city: ci.name }))}
      />

      <CountryManagerDialog
        open={countryDialogOpen}
        onOpenChange={setCountryDialogOpen}
        countries={countries}
        currencies={currencies}
        setCountries={setCountries}
        onUpdated={(updated, prevCurrencyId) => {
          setForm((f) => {
            if (f.countryId !== updated.id) return f;
            const shouldSyncCurrency = !f.currencyId || f.currencyId === (prevCurrencyId || "");
            return {
              ...f,
              countryName: updated.name,
              ...(shouldSyncCurrency
                ? { currencyId: updated.currencyId || "", currencyCode: updated.currencyCode || "" }
                : {}),
            };
          });
          fetchCustomers();
        }}
        onDeleted={(id) => setForm((f) => (f.countryId === id ? { ...f, countryId: "", countryName: "" } : f))}
        onCreated={(co) =>
          setForm((f) =>
            f.countryId
              ? f
              : {
                  ...f,
                  countryId: co.id,
                  countryName: co.name,
                  currencyId: co.currencyId || "",
                  currencyCode: co.currencyCode || "",
                }
          )
        }
      />
    </div>
  );
}

function CountryManagerDialog({
  open, onOpenChange, countries, currencies, setCountries, onUpdated, onDeleted, onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  countries: CountryItem[];
  currencies: CurrencyItem[];
  setCountries: React.Dispatch<React.SetStateAction<CountryItem[]>>;
  onUpdated: (c: CountryItem, prevCurrencyId?: string) => void;
  onDeleted: (id: string) => void;
  onCreated: (c: CountryItem) => void;
}) {
  const confirm = useConfirm();
  const alert = useAlert();
  const [newName, setNewName] = React.useState("");
  const [newCurrencyId, setNewCurrencyId] = React.useState("");
  const [editId, setEditId] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editCurrencyId, setEditCurrencyId] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const activeCurrencies = React.useMemo(() => currencies.filter((cur) => cur.isActive !== false), [currencies]);
  const sortByName = (list: CountryItem[]) => [...list].sort((a, b) => a.name.localeCompare(b.name));
  const fail = (title: string, err: unknown) =>
    alert({ title, message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setBusy(true);
    try {
      const res = await customersApi.createCountry(name, newCurrencyId || undefined);
      setCountries((prev) => sortByName([...prev, res.data]));
      onCreated(res.data);
      setNewName("");
      setNewCurrencyId("");
    } catch (err) {
      await fail("Gagal Menambahkan Negara", err);
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async () => {
    const name = editName.trim();
    if (!editId || !name) return;
    const prevCountry = countries.find((c) => c.id === editId);
    setBusy(true);
    try {
      const res = await customersApi.updateCountry(editId, name, editCurrencyId);
      setCountries((prev) => sortByName(prev.map((c) => (c.id === editId ? res.data : c))));
      onUpdated(res.data, prevCountry?.currencyId);
      setEditId(null);
    } catch (err) {
      await fail("Gagal Memperbarui Negara", err);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c: CountryItem) => {
    const ok = await confirm({ title: "Hapus Negara", message: `Hapus ${c.name} dari daftar negara?`, variant: "destructive", confirmText: "Hapus" });
    if (!ok) return;
    try {
      await customersApi.deleteCountry(c.id);
      setCountries((prev) => prev.filter((x) => x.id !== c.id));
      onDeleted(c.id);
    } catch (err) {
      await fail("Gagal Menghapus Negara", err);
    }
  };

  return (
    <GlobalModal
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      bodyClassName="space-y-4"
      title="Kelola Daftar Negara"
    >
        <div className="space-y-3 text-xs">
          <form onSubmit={add} className="flex flex-col sm:flex-row gap-2">
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nama negara baru" aria-label="Nama negara baru" className="flex-1" />
            <SearchSelect
              value={newCurrencyId}
              onChange={(e) => setNewCurrencyId(e.target.value)}
              aria-label="Mata uang default negara"
              className="flex h-10 sm:w-44 rounded-lg border border-border bg-white px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30"
            >
              <option value="">-- Mata Uang (opsional) --</option>
              {activeCurrencies.map((cur) => (
                <option key={cur.id} value={cur.id}>
                  {cur.code} — {cur.name}
                </option>
              ))}
            </SearchSelect>
            <Button type="submit" size="sm" variant="gradient" className="h-10 gap-1 shrink-0" disabled={busy || !newName.trim()}>
              <Plus className="h-3.5 w-3.5" /> Tambah
            </Button>
          </form>
          <ul className="divide-y divide-border rounded-lg border border-border max-h-72 overflow-y-auto">
            {countries.length === 0 && <li className="p-3 text-center text-muted-foreground">Belum ada negara.</li>}
            {countries.map((c) => (
              <li key={c.id} className="flex items-center gap-2 p-2">
                {editId === c.id ? (
                  <>
                    <Input
                      autoFocus
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") { e.preventDefault(); saveEdit(); }
                        if (e.key === "Escape") setEditId(null);
                      }}
                      className="h-8 flex-1"
                    />
                    <SearchSelect
                      value={editCurrencyId}
                      onChange={(e) => setEditCurrencyId(e.target.value)}
                      aria-label="Mata uang negara"
                      className="h-8 w-36 rounded-md border border-border bg-white px-2 text-xs"
                    >
                      <option value="">-- Belum diatur --</option>
                      {activeCurrencies.map((cur) => (
                        <option key={cur.id} value={cur.id}>
                          {cur.code} — {cur.name}
                        </option>
                      ))}
                    </SearchSelect>
                    <Button type="button" size="sm" variant="outline" className="h-8 px-2" aria-label="Simpan" disabled={busy || !editName.trim()} onClick={saveEdit}>
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                    <Button type="button" size="sm" variant="outline" className="h-8 px-2" aria-label="Batal" onClick={() => setEditId(null)}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 font-medium text-foreground">{c.name}</span>
                    {c.currencyCode ? (
                      <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold bg-brand-tint text-brand-primary">
                        {c.currencyCode}
                      </span>
                    ) : (
                      <span className="text-[10px] text-muted-foreground italic">Belum diatur</span>
                    )}
                    <Button type="button" size="sm" variant="outline" className="h-7 px-2" aria-label={`Edit ${c.name}`} onClick={() => { setEditId(c.id); setEditName(c.name); setEditCurrencyId(c.currencyId || ""); }}>
                      <Pencil className="h-3 w-3" />
                    </Button>
                    <Button type="button" size="sm" variant="outline" className="h-7 px-2 border-rose-200 text-rose-700 hover:bg-rose-50" aria-label={`Hapus ${c.name}`} onClick={() => remove(c)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
        <GlobalModalFooter>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>Tutup</Button>
        </GlobalModalFooter>
      </GlobalModal>
  );
}

function CityManagerDialog({
  open, onOpenChange, country, cities, setCities, onRenamed, onDeleted, onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  country: CountryItem | null;
  cities: CityItem[];
  setCities: React.Dispatch<React.SetStateAction<CityItem[]>>;
  onRenamed: (id: string, name: string) => void;
  onDeleted: (id: string) => void;
  onCreated: (c: CityItem) => void;
}) {
  const confirm = useConfirm();
  const alert = useAlert();
  const [newName, setNewName] = React.useState("");
  const [editId, setEditId] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const list = cities.filter((c) => c.countryId === country?.id);
  const sortByName = (l: CityItem[]) => [...l].sort((a, b) => a.name.localeCompare(b.name));
  const fail = (title: string, err: unknown) =>
    alert({ title, message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name || !country) return;
    setBusy(true);
    try {
      const res = await customersApi.createCity(country.id, name);
      setCities((prev) => sortByName([...prev, res.data]));
      onCreated(res.data);
      setNewName("");
    } catch (err) {
      await fail("Gagal Menambahkan Kota", err);
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async () => {
    const name = editName.trim();
    if (!editId || !name) return;
    setBusy(true);
    try {
      const res = await customersApi.updateCity(editId, name);
      setCities((prev) => sortByName(prev.map((c) => (c.id === editId ? res.data : c))));
      onRenamed(editId, res.data.name);
      setEditId(null);
    } catch (err) {
      await fail("Gagal Memperbarui Kota", err);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c: CityItem) => {
    const ok = await confirm({ title: "Hapus Kota", message: `Hapus ${c.name} dari daftar kota?`, variant: "destructive", confirmText: "Hapus" });
    if (!ok) return;
    try {
      await customersApi.deleteCity(c.id);
      setCities((prev) => prev.filter((x) => x.id !== c.id));
      onDeleted(c.id);
    } catch (err) {
      await fail("Gagal Menghapus Kota", err);
    }
  };

  return (
    <GlobalModal
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      bodyClassName="space-y-4"
      title={<>Kelola Daftar Kota{country ? ` — ${country.name}` : ""}</>}
    >
        <div className="space-y-3 text-xs">
          <form onSubmit={add} className="flex gap-2">
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nama kota baru" aria-label="Nama kota baru" />
            <Button type="submit" size="sm" variant="gradient" className="h-10 gap-1" disabled={busy || !newName.trim()}>
              <Plus className="h-3.5 w-3.5" /> Tambah
            </Button>
          </form>
          <ul className="divide-y divide-border rounded-lg border border-border max-h-72 overflow-y-auto">
            {list.length === 0 && <li className="p-3 text-center text-muted-foreground">Belum ada kota di negara ini.</li>}
            {list.map((c) => (
              <li key={c.id} className="flex items-center gap-2 p-2">
                {editId === c.id ? (
                  <>
                    <Input
                      autoFocus
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") { e.preventDefault(); saveEdit(); }
                        if (e.key === "Escape") setEditId(null);
                      }}
                      className="h-8"
                    />
                    <Button type="button" size="sm" variant="outline" className="h-8 px-2" aria-label="Simpan" disabled={busy || !editName.trim()} onClick={saveEdit}>
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                    <Button type="button" size="sm" variant="outline" className="h-8 px-2" aria-label="Batal" onClick={() => setEditId(null)}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 font-medium text-foreground">{c.name}</span>
                    <Button type="button" size="sm" variant="outline" className="h-7 px-2" aria-label={`Edit ${c.name}`} onClick={() => { setEditId(c.id); setEditName(c.name); }}>
                      <Pencil className="h-3 w-3" />
                    </Button>
                    <Button type="button" size="sm" variant="outline" className="h-7 px-2 border-rose-200 text-rose-700 hover:bg-rose-50" aria-label={`Hapus ${c.name}`} onClick={() => remove(c)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
        <GlobalModalFooter>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>Tutup</Button>
        </GlobalModalFooter>
      </GlobalModal>
  );
}
