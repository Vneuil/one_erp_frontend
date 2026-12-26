"use client";

import * as React from "react";
import Link from "next/link";
import {
  Building2,
  Save,
  CheckCircle2,
  AlertCircle,
  Upload,
  Trash2,
  FileText,
  Image as ImageIcon,
  PenTool,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { useAppStore } from "@/stores/app-store";
import { currencyApi, CurrencyItem } from "@/lib/api/currency";
import { companiesApi, CompanyProfile } from "@/lib/api/companies";
import { invalidateDocumentCompanyHeaderCache } from "@/lib/utils/document-company-header";
import { bankingApi, BankAccountItem } from "@/lib/api/banking";
import { validateNpwpInput, formatNpwp } from "@/lib/utils/tax-id";

export default function CompanySettingsPage() {
  const { currentCompany, setCompany } = useAppStore();
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [savedMsg, setSavedMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const [currencies, setCurrencies] = React.useState<CurrencyItem[]>([]);
  const [bankAccounts, setBankAccounts] = React.useState<BankAccountItem[]>([]);
  const [profile, setProfile] = React.useState<CompanyProfile | null>(null);

  const [logoPreview, setLogoPreview] = React.useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = React.useState(false);
  const [signaturePreview, setSignaturePreview] = React.useState<string | null>(null);
  const [uploadingSignature, setUploadingSignature] = React.useState(false);

  const [form, setForm] = React.useState({
    name: "",
    code: "",
    taxId: "",
    certificationCodes: "",
    email: "",
    phone: "",
    fax: "",
    address: "",
    city: "",
    province: "",
    country: "",
    postalCode: "",
    currency: "IDR",
    signerName: "",
    signerTitle: "",
    defaultBankAccountId: "",
    defaultInvoiceNote: "",
  });

  const refreshAssets = React.useCallback(async (comp: CompanyProfile | null) => {
    if (comp?.logoKey) {
      const url = await companiesApi.fetchLogoBlobUrl();
      setLogoPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    } else {
      setLogoPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    }
    const signatureUrl = comp?.signatureKey ? await companiesApi.fetchSignatureBlobUrl() : null;
    setSignaturePreview((prev) => {
      if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return signatureUrl;
    });
  }, []);

  React.useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const [compRes, currRes, bankRes] = await Promise.allSettled([
          companiesApi.getCurrent(),
          currencyApi.list(),
          bankingApi.listBankAccounts({ perPage: 100 }),
        ]);

        if (!mounted) return;

        if (currRes.status === "fulfilled") {
          setCurrencies(currRes.value.data || []);
        }
        if (bankRes.status === "fulfilled") {
          setBankAccounts(
            (bankRes.value.data || []).filter((b) => b.type === "bank" && b.isActive !== false)
          );
        }

        if (compRes.status === "fulfilled" && compRes.value.data) {
          const c = compRes.value.data;
          setProfile(c);
          setForm({
            name: c.name || "",
            code: c.code || "",
            taxId: c.taxId || "",
            certificationCodes: c.certificationCodes || "",
            email: c.email || "",
            phone: c.phone || "",
            fax: c.fax || "",
            address: c.address || "",
            city: c.city || "",
            province: c.province || "",
            country: c.country || "",
            postalCode: c.postalCode || "",
            currency: c.currency || "IDR",
            signerName: c.signerName || "",
            signerTitle: c.signerTitle || "",
            defaultBankAccountId: c.defaultBankAccountId || "",
            defaultInvoiceNote: c.defaultInvoiceNote || "",
          });
          void refreshAssets(c);
        } else {
          setErrorMsg("Gagal memuat profil perusahaan dari server.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void load();

    return () => {
      mounted = false;
    };
  }, [refreshAssets]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedMsg(null);

    const npwpErr = validateNpwpInput(form.taxId);
    if (npwpErr) {
      setErrorMsg(npwpErr);
      return;
    }

    setSaving(true);
    try {
      const res = await companiesApi.updateCurrent({
        name: form.name.trim(),
        taxId: form.taxId.trim(),
        certificationCodes: form.certificationCodes.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        fax: form.fax.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        province: form.province.trim(),
        country: form.country.trim(),
        postalCode: form.postalCode.trim(),
        currency: form.currency,
        signerName: form.signerName.trim(),
        signerTitle: form.signerTitle.trim(),
        defaultBankAccountId: form.defaultBankAccountId,
        defaultInvoiceNote: form.defaultInvoiceNote.trim(),
      });
      const updated = res.data;
      setProfile(updated);
      invalidateDocumentCompanyHeaderCache();
      setCompany({
        ...currentCompany,
        id: updated.id,
        code: updated.code,
        name: updated.name,
        currency: updated.currency,
      });
      setSavedMsg("Profil perusahaan dan pengaturan cetak berhasil disimpan.");
      setTimeout(() => setSavedMsg(null), 4000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan profil perusahaan.");
    } finally {
      setSaving(false);
    }
  };

  const handleUploadLogo = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setUploadingLogo(true);
    try {
      const res = await companiesApi.uploadLogo(file);
      setProfile(res.data);
      invalidateDocumentCompanyHeaderCache();
      await refreshAssets(res.data);
      setSavedMsg("Logo perusahaan berhasil diunggah.");
      setTimeout(() => setSavedMsg(null), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengunggah gambar.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSignature = async (file: File | null) => {
    setErrorMsg(null);
    setUploadingSignature(true);
    try {
      const res = file
        ? await companiesApi.uploadSignature(file)
        : await companiesApi.deleteSignature();
      setProfile(res.data);
      await refreshAssets(res.data);
      setSavedMsg(file ? "Tanda tangan perusahaan berhasil diunggah." : "Tanda tangan dihapus.");
      setTimeout(() => setSavedMsg(null), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memproses gambar tanda tangan.");
    } finally {
      setUploadingSignature(false);
    }
  };

  const handleDeleteLogo = async () => {
    setErrorMsg(null);
    setUploadingLogo(true);
    try {
      const res = await companiesApi.deleteLogo();
      setProfile(res.data);
      invalidateDocumentCompanyHeaderCache();
      await refreshAssets(res.data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus gambar.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleUploadSignature = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setUploadingSignature(true);
    try {
      const res = await companiesApi.uploadSignature(file);
      setProfile(res.data);
      invalidateDocumentCompanyHeaderCache();
      await refreshAssets(res.data);
      setSavedMsg("Tanda tangan resmi perusahaan berhasil diunggah.");
      setTimeout(() => setSavedMsg(null), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengunggah tanda tangan.");
    } finally {
      setUploadingSignature(false);
    }
  };

  const handleDeleteSignature = async () => {
    setErrorMsg(null);
    setUploadingSignature(true);
    try {
      const res = await companiesApi.deleteSignature();
      setProfile(res.data);
      invalidateDocumentCompanyHeaderCache();
      await refreshAssets(res.data);
      setSavedMsg("Tanda tangan perusahaan dihapus (kembali ke fallback default).");
      setTimeout(() => setSavedMsg(null), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus tanda tangan.");
    } finally {
      setUploadingSignature(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Profil Perusahaan & Pengaturan Cetak Dokumen"
        description="Atur identitas resmi perusahaan, NPWP 16/15 digit, logo, dan rekening default untuk kop surat Invoice, PI, CI, PO, dan Quotation."
      />

      {savedMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 text-red-800 border border-red-200 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Memuat profil perusahaan...
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-brand-primary" /> Identitas & Alamat Perusahaan
              </CardTitle>
              <CardDescription>
                Data ini digunakan langsung pada kop surat dokumen cetak (PI, CI, Invoice, PO, Quotation).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Nama Perusahaan *</label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Contoh: PT. Nama Perusahaan Anda"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Kode Perusahaan</label>
                  <Input value={form.code} readOnly className="bg-muted/40 text-muted-foreground" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Tax ID / NPWP (16 atau 15 Digit)</label>
                  <Input
                    inputMode="numeric"
                    value={form.taxId}
                    onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                    placeholder="16 digit (mis. 0123456789012345) atau 15 digit"
                    maxLength={25}
                  />
                  {form.taxId.trim() && (
                    <p className="text-[11px] font-mono text-muted-foreground">
                      Format: {formatNpwp(form.taxId)}
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    Tersinkron otomatis dengan Pengaturan Pajak (PKP). Mendukung NPWP 16 digit (Coretax) dan 15 digit lama.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Mata Uang Dasar</label>
                  <select
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    {currencies.length > 0 ? (
                      currencies.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} - {c.name} {c.symbol ? `(${c.symbol})` : ""}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="IDR">IDR - Indonesian Rupiah</option>
                        <option value="USD">USD - US Dollar</option>
                        <option value="EUR">EUR - Euro</option>
                        <option value="SGD">SGD - Singapore Dollar</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Email Perusahaan</label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="sales@perusahaan.com"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">No. Telepon</label>
                  <Input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+62 24 ..."
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">No. Fax (Opsional)</label>
                  <Input
                    value={form.fax}
                    onChange={(e) => setForm({ ...form, fax: e.target.value })}
                    placeholder="+62 24 ..."
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Alamat Jalan</label>
                <textarea
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  rows={2}
                  placeholder="Kawasan Industri / Jalan..."
                  className="flex w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Kode Sertifikasi Kop Dokumen (QC / Gudang / Produksi)
                </label>
                <textarea
                  value={form.certificationCodes}
                  onChange={(e) => setForm({ ...form, certificationCodes: e.target.value })}
                  rows={2}
                  placeholder="Contoh: Kode Sertifikasi Organik / Fairtrade"
                  className="flex w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                />
                <p className="text-[11px] text-muted-foreground">
                  Ditampilkan di pojok kiri atas kop surat formulir QC, Gudang (LBM, BPB, LBB, LST, SBB), dan Produksi (LHP). Kosongkan untuk fallback otomatis ke Master Data Sertifikasi aktif.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Kota</label>
                  <Input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Semarang"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Provinsi</label>
                  <Input
                    value={form.province}
                    onChange={(e) => setForm({ ...form, province: e.target.value })}
                    placeholder="Central Java"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Negara</label>
                  <Input
                    value={form.country}
                    onChange={(e) => setForm({ ...form, country: e.target.value })}
                    placeholder="Indonesia"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Kode Pos</label>
                  <Input
                    value={form.postalCode}
                    onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                    placeholder="50181"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-brand-primary" /> Logo Perusahaan
              </CardTitle>
              <CardDescription>
                Unggah gambar PNG atau JPG (maks. 5 MB). Logo tersimpan aman dan otomatis tampil di semua kop surat dokumen.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-3 p-4 rounded-lg border border-border bg-slate-50/50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">Logo Perusahaan</span>
                  {profile?.logoKey && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-red-600 hover:text-red-700"
                      disabled={uploadingLogo}
                      onClick={() => void handleDeleteLogo()}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" /> Hapus
                    </Button>
                  )}
                </div>
                <div className="h-24 rounded-md border border-dashed border-border bg-white flex items-center justify-center overflow-hidden p-2">
                  {logoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logoPreview} alt="Logo Perusahaan" className="max-h-20 max-w-full object-contain" />
                  ) : (
                    <span className="text-xs text-muted-foreground">Belum ada logo diunggah</span>
                  )}
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-brand-primary hover:underline">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingLogo ? "Mengunggah..." : "Pilih File Logo (PNG/JPG)"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    disabled={uploadingLogo}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      void handleUploadLogo(f);
                    }}
                  />
                </label>
              </div>

              <div className="flex flex-col gap-3 p-4 rounded-lg border border-border bg-slate-50/60">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <PenTool className="h-3.5 w-3.5 text-brand-primary" />
                      Tanda Tangan Resmi Perusahaan
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Otomatis tampil di Invoice, Faktur Pajak, Kuitansi, PI &amp; CI (fallback default: TTD Ko Steven).
                    </p>
                  </div>
                  {profile?.signatureKey && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={uploadingSignature}
                      onClick={() => void handleDeleteSignature()}
                      className="h-7 px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                      title="Hapus tanda tangan perusahaan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
                <p className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] text-blue-800 leading-relaxed">
                  Tanda tangan dokumen kini dikelola per akun pengguna di halaman Profil Saya dan otomatis tampil sesuai penandatangan/approver dokumen. Pengecualian: Packing List memakai penandatangan perusahaan di bawah.
                </p>
                <div className="h-24 rounded-md border border-dashed border-border bg-white flex items-center justify-center overflow-hidden p-2">
                  <img
                    src={signaturePreview || "/signature-steven.png"}
                    alt="Tanda tangan resmi perusahaan"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-md border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-slate-50 transition-colors">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingSignature ? "Mengunggah..." : profile?.signatureKey ? "Ganti TTD" : "Unggah TTD (PNG/JPG)"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={uploadingSignature}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        void handleUploadSignature(f);
                      }}
                    />
                  </label>
                  <Button asChild type="button" variant="ghost" size="sm" className="h-7 px-2 text-[11px] text-muted-foreground">
                    <Link href="/profile">TTD Per Akun</Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <FileText className="h-4 w-4 text-brand-primary" /> Default Penandatangan, Rekening & Catatan Invoice
              </CardTitle>
              <CardDescription>
                Menjadi nilai awal saat membuat atau mencetak PI, CI, Invoice, PO, dan Quotation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Nama Penandatangan Default</label>
                  <Input
                    value={form.signerName}
                    onChange={(e) => setForm({ ...form, signerName: e.target.value })}
                    placeholder="Contoh: Steven Santoso"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Jabatan Penandatangan (Opsional)</label>
                  <Input
                    value={form.signerTitle}
                    onChange={(e) => setForm({ ...form, signerTitle: e.target.value })}
                    placeholder="Contoh: Director"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-foreground">
                    Gambar Tanda Tangan + Cap (dipakai di Packing List)
                  </label>
                  {profile?.signatureKey && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-rose-600"
                      disabled={uploadingSignature}
                      onClick={() => void handleSignature(null)}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" /> Hapus
                    </Button>
                  )}
                </div>
                <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-border bg-white p-2">
                  {signaturePreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={signaturePreview} alt="Tanda tangan perusahaan" className="max-h-20 max-w-full object-contain" />
                  ) : (
                    <span className="text-xs text-muted-foreground">Belum ada tanda tangan diunggah</span>
                  )}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingSignature ? "Mengunggah..." : "Pilih File Tanda Tangan (PNG/JPG)"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    disabled={uploadingSignature}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) void handleSignature(f);
                    }}
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Rekening Bank Default untuk Invoice</label>
                <select
                  value={form.defaultBankAccountId}
                  onChange={(e) => setForm({ ...form, defaultBankAccountId: e.target.value })}
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  <option value="">-- Pilih Rekening Bank Default (Opsional) --</option>
                  {bankAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.bankName} — {acc.accountNumber} ({acc.currency}) a.n. {acc.accountHolder || acc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Catatan Default Invoice / Note Pembayaran</label>
                <textarea
                  value={form.defaultInvoiceNote}
                  onChange={(e) => setForm({ ...form, defaultInvoiceNote: e.target.value })}
                  rows={2}
                  placeholder="Contoh: Please make sure that we receive your payment in full amount (after all bank charges). Thank you."
                  className="flex w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" variant="gradient" className="gap-2 font-semibold" disabled={saving}>
              <Save className="h-4 w-4" /> {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
