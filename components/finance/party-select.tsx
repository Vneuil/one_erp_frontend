"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { customersApi, CustomerItem } from "@/lib/api/customers";
import { suppliersApi, SupplierItem } from "@/lib/api/suppliers";
import { hrmApi, EmployeeItem } from "@/lib/api/hrm";
import { financeApi, OtherPartyCategory, OtherPartyItem, PartyType } from "@/lib/api/finance";

export interface PartySelection {
  partyType: PartyType | "";
  partyId: string;
  partyName: string;
  currencyCode?: string;
}

interface PartySelectProps {
  partyType: PartyType | "";
  partyId: string;
  partyName: string;
  onChange: (next: PartySelection) => void;
  allowEmpty?: boolean;
  disabled?: boolean;
}

const TYPE_OPTIONS: { value: PartyType; label: string }[] = [
  { value: "customer", label: "Customer" },
  { value: "supplier", label: "Supplier" },
  { value: "employee", label: "Karyawan" },
  { value: "other", label: "Pihak Lain (Internal / KBKP / Umum)" },
];

export function PartySelect({
  partyType,
  partyId,
  partyName,
  onChange,
  allowEmpty = true,
  disabled = false,
}: PartySelectProps) {
  const [customers, setCustomers] = React.useState<CustomerItem[]>([]);
  const [suppliers, setSuppliers] = React.useState<SupplierItem[]>([]);
  const [employees, setEmployees] = React.useState<EmployeeItem[]>([]);
  const [otherParties, setOtherParties] = React.useState<OtherPartyItem[]>([]);
  const [addingOther, setAddingOther] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newCategory, setNewCategory] = React.useState<OtherPartyCategory>("internal");
  const [savingOther, setSavingOther] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    Promise.allSettled([
      customersApi.list({ perPage: 300 }),
      suppliersApi.list({ perPage: 300 }),
      hrmApi.listEmployees({ perPage: 300 }),
      financeApi.listOtherParties({ activeOnly: true }),
    ]).then(([c, s, e, o]) => {
      if (!alive) return;
      if (c.status === "fulfilled") setCustomers(c.value.data || []);
      if (s.status === "fulfilled") setSuppliers(s.value.data || []);
      if (e.status === "fulfilled") setEmployees(e.value.data || []);
      if (o.status === "fulfilled") setOtherParties(o.value.data || []);
    });
    return () => {
      alive = false;
    };
  }, []);

  const handleQuickAddOther = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setSavingOther(true);
    try {
      const res = await financeApi.createOtherParty({
        name: trimmed,
        category: newCategory,
        isActive: true,
      });
      const created = res.data;
      setOtherParties((prev) => [...prev, created]);
      onChange({ partyType: "other", partyId: created.id, partyName: created.name });
      setNewName("");
      setAddingOther(false);
    } catch {
      // Fallback: still fill free-text partyName if save fails
      onChange({ partyType: "other", partyId: "", partyName: trimmed });
      setAddingOther(false);
    } finally {
      setSavingOther(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <select
          value={partyType}
          disabled={disabled}
          onChange={(e) => {
            const nextType = e.target.value as PartyType | "";
            onChange({ partyType: nextType, partyId: "", partyName: "" });
          }}
          className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
        >
          {allowEmpty && <option value="">-- Tanpa Pihak / Umum --</option>}
          {TYPE_OPTIONS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        <div className="sm:col-span-2 flex gap-2">
          {partyType === "customer" && (
            <SearchSelect
              value={partyId}
              disabled={disabled}
              onChange={(e) => {
                const id = e.target.value;
                const found = customers.find((x) => x.id === id);
                onChange({
                  partyType: "customer",
                  partyId: id,
                  partyName: found?.name || "",
                  currencyCode: found?.currencyCode || undefined,
                });
              }}
              className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
            >
              <option value="">-- Pilih Customer --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code ? `[${c.code}] ` : ""}
                  {c.name}
                </option>
              ))}
            </SearchSelect>
          )}

          {partyType === "supplier" && (
            <SearchSelect
              value={partyId}
              disabled={disabled}
              onChange={(e) => {
                const id = e.target.value;
                const found = suppliers.find((x) => x.id === id);
                onChange({ partyType: "supplier", partyId: id, partyName: found?.name || "" });
              }}
              className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
            >
              <option value="">-- Pilih Supplier --</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code ? `[${s.code}] ` : ""}
                  {s.name}
                </option>
              ))}
            </SearchSelect>
          )}

          {partyType === "employee" && (
            <SearchSelect
              value={partyId}
              disabled={disabled}
              onChange={(e) => {
                const id = e.target.value;
                const found = employees.find((x) => x.id === id);
                onChange({ partyType: "employee", partyId: id, partyName: found?.name || "" });
              }}
              className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
            >
              <option value="">-- Pilih Karyawan --</option>
              {employees.map((em) => (
                <option key={em.id} value={em.id}>
                  {em.nip ? `[${em.nip}] ` : ""}
                  {em.name}
                  {em.department ? ` (${em.department})` : ""}
                </option>
              ))}
            </SearchSelect>
          )}

          {partyType === "other" && (
            <>
              <SearchSelect
                value={partyId}
                disabled={disabled}
                onChange={(e) => {
                  const id = e.target.value;
                  const found = otherParties.find((x) => x.id === id);
                  onChange({
                    partyType: "other",
                    partyId: id,
                    partyName: found ? found.name : partyName,
                  });
                }}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
              >
                <option value="">-- Pilih Master Pihak Lain (atau ketik bebas) --</option>
                {otherParties.map((op) => (
                  <option key={op.id} value={op.id}>
                    [{op.code}] {op.name} ({op.category})
                  </option>
                ))}
              </SearchSelect>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                title="Tambah ke Master Pihak Lain"
                onClick={() => setAddingOther((v) => !v)}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </>
          )}

          {!partyType && (
            <Input
              value={partyName}
              disabled={disabled}
              placeholder="Nama pihak / keterangan pihak (opsional)"
              onChange={(e) => onChange({ partyType: "", partyId: "", partyName: e.target.value })}
            />
          )}
        </div>
      </div>

      {partyType === "other" && !partyId && (
        <Input
          value={partyName}
          disabled={disabled}
          placeholder="Atau ketik langsung nama pihak (mis. Bu Ela, Kuli Bongkar KBKP)"
          onChange={(e) => onChange({ partyType: "other", partyId: "", partyName: e.target.value })}
        />
      )}

      {partyType === "other" && addingOther && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/40 p-2.5">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nama pihak baru (mis. Bu Ela / Kuli Bongkar KBKP)"
            className="flex-1 min-w-[200px] bg-white"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as OtherPartyCategory)}
            className="h-9 rounded-md border border-input bg-white px-2.5 text-sm"
          >
            <option value="internal">Internal / Dana Talangan</option>
            <option value="pemegang_saham">Pemegang Saham</option>
            <option value="vendor_jasa">Vendor Jasa / KBKP</option>
            <option value="lainnya">Lainnya</option>
          </select>
          <Button type="button" size="sm" disabled={savingOther || !newName.trim()} onClick={handleQuickAddOther}>
            {savingOther ? "Menyimpan..." : "Simpan ke Master"}
          </Button>
        </div>
      )}
    </div>
  );
}
