"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { ExcelImportMenu } from "@/components/shared/excel-import-menu";
import { cityImport, countryImport, currencyImport, exchangeRateImport } from "@/lib/import/master-imports";
import { usePermission } from "@/lib/hooks/use-permission";
import { Plus, Pencil, Trash2, Check, X, Coins, TrendingUp, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { currencyApi, CurrencyItem, ExchangeRateItem } from "@/lib/api/currency";
import { customersApi, CountryItem } from "@/lib/api/customers";
import { useConfirm, useAlert } from "@/components/shared/confirm-modal";

export default function CurrenciesPage() {
  const { canCreate: canImport } = usePermission("finance");
  const confirm = useConfirm();
  const alert = useAlert();
  const [currencies, setCurrencies] = React.useState<CurrencyItem[]>([]);
  const [rates, setRates] = React.useState<ExchangeRateItem[]>([]);
  const [countries, setCountries] = React.useState<CountryItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [newCode, setNewCode] = React.useState("");
  const [newName, setNewName] = React.useState("");
  const [newSymbol, setNewSymbol] = React.useState("");

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editSymbol, setEditSymbol] = React.useState("");
  const [savingEdit, setSavingEdit] = React.useState(false);

  const [newCountryName, setNewCountryName] = React.useState("");
  const [newCountryCurrencyId, setNewCountryCurrencyId] = React.useState("");
  const [addingCountry, setAddingCountry] = React.useState(false);
  const [savingCountryId, setSavingCountryId] = React.useState<string | null>(null);

  const [rateCurrency, setRateCurrency] = React.useState("");
  const [rateValue, setRateValue] = React.useState(0);
  const [rateDate, setRateDate] = React.useState(() => new Date().toISOString().slice(0, 10));

  const loadData = React.useCallback(() => {
    setIsLoading(true);
    Promise.all([
      currencyApi.list(),
      currencyApi.listRates(),
      customersApi.listCountries().catch(() => ({ data: [] as CountryItem[] })),
    ])
      .then(([curRes, rateRes, countryRes]) => {
        setCurrencies(curRes.data || []);
        setRates(rateRes.data || []);
        setCountries([...(countryRes.data || [])].sort((a, b) => a.name.localeCompare(b.name)));
        const nonBase = (curRes.data || []).find((c) => !c.isBase);
        if (nonBase && !rateCurrency) setRateCurrency(nonBase.code);
      })
      .catch((err) => {
        console.error("Failed to load currencies", err);
        setLoadError("Gagal memuat data mata uang dari server.");
      })
      .finally(() => setIsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const baseCurrency = currencies.find((c) => c.isBase);

  const handleAddCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newName.trim()) return;
    try {
      await currencyApi.create(newCode.trim(), newName.trim(), newSymbol.trim());
      setNewCode("");
      setNewName("");
      setNewSymbol("");
      loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menambah mata uang.");
    }
  };

  const startEdit = (c: CurrencyItem) => {
    setEditingId(c.id);
    setEditName(c.name);
    setEditSymbol(c.symbol || "");
  };

  const handleUpdateCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !editName.trim()) return;
    setSavingEdit(true);
    try {
      const res = await currencyApi.update(editingId, editName.trim(), editSymbol.trim());
      setCurrencies((prev) => prev.map((c) => (c.id === res.data.id ? res.data : c)));
      setEditingId(null);
    } catch (err) {
      await alert({
        title: "Gagal Mengubah Mata Uang",
        message: err instanceof Error ? err.message : "Gagal mengubah mata uang.",
        variant: "destructive",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteCurrency = async (c: CurrencyItem) => {
    if (c.isBase) return;
    const ok = await confirm({
      title: "Hapus Mata Uang",
      message: `Hapus mata uang ${c.code}?`,
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await currencyApi.remove(c.id);
      loadData();
    } catch (err) {
      await alert({
        title: "Gagal Menghapus Mata Uang",
        message: err instanceof Error ? err.message : "Gagal menghapus mata uang.",
        variant: "destructive",
      });
    }
  };

  const handleSetRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rateCurrency || rateValue <= 0) return;
    try {
      await currencyApi.setRate(rateCurrency, rateValue, rateDate);
      loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menyimpan kurs.");
    }
  };

  const handleAddCountry = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCountryName.trim();
    if (!name) return;
    setAddingCountry(true);
    try {
      const res = await customersApi.createCountry(name, newCountryCurrencyId || undefined);
      setCountries((prev) => [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)));
      setNewCountryName("");
      setNewCountryCurrencyId("");
    } catch (err) {
      await alert({
        title: "Gagal Menambahkan Negara",
        message: err instanceof Error ? err.message : "Gagal menambahkan negara.",
        variant: "destructive",
      });
    } finally {
      setAddingCountry(false);
    }
  };

  const handleUpdateCountryCurrency = async (country: CountryItem, nextCurrencyId: string) => {
    setSavingCountryId(country.id);
    try {
      const res = await customersApi.updateCountry(country.id, country.name, nextCurrencyId);
      setCountries((prev) =>
        prev.map((c) => (c.id === country.id ? res.data : c)).sort((a, b) => a.name.localeCompare(b.name))
      );
    } catch (err) {
      await alert({
        title: "Gagal Memperbarui Koneksi Negara",
        message: err instanceof Error ? err.message : "Gagal menyimpan mata uang negara.",
        variant: "destructive",
      });
    } finally {
      setSavingCountryId(null);
    }
  };

  const activeCurrencies = currencies.filter((c) => c.isActive !== false);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mata Uang & Kurs Harian"
        description="Kelola mata uang yang dipakai perusahaan dan kurs harian terhadap mata uang dasar."
      >
        {canImport && <ExcelImportMenu specs={[currencyImport, exchangeRateImport, countryImport, cityImport]} onImported={loadData} />}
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
          <Card className="border-border shadow-2xs">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Coins className="h-3.5 w-3.5 text-brand-primary" />
                <span>Mata Uang Aktif</span>
              </div>
              <form onSubmit={handleAddCurrency} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Input value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="Kode (USD)" className="h-8 text-xs" />
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nama" className="h-8 text-xs" />
                <div className="flex items-center gap-1.5">
                  <Input value={newSymbol} onChange={(e) => setNewSymbol(e.target.value)} placeholder="$" className="h-8 text-xs" />
                  <Button type="submit" size="sm" variant="gradient" className="h-8 w-8 p-0 shrink-0">
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </form>
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {currencies.map((c) => {
                  const linked = countries.filter((co) => co.currencyId === c.id || co.currencyCode === c.code);
                  if (editingId === c.id) {
                    return (
                      <form
                        key={c.id}
                        onSubmit={handleUpdateCurrency}
                        onKeyDown={(e) => e.key === "Escape" && setEditingId(null)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg border border-brand-primary/40 bg-white text-xs"
                      >
                        <span className="font-semibold text-foreground shrink-0">{c.code}</span>
                        <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Nama" aria-label="Nama mata uang" className="h-7 text-xs flex-1" autoFocus />
                        <Input value={editSymbol} onChange={(e) => setEditSymbol(e.target.value)} placeholder="Simbol" aria-label="Simbol mata uang" maxLength={10} className="h-7 text-xs w-20" />
                        <button type="submit" disabled={savingEdit || !editName.trim()} title="Simpan" aria-label="Simpan" className="text-muted-foreground hover:text-emerald-600 cursor-pointer shrink-0 disabled:opacity-50">
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => setEditingId(null)} title="Batal" aria-label="Batal" className="text-muted-foreground hover:text-rose-600 cursor-pointer shrink-0">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    );
                  }
                  return (
                    <div key={c.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border/70 bg-slate-50/40 text-xs">
                      <div className="min-w-0 space-y-1">
                        <span className="font-semibold text-foreground flex items-center gap-1.5 flex-wrap">
                          {c.code} <span className="text-muted-foreground font-normal">({c.name})</span>
                          {c.isBase && <span className="px-1.5 py-0.5 rounded text-[10px] bg-brand-tint text-brand-primary font-bold">Base</span>}
                        </span>
                        {linked.length > 0 && (
                          <div className="flex items-center gap-1 flex-wrap">
                            {linked.map((co) => (
                              <span key={co.id} className="px-1.5 py-0.5 rounded text-[10px] bg-white border border-border text-muted-foreground">
                                {co.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button onClick={() => startEdit(c)} title="Edit" aria-label={`Edit ${c.code}`} className="text-muted-foreground hover:text-brand-primary cursor-pointer">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {!c.isBase && (
                          <button onClick={() => handleDeleteCurrency(c)} title="Hapus" aria-label={`Hapus ${c.code}`} className="text-muted-foreground hover:text-rose-600 cursor-pointer">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border shadow-2xs">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <TrendingUp className="h-3.5 w-3.5 text-brand-primary" />
                <span>Kurs Harian (ke {baseCurrency?.code || "Base"})</span>
              </div>
              <form onSubmit={handleSetRate} className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <SearchSelect
                    value={rateCurrency}
                    onChange={(e) => setRateCurrency(e.target.value)}
                    className="flex h-8 rounded-md border border-input bg-white px-2 text-xs"
                  >
                    <option value="">Pilih mata uang...</option>
                    {currencies.filter((c) => !c.isBase).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </SearchSelect>
                  <Input type="date" value={rateDate} onChange={(e) => setRateDate(e.target.value)} className="h-8 text-xs" />
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    step="0.000001"
                    value={rateValue}
                    onChange={(e) => setRateValue(Number(e.target.value))}
                    placeholder={`1 unit = ? ${baseCurrency?.code || ""}`}
                    className="h-8 text-xs"
                  />
                  <Button type="submit" size="sm" variant="gradient" className="h-8 gap-1 text-xs font-bold shrink-0">
                    <Plus className="h-3.5 w-3.5" /> Simpan
                  </Button>
                </div>
              </form>
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {rates.length === 0 && <p className="text-xs text-muted-foreground py-4 text-center">Belum ada kurs tercatat.</p>}
                {rates.map((r) => (
                  <div key={r.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-border/70 bg-slate-50/40 text-xs">
                    <span className="font-semibold text-foreground">{r.currencyCode}</span>
                    <span className="text-muted-foreground">{r.rateDate}</span>
                    <span className="font-bold text-brand-primary">
                      1 = {r.rateToBase.toLocaleString("id-ID")} {baseCurrency?.code}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card className="border-border shadow-2xs lg:col-span-2">
            <CardContent className="p-4 space-y-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                  <Globe className="h-3.5 w-3.5 text-brand-primary" />
                  <span>Koneksi Negara &amp; Mata Uang</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Hubungkan setiap negara dengan mata uang default-nya. Saat memilih pelanggan di transaksi, mata uang akan otomatis mengikuti negara pelanggan.
                </p>
              </div>
              <form onSubmit={handleAddCountry} className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={newCountryName}
                  onChange={(e) => setNewCountryName(e.target.value)}
                  placeholder="Tambah negara baru (mis. Vietnam)"
                  className="h-8 text-xs flex-1"
                />
                <SearchSelect
                  value={newCountryCurrencyId}
                  onChange={(e) => setNewCountryCurrencyId(e.target.value)}
                  className="flex h-8 sm:w-56 rounded-md border border-input bg-white px-2 text-xs"
                >
                  <option value="">-- Mata Uang (opsional) --</option>
                  {activeCurrencies.map((cur) => (
                    <option key={cur.id} value={cur.id}>
                      {cur.code} — {cur.name}
                    </option>
                  ))}
                </SearchSelect>
                <Button type="submit" size="sm" variant="gradient" className="h-8 gap-1 text-xs font-bold shrink-0" disabled={addingCountry || !newCountryName.trim()}>
                  <Plus className="h-3.5 w-3.5" /> Tambah
                </Button>
              </form>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-80 overflow-y-auto">
                {countries.length === 0 && (
                  <p className="text-xs text-muted-foreground py-4 text-center col-span-full">Belum ada data negara.</p>
                )}
                {countries.map((co) => (
                  <div key={co.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border/70 bg-slate-50/40 text-xs">
                    <span className="font-medium text-foreground truncate">{co.name}</span>
                    <SearchSelect
                      value={co.currencyId || ""}
                      disabled={savingCountryId === co.id}
                      onChange={(e) => void handleUpdateCountryCurrency(co, e.target.value)}
                      aria-label={`Mata uang untuk ${co.name}`}
                      className="h-7 w-32 shrink-0 rounded-md border border-input bg-white px-1.5 text-[11px] disabled:opacity-50"
                    >
                      <option value="">-- Belum diatur --</option>
                      {activeCurrencies.map((cur) => (
                        <option key={cur.id} value={cur.id}>
                          {cur.code}
                        </option>
                      ))}
                    </SearchSelect>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
