"use client";

import * as React from "react";
import Link from "next/link";
import { Lock, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CategorySelect } from "@/components/assets/category-select";
import { useAssetCategories } from "@/components/assets/use-asset-categories";
import { MoneyDisplay } from "@/components/shared/money-display";
import {
  assetsApi,
  AssetItem,
  DEPRECIATION_FREQUENCIES,
  DepreciationBookType,
  DepreciationFrequency,
  FISCAL_GROUPS,
  RESIDUAL_VALUE_BASES,
  ResidualValueBasis,
  UpdateAssetInput,
} from "@/lib/api/assets";

const selectClass =
  "mt-1 flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary disabled:opacity-60";

interface EditAssetModalProps {
  assetId: string | null;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  onRequestReassessment?: (assetId: string, bookType: DepreciationBookType) => void;
}

export function EditAssetModal({
  assetId,
  open,
  onClose,
  onSaved,
  onRequestReassessment,
}: EditAssetModalProps) {
  const { categories, reload: reloadCategories } = useAssetCategories();
  const [loading, setLoading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [asset, setAsset] = React.useState<AssetItem | null>(null);

  const [enableFiscal, setEnableFiscal] = React.useState(false);
  const [form, setForm] = React.useState({
    assetCode: "",
    name: "",
    category: "Machinery & Equipment",
    location: "",
    status: "In Use",
    purchaseDate: "",
    purchasePrice: 0,
    // Commercial Book
    commUsefulLifeMonths: 60,
    commResidualValue: 0,
    commResidualBasis: "zero_value" as ResidualValueBasis,
    commResidualNotes: "",
    commStartDate: "",
    commFrequency: "monthly" as DepreciationFrequency,
    // Fiscal Book
    fiscalGroup: "",
    fiscalUsefulLifeMonths: 48,
    fiscalResidualValue: 0,
    fiscalResidualBasis: "zero_value" as ResidualValueBasis,
    fiscalStartDate: "",
    fiscalFrequency: "monthly" as DepreciationFrequency,
  });

  React.useEffect(() => {
    if (!open || !assetId) return;
    let alive = true;
    setLoading(true);
    setError(null);
    assetsApi
      .getAsset(assetId)
      .then((res) => {
        if (!alive) return;
        const a = res.data;
        setAsset(a);
        const comm = a.books?.commercial;
        const fisc = a.books?.fiscal;
        setEnableFiscal(Boolean(fisc));
        setForm({
          assetCode: a.assetCode || "",
          name: a.name || "",
          category: a.category || "Machinery & Equipment",
          location: a.location || "",
          status: a.status || "In Use",
          purchaseDate: a.purchaseDate?.slice(0, 10) || "",
          purchasePrice: Number(a.purchasePrice) || 0,
          commUsefulLifeMonths: comm?.usefulLifeMonths ?? (a.usefulLifeYears || 1) * 12,
          commResidualValue: comm?.residualValue ?? a.residualValue ?? 0,
          commResidualBasis: (comm?.residualValueBasis ?? a.residualValueBasis ?? "zero_value") as ResidualValueBasis,
          commResidualNotes: comm?.residualValueNotes || "",
          commStartDate: comm?.depreciationStartDate?.slice(0, 10) || a.purchaseDate?.slice(0, 10) || "",
          commFrequency: (comm?.depreciationFrequency ?? a.depreciationFrequency ?? "monthly") as DepreciationFrequency,
          fiscalGroup: fisc?.fiscalGroup || "",
          fiscalUsefulLifeMonths: fisc?.usefulLifeMonths ?? 48,
          fiscalResidualValue: fisc?.residualValue ?? 0,
          fiscalResidualBasis: (fisc?.residualValueBasis ?? "zero_value") as ResidualValueBasis,
          fiscalStartDate: fisc?.depreciationStartDate?.slice(0, 10) || a.purchaseDate?.slice(0, 10) || "",
          fiscalFrequency: (fisc?.depreciationFrequency ?? "monthly") as DepreciationFrequency,
        });
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "Gagal memuat data aktiva");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open, assetId]);

  if (!open) return null;

  const commBook = asset?.books?.commercial;
  const fiscalBook = asset?.books?.fiscal;
  const isDisposed = asset?.status === "Disposed";
  const commHasPostings = Boolean(commBook?.hasPostings);
  const fiscalHasPostings = Boolean(fiscalBook?.hasPostings);
  const costOrDateLocked = Boolean(asset?.acquisitionPosted) || commHasPostings || fiscalHasPostings || isDisposed;

  const commDepreciable = Math.max(0, (Number(form.purchasePrice) || 0) - (Number(form.commResidualValue) || 0));
  const commMonthly = form.commUsefulLifeMonths > 0 ? commDepreciable / form.commUsefulLifeMonths : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asset) return;
    setError(null);
    if (!form.name.trim()) {
      setError("Nama aktiva wajib diisi.");
      return;
    }
    if (!costOrDateLocked && form.purchasePrice < 0) {
      setError("Harga perolehan tidak boleh negatif.");
      return;
    }
    if (!commHasPostings && !isDisposed) {
      if (form.commUsefulLifeMonths <= 0) {
        setError("Umur ekonomis komersial harus lebih dari 0 bulan.");
        return;
      }
      if (form.commResidualValue < 0 || (form.purchasePrice > 0 && form.commResidualValue >= form.purchasePrice)) {
        setError("Nilai residu komersial harus >= 0 dan lebih kecil dari harga perolehan.");
        return;
      }
    }
    if (enableFiscal && !fiscalHasPostings && !isDisposed) {
      if (form.fiscalUsefulLifeMonths <= 0) {
        setError("Umur ekonomis fiskal harus lebih dari 0 bulan.");
        return;
      }
      if (form.fiscalResidualValue < 0 || (form.purchasePrice > 0 && form.fiscalResidualValue >= form.purchasePrice)) {
        setError("Nilai residu fiskal harus >= 0 dan lebih kecil dari harga perolehan.");
        return;
      }
    }

    const payload: UpdateAssetInput = {
      assetCode: form.assetCode.trim() || undefined,
      name: form.name.trim(),
      category: form.category,
      location: form.location.trim(),
    };
    if (!costOrDateLocked) {
      payload.purchaseDate = form.purchaseDate;
      payload.purchasePrice = Number(form.purchasePrice);
    }
    if (!commHasPostings && !isDisposed) {
      payload.commercialBook = {
        depreciationMethod: "straight_line",
        usefulLifeMonths: Number(form.commUsefulLifeMonths),
        residualValue: Number(form.commResidualValue),
        residualValueBasis:
          form.commResidualValue > 0 && form.commResidualBasis === "zero_value"
            ? "estimated_resale"
            : form.commResidualBasis,
        residualValueNotes: form.commResidualNotes.trim() || undefined,
        depreciationStartDate: form.commStartDate || form.purchaseDate,
        depreciationFrequency: form.commFrequency,
      };
    }
    if (enableFiscal && !fiscalHasPostings && !isDisposed) {
      payload.fiscalBook = {
        depreciationMethod: "straight_line",
        usefulLifeMonths: Number(form.fiscalUsefulLifeMonths),
        residualValue: Number(form.fiscalResidualValue),
        residualValueBasis: form.fiscalResidualValue > 0 ? form.fiscalResidualBasis : "zero_value",
        depreciationStartDate: form.fiscalStartDate || form.purchaseDate,
        depreciationFrequency: form.fiscalFrequency,
        fiscalGroup: form.fiscalGroup || undefined,
      };
    }

    try {
      setSubmitting(true);
      await assetsApi.updateAsset(asset.id, payload);
      if (!isDisposed && form.status !== asset.status) {
        await assetsApi.updateAssetStatus(asset.id, form.status);
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan perubahan aktiva");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-border bg-white text-foreground p-6 shadow-xl my-8 max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold text-foreground mb-1">Edit Aktiva Tetap</h3>
        <p className="text-xs text-muted-foreground mb-4">
          Informasi administratif selalu dapat diperbarui. Parameter penyusutan terkunci otomatis setelah penyusutan pertama diposting dan wajib diubah melalui Asset Reassessment.
        </p>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        {loading || !asset ? (
          <div className="py-10 text-center text-xs text-muted-foreground">Memuat data aktiva...</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Section 1: Administrative + Acquisition */}
            <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
              <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                1. Data Master & Status
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Kode Aktiva</label>
                  <Input
                    value={form.assetCode}
                    onChange={(e) => setForm({ ...form, assetCode: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Nama Aktiva *</label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    className="mt-1"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Kategori</label>
                  <CategorySelect
                      value={form.category}
                      onChange={(v) => setForm({ ...form, category: v })}
                      categories={categories}
                      onCategoriesChanged={reloadCategories}
                    />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Lokasi</label>
                  <Input
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Status</label>
                  <select
                    className={selectClass}
                    value={form.status}
                    disabled={isDisposed}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="In Use">Aktif Digunakan (In Use)</option>
                    <option value="Maintenance">Perawatan (Maintenance)</option>
                    {isDisposed && <option value="Disposed">Dijual / Dilepas (Disposed)</option>}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Tanggal Perolehan</label>
                  <Input
                    type="date"
                    value={form.purchaseDate}
                    disabled={costOrDateLocked}
                    onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Harga Perolehan (Rp)</label>
                  <Input
                    type="number"
                    min="0"
                    value={form.purchasePrice}
                    disabled={costOrDateLocked}
                    onChange={(e) => setForm({ ...form, purchasePrice: Number(e.target.value) || 0 })}
                    className="mt-1"
                  />
                </div>
              </div>
              {costOrDateLocked && (
                <div className="flex items-center gap-1.5 text-[11px] text-amber-700">
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Tanggal & harga perolehan terkunci karena jurnal perolehan / penyusutan sudah diposting atau aset sudah dilepas.
                  </span>
                </div>
              )}
            </div>

            {/* Section 2: Commercial Book */}
            <div className="space-y-3 rounded-xl border border-brand-primary/30 bg-brand-tint/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wide text-brand-indigo">
                  2. Buku Komersial (PSAK 16 — GL)
                </div>
                {commHasPostings && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                    <Lock className="h-3 w-3" /> Terkunci (Terposting s/d {commBook?.lastPostedPeriod})
                  </span>
                )}
              </div>

              {commHasPostings || isDisposed ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-white p-3 border border-border text-xs">
                    <div>
                      <div className="text-muted-foreground">Umur Ekonomis</div>
                      <div className="font-semibold">{form.commUsefulLifeMonths} bulan</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Nilai Residu</div>
                      <div className="font-semibold"><MoneyDisplay amount={form.commResidualValue} className="text-brand-indigo" /></div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Mulai / Frekuensi</div>
                      <div className="font-semibold">{form.commStartDate} • {form.commFrequency}</div>
                    </div>
                  </div>
                  {!isDisposed && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      <span>Untuk mengubah nilai residu, umur ekonomis, atau frekuensi setelah ada posting, ajukan Asset Reassessment.</span>
                      {onRequestReassessment ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 text-xs bg-white"
                          onClick={() => {
                            onClose();
                            onRequestReassessment(asset.id, "commercial");
                          }}
                        >
                          <Scale className="h-3.5 w-3.5" /> Ajukan Reassessment
                        </Button>
                      ) : (
                        <Link href={`/assets/${asset.id}`} onClick={onClose}>
                          <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-xs bg-white">
                            <Scale className="h-3.5 w-3.5" /> Buka Reassessment
                          </Button>
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-foreground">Umur Ekonomis (Bulan) *</label>
                      <Input
                        type="number"
                        min="1"
                        value={form.commUsefulLifeMonths}
                        onChange={(e) => setForm({ ...form, commUsefulLifeMonths: Number(e.target.value) || 1 })}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-foreground">Nilai Residu (Rp)</label>
                      <Input
                        type="number"
                        min="0"
                        value={form.commResidualValue}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setForm((prev) => ({
                            ...prev,
                            commResidualValue: val,
                            commResidualBasis:
                              val === 0
                                ? "zero_value"
                                : prev.commResidualBasis === "zero_value"
                                ? "estimated_resale"
                                : prev.commResidualBasis,
                          }));
                        }}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-foreground">Pendekatan Nilai Residu</label>
                      <select
                        className={selectClass}
                        value={form.commResidualBasis}
                        onChange={(e) => setForm({ ...form, commResidualBasis: e.target.value as ResidualValueBasis })}
                      >
                        {RESIDUAL_VALUE_BASES.map((b) => (
                          <option key={b.value} value={b.value}>{b.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-foreground">Tanggal Mulai Penyusutan</label>
                      <Input
                        type="date"
                        value={form.commStartDate}
                        onChange={(e) => setForm({ ...form, commStartDate: e.target.value })}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-foreground">Frekuensi Penyusutan</label>
                      <select
                        className={selectClass}
                        value={form.commFrequency}
                        onChange={(e) => setForm({ ...form, commFrequency: e.target.value as DepreciationFrequency })}
                      >
                        {DEPRECIATION_FREQUENCIES.map((f) => (
                          <option key={f.value} value={f.value}>{f.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-foreground">Catatan Estimasi</label>
                      <Input
                        value={form.commResidualNotes}
                        onChange={(e) => setForm({ ...form, commResidualNotes: e.target.value })}
                        placeholder="Catatan pendekatan residu"
                        className="mt-1"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-white p-3 border border-border text-xs">
                    <div>
                      <div className="text-muted-foreground">Nilai Disusutkan</div>
                      <div className="font-bold"><MoneyDisplay amount={commDepreciable} /></div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Estimasi Penyusutan / Bulan</div>
                      <div className="font-bold"><MoneyDisplay amount={Math.round(commMonthly)} className="text-brand-indigo" /></div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Section 3: Fiscal Book */}
            <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableFiscal}
                    disabled={Boolean(fiscalBook) || isDisposed}
                    onChange={(e) => setEnableFiscal(e.target.checked)}
                  />
                  3. Buku Fiskal (UU PPh — Non-GL)
                </label>
                {fiscalHasPostings && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                    <Lock className="h-3 w-3" /> Terkunci (Terposting s/d {fiscalBook?.lastPostedPeriod})
                  </span>
                )}
              </div>

              {enableFiscal && (
                fiscalHasPostings || isDisposed ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-white p-3 border border-border text-xs">
                      <div>
                        <div className="text-muted-foreground">Umur Fiskal</div>
                        <div className="font-semibold">{form.fiscalUsefulLifeMonths} bulan</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Nilai Residu Fiskal</div>
                        <div className="font-semibold"><MoneyDisplay amount={form.fiscalResidualValue} /></div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Frekuensi</div>
                        <div className="font-semibold">{form.fiscalFrequency}</div>
                      </div>
                    </div>
                    {!isDisposed && onRequestReassessment && (
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 text-xs bg-white"
                          onClick={() => {
                            onClose();
                            onRequestReassessment(asset.id, "fiscal");
                          }}
                        >
                          <Scale className="h-3.5 w-3.5" /> Reassessment Buku Fiskal
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label className="text-xs font-semibold text-foreground">Kelompok Harta Fiskal</label>
                      <select
                        className={selectClass}
                        value={form.fiscalGroup}
                        onChange={(e) => {
                          const g = FISCAL_GROUPS.find((x) => x.value === e.target.value);
                          setForm((prev) => ({
                            ...prev,
                            fiscalGroup: e.target.value,
                            fiscalUsefulLifeMonths: g && g.years > 0 ? g.years * 12 : prev.fiscalUsefulLifeMonths,
                          }));
                        }}
                      >
                        {FISCAL_GROUPS.map((g) => (
                          <option key={g.value} value={g.value}>{g.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-foreground">Umur Fiskal (Bln)</label>
                      <Input
                        type="number"
                        min="1"
                        value={form.fiscalUsefulLifeMonths}
                        onChange={(e) => setForm({ ...form, fiscalUsefulLifeMonths: Number(e.target.value) || 1 })}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-foreground">Nilai Residu Fiskal</label>
                      <Input
                        type="number"
                        min="0"
                        value={form.fiscalResidualValue}
                        onChange={(e) => setForm({ ...form, fiscalResidualValue: Number(e.target.value) || 0 })}
                        className="mt-1"
                      />
                    </div>
                  </div>
                )
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" disabled={submitting}>
                {submitting ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
