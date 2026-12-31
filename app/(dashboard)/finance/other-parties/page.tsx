"use client";

import * as React from "react";
import { ExcelImportMenu } from "@/components/shared/excel-import-menu";
import { otherPartyImport } from "@/lib/import/master-imports";
import { usePermission } from "@/lib/hooks/use-permission";
import Link from "next/link";
import { Users, Plus, Pencil, Trash2, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { useConfirm } from "@/components/shared/confirm-modal";
import { financeApi, OtherPartyCategory, OtherPartyItem } from "@/lib/api/finance";

const CATEGORY_LABELS: Record<OtherPartyCategory, string> = {
  internal: "Internal / Dana Talangan",
  pemegang_saham: "Pemegang Saham",
  vendor_jasa: "Vendor Jasa / KBKP",
  lainnya: "Lainnya",
};

const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export default function OtherPartiesPage() {
  const { canCreate: canImport } = usePermission("finance");
  const confirm = useConfirm();
  const [items, setItems] = React.useState<OtherPartyItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [categoryFilter, setCategoryFilter] = React.useState<string>("");
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<OtherPartyItem | null>(null);
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState<OtherPartyCategory>("internal");
  const [phone, setPhone] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeApi.listOtherParties();
      setItems(res.data || []);
      setError(null);
    } catch (e) {
      setError(errText(e, "Gagal memuat Master Pihak Lain."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setCode("");
    setName("");
    setCategory("internal");
    setPhone("");
    setNotes("");
    setIsActive(true);
    setFormError(null);
    setOpen(true);
  };

  const openEdit = (p: OtherPartyItem) => {
    setEditing(p);
    setCode(p.code);
    setName(p.name);
    setCategory(p.category || "lainnya");
    setPhone(p.phone || "");
    setNotes(p.notes || "");
    setIsActive(p.isActive);
    setFormError(null);
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError("Nama pihak wajib diisi.");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const payload = {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        category,
        phone: phone.trim(),
        notes: notes.trim(),
        isActive,
      };
      if (editing) {
        await financeApi.updateOtherParty(editing.id, payload);
        setNotice(`Pihak "${payload.name}" diperbarui.`);
      } else {
        await financeApi.createOtherParty(payload);
        setNotice(`Pihak "${payload.name}" ditambahkan ke Master Pihak Lain.`);
      }
      setOpen(false);
      await load();
    } catch (e) {
      setFormError(errText(e, "Gagal menyimpan pihak lain."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (p: OtherPartyItem) => {
    const ok = await confirm({
      title: "Hapus Master Pihak Lain",
      message: `Yakin menghapus "${p.name}"?`,
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await financeApi.deleteOtherParty(p.id);
      setNotice(`Pihak "${p.name}" dihapus.`);
      await load();
    } catch (e) {
      setError(errText(e, "Gagal menghapus pihak."));
    }
  };

  const filtered = categoryFilter ? items.filter((x) => x.category === categoryFilter) : items;

  const columns: Column<OtherPartyItem>[] = [
    {
      key: "code",
      header: "Kode",
      sortable: true,
      render: (p) => <span className="font-mono text-xs font-bold text-brand-primary">{p.code}</span>,
    },
    {
      key: "name",
      header: "Nama Pihak",
      sortable: true,
      render: (p) => (
        <div>
          <div className="text-xs font-semibold">{p.name}</div>
          {p.notes && <div className="text-[11px] text-muted-foreground">{p.notes}</div>}
        </div>
      ),
    },
    {
      key: "category",
      header: "Kategori",
      render: (p) => <span className="text-xs text-muted-foreground">{CATEGORY_LABELS[p.category] || p.category}</span>,
    },
    {
      key: "phone",
      header: "Kontak",
      render: (p) => <span className="text-xs text-muted-foreground">{p.phone || "-"}</span>,
    },
    {
      key: "isActive",
      header: "Status",
      render: (p) => <StatusBadge status={p.isActive ? "active" : "inactive"} label={p.isActive ? "Aktif" : "Nonaktif"} />,
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (p) => (
        <div className="flex justify-end gap-1.5">
          <Link href={`/finance/party-ledger?partyType=other&partyId=${p.id}&partyName=${encodeURIComponent(p.name)}`}>
            <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs">
              <BookOpen className="h-3.5 w-3.5" /> Kartu Pihak
            </Button>
          </Link>
          <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => openEdit(p)}>
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Button>
          <Button type="button" variant="outline" size="sm" className="h-7 text-xs text-rose-600" onClick={() => handleDelete(p)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Pihak Lain (Non Customer / Supplier)"
        description="Catat pihak internal, pemegang saham, dana talangan (mis. Bu Ela), atau vendor jasa lapangan (mis. Kuli Bongkar Muat KBKP) agar riwayat saldonya mudah dilacak di Kartu Pihak."
      >
        {canImport && <ExcelImportMenu specs={[otherPartyImport]} onImported={load} />}
        <Link href="/finance/party-ledger">
          <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs">
            <BookOpen className="h-3.5 w-3.5" /> Buka Kartu Pihak
          </Button>
        </Link>
        <Button variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-semibold" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" /> Tambah Pihak Lain
        </Button>
      </PageHeader>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      {!loading && items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Users className="mb-3 h-10 w-10 text-muted-foreground/60" />
            <h3 className="text-sm font-semibold">Belum ada Pihak Lain</h3>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Tambahkan pihak seperti pinjaman/dana talangan internal atau biaya lapangan KBKP agar dapat dipilih di Kas & Bank, Nota Debit/Kredit, dan Kartu Pihak.
            </p>
            <Button variant="gradient" size="sm" className="mt-4 gap-1.5 text-xs" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> Tambah Pihak Pertama
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              variant={categoryFilter === "" ? "default" : "outline"}
              size="sm"
              className="h-8 text-xs"
              onClick={() => setCategoryFilter("")}
            >
              Semua Kategori
            </Button>
            {(Object.entries(CATEGORY_LABELS) as [OtherPartyCategory, string][]).map(([k, lbl]) => (
              <Button
                key={k}
                type="button"
                variant={categoryFilter === k ? "default" : "outline"}
                size="sm"
                className="h-8 text-xs"
                onClick={() => setCategoryFilter(k)}
              >
                {lbl}
              </Button>
            ))}
          </div>

          <DataTable columns={columns} data={filtered} searchKey="name" searchPlaceholder="Cari nama atau kode pihak..." />
        </>
      )}

      <GlobalModal
        open={open}
        onOpenChange={setOpen}
        size="md"
        title={<span className="text-base font-bold">{editing ? "Edit Pihak Lain" : "Tambah Pihak Lain"}</span>}
      >
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            {formError && (
              <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-2.5 text-rose-700">
                {formError}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold">Kode (opsional)</label>
                <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Mis. ELA / KBKP" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Kategori</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as OtherPartyCategory)}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs"
                >
                  {(Object.entries(CATEGORY_LABELS) as [OtherPartyCategory, string][]).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Nama Pihak *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Mis. Bu Ela / Kuli Bongkar Muat" required />
            </div>
            <div>
              <label className="mb-1 block font-semibold">No. Telepon / WA</label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08..." />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Catatan</label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Keterangan default" />
            </div>
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Status Aktif
            </label>
            <GlobalModalFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={submitting}>
                {submitting ? "Menyimpan..." : "Simpan"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
