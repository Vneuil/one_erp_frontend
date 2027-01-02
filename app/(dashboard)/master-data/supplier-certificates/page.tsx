"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { ExcelImportMenu } from "@/components/shared/excel-import-menu";
import { supplierCertificateImport } from "@/lib/import/master-imports";
import { Plus, Pencil, Trash2, PauseCircle, PlayCircle, Ban, Upload, Download, Paperclip, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/shared/page-header";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { useConfirm, useAlert, usePrompt } from "@/components/shared/confirm-modal";
import { SearchableSupplierSelect } from "@/components/procurement/searchable-supplier-select";
import { ReportState, selectCls, td, th } from "@/components/reports/report-ui";
import { suppliersApi, supplierCertificatesApi, certificationBodiesApi, SupplierItem, SupplierCertificateItem, CertificationBodyItem } from "@/lib/api/suppliers";
import { certificationsApi, CertificationItem } from "@/lib/api/products";
import { fetchAllPages } from "@/lib/api/pagination";
import { usePermission } from "@/lib/hooks/use-permission";
import { getUserFriendlyErrorMessage } from "@/lib/utils/error-message";
import { CERT_SCHEME_SUGGESTIONS, CERT_STATUS_CLASS, CERT_STATUS_LABEL, formatCertDate, formatDaysLeft } from "@/lib/utils/certificate-status";
import { CertificationExpiryReminder } from "@/components/shared/certification-expiry-reminder";

interface FormState {
  supplierId: string;
  scheme: string;
  number: string;
  issuer: string;
  issuerId: string;
  validFrom: string;
  validUntil: string;
  notes: string;
}
/** Satu baris isian per Jenis Sertifikat yang dicentang (mode tambah banyak sekaligus). */
interface SchemeRow {
  number: string;
  validFrom: string;
  validUntil: string;
  file: File | null;
}
const EMPTY_ROW: SchemeRow = { number: "", validFrom: "", validUntil: "", file: null };

const EMPTY: FormState = { supplierId: "", scheme: "", number: "", issuer: "", issuerId: "", validFrom: "", validUntil: "", notes: "" };

export default function SupplierCertificatesPage() {
  const confirm = useConfirm();
  const alert = useAlert();
  const prompt = usePrompt();
  const { canEdit: canManageMasterData } = usePermission("suppliers");

  const [items, setItems] = React.useState<SupplierCertificateItem[]>([]);
  const [suppliers, setSuppliers] = React.useState<SupplierItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<FormState>(EMPTY);
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [uploadingId, setUploadingId] = React.useState<string | null>(null);
  const [bodies, setBodies] = React.useState<CertificationBodyItem[]>([]);
  const [masterCerts, setMasterCerts] = React.useState<CertificationItem[]>([]);
  const [selectedSchemes, setSelectedSchemes] = React.useState<string[]>([]);
  const [schemeRows, setSchemeRows] = React.useState<Record<string, SchemeRow>>({});
  const [customScheme, setCustomScheme] = React.useState("");

  // Satu input file untuk surat perpanjangan: dipicu dari menu Aksi tiap baris.
  const renewalInputRef = React.useRef<HTMLInputElement>(null);
  const renewalTargetRef = React.useRef<SupplierCertificateItem | null>(null);
  const pickRenewalLetter = (c: SupplierCertificateItem) => {
    renewalTargetRef.current = c;
    renewalInputRef.current?.click();
  };

  const fetchItems = React.useCallback(
    () =>
      supplierCertificatesApi
        .list()
        .then((res) => {
          setItems(res.data || []);
          setError(null);
        })
        .catch((e) => setError(getUserFriendlyErrorMessage(e, "Gagal memuat sertifikat vendor.")))
        .finally(() => setLoading(false)),
    []
  );
  const load = fetchItems;

  React.useEffect(() => {
    fetchItems();
    certificationBodiesApi.list().then((res) => setBodies(res.data || [])).catch(() => undefined);
    certificationsApi.list().then((res) => setMasterCerts(res.data || [])).catch(() => undefined);
    fetchAllPages((p) => suppliersApi.list(p))
      .then((all) => setSuppliers(all.filter((s) => s.status?.toLowerCase() !== "inactive").sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => undefined);
  }, [fetchItems]);

  const schemeOptions = React.useMemo(() => {
    const seen = new Set<string>();
    const result: string[] = [];
    const push = (val?: string) => {
      const clean = (val || "").trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      result.push(clean);
    };
    masterCerts
      .filter((c) => c.isActive !== false && c.effectiveStatus !== "inactive")
      .forEach((c) => push(c.name || c.code));
    CERT_SCHEME_SUGGESTIONS.forEach((s) => push(s));
    return result;
  }, [masterCerts]);

  const rows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((c) => !statusFilter || c.effectiveStatus === statusFilter)
      .filter((c) => !q || `${c.supplierName ?? ""} ${c.supplierCode ?? ""} ${c.scheme} ${c.number}`.toLowerCase().includes(q));
  }, [items, search, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY);
    setSelectedSchemes([]);
    setSchemeRows({});
    setCustomScheme("");
    setSelectedFile(null);
    setFormError(null);
    setOpen(true);
  };
  const openEdit = (c: SupplierCertificateItem) => {
    setEditingId(c.id);
    setForm({ supplierId: c.supplierId, scheme: c.scheme, number: c.number, issuer: c.issuer || "", issuerId: c.issuerId || "", validFrom: c.validFrom || "", validUntil: c.validUntil || "", notes: c.notes || "" });
    setSelectedFile(null);
    setFormError(null);
    setOpen(true);
  };

  const toggleScheme = (scheme: string) => {
    setSelectedSchemes((prev) => (prev.includes(scheme) ? prev.filter((x) => x !== scheme) : [...prev, scheme]));
    setSchemeRows((prev) => (prev[scheme] ? prev : { ...prev, [scheme]: { ...EMPTY_ROW } }));
  };
  const addCustomScheme = () => {
    const v = customScheme.trim();
    if (!v) return;
    if (!selectedSchemes.some((x) => x.toLowerCase() === v.toLowerCase())) toggleScheme(v);
    setCustomScheme("");
  };
  const setRow = (scheme: string, patch: Partial<SchemeRow>) =>
    setSchemeRows((prev) => ({ ...prev, [scheme]: { ...(prev[scheme] ?? EMPTY_ROW), ...patch } }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.supplierId) return setFormError("Pilih vendor.");
    setFormError(null);

    // Tambah: banyak sertifikat sekaligus, satu per Jenis Sertifikat yang dicentang.
    if (!editingId) {
      if (selectedSchemes.length === 0) return setFormError("Centang minimal satu jenis sertifikat.");
      for (const scheme of selectedSchemes) {
        const row = schemeRows[scheme] ?? EMPTY_ROW;
        if (!row.number.trim()) return setFormError(`No. sertifikat ${scheme} wajib diisi.`);
        if (row.validFrom && row.validUntil && row.validUntil < row.validFrom) return setFormError(`Tanggal berakhir ${scheme} tidak boleh sebelum tanggal mulai.`);
      }
      setSaving(true);
      try {
        const res = await supplierCertificatesApi.createBatch({
          supplierId: form.supplierId,
          issuerId: form.issuerId || undefined,
          items: selectedSchemes.map((scheme) => {
            const row = schemeRows[scheme] ?? EMPTY_ROW;
            return { scheme, number: row.number.trim(), validFrom: row.validFrom || undefined, validUntil: row.validUntil || undefined, notes: form.notes || undefined };
          }),
        });
        // Hasil berurutan sama dengan items: unggah lampiran tiap sertifikat.
        const created = res.data || [];
        const failed: string[] = [];
        for (let i = 0; i < selectedSchemes.length; i++) {
          const file = (schemeRows[selectedSchemes[i]] ?? EMPTY_ROW).file;
          if (file && created[i]) {
            try {
              await supplierCertificatesApi.uploadFile(created[i].id, file);
            } catch {
              failed.push(selectedSchemes[i]);
            }
          }
        }
        setOpen(false);
        await load();
        if (failed.length) {
          await alert({ title: "Sebagian lampiran gagal diunggah", message: `Sertifikat tersimpan, tetapi lampiran ${failed.join(", ")} gagal diunggah. Unggah ulang dari tabel.`, variant: "destructive" });
        }
      } catch (err) {
        setFormError(getUserFriendlyErrorMessage(err, "Gagal menyimpan sertifikat."));
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!form.scheme.trim() || !form.number.trim()) return setFormError("Jenis sertifikat dan nomor wajib diisi.");
    if (form.validFrom && form.validUntil && form.validUntil < form.validFrom) return setFormError("Tanggal berakhir tidak boleh sebelum tanggal mulai.");
    setSaving(true);
    try {
      const { supplierId: _ignored, ...rest } = form;
      void _ignored;
      const res = await supplierCertificatesApi.update(editingId, { ...rest, issuerId: form.issuerId || undefined });
      const savedId = res.data?.id ?? editingId;
      if (selectedFile && savedId) {
        await supplierCertificatesApi.uploadFile(savedId, selectedFile);
      }
      setOpen(false);
      await load();
    } catch (err) {
      setFormError(getUserFriendlyErrorMessage(err, "Gagal menyimpan sertifikat."));
    } finally {
      setSaving(false);
    }
  };

  const handleRowFileUpload = async (cert: SupplierCertificateItem, file: File | undefined, renewal = false) => {
    if (!file) return;
    setUploadingId(cert.id);
    try {
      await (renewal ? supplierCertificatesApi.uploadRenewalLetter : supplierCertificatesApi.uploadFile)(cert.id, file);
      await load();
    } catch (err) {
      await alert({ title: "Gagal mengunggah berkas", message: getUserFriendlyErrorMessage(err, "Kesalahan server"), variant: "destructive" });
    } finally {
      setUploadingId(null);
    }
  };

  const handleDownloadFile = async (cert: SupplierCertificateItem, renewal = false) => {
    try {
      const res = await (renewal ? supplierCertificatesApi.downloadRenewalLetter : supplierCertificatesApi.downloadFile)(cert.id);
      if (!("blob" in res)) {
        await alert({ title: "Gagal mengunduh berkas", message: "Berkas sertifikat tidak tersedia.", variant: "destructive" });
        return;
      }
      const url = URL.createObjectURL(res.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename || (renewal ? cert.renewalLetterName : cert.attachmentName) || `${cert.scheme}-${cert.number}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      await alert({ title: "Gagal mengunduh berkas", message: getUserFriendlyErrorMessage(err, "Kesalahan server"), variant: "destructive" });
    }
  };

  const changeStatus = async (c: SupplierCertificateItem, action: "suspend" | "resume" | "revoke") => {
    let reason: string | undefined;
    if (action !== "resume") {
      const input = await prompt({
        title: action === "suspend" ? "Tangguhkan Sertifikat" : "Cabut Sertifikat",
        message: `Alasan ${action === "suspend" ? "penangguhan" : "pencabutan"} sertifikat ${c.scheme} milik ${c.supplierName ?? "vendor"}:`,
        placeholder: "Wajib diisi...",
        confirmText: action === "suspend" ? "Tangguhkan" : "Cabut",
        cancelText: "Batal",
        variant: "destructive",
        inputType: "textarea",
      });
      if (input === null) return;
      if (!input.trim()) {
        await alert({ title: "Alasan wajib diisi", message: "Isi alasan terlebih dahulu.", variant: "destructive" });
        return;
      }
      reason = input.trim();
    }
    try {
      await supplierCertificatesApi.setStatus(c.id, action, reason);
      await load();
    } catch (err) {
      await alert({ title: "Gagal mengubah status", message: getUserFriendlyErrorMessage(err, "Kesalahan server"), variant: "destructive" });
    }
  };

  const remove = async (c: SupplierCertificateItem) => {
    const ok = await confirm({
      title: "Hapus Sertifikat",
      message: `Hapus sertifikat ${c.scheme} (${c.number}) milik ${c.supplierName ?? "vendor"}? Untuk sertifikat yang sudah tidak berlaku, lebih baik dicabut agar riwayat tetap ada.`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await supplierCertificatesApi.delete(c.id);
      await load();
    } catch (err) {
      await alert({ title: "Gagal menghapus", message: getUserFriendlyErrorMessage(err, "Kesalahan server"), variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Sertifikat Vendor" description="Sertifikat yang dimiliki tiap vendor (Halal, Organik, FSSC, dll.) beserta masa berlakunya. Laporan sertifikat valid per vendor ada di Pusat Laporan.">
        {canManageMasterData && <ExcelImportMenu specs={[supplierCertificateImport]} onImported={load} />}
        <Button size="sm" className="h-9 gap-1.5 text-xs" onClick={openCreate}><Plus className="h-3.5 w-3.5" /> Tambah Sertifikat</Button>
      </PageHeader>

      <CertificationExpiryReminder scope="supplier" supplierCerts={items} />

      <Card className="border-border shadow-2xs">
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <label className="space-y-1 text-xs font-semibold">Cari<Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Vendor, jenis, atau nomor..." /></label>
          <label className="space-y-1 text-xs font-semibold">Status
            <select className={selectCls} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Semua status</option>
              {Object.entries(CERT_STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        </CardContent>
      </Card>

      <ReportState loading={loading} error={error} empty={!loading && !error && rows.length === 0 && "Belum ada sertifikat vendor."} />
      {rows.length > 0 && (
        <Card><CardContent className="p-0 erp-table-scroll">
          <table className="erp-table erp-table-cards">
            <thead><tr><th className={th}>Vendor</th><th className={th}>Jenis</th><th className={th}>No. Sertifikat</th><th className={th}>Penerbit</th><th className={th}>Berlaku</th><th className={th}>Lampiran</th><th className={th}>Status</th><th className={th}>Aksi</th></tr></thead>
            <tbody>{rows.map((c) => (
              <tr key={c.id} className="border-t border-border">
                <td data-label="Vendor" className={td}><div className="whitespace-nowrap">{c.supplierName || "-"}</div>{c.supplierCode && <div className="font-mono text-[10px] text-muted-foreground">{c.supplierCode}</div>}</td>
                <td data-label="Jenis" className={td}>{c.scheme}</td>
                <td data-label="No." className={`${td} font-mono whitespace-nowrap`}>{c.number}</td>
                <td data-label="Penerbit" className={td}>{c.issuer || "-"}</td>
                <td data-label="Berlaku" className={td}><div className="whitespace-nowrap">{formatCertDate(c.validFrom)} – {formatCertDate(c.validUntil)}</div><div className="text-[10px] text-muted-foreground">{formatDaysLeft(c.daysLeft)}</div></td>
                <td data-label="Lampiran" className={td}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {c.attachment && (
                      <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1" onClick={() => handleDownloadFile(c)}>
                        <Download className="h-3 w-3" /> {c.attachmentName || "Unduh"}
                      </Button>
                    )}
                    {canManageMasterData && (
                      <label className="inline-flex items-center gap-1 h-7 px-2 text-[11px] font-medium rounded-md border border-input bg-background hover:bg-accent cursor-pointer">
                        <Upload className="h-3 w-3" />
                        <span>{uploadingId === c.id ? "Mengunggah..." : c.attachment ? "Ganti" : "Unggah"}</span>
                        <input
                          type="file"
                          className="sr-only"
                          accept=".pdf,.png,.jpg,.jpeg,.webp"
                          disabled={uploadingId === c.id}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.currentTarget.value = "";
                            void handleRowFileUpload(c, f);
                          }}
                        />
                      </label>
                    )}
                    {!c.attachment && !canManageMasterData && <span className="text-xs text-muted-foreground">-</span>}
                  </div>
                </td>
                <td data-label="Status" className={td}>
                  <div className="flex flex-col items-start gap-1">
                    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${CERT_STATUS_CLASS[c.effectiveStatus]}`}>
                      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                      {CERT_STATUS_LABEL[c.effectiveStatus]}
                    </span>
                    {c.statusReason && <div className="max-w-[14rem] text-[10px] text-muted-foreground">{c.statusReason}</div>}
                    {c.renewalLetterName && (
                      <button type="button" onClick={() => handleDownloadFile(c, true)} className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-sky-700 hover:underline cursor-pointer" title={`Unduh ${c.renewalLetterName}`}>
                        <Paperclip className="h-3 w-3" /> Proses perpanjangan
                      </button>
                    )}
                    {uploadingId === c.id && <span className="text-[10px] text-muted-foreground">Mengunggah...</span>}
                  </div>
                </td>
                <td data-label="Aksi" className={td}>
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" size="sm" variant="outline" className="h-8 px-3 text-xs gap-1.5" aria-label={`Aksi sertifikat ${c.scheme} ${c.number}`}>
                        Aksi <ChevronDown className="h-3.5 w-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="min-w-[13rem]">
                      <DropdownMenuItem className="gap-2 text-xs" onSelect={() => openEdit(c)}><Pencil className="h-3.5 w-3.5" /> Edit</DropdownMenuItem>
                      {canManageMasterData && (c.renewalLetterName || c.effectiveStatus === "expired" || c.effectiveStatus === "expiring_soon") && (
                        <DropdownMenuItem className="gap-2 text-xs" disabled={uploadingId === c.id} onSelect={() => pickRenewalLetter(c)}>
                          <Upload className="h-3.5 w-3.5" /> {c.renewalLetterName ? "Ganti surat perpanjangan" : "Unggah surat perpanjangan"}
                        </DropdownMenuItem>
                      )}
                      {canManageMasterData && (
                        <>
                          <DropdownMenuSeparator />
                          {c.status === "active" && (
                            <DropdownMenuItem className="gap-2 text-xs text-orange-800" onSelect={() => changeStatus(c, "suspend")}><PauseCircle className="h-3.5 w-3.5" /> Tangguhkan</DropdownMenuItem>
                          )}
                          {c.status === "suspended" && (
                            <DropdownMenuItem className="gap-2 text-xs text-emerald-700" onSelect={() => changeStatus(c, "resume")}><PlayCircle className="h-3.5 w-3.5" /> Aktifkan</DropdownMenuItem>
                          )}
                          {c.status !== "revoked" && (
                            <DropdownMenuItem className="gap-2 text-xs text-rose-700" onSelect={() => changeStatus(c, "revoke")}><Ban className="h-3.5 w-3.5" /> Cabut</DropdownMenuItem>
                          )}
                          <DropdownMenuItem className="gap-2 text-xs text-rose-700" onSelect={() => remove(c)}><Trash2 className="h-3.5 w-3.5" /> Hapus</DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </CardContent></Card>
      )}

      <input
        ref={renewalInputRef}
        type="file"
        className="hidden"
        accept=".pdf,.png,.jpg,.jpeg,.webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.currentTarget.value = "";
          if (renewalTargetRef.current) void handleRowFileUpload(renewalTargetRef.current, f, true);
        }}
      />

      <GlobalModal open={open} onOpenChange={setOpen} size="lg" title={editingId ? "Edit Sertifikat Vendor" : "Tambah Sertifikat Vendor (bisa banyak sekaligus)"}>
        <form onSubmit={submit} className="space-y-3">
          {formError && <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">{formError}</div>}
          <div className="space-y-1">
            <label className="text-xs font-semibold">Vendor *</label>
            <SearchableSupplierSelect suppliers={suppliers} value={form.supplierId} onChange={(s) => setForm({ ...form, supplierId: s?.id ?? "" })} disabled={!!editingId} />
          </div>
          <label className="block space-y-1 text-xs font-semibold">Lembaga Sertifikasi
            <SearchSelect
              className={selectCls}
              value={form.issuerId}
              onChange={(e) => {
                const b = bodies.find((x) => x.id === e.target.value);
                setForm({ ...form, issuerId: e.target.value, issuer: b ? b.name : form.issuer });
              }}
            >
              <option value="">{editingId && form.issuer && !form.issuerId ? `${form.issuer} (teks lama)` : "Pilih lembaga..."}</option>
              {bodies.filter((b) => b.isActive || b.id === form.issuerId).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </SearchSelect>
            <span className="block text-[10px] font-normal text-muted-foreground">Kelola daftar di Master Data › Lembaga Sertifikasi.</span>
          </label>

          {editingId ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold">Jenis Sertifikat *
                  <Input list="cert-scheme-options" value={form.scheme} onChange={(e) => setForm({ ...form, scheme: e.target.value })} />
                  <datalist id="cert-scheme-options">{schemeOptions.map((s) => <option key={s} value={s} />)}</datalist>
                </label>
                <label className="space-y-1 text-xs font-semibold">No. Sertifikat *<Input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} /></label>
                <label className="space-y-1 text-xs font-semibold">Berlaku Mulai<Input type="date" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} /></label>
                <label className="space-y-1 text-xs font-semibold">Berlaku Sampai<Input type="date" value={form.validUntil} min={form.validFrom || undefined} onChange={(e) => setForm({ ...form, validUntil: e.target.value })} /></label>
              </div>
              <label className="block space-y-1 text-xs font-semibold">Catatan<Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
              <label className="block space-y-1 text-xs font-semibold">
                <span>Lampiran Sertifikat (PDF/Gambar)</span>
                <div className="flex items-center gap-2">
                  <Input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)} />
                  {selectedFile && <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground whitespace-nowrap"><Paperclip className="h-3 w-3" /> {selectedFile.name}</span>}
                </div>
              </label>
            </>
          ) : (
            <>
              <fieldset className="space-y-2 rounded-lg border border-border p-3">
                <legend className="px-1 text-xs font-semibold">Jenis Sertifikat * (centang satu atau lebih)</legend>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5">
                  {[...schemeOptions, ...selectedSchemes.filter((x) => !schemeOptions.some((o) => o.toLowerCase() === x.toLowerCase()))].map((scheme) => (
                    <label key={scheme} className="flex items-center gap-2 text-xs font-medium">
                      <input type="checkbox" checked={selectedSchemes.includes(scheme)} onChange={() => toggleScheme(scheme)} />
                      {scheme}
                    </label>
                  ))}
                </div>
                <div className="flex gap-2 pt-1">
                  <Input value={customScheme} onChange={(e) => setCustomScheme(e.target.value)} placeholder="Jenis lain..." className="h-8 text-xs" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustomScheme(); } }} />
                  <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={addCustomScheme}>Tambah</Button>
                </div>
              </fieldset>

              {selectedSchemes.map((scheme) => {
                const row = schemeRows[scheme] ?? EMPTY_ROW;
                return (
                  <div key={scheme} className="space-y-2 rounded-lg border border-border bg-slate-50/60 p-3">
                    <div className="text-xs font-bold">{scheme}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="space-y-1 text-xs font-semibold">No. Sertifikat *<Input value={row.number} onChange={(e) => setRow(scheme, { number: e.target.value })} /></label>
                      <label className="space-y-1 text-xs font-semibold">Berlaku Mulai<Input type="date" value={row.validFrom} onChange={(e) => setRow(scheme, { validFrom: e.target.value })} /></label>
                      <label className="space-y-1 text-xs font-semibold">Berlaku Sampai<Input type="date" value={row.validUntil} min={row.validFrom || undefined} onChange={(e) => setRow(scheme, { validUntil: e.target.value })} /></label>
                    </div>
                    <label className="block space-y-1 text-xs font-semibold">
                      <span>Lampiran (PDF/Gambar)</span>
                      <div className="flex items-center gap-2">
                        <Input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={(e) => setRow(scheme, { file: e.target.files?.[0] ?? null })} />
                        {row.file && <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground whitespace-nowrap"><Paperclip className="h-3 w-3" /> {row.file.name}</span>}
                      </div>
                    </label>
                  </div>
                );
              })}
              <label className="block space-y-1 text-xs font-semibold">Catatan (berlaku untuk semua)<Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            </>
          )}
          <p className="text-[11px] text-muted-foreground">Kosongkan tanggal berakhir bila sertifikat tanpa batas waktu.</p>
          <GlobalModalFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)} disabled={saving}>Batal</Button>
            <Button type="submit" size="sm" disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</Button>
          </GlobalModalFooter>
        </form>
      </GlobalModal>
    </div>
  );
}
