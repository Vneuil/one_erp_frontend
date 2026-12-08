"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { suppliersApi, SupplierItem } from "@/lib/api/suppliers";
import { productsApi, ProductItem, isProductActive } from "@/lib/api/products";
import { assetsApi, AssetItem } from "@/lib/api/assets";
import { hrmApi, EmployeeItem } from "@/lib/api/hrm";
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
      <select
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
      </select>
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
}

export function ProductSelect({ onChange, categoryFilter, ...rest }: ProductSelectProps) {
  const { items, loading } = useLoaded<ProductItem>("products", () =>
    productsApi.list({ perPage: 100 }).then((r) => r.data || [])
  );
  const options = React.useMemo(
    () =>
      items
        .filter(isProductActive)
        .filter((p) => !categoryFilter || categoryFilter.test(p.category || ""))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map<PickerOption>((p) => ({ value: p.name, label: p.name, hint: p.sku, data: p })),
    [items, categoryFilter]
  );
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
}

/**
 * Master Mesin = Daftar Inventaris (modul Aset), kategori "Mesin & Peralatan Produksi".
 * Stored value is "<kode aset> · <nama>" so the log is traceable back to the asset.
 */
export function machineLabel(a: AssetItem) {
  return `${a.assetCode} · ${a.name}`;
}

export function MachineSelect({ onChange, nameFilter, ...rest }: MachineSelectProps) {
  const { items, loading } = useLoaded<AssetItem>("assets", () =>
    assetsApi.listAssets({ perPage: 500 }).then((r) => r.data || [])
  );
  const options = React.useMemo(() => {
    const machinery = items.filter((a) => a.status !== "Disposed" && /machinery|mesin|peralatan/i.test(a.category || ""));
    const filtered = nameFilter ? machinery.filter((a) => nameFilter.test(`${a.name} ${a.assetCode}`)) : machinery;
    // If the filter hides everything, show all machinery so the user is never stuck.
    const list = filtered.length ? filtered : machinery;
    return list
      .sort((a, b) => a.name.localeCompare(b.name))
      .map<PickerOption>((a) => ({ value: machineLabel(a), label: a.name, hint: a.assetCode, data: a }));
  }, [items, nameFilter]);
  return (
    <MasterSelect
      {...rest}
      options={options}
      loading={loading}
      placeholder={rest.placeholder || "-- Pilih Mesin (Daftar Inventaris) --"}
      emptyHint="Belum ada mesin di Daftar Inventaris. Tambahkan di Aset → kategori Mesin & Peralatan Produksi."
      onChange={(v, o) => onChange(v, o?.data as AssetItem | undefined)}
    />
  );
}

// ── Operator / PIC (Master Karyawan) ─────────────────────────────────────────
interface EmployeeSelectProps extends Omit<MasterSelectProps, "options" | "onChange" | "loading"> {
  onChange: (name: string, employee?: EmployeeItem) => void;
}

export function EmployeeSelect({ onChange, ...rest }: EmployeeSelectProps) {
  const { items, loading } = useLoaded<EmployeeItem>("employees", () =>
    hrmApi.listEmployees({ perPage: 100 }).then((r) => r.data || [])
  );
  const options = React.useMemo(
    () =>
      items
        .filter((e) => !e.status || /active|aktif/i.test(e.status))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map<PickerOption>((e) => ({ value: e.name, label: e.name, hint: e.department || e.nip, data: e })),
    [items]
  );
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
      placeholder={rest.placeholder || "-- Pilih No. Batch / Lot --"}
      emptyHint="Belum ada batch dari Pemeriksaan Barang Datang. Pilih 'Lainnya' untuk mengetik."
      onChange={(v, o) => {
        const c = o?.data as IncomingCheckItem | undefined;
        onChange(v, c ? { productName: c.productName, itemCode: c.itemCode } : undefined);
      }}
    />
  );
}
