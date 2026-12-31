"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { customersApi, CityItem, CountryItem } from "@/lib/api/customers";

const SELECT_CLASS =
  "flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary";
const ADD = "__add__";

/** Dropdown Master Kota (`/customer-cities`) untuk satu negara, dengan opsi tambah kota. Nilai disimpan sebagai nama. */
export function CitySelect({ country, value, onChange }: { country: string; value: string; onChange: (name: string) => void }) {
  const [countries, setCountries] = React.useState<CountryItem[]>([]);
  const [cities, setCities] = React.useState<CityItem[]>([]);
  const [adding, setAdding] = React.useState(false);
  const [name, setName] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    customersApi.listCountries().then((r) => setCountries(r.data || [])).catch(() => undefined);
    customersApi.listCities().then((r) => setCities(r.data || [])).catch(() => undefined);
  }, []);

  const countryId = countries.find((c) => c.name === country)?.id;
  const options = cities.filter((c) => c.countryId === countryId).sort((a, b) => a.name.localeCompare(b.name));

  const save = async () => {
    if (!country || !name.trim()) return;
    setSaving(true);
    setError("");
    try {
      // Negara belum ada di Master Negara (mis. master masih kosong): buat dulu.
      let id = countryId;
      if (!id) {
        const created = (await customersApi.createCountry(country)).data;
        setCountries((current) => [...current, created]);
        id = created.id;
      }
      const city = (await customersApi.createCity(id, name.trim())).data;
      setCities((current) => [...current, city]);
      onChange(city.name);
      setAdding(false);
      setName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambah kota.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <SearchSelect
        value={value}
        onChange={(e) => (e.target.value === ADD ? setAdding(true) : onChange(e.target.value))}
        className={SELECT_CLASS}
      >
        <option value="">-- Pilih kota --</option>
        {value && !options.some((c) => c.name === value) && <option value={value}>{value}</option>}
        {options.map((c) => (
          <option key={c.id} value={c.name}>{c.name}</option>
        ))}
        {country && <option value={ADD}>+ Tambah kota baru…</option>}
      </SearchSelect>
      {adding && (
        <div className="flex gap-2">
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              // Enter di sini menyimpan kota, bukan mengirim form induk.
              if (e.key === "Enter") {
                e.preventDefault();
                void save();
              }
            }}
            placeholder={`Nama kota di ${country}`}
          />
          <Button type="button" size="sm" disabled={saving || !name.trim()} onClick={save}>Simpan</Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setAdding(false)}>Batal</Button>
        </div>
      )}
      {error && <p role="alert" className="text-[11px] text-rose-600">{error}</p>}
    </div>
  );
}
