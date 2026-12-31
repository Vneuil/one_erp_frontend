"use client";

import * as React from "react";
import { ExcelImportMenu } from "@/components/shared/excel-import-menu";
import { certificationBodyImport } from "@/lib/import/master-imports";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { useConfirm, useAlert } from "@/components/shared/confirm-modal";
import { ReportState, td, th } from "@/components/reports/report-ui";
import { certificationBodiesApi, CertificationBodyItem } from "@/lib/api/suppliers";
import { usePermission } from "@/lib/hooks/use-permission";
import { getUserFriendlyErrorMessage } from "@/lib/utils/error-message";

interface FormState {
  name: string;
  shortName: string;
  country: string;
  website: string;
  contact: string;
  notes: string;
  isActive: boolean;
}
const EMPTY: FormState = { name: "", shortName: "", country: "", website: "", contact: "", notes: "", isActive: true };

export default function CertificationBodiesPage() {
  const confirm = useConfirm();
  const alert = useAlert();
  const { canEdit } = usePermission("suppliers");

  const [items, setItems] = React.useState<CertificationBodyItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<FormState>(EMPTY);
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const load = React.useCallback(
    () =>
      certificationBodiesApi
        .list()
        .then((res) => {
          setItems(res.data || []);
          setError(null);
        })
        .catch((e) => setError(getUserFriendlyErrorMessage(e, "Gagal memuat lembaga sertifikasi.")))
        .finally(() => setLoading(false)),
    []
  );

  React.useEffect(() => {
    load();
  }, [load]);

  const rows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((b) => !q || `${b.name} ${b.shortName ?? ""} ${b.country ?? ""}`.toLowerCase().includes(q));
  }, [items, search]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY);
    setFormError(null);
    setOpen(true);
  };
  const openEdit = (b: CertificationBodyItem) => {
    setEditingId(b.id);
    setForm({ name: b.name, shortName: b.shortName || "", country: b.country || "", website: b.website || "", contact: b.contact || "", notes: b.notes || "", isActive: b.isActive });
    setFormError(null);
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setFormError("Nama lembaga wajib diisi.");
    setSaving(true);
    setFormError(null);
    try {
      if (editingId) await certificationBodiesApi.update(editingId, form);
      else await certificationBodiesApi.create(form);
      setOpen(false);
      await load();
    } catch (err) {
      setFormError(getUserFriendlyErrorMessage(err, "Gagal menyimpan lembaga sertifikasi."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (b: CertificationBodyItem) => {
    const ok = await confirm({
      title: "Hapus Lembaga Sertifikasi",
      message: `Hapus "${b.name}"? Lembaga yang sudah dipakai sertifikat vendor tidak bisa dihapus; nonaktifkan saja.`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await certificationBodiesApi.delete(b.id);
      await load();
    } catch (err) {
      await alert({ title: "Gagal menghapus", message: getUserFriendlyErrorMessage(err, "Kesalahan server"), variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Lembaga Sertifikasi" description="Daftar lembaga penerbit sertifikat (LPPOM, Control Union, Ecocert, dll.) yang dipilih saat mendaftarkan Sertifikat Vendor.">
        {canEdit && <ExcelImportMenu specs={[certificationBodyImport]} onImported={load} />}
        {canEdit && <Button size="sm" className="h-9 gap-1.5 text-xs" onClick={openCreate}><Plus className="h-3.5 w-3.5" /> Tambah Lembaga</Button>}
      </PageHeader>

      <Card className="border-border shadow-2xs">
        <CardContent className="p-4 max-w-sm">
          <label className="space-y-1 text-xs font-semibold">Cari<Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nama, singkatan, atau negara..." /></label>
        </CardContent>
      </Card>

      <ReportState loading={loading} error={error} empty={!loading && !error && rows.length === 0 && "Belum ada lembaga sertifikasi."} />
      {rows.length > 0 && (
        <Card><CardContent className="p-0 erp-table-scroll">
          <table className="erp-table erp-table-cards">
            <thead><tr><th className={th}>Nama Lembaga</th><th className={th}>Singkatan</th><th className={th}>Negara</th><th className={th}>Kontak / Website</th><th className={th}>Status</th><th className={th}>Aksi</th></tr></thead>
            <tbody>{rows.map((b) => (
              <tr key={b.id} className="border-t border-border">
                <td data-label="Nama" className={`${td} font-semibold`}>{b.name}</td>
                <td data-label="Singkatan" className={td}>{b.shortName || "-"}</td>
                <td data-label="Negara" className={td}>{b.country || "-"}</td>
                <td data-label="Kontak" className={td}>{[b.contact, b.website].filter(Boolean).join(" · ") || "-"}</td>
                <td data-label="Status" className={td}>
                  <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${b.isActive ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-700 border-slate-300"}`}>{b.isActive ? "Aktif" : "Nonaktif"}</span>
                </td>
                <td data-label="Aksi" className={td}>
                  {canEdit && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1" onClick={() => openEdit(b)}><Pencil className="h-3 w-3" /> Edit</Button>
                      <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1 border-rose-200 text-rose-700" onClick={() => remove(b)} aria-label="Hapus lembaga"><Trash2 className="h-3 w-3" /></Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </CardContent></Card>
      )}

      <GlobalModal open={open} onOpenChange={setOpen} size="md" title={editingId ? "Edit Lembaga Sertifikasi" : "Tambah Lembaga Sertifikasi"}>
        <form onSubmit={submit} className="space-y-3">
          {formError && <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">{formError}</div>}
          <label className="block space-y-1 text-xs font-semibold">Nama Lembaga *<Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-semibold">Singkatan<Input value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} /></label>
            <label className="space-y-1 text-xs font-semibold">Negara<Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></label>
            <label className="space-y-1 text-xs font-semibold">Website<Input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></label>
            <label className="space-y-1 text-xs font-semibold">Kontak<Input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></label>
          </div>
          <label className="block space-y-1 text-xs font-semibold">Catatan<Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Aktif (tampil di pilihan Sertifikat Vendor)</label>
          <GlobalModalFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)} disabled={saving}>Batal</Button>
            <Button type="submit" size="sm" disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</Button>
          </GlobalModalFooter>
        </form>
      </GlobalModal>
    </div>
  );
}
