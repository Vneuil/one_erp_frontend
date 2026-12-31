"use client";

import * as React from "react";
import { ExcelImportMenu } from "@/components/shared/excel-import-menu";
import { bankImport } from "@/lib/import/master-imports";
import { usePermission } from "@/lib/hooks/use-permission";
import Link from "next/link";
import { Building2, Plus, Pencil, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { bankingApi, BankItem, CreateBankInput } from "@/lib/api/banking";

const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export default function MasterBanksPage() {
  const { canCreate: canImport } = usePermission("finance");
  const [banks, setBanks] = React.useState<BankItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "inactive">("all");

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<BankItem | null>(null);
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [shortName, setShortName] = React.useState("");
  const [swiftCode, setSwiftCode] = React.useState("");
  const [biClearingCode, setBiClearingCode] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await bankingApi.listBanks();
      setBanks(res.data || []);
      setError(null);
    } catch (e) {
      setError(errText(e, "Gagal memuat Master Bank."));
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
    setShortName("");
    setSwiftCode("");
    setBiClearingCode("");
    setIsActive(true);
    setFormError(null);
    setOpen(true);
  };

  const openEdit = (b: BankItem) => {
    setEditing(b);
    setCode(b.code);
    setName(b.name);
    setShortName(b.shortName || "");
    setSwiftCode(b.swiftCode || "");
    setBiClearingCode(b.biClearingCode || "");
    setIsActive(b.isActive);
    setFormError(null);
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      setFormError("Kode Bank dan Nama Bank wajib diisi.");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const payload: CreateBankInput = {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        shortName: shortName.trim() || code.trim().toUpperCase(),
        swiftCode: swiftCode.trim(),
        biClearingCode: biClearingCode.trim(),
        isActive,
      };
      if (editing) {
        await bankingApi.updateBank(editing.id, payload);
        setNotice(`Master Bank ${payload.name} berhasil diperbarui.`);
      } else {
        await bankingApi.createBank(payload);
        setNotice(`Master Bank ${payload.name} berhasil ditambahkan.`);
      }
      setOpen(false);
      await load();
    } catch (e) {
      setFormError(errText(e, "Gagal menyimpan Master Bank."));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (b: BankItem) => {
    try {
      await bankingApi.updateBank(b.id, { isActive: !b.isActive });
      setNotice(`Status bank ${b.name} diubah menjadi ${!b.isActive ? "Aktif" : "Nonaktif"}.`);
      await load();
    } catch (e) {
      setError(errText(e, "Gagal mengubah status bank."));
    }
  };

  const filtered = banks.filter((b) => {
    if (statusFilter === "active") return b.isActive;
    if (statusFilter === "inactive") return !b.isActive;
    return true;
  });

  const columns: Column<BankItem>[] = [
    {
      key: "code",
      header: "Kode",
      sortable: true,
      render: (b) => <span className="font-mono text-xs font-bold text-brand-primary">{b.code}</span>,
    },
    {
      key: "name",
      header: "Nama Bank",
      sortable: true,
      render: (b) => (
        <div>
          <div className="text-xs font-semibold text-foreground">{b.name}</div>
          {b.shortName && <div className="text-[11px] text-muted-foreground">Singkatan: {b.shortName}</div>}
        </div>
      ),
    },
    {
      key: "swiftCode",
      header: "SWIFT / BI",
      render: (b) => (
        <span className="font-mono text-xs text-muted-foreground">
          {b.swiftCode || "-"} {b.biClearingCode ? `/ ${b.biClearingCode}` : ""}
        </span>
      ),
    },
    {
      key: "isActive",
      header: "Status",
      render: (b) => <StatusBadge status={b.isActive ? "active" : "inactive"} label={b.isActive ? "Aktif" : "Nonaktif"} />,
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (b) => (
        <div className="flex justify-end gap-1.5">
          <Link href={`/finance/cash-bank-summary?groupBy=bank&bankId=${b.id}`}>
            <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs">
              <BarChart3 className="h-3.5 w-3.5" /> Rekap
            </Button>
          </Link>
          <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => openEdit(b)}>
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Button>
          <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => toggleActive(b)}>
            {b.isActive ? "Nonaktifkan" : "Aktifkan"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Data Bank"
        description="Daftar institusi bank milik perusahaan (BCA, Mandiri, CIMB Niaga, BRI, dll) yang terhubung ke Master Rekening dan rekap pemasukan/pengeluaran per bank."
      >
        {canImport && <ExcelImportMenu specs={[bankImport]} onImported={load} />}
        <Link href="/finance/cash-bank-accounts">
          <Button variant="outline" size="sm" className="h-9 text-xs">
            Master Rekening
          </Button>
        </Link>
        <Button variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-semibold" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" /> Tambah Bank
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

      {!loading && banks.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Building2 className="mb-3 h-10 w-10 text-muted-foreground/60" />
            <h3 className="text-sm font-semibold text-foreground">Belum ada Master Data Bank</h3>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Tambahkan bank yang digunakan operasional perusahaan secara manual terlebih dahulu (mis. BCA, Mandiri, BRI, CIMB Niaga) sebelum membuat rekening di Master Rekening.
            </p>
            <Button variant="gradient" size="sm" className="mt-4 gap-1.5 text-xs" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> Tambah Bank Pertama
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex gap-2">
            {(["all", "active", "inactive"] as const).map((st) => (
              <Button
                key={st}
                type="button"
                variant={statusFilter === st ? "default" : "outline"}
                size="sm"
                className="h-8 text-xs"
                onClick={() => setStatusFilter(st)}
              >
                {st === "all" ? "Semua" : st === "active" ? "Aktif" : "Nonaktif"}
              </Button>
            ))}
          </div>
          <DataTable columns={columns} data={filtered} searchKey="name" searchPlaceholder="Cari nama atau kode bank..." />
        </>
      )}

      <GlobalModal
        open={open}
        onOpenChange={setOpen}
        size="md"
        title={<span className="text-base font-bold">{editing ? "Edit Master Bank" : "Tambah Master Bank"}</span>}
      >
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            {formError && (
              <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-2.5 text-rose-700">
                {formError}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold">Kode Bank *</label>
                <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Mis. BCA / MDR" required />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Singkatan</label>
                <Input value={shortName} onChange={(e) => setShortName(e.target.value)} placeholder="Mis. BCA" />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Nama Lengkap Bank *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Mis. Bank Central Asia (BCA)" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold">Kode SWIFT</label>
                <Input value={swiftCode} onChange={(e) => setSwiftCode(e.target.value.toUpperCase())} placeholder="CENAIDJA" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Kode Kliring BI</label>
                <Input value={biClearingCode} onChange={(e) => setBiClearingCode(e.target.value)} placeholder="014" />
              </div>
            </div>
            <label className="flex items-center gap-2 pt-1 font-medium">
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
