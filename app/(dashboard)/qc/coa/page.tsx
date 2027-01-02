"use client";

import * as React from "react";
import { Plus, Printer, Trash2, Lock, Edit, FileCheck2, Search } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ProductSelect, CustomerSelect, ListSelect, distinctValues, EmployeeSelect, PositionSelect } from "@/components/qc/master-pickers";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { GlobalModal, GlobalModalFooter, useAlert, useConfirm } from "@/components/shared/global-modal";
import { DocumentLockBadge } from "@/components/shared/document-status-actions";
import { apiClient, ApiResponse } from "@/lib/api/client";
import { qcApi, FinishedGoodsInspectionItem } from "@/lib/api/qc";
import { SearchSelect } from "@/components/ui/search-select";
import { printCOADocument, COADocument, COAParameterRow } from "@/lib/utils/print-coa";
import { usePermission } from "@/lib/hooks/use-permission";

const DEFAULT_PARAMS: COAParameterRow[] = [
  "Appearance",
  "Color",
  "Odor",
  "Taste",
  "Moisture Content",
  "Ash",
  "Sucrose",
  "TPC",
  "Yeast",
  "Mold",
  "Salmonella spp.",
  "pH",
].map((item, i) => ({ sortOrder: i + 1, item, uom: "", result: "", standard: "", methodOfAnalysis: "" }));

// Baseline choices; values typed on earlier COAs are added to these.
const UOM_CHOICES = ["%", "ppm", "ppb", "mg/kg", "cfu/g", "MPN/g", "g/100g", "mesh", "°Brix", "-"] as const;
const STANDARD_CHOICES = ["Negative", "Negative / 25 g", "Normal", "Free", "Max. 3.0", "Max. 10"] as const;
const METHOD_CHOICES = ["Organoleptic", "Visual", "Gravimetry", "Sieving", "pH Meter", "Refractometer", "AOAC", "SNI", "ISO", "ICP-MS", "Plate Count"] as const;

const coaApi = {
  list: (search?: string): Promise<ApiResponse<COADocument[]>> =>
    apiClient<COADocument[]>("/qc/coa", { params: search ? { search } : undefined }),
  create: (data: Partial<COADocument>): Promise<ApiResponse<COADocument>> =>
    apiClient<COADocument>("/qc/coa", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, data: Partial<COADocument>): Promise<ApiResponse<COADocument>> =>
    apiClient<COADocument>(`/qc/coa/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  post: (id: string): Promise<ApiResponse<COADocument>> =>
    apiClient<COADocument>(`/qc/coa/${id}/post`, { method: "POST" }),
  remove: (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/qc/coa/${id}`, { method: "DELETE" }),
};

