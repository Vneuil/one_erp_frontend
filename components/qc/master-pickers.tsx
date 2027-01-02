"use client";

import { procurementApi, GoodsReceiptItem } from "@/lib/api/procurement";
import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Input } from "@/components/ui/input";
import { suppliersApi, SupplierItem } from "@/lib/api/suppliers";
import { productsApi, ProductItem, isProductActive } from "@/lib/api/products";
import { assetsApi, AssetItem } from "@/lib/api/assets";
import { hrmApi, EmployeeItem } from "@/lib/api/hrm";
import { customersApi, CustomerItem } from "@/lib/api/customers";
import { qcApi, IncomingCheckItem } from "@/lib/api/qc";

const CUSTOM = "__custom__";
const selectCls =
  "w-full h-9 px-3 rounded-lg border border-border bg-white text-xs text-foreground focus:ring-1 focus:ring-primary";

export interface PickerOption {
  value: string;
  label: string;
  hint?: string;
  /** Raw record, handed back to onPick so callers can copy ids / codes. */
  data?: unknown;
}

interface MasterSelectProps {
  value: string;
  onChange: (value: string, option?: PickerOption) => void;
  options: PickerOption[];
  loading?: boolean;
  placeholder?: string;
  /** Adds "Lainnya (ketik manual)" so a value missing from the master is still possible. Default true. */
  allowCustom?: boolean;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  emptyHint?: string;
}

/**
 * Dropdown fed from a master list. A stored value that is not in the master
 * (old records, or an item the master does not have yet) is shown through the
 * manual-entry fallback instead of being lost.
 */
export function MasterSelect({
  value,
  onChange,
  options,
  loading,
  placeholder = "-- Pilih --",
  allowCustom = true,
  required,
  disabled,
  className,
  emptyHint,
}: MasterSelectProps) {
  const inMaster = options.some((o) => o.value === value);
  const [forceCustom, setForceCustom] = React.useState(false);
  const customMode = forceCustom || (!!value && !inMaster && !loading);

  return (
    <div className="space-y-1">
      <SearchSelect
        className={className || selectCls}
        value={customMode ? CUSTOM : value}
        disabled={disabled}
        required={required && !customMode}
        onChange={(e) => {
          const v = e.target.value;
          if (v === CUSTOM) {
            setForceCustom(true);
            onChange("");
            return;
          }
          setForceCustom(false);
          onChange(v, options.find((o) => o.value === v));
        }}
      >
        <option value="">{loading ? "Memuat..." : placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
            {o.hint ? ` — ${o.hint}` : ""}
          </option>
        ))}
        {allowCustom && <option value={CUSTOM}>Lainnya (ketik manual)…</option>}
      </SearchSelect>
      {customMode && (
        <Input
          autoFocus={forceCustom && !value}
          placeholder="Ketik manual…"
          value={value}
          required={required}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 text-xs"
        />
      )}
      {!loading && options.length === 0 && emptyHint && (
        <p className="text-[10px] text-muted-foreground">{emptyHint}</p>
      )}
    </div>
  );
}

// ── Simple module-level cache so many pickers on one page share one request ──
const cache = new Map<string, Promise<unknown>>();
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = cache.get(key) as Promise<T> | undefined;
  if (!p) {
    p = load().catch((e) => {
      cache.delete(key);
      throw e;
    });
    cache.set(key, p);
  }
  return p;
}

/** The API returns at most 100 rows per request, so read every page. */
async function allPages<T>(load: (page: number) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= 20; page++) {
    const rows = await load(page);
    out.push(...rows);
    if (rows.length < 100) break;
  }
  return out;
}

const loadProducts = () => allPages<ProductItem>((page) => productsApi.list({ page, perPage: 100 }).then((r) => r.data || []));
const loadEmployees = () => allPages<EmployeeItem>((page) => hrmApi.listEmployees({ page, perPage: 100 }).then((r) => r.data || []));

const loadAssets = () => allPages<AssetItem>((page) => assetsApi.listAssets({ page, perPage: 100 }).then((r) => r.data || []));

function useLoaded<T>(key: string, load: () => Promise<T[]>): { items: T[]; loading: boolean } {
  const [items, setItems] = React.useState<T[]>([]);
  const [loading, setLoading] = React.useState(true);
  React.useEffect(() => {
    let alive = true;
    cached(key, load)
      .then((r) => alive && setItems(r))
      .catch(() => alive && setItems([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { items, loading };
}

// ── Supplier (Master Supplier) ───────────────────────────────────────────────
interface SupplierSelectProps extends Omit<MasterSelectProps, "options" | "onChange" | "loading"> {
  onChange: (name: string, supplier?: SupplierItem) => void;
  /** Limit to a vendor family: PRD (produk), PCK (kemasan), ATK. */
  vendorType?: string;
}

export function SupplierSelect({ onChange, vendorType, ...rest }: SupplierSelectProps) {
  const { items, loading } = useLoaded<SupplierItem>("suppliers", () =>
    suppliersApi.list({ perPage: 500 }).then((r) => r.data || [])
  );
  const options = React.useMemo(
    () =>
      items
        .filter((s) => (s.status || "Active") !== "Inactive")
        .filter((s) => !vendorType || !s.vendorType || s.vendorType.toUpperCase() === vendorType.toUpperCase())
        .sort((a, b) => a.name.localeCompare(b.name))
        .map<PickerOption>((s) => ({ value: s.name, label: s.name, hint: s.code, data: s })),
    [items, vendorType]
  );
  return (
    <MasterSelect
      {...rest}
      options={options}
      loading={loading}
      placeholder={rest.placeholder || "-- Pilih Supplier (Master Supplier) --"}
      emptyHint="Master Supplier masih kosong. Tambahkan di Master Data → Supplier."
      onChange={(v, o) => onChange(v, o?.data as SupplierItem | undefined)}
    />
  );
}

// ── Product / Barang (Master Product) ────────────────────────────────────────
interface ProductSelectProps extends Omit<MasterSelectProps, "options" | "onChange" | "loading"> {
  onChange: (name: string, product?: ProductItem) => void;
  /** Optional filter on the product category label, e.g. /kemas|packaging/i. */
  categoryFilter?: RegExp;
  /** Narrow the list to the products a process actually handles. */
  match?: (p: ProductItem) => boolean;
}

/** Products that go through sieving: sugar lines only, never packaging or supplies. */
export function isSievingProduct(p: ProductItem) {
  const text = `${p.name} ${p.category} ${p.subCategory || ""}`;
  // Generated codes read <category>-<sub category>-<date>-<no>; KM is packaging material.
  return /gula|sugar|brontol/i.test(text) && !/-KM-/i.test(p.sku) && !/kemas|packaging|karung|nylon|label|stiker|sticker|karton/i.test(text);
}

export function ProductSelect({ onChange, categoryFilter, match, ...rest }: ProductSelectProps) {
  const { items, loading } = useLoaded<ProductItem>("products", loadProducts);
  const options = React.useMemo(() => {
    const active = items.filter(isProductActive).filter((p) => !categoryFilter || categoryFilter.test(p.category || ""));
    const matched = match ? active.filter(match) : active;
    // If the rule hides everything, show the whole list so the user is never stuck.
    return (matched.length ? matched : active)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map<PickerOption>((p) => ({ value: p.name, label: p.name, hint: p.sku, data: p }));
  }, [items, categoryFilter, match]);
  return (
    <MasterSelect
      {...rest}
      options={options}
      loading={loading}
      placeholder={rest.placeholder || "-- Pilih Barang (Master Product) --"}
      emptyHint="Master Product masih kosong. Tambahkan di Master Data → Produk."
      onChange={(v, o) => onChange(v, o?.data as ProductItem | undefined)}
    />
  );
}

// ── Mesin & peralatan (Daftar Inventaris / Aset → kategori Mesin) ───────────
interface MachineSelectProps extends Omit<MasterSelectProps, "options" | "onChange" | "loading"> {
  onChange: (name: string, asset?: AssetItem) => void;
  /** Case-insensitive text matched against asset name / code, e.g. "ayak", "jahit". */
  nameFilter?: RegExp;
  /** Store only the asset name (for records that keep the code in its own field). */
  byName?: boolean;
}

/**
 * Master Mesin = Daftar Inventaris (modul Aset), kategori "Mesin & Peralatan Produksi".
 * Stored value is "<kode aset> · <nama>" so the log is traceable back to the asset.
 */
export function machineLabel(a: AssetItem) {
  return `${a.assetCode} · ${a.name}`;
}

export function MachineSelect({ onChange, nameFilter, byName, ...rest }: MachineSelectProps) {
  const { items: loaded, loading } = useLoaded<AssetItem>("assets", loadAssets);
  // Machines registered from this picker, so they are selectable right away.
  const [added, setAdded] = React.useState<AssetItem[]>([]);
  const items = React.useMemo(() => [...loaded, ...added.filter((x) => !loaded.some((l) => l.id === x.id))], [loaded, added]);
  const [adding, setAdding] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [addError, setAddError] = React.useState("");
  const registerMachine = async () => {
    const name = newName.trim();
    if (!name) return;
    setSaving(true);
    setAddError("");
    try {
      const res = await assetsApi.createAsset({ name, category: "Machinery & Equipment", purchasePrice: 0, usefulLifeYears: 5 });
      const asset = res.data;
      if (asset) {
        cache.delete("assets");
        setAdded((prev) => [...prev, asset]);
        onChange(byName ? asset.name : machineLabel(asset), asset);
      }
      setNewName("");
      setAdding(false);
    } catch (e) {
      setAddError(e instanceof Error ? e.message : "Gagal mendaftarkan mesin.");
    } finally {
      setSaving(false);
    }
  };
  const options = React.useMemo(() => {
    const machinery = items.filter((a) => a.status !== "Disposed" && /machinery|mesin|peralatan/i.test(a.category || ""));
    const filtered = nameFilter ? machinery.filter((a) => nameFilter.test(`${a.name} ${a.assetCode}`)) : machinery;
    // If the filter hides everything, show all machinery so the user is never stuck.
    const list = filtered.length ? filtered : machinery;
    return list
      .sort((a, b) => a.name.localeCompare(b.name))
      .map<PickerOption>((a) => ({ value: byName ? a.name : machineLabel(a), label: a.name, hint: a.assetCode, data: a }));
  }, [items, nameFilter, byName]);
  return (
    <div className="space-y-1">
      <MasterSelect
        {...rest}
        options={options}
        loading={loading}
        placeholder={rest.placeholder || "-- Pilih Mesin (Daftar Inventaris) --"}
        emptyHint="Belum ada mesin di Daftar Inventaris. Daftarkan lewat tombol di bawah."
        onChange={(v, o) => onChange(v, o?.data as AssetItem | undefined)}
      />
      {adding ? (
        <div className="flex items-center gap-1.5">
          <Input
            autoFocus
            placeholder="Nama mesin, mis. Mesin Ayak 03"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                registerMachine();
              }
            }}
            className="h-8 text-xs"
          />
          <button type="button" disabled={saving || !newName.trim()} onClick={registerMachine} className="h-8 px-2 rounded-lg bg-primary text-white text-xs font-semibold disabled:opacity-50">
            {saving ? "..." : "Simpan"}
          </button>
          <button type="button" onClick={() => setAdding(false)} className="h-8 px-2 rounded-lg border border-border text-xs">
            Batal
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="text-[11px] font-semibold text-primary hover:underline">
          + Daftarkan mesin baru ke Daftar Inventaris
        </button>
      )}
      {addError && <p className="text-[10px] text-rose-600">{addError}</p>}
    </div>
  );
}

// ── Operator / PIC (Master Karyawan) ─────────────────────────────────────────
interface EmployeeSelectProps extends Omit<MasterSelectProps, "options" | "onChange" | "loading"> {
  onChange: (name: string, employee?: EmployeeItem) => void;
  /** Every active employee. By default office departments are left out of production / QC forms. */
  everyone?: boolean;
}

/** Account roles, positions and departments that work on the floor or verify its records. */
const OPERATIONAL = /\bqc\b|\bqa\b|quality|produksi|production|operator|gudang|warehouse|\bwms\b|maintenance|teknisi|\bmtc\b|ayak|oven|packing/i;
/** Office work that never fills in or verifies a production / QC form. */
const NON_OPERATIONAL = /keuangan|finance|akunt|account|ekspor|export|marketing|penjualan|sales|purchas|pembelian|pajak|\btax\b|legal|direktur|director|admin/i;
/** The default account role, which says nothing about where someone works. */
const GENERIC_ROLE = /^(employee|karyawan|staff)$/i;

export function isOperationalEmployee(e: EmployeeItem) {
  const roles = (e.rbacRoleNames?.length ? e.rbacRoleNames : e.rbacRoleName ? [e.rbacRoleName] : []).filter((r) => !GENERIC_ROLE.test(r));
  const text = `${roles.join(" ")} ${e.role || ""} ${e.department || ""}`;
  if (OPERATIONAL.test(text)) return true;
  return !roles.length && !NON_OPERATIONAL.test(`${text} ${e.name}`);
}

export function EmployeeSelect({ onChange, everyone, ...rest }: EmployeeSelectProps) {
  const { items, loading } = useLoaded<EmployeeItem>("employees", loadEmployees);
  const options = React.useMemo(() => {
    const active = items.filter((e) => !e.status || /^(active|aktif)$/i.test(e.status));
    const operational = active.filter(isOperationalEmployee);
    const list = everyone || !operational.length ? active : operational;
    return [...list]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map<PickerOption>((e) => ({ value: e.name, label: e.name, hint: e.rbacRoleNames?.[0] || e.nip, data: e }));
  }, [items, everyone]);
  return (
    <MasterSelect
      {...rest}
      options={options}
      loading={loading}
      placeholder={rest.placeholder || "-- Pilih Karyawan --"}
      onChange={(v, o) => onChange(v, o?.data as EmployeeItem | undefined)}
    />
  );
}

// ── Pilihan statis (lokasi, jenis bahan, dll.) dengan opsi manual ───────────
interface ListSelectProps extends Omit<MasterSelectProps, "options"> {
  values: readonly string[];
}

export function ListSelect({ values, ...rest }: ListSelectProps) {
  const options = React.useMemo(() => values.map<PickerOption>((v) => ({ value: v, label: v })), [values]);
  return <MasterSelect {...rest} options={options} />;
}

// ── Nomor Batch / Lot (dari Pemeriksaan Barang Datang yang sudah tercatat) ───
interface BatchSelectProps extends Omit<MasterSelectProps, "options" | "onChange" | "loading"> {
  onChange: (batchNo: string, info?: { productName: string; itemCode?: string }) => void;
}

export function BatchSelect({ onChange, ...rest }: BatchSelectProps) {
  const { items, loading } = useLoaded<IncomingCheckItem>("incoming-batches", () =>
    qcApi.listIncomingChecks().then((r) => r.data || [])
  );
  const options = React.useMemo(() => {
    const seen = new Map<string, PickerOption>();
    items.forEach((c) => {
      const b = (c.batchNo || c.itemCode || "").trim();
      if (b && !seen.has(b)) seen.set(b, { value: b, label: b, hint: c.productName, data: c });
    });
    return [...seen.values()].sort((a, b) => b.value.localeCompare(a.value));
  }, [items]);
  return (
    <MasterSelect
      {...rest}
      options={options}
      loading={loading}
      placeholder={rest.placeholder || "-- Pilih Kode Barang / Produk --"}
      emptyHint="Belum ada batch dari Pemeriksaan Barang Datang. Pilih 'Lainnya' untuk mengetik."
      onChange={(v, o) => {
        const c = o?.data as IncomingCheckItem | undefined;
        onChange(v, c ? { productName: c.productName, itemCode: c.itemCode } : undefined);
      }}
    />
  );
}

// ── Kode barang (Master Product) ─────────────────────────────────────────────
export function ProductCodeSelect({ onChange, categoryFilter, ...rest }: ProductSelectProps) {
  const { items, loading } = useLoaded<ProductItem>("products", loadProducts);
  const options = React.useMemo(
    () =>
      items
        .filter(isProductActive)
        .filter((p) => !categoryFilter || categoryFilter.test(p.category || ""))
        .sort((a, b) => a.sku.localeCompare(b.sku))
        .map<PickerOption>((p) => ({ value: p.sku, label: p.sku, hint: p.name, data: p })),
    [items, categoryFilter]
  );
  return (
    <MasterSelect
      {...rest}
      options={options}
      loading={loading}
      placeholder={rest.placeholder || "-- Pilih Kode Barang (Master Product) --"}
      onChange={(v, o) => onChange(v, o?.data as ProductItem | undefined)}
    />
  );
}

// ── Customer / Consignee (Master Pelanggan) ──────────────────────────────────
interface CustomerSelectProps extends Omit<MasterSelectProps, "options" | "onChange" | "loading"> {
  onChange: (name: string, customer?: CustomerItem) => void;
}

export function CustomerSelect({ onChange, ...rest }: CustomerSelectProps) {
  const { items, loading } = useLoaded<CustomerItem>("customers", () =>
    allPages<CustomerItem>((page) => customersApi.list({ page, perPage: 100 }).then((r) => r.data || []))
  );
  const options = React.useMemo(() => {
    const byName = new Map<string, CustomerItem>();
    items.forEach((c) => byName.set(c.name, c));
    return [...byName.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map<PickerOption>((c) => ({ value: c.name, label: c.name, hint: c.code, data: c }));
  }, [items]);
  return (
    <MasterSelect
      {...rest}
      options={options}
      loading={loading}
      placeholder={rest.placeholder || "-- Pilih Customer (Master Pelanggan) --"}
      onChange={(v, o) => onChange(v, o?.data as CustomerItem | undefined)}
    />
  );
}

// ── Alat uji (Daftar Inventaris / Aset) ──────────────────────────────────────
const TEST_TOOL = /alat|uji|ukur|meter|analy[sz]er|timbang|scale|refract|thermo|termo|detector|detektor|moisture|lab|mesh|x-?ray/i;

export function TestToolSelect({ onChange, ...rest }: Omit<MasterSelectProps, "options" | "loading">) {
  const { items, loading } = useLoaded<AssetItem>("assets", loadAssets);
  const options = React.useMemo(() => {
    const active = items.filter((a) => a.status !== "Disposed");
    const tools = active.filter((a) => TEST_TOOL.test(`${a.name} ${a.category}`));
    return [...(tools.length ? tools : active)]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map<PickerOption>((a) => ({ value: machineLabel(a), label: a.name, hint: a.assetCode, data: a }));
  }, [items]);
  return (
    <MasterSelect
      {...rest}
      onChange={onChange}
      options={options}
      loading={loading}
      placeholder={rest.placeholder || "-- Pilih Alat Uji (Daftar Inventaris) --"}
      emptyHint="Belum ada alat di Daftar Inventaris. Pilih 'Lainnya' untuk mengetik."
    />
  );
}

/** Unique, sorted, non-empty values: turns past entries into dropdown choices. */
export function distinctValues(...lists: (string | undefined | null)[][]): string[] {
  const seen = new Map<string, string>();
  lists.flat().forEach((v) => {
    const t = (v || "").trim();
    if (t && !seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t);
  });
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
}

// ── Bagian / Departemen (dari Master Karyawan) ───────────────────────────────
const DEPARTMENTS = ["Produksi", "QC", "QA", "Gudang", "Maintenance", "Purchasing", "Marketing / Ekspor", "Finance & Accounting", "HR & GA", "Management"] as const;

export function DepartmentSelect({ extra = [], ...rest }: Omit<MasterSelectProps, "options" | "loading"> & { extra?: readonly string[] }) {
  const { items, loading } = useLoaded<EmployeeItem>("employees", loadEmployees);
  const extraKey = extra.join("|");
  const options = React.useMemo(
    () =>
      distinctValues([...DEPARTMENTS], items.map((e) => e.department).filter((d) => !/^general$/i.test(d || "")), extraKey.split("|")).map<PickerOption>(
        (v) => ({ value: v, label: v })
      ),
    [items, extraKey]
  );
  return <MasterSelect {...rest} options={options} loading={loading} placeholder={rest.placeholder || "-- Pilih Bagian --"} />;
}

// ── Jabatan / Posisi (yang sudah dipakai di Master Karyawan) ─────────────────
export function PositionSelect(props: Omit<MasterSelectProps, "options" | "loading">) {
  const { items, loading } = useLoaded<EmployeeItem>("employees", loadEmployees);
  const options = React.useMemo(
    () => distinctValues(items.map((e) => e.role)).map<PickerOption>((v) => ({ value: v, label: v })),
    [items]
  );
  return <MasterSelect {...props} options={options} loading={loading} placeholder={props.placeholder || "-- Pilih Jabatan --"} />;
}

// ── No. LBM / LBK (Penerimaan Barang) ───────────────────────────────────────
export function GoodsReceiptSelect({
  onChange,
  receiptType = "lbm",
  ...rest
}: Omit<MasterSelectProps, "options" | "loading" | "onChange"> & {
  receiptType?: "lbm" | "lbk" | "all";
  onChange: (lbmNo: string, goodsReceiptId?: string) => void;
}) {
  const { items, loading } = useLoaded<GoodsReceiptItem>("goods-receipts", () =>
    procurementApi.listGoodsReceipts({ perPage: 200 }).then((r) => r.data || [])
  );
  const options = React.useMemo(() => {
    const withNo = items.filter((g) => g.receiptNo);
    let filtered = withNo;
    if (receiptType === "lbm") {
      filtered = withNo.filter((g) => g.receiptType !== "lbk");
    } else if (receiptType === "lbk") {
      const lbkOnly = withNo.filter((g) => g.receiptType === "lbk");
      filtered = lbkOnly.length > 0 ? lbkOnly : withNo;
    }
    return filtered.map<PickerOption>((g) => ({
      value: g.receiptNo,
      label: [g.receiptNo, g.receivedDate?.slice(0, 10), g.deliveryNoteNo && `SJ ${g.deliveryNoteNo}`].filter(Boolean).join(" · "),
      data: g,
    }));
  }, [items, receiptType]);
  return (
    <MasterSelect
      {...rest}
      options={options}
      loading={loading}
      placeholder={rest.placeholder || (receiptType === "all" ? "-- Pilih No. LBM / LBK --" : "-- Pilih No. LBM --")}
      emptyHint="Belum ada penerimaan barang. Pilih 'Lainnya' untuk mengetik."
      onChange={(v, o) => onChange(v, (o?.data as GoodsReceiptItem | undefined)?.id)}
    />
  );
}

// ── Lokasi (ruang standar + lokasi di Daftar Inventaris) ─────────────────────
export const PLANT_ROOMS = [
  "R. Ayak Mentah",
  "R. Oven",
  "R. Ayak Kering",
  "R. Packing",
  "R. Gula Cair",
  "R. VCO",
  "Gudang Bahan Baku",
  "Gudang Barang Jadi",
  "Gudang Kemasan",
  "Laboratorium",
  "Kantor",
] as const;

export function LocationSelect({ extra = [], ...rest }: Omit<MasterSelectProps, "options" | "loading"> & { extra?: readonly string[] }) {
  const { items, loading } = useLoaded<AssetItem>("assets", loadAssets);
  const extraKey = extra.join("|");
  const options = React.useMemo(
    () => distinctValues([...PLANT_ROOMS], items.map((a) => a.location), extraKey.split("|")).map<PickerOption>((v) => ({ value: v, label: v })),
    [items, extraKey]
  );
  return <MasterSelect {...rest} options={options} loading={loading} placeholder={rest.placeholder || "-- Pilih Lokasi --"} />;
}

// ── Ukuran mesh ──────────────────────────────────────────────────────────────
export const MESH_SIZES = [8, 10, 12, 14, 16, 18, 20, 30, 40, 60, 80, 100, 120, 150, 200].map((n) => `Mesh ${n}`);

export function MeshSelect(props: Omit<MasterSelectProps, "options" | "loading">) {
  return <ListSelect {...props} values={MESH_SIZES} placeholder={props.placeholder || "-- Pilih Ukuran Mesh --"} />;
}

// ── Nomor lot / batch yang sudah pernah dicatat ──────────────────────────────
export function LotSelect({ onChange, ...rest }: Omit<MasterSelectProps, "options" | "loading">) {
  const { items, loading } = useLoaded<PickerOption>("recorded-lots", async () => {
    // Each source is optional: a user without access to one still gets the others.
    const sources = await Promise.all(
      [qcApi.listIncomingChecks(), qcApi.listFinishedGoodsLogs(), qcApi.listSievingLogs()].map((p) =>
        p.then((r) => (r.data || []) as { batchNo?: string; productName?: string }[]).catch(() => [])
      )
    );
    const seen = new Map<string, PickerOption>();
    sources.flat().forEach((row) => {
      const b = (row.batchNo || "").trim().toUpperCase();
      if (b && !seen.has(b)) seen.set(b, { value: b, label: b, hint: row.productName });
    });
    return [...seen.values()].sort((a, b) => b.value.localeCompare(a.value));
  });
  return (
    <MasterSelect
      {...rest}
      onChange={onChange}
      options={items}
      loading={loading}
      placeholder={rest.placeholder || "-- Pilih Lot / Batch yang sudah tercatat --"}
    />
  );
}