export default function COAPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const { canCreate, canEdit, canDelete } = usePermission("qa");
  const [items, setItems] = React.useState<COADocument[]>([]);
  const [search, setSearch] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<COADocument | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState<Partial<COADocument>>({});
  const [params, setParams] = React.useState<COAParameterRow[]>(DEFAULT_PARAMS);
  const [pjdLogs, setPjdLogs] = React.useState<FinishedGoodsInspectionItem[]>([]);
  const [selectedPjdId, setSelectedPjdId] = React.useState("");

  React.useEffect(() => {
    if (!open || editing) return;
    qcApi
      .listFinishedGoodsLogs({})
      .then((res) => setPjdLogs(res.data || []))
      .catch(() => undefined);
  }, [open, editing]);

  const applyPjd = (pjdId: string) => {
    setSelectedPjdId(pjdId);
    const pjd = pjdLogs.find((x) => x.id === pjdId);
    if (!pjd) return;
    setForm((f) => ({
      ...f,
      productName: pjd.productName || f.productName,
      lotNumber: pjd.batchNo || f.lotNumber,
      manufacturingDate: pjd.checkDate?.slice(0, 10) || f.manufacturingDate,
    }));
    setParams((rows) =>
      rows.map((r) => {
        const key = r.item.trim().toLowerCase();
        if (key === "appearance" && pjd.appearanceShape) return { ...r, result: pjd.appearanceShape };
        if (key === "color" && pjd.colorDescription) return { ...r, result: pjd.colorDescription };
        if (key === "odor" && pjd.aroma) return { ...r, result: pjd.aroma };
        if (key === "taste" && pjd.taste) return { ...r, result: pjd.taste };
        if (key === "moisture content" && pjd.moistureContent != null) {
          return { ...r, uom: r.uom || "%", result: `${pjd.moistureContent}%` };
        }
        return r;
      })
    );
  };

  const load = React.useCallback(() => {
    coaApi.list(search.trim() || undefined).then((r) => setItems(r.data || [])).catch(() => {});
  }, [search]);

  React.useEffect(() => {
    load();
  }, [load]);

  const pastValues = (field: "uom" | "standard" | "methodOfAnalysis") =>
    items.flatMap((d) => (d.parameters || []).map((p) => p[field]));

  const openCreate = () => {
    setEditing(null);
    setSelectedPjdId("");
    setForm({
      documentNo: "",
      issueDate: new Date().toISOString().slice(0, 10),
      productName: "",
      genericName: "",
      producer: "CV. Manna Anugerah Sejahtera",
      consignee: "",
      lotNumber: "",
      manufacturingDate: "",
      bestBeforeDate: "",
      preparedByName: "Yoshua Mario Sumbodo",
      preparedByTitle: "Quality Assurance",
      notes: "",
    });
    setParams(DEFAULT_PARAMS.map((p) => ({ ...p })));
    setOpen(true);
  };

  const openEdit = (doc: COADocument) => {
    setEditing(doc);
    setForm({ ...doc });
    setParams(doc.parameters && doc.parameters.length > 0 ? doc.parameters.map((p) => ({ ...p })) : DEFAULT_PARAMS.map((p) => ({ ...p })));
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.productName?.trim()) {
      await alert("Nama produk wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        parameters: params
          .filter((p) => p.item.trim())
          .map((p, i) => ({ ...p, sortOrder: i + 1 })),
      };
      if (editing) {
        await coaApi.update(editing.id, payload);
      } else {
        await coaApi.create(payload);
      }
      setOpen(false);
      load();
    } catch (err) {
      await alert(err instanceof Error ? err.message : "Gagal menyimpan COA");
    } finally {
      setSaving(false);
    }
  };

  const handlePost = async (doc: COADocument) => {
    const ok = await confirm({
      title: "Posting COA",
      message: `Kunci dokumen COA ${doc.documentNo}? Setelah diposting tidak dapat diubah.`,
      confirmText: "Posting & Kunci",
    });
    if (!ok) return;
    try {
      await coaApi.post(doc.id);
      load();
    } catch (err) {
      await alert(err instanceof Error ? err.message : "Gagal memposting COA");
    }
  };

  const handleDelete = async (doc: COADocument) => {
    const ok = await confirm({
      title: "Hapus COA",
      message: `Hapus dokumen COA ${doc.documentNo}?`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await coaApi.remove(doc.id);
      load();
    } catch (err) {
      await alert(err instanceof Error ? err.message : "Gagal menghapus COA");
    }
  };

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <PageHeader
        title="Certificate of Analysis (COA)"
        description="Dokumen COA standalone pada modul Quality Assurance (12 parameter default yang dapat ditambah baris sesuai kebutuhan)."
      >
        {canCreate && (
          <Button variant="gradient" size="sm" onClick={openCreate} className="h-9 gap-1.5 text-xs font-semibold">
            <Plus className="h-4 w-4" /> Buat COA Baru
          </Button>
        )}
      </PageHeader>

      <div className="relative max-w-md">
        <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nomor COA, produk, lot, consignee..."
          className="pl-9 h-9 text-xs"
        />
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b text-muted-foreground font-semibold">
              <tr>
                <th className="p-3">No. COA</th>
                <th className="p-3">Tanggal</th>
                <th className="p-3">Produk</th>
                <th className="p-3">Number of Lot</th>
                <th className="p-3">Consignee</th>
                <th className="p-3">Prepared By</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-muted-foreground">
                    Belum ada dokumen COA. Klik &quot;Buat COA Baru&quot; untuk menambahkan.
                  </td>
                </tr>
              ) : (
                items.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/70">
                    <td className="p-3 font-mono font-bold text-brand-primary whitespace-nowrap">{doc.documentNo}</td>
                    <td className="p-3 whitespace-nowrap">{doc.issueDate}</td>
                    <td className="p-3">
                      <div className="font-semibold text-foreground">{doc.productName}</div>
                      {doc.genericName && <div className="text-[11px] text-muted-foreground">{doc.genericName}</div>}
                    </td>
                    <td className="p-3 font-mono">{doc.lotNumber || "-"}</td>
                    <td className="p-3">{doc.consignee || "-"}</td>
                    <td className="p-3">
                      <div className="font-medium">{doc.preparedByName}</div>
                      <div className="text-[10px] text-muted-foreground">{doc.preparedByTitle}</div>
                    </td>
                    <td className="p-3"><DocumentLockBadge status={doc.documentStatus} /></td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1" onClick={() => printCOADocument(doc)}>
                          <Printer className="h-3.5 w-3.5" /> Cetak PDF
                        </Button>
                        {doc.documentStatus !== "posted" && canEdit && (
                          <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => openEdit(doc)}>
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {doc.documentStatus !== "posted" && canEdit && (
                          <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] text-emerald-700" onClick={() => handlePost(doc)}>
                            <Lock className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {doc.documentStatus !== "posted" && canDelete && (
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-rose-600" onClick={() => handleDelete(doc)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <GlobalModal
        open={open}
        onOpenChange={(v) => !saving && setOpen(v)}
        size="4xl"
        title={
          <span className="flex items-center gap-2 text-base font-bold">
            <FileCheck2 className="h-5 w-5 text-brand-primary" />
            {editing ? `Edit COA — ${editing.documentNo}` : "Buat Certificate of Analysis (COA)"}
          </span>
        }
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {!editing && pjdLogs.length > 0 && (
            <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3 space-y-1">
              <label className="font-semibold text-sky-900 block">Tarik Hasil Uji dari PJD (Produk Jadi) — Opsional</label>
              <SearchSelect
                value={selectedPjdId}
                onChange={(e) => applyPjd(e.target.value)}
                className="w-full h-9 rounded-md border border-sky-300 bg-white px-3 text-xs"
              >
                <option value="">— Isi manual atau pilih hasil PJD —</option>
                {pjdLogs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.documentNo} · {p.productName} ({p.batchNo}) — KA {p.moistureContent}% [{p.inspectionDecision}]
                  </option>
                ))}
              </SearchSelect>
              <p className="text-[10px] text-sky-800">Otomatis mengisi produk, nomor lot, tanggal produksi, dan hasil uji organoleptik/kadar air.</p>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 font-semibold">No. Dokumen (Kosong = Otomatis)<Input value={form.documentNo || ""} onChange={(e) => setForm({ ...form, documentNo: e.target.value })} placeholder="013/COA-M/VIII/2026" className="font-mono h-9 text-xs" /></label>
            <label className="space-y-1 font-semibold">Tanggal Terbit *<Input type="date" required value={form.issueDate || ""} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} className="h-9 text-xs" /></label>
            <label className="space-y-1 font-semibold">Number of Lot<Input value={form.lotNumber || ""} onChange={(e) => setForm({ ...form, lotNumber: e.target.value })} className="font-mono h-9 text-xs" /></label>
            <label className="space-y-1 font-semibold">Product *<ProductSelect value={form.productName || ""} onChange={(v) => setForm((f) => ({ ...f, productName: v }))} required /></label>
            <label className="space-y-1 font-semibold">Generic Name<Input value={form.genericName || ""} onChange={(e) => setForm({ ...form, genericName: e.target.value })} className="h-9 text-xs" /></label>
            <label className="space-y-1 font-semibold">Producer<Input value={form.producer || ""} onChange={(e) => setForm({ ...form, producer: e.target.value })} className="h-9 text-xs" /></label>
            <label className="space-y-1 font-semibold">Consignee<CustomerSelect value={form.consignee || ""} onChange={(v) => setForm((f) => ({ ...f, consignee: v }))} /></label>
            <label className="space-y-1 font-semibold">Manufacturing Date<Input type={/^(\d{4}-\d{2}-\d{2})?$/.test(form.manufacturingDate || "") ? "date" : "text"} value={form.manufacturingDate || ""} onChange={(e) => setForm({ ...form, manufacturingDate: e.target.value })} className="h-9 text-xs" /></label>
            <label className="space-y-1 font-semibold">Best Before Date<Input type={/^(\d{4}-\d{2}-\d{2})?$/.test(form.bestBeforeDate || "") ? "date" : "text"} value={form.bestBeforeDate || ""} onChange={(e) => setForm({ ...form, bestBeforeDate: e.target.value })} className="h-9 text-xs" /></label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-foreground">Tabel Parameter Analisa (Fillable Area)</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1"
                onClick={() => setParams((p) => [...p, { sortOrder: p.length + 1, item: "", uom: "", result: "", standard: "", methodOfAnalysis: "" }])}
              >
                <Plus className="h-3.5 w-3.5" /> Tambah Baris
              </Button>
            </div>
            <div className="overflow-x-auto border rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="p-2 w-10 text-center">No</th>
                    <th className="p-2">Item</th>
                    <th className="p-2 w-24">UOM</th>
                    <th className="p-2 w-32">Result</th>
                    <th className="p-2 w-32">Standard</th>
                    <th className="p-2">Method of Analysis</th>
                    <th className="p-2 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {params.map((row, idx) => (
                    <tr key={idx}>
                      <td className="p-1.5 text-center text-muted-foreground">{idx + 1}</td>
                      <td className="p-1.5"><Input value={row.item} onChange={(e) => setParams((p) => p.map((r, i) => i === idx ? { ...r, item: e.target.value } : r))} className="h-8 text-xs" /></td>
                      <td className="p-1.5"><ListSelect values={distinctValues([...UOM_CHOICES], pastValues("uom"))} value={row.uom || ""} onChange={(v) => setParams((p) => p.map((r, i) => i === idx ? { ...r, uom: v } : r))} placeholder="-" /></td>
                      <td className="p-1.5"><Input value={row.result || ""} onChange={(e) => setParams((p) => p.map((r, i) => i === idx ? { ...r, result: e.target.value } : r))} className="h-8 text-xs" /></td>
                      <td className="p-1.5"><ListSelect values={distinctValues([...STANDARD_CHOICES], pastValues("standard"))} value={row.standard || ""} onChange={(v) => setParams((p) => p.map((r, i) => i === idx ? { ...r, standard: v } : r))} placeholder="-" /></td>
                      <td className="p-1.5"><ListSelect values={distinctValues([...METHOD_CHOICES], pastValues("methodOfAnalysis"))} value={row.methodOfAnalysis || ""} onChange={(v) => setParams((p) => p.map((r, i) => i === idx ? { ...r, methodOfAnalysis: v } : r))} placeholder="-" /></td>
                      <td className="p-1.5 text-center">
                        <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0 text-rose-600" onClick={() => setParams((p) => p.filter((_, i) => i !== idx))}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 font-semibold">Prepared By (Nama)<EmployeeSelect everyone value={form.preparedByName || ""} onChange={(v, e) => setForm({ ...form, preparedByName: v, preparedByTitle: e?.role || form.preparedByTitle })} /></label>
            <label className="space-y-1 font-semibold">Jabatan<PositionSelect value={form.preparedByTitle || ""} onChange={(v) => setForm({ ...form, preparedByTitle: v })} /></label>
            <label className="space-y-1 font-semibold">Catatan<Input value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="h-9 text-xs" /></label>
          </div>

          <GlobalModalFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>Batal</Button>
            <Button type="submit" variant="gradient" disabled={saving}>{saving ? "Menyimpan..." : "Simpan COA"}</Button>
          </GlobalModalFooter>
        </form>
      </GlobalModal>
    </div>
  );
}
