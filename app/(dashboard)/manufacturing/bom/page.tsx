"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { useProductOptions } from "@/components/shared/use-product-options";
import { errText, useReport } from "@/components/reports/report-ui";
import { usePermission } from "@/lib/hooks/use-permission";
import { manufacturingApi, BOMItem } from "@/lib/api/manufacturing";

interface DraftComponent {
  productId: string;
  quantity: number;
  unit?: string;
}
interface DraftProcess {
  name: string;
  minutes: string;
  labor: string;
  overhead: string;
  notes?: string;
  isConditional?: boolean;
  conditionField?: string;
  conditionOperator?: string;
  conditionValue?: number;
  actionOnCondition?: string;
  requiresQcPass?: boolean;
  qcProcessCode?: string;
}

const select = "w-full h-9 px-2 rounded-lg border border-border bg-white text-xs";

export default function BOMPage() {
  const [reload, setReload] = React.useState(0);
  const boms = useReport(`boms|${reload}`, () => manufacturingApi.listBOMs({ perPage: 100 }).then((r) => r.data || []));
  const productOptions = useProductOptions();
  const { options, known, pick } = productOptions;
  const { canCreate, canEdit } = usePermission("bom");

  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editingBom, setEditingBom] = React.useState<BOMItem | null>(null);
  const [detail, setDetail] = React.useState<BOMItem | null>(null);
  const [productId, setProductId] = React.useState("");
  const [bomName, setBomName] = React.useState("");
  const [nameTouched, setNameTouched] = React.useState(false);
  const [version, setVersion] = React.useState("v1.0");
  const [isActive, setIsActive] = React.useState(true);
  const [components, setComponents] = React.useState<DraftComponent[]>([{ productId: "", quantity: 1 }]);
  const [processes, setProcesses] = React.useState<DraftProcess[]>([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const outputProduct = known[productId] ?? options.find((p) => p.id === productId);
  const hasOutputProduct = Boolean(
    outputProduct || (editingBom && editingBom.productId === productId && productId !== "")
  );
  const resolvedBomName =
    bomName.trim() ||
    (outputProduct ? `${outputProduct.name} Recipe` : editingBom?.name || "");
  const unitCost = components.reduce((s, c) => s + (known[c.productId]?.costPrice ?? 0) * (c.quantity > 0 ? c.quantity : 0), 0);
  const valid =
    hasOutputProduct &&
    Boolean(resolvedBomName) &&
    components.length > 0 &&
    components.every((c) => c.productId && c.quantity > 0) &&
    processes.every((p) => p.name.trim() !== "");

  const setComponent = (i: number, patch: Partial<DraftComponent>) => setComponents((prev) => prev.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));
  const setProcess = (i: number, patch: Partial<DraftProcess>) => setProcesses((prev) => prev.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  const move = (i: number, dir: -1 | 1) =>
    setProcesses((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const openCreate = () => {
    setEditingBom(null);
    setProductId("");
    setBomName("");
    setNameTouched(false);
    setVersion("v1.0");
    setIsActive(true);
    setComponents([{ productId: "", quantity: 1 }]);
    setProcesses([]);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEdit = (b: BOMItem) => {
    setEditingBom(b);
    setProductId(b.productId);
    setBomName(b.name || `${b.productName} Recipe`);
    setNameTouched(true);
    setVersion(b.version || "v1.0");
    setIsActive(b.isActive);
    setComponents(
      b.lines.length > 0
        ? b.lines.map((l) => ({
            productId: l.componentProductId,
            quantity: l.quantityRequired,
            unit: l.unit,
          }))
        : [{ productId: "", quantity: 1 }]
    );
    setProcesses(
      (b.processes ?? []).map((p) => ({
        name: p.name,
        minutes: p.standardMinutes ? String(p.standardMinutes) : "",
        labor: p.laborRatePerHour ? String(p.laborRatePerHour) : "",
        overhead: p.overheadRatePerHour ? String(p.overheadRatePerHour) : "",
        notes: p.notes,
        isConditional: p.isConditional,
        conditionField: p.conditionField,
        conditionOperator: p.conditionOperator,
        conditionValue: p.conditionValue,
        actionOnCondition: p.actionOnCondition,
        requiresQcPass: p.requiresQcPass,
        qcProcessCode: p.qcProcessCode,
      }))
    );
    pick(b.productId);
    b.lines.forEach((l) => pick(l.componentProductId));
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSaveBom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasOutputProduct || !resolvedBomName || isSubmitting) return;
    setIsSubmitting(true);
    setFormError(null);
    const payload = {
      productId,
      name: resolvedBomName,
      version: version.trim() || "v1.0",
      isActive,
      lines: components.map((c) => ({
        componentProductId: c.productId,
        quantityRequired: c.quantity,
        unit: known[c.productId]?.unit ?? c.unit,
      })),
      processes: processes.map((p) => ({
        name: p.name.trim(),
        standardMinutes: p.minutes === "" ? 0 : Number(p.minutes),
        laborRatePerHour: p.labor === "" ? 0 : Number(p.labor),
        overheadRatePerHour: p.overhead === "" ? 0 : Number(p.overhead),
        ...(p.notes ? { notes: p.notes } : {}),
        ...(p.isConditional ? {
          isConditional: p.isConditional,
          conditionField: p.conditionField,
          conditionOperator: p.conditionOperator,
          conditionValue: p.conditionValue,
          actionOnCondition: p.actionOnCondition,
        } : {}),
        ...(p.requiresQcPass ? {
          requiresQcPass: p.requiresQcPass,
          qcProcessCode: p.qcProcessCode,
        } : {}),
      })),
    };
    try {
      if (editingBom) {
        await manufacturingApi.updateBOM(editingBom.id, payload);
        setNotice("Resep BOM berhasil diperbarui.");
      } else {
        await manufacturingApi.createBOM(payload);
        setNotice("Resep BOM berhasil dibuat.");
      }
      setIsFormOpen(false);
      setEditingBom(null);
      setReload((n) => n + 1);
    } catch (err) {
      setFormError(errText(err, editingBom ? "Gagal memperbarui BOM. Silakan coba lagi." : "Gagal membuat BOM. Silakan coba lagi."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns: Column<BOMItem>[] = [
    { key: "productSku", header: "BOM Code", sortable: true, render: (b) => <span className="font-mono text-xs font-bold text-brand-primary">BOM-{b.productSku || b.id.slice(0, 6).toUpperCase()}</span> },
    { key: "productName", header: "Output Product", sortable: true, render: (b) => <span className="text-xs font-semibold text-foreground">{b.productName || b.name}</span> },
    { key: "version", header: "Revision", render: (b) => <span className="font-mono text-xs text-muted-foreground">{b.version}</span> },
    { key: "lines", header: "Components", align: "center", render: (b) => <span className="text-xs font-semibold">{b.lines.length} Parts</span> },
    {
      key: "processes",
      header: "Routing",
      render: (b) => <span className="text-xs text-muted-foreground">{b.processes?.length ? b.processes.map((p) => p.name).join(" → ") : "Tanpa proses"}</span>,
    },
    { key: "isActive", header: "Status", render: (b) => <StatusBadge status={b.isActive ? "active" : "draft"} /> },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (b) => (
        <div className="inline-flex items-center gap-1 justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
            onClick={(e) => {
              e.stopPropagation();
              setDetail(b);
            }}
            title="Lihat Detail"
            aria-label={`Detail ${b.productName || b.name}`}
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canEdit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 gap-1 text-[11px] font-semibold"
              onClick={(e) => {
                e.stopPropagation();
                openEdit(b);
              }}
              aria-label={`Edit ${b.productName || b.name}`}
            >
              <Pencil className="h-3 w-3" /> Edit
            </Button>
          )}
        </div>
      ),
    },
  ];

  const showOutputFallback =
    Boolean(editingBom && productId === editingBom.productId && !options.some((p) => p.id === productId));

  return (
    <div className="space-y-6">
      <PageHeader title="Bill of Materials (BOM) Recipes" description="Resep produksi: bahan baku per unit dan rute proses (misalnya Potong → Jahit → QC) untuk barang jadi.">
        {canCreate && (
          <Button variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-semibold" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" /> Create BOM
          </Button>
        )}
      </PageHeader>

      {notice && <div role="status" className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">{notice}</div>}
      {boms.error && <div role="alert" className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{boms.error}</div>}
      {boms.loading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : (
        <DataTable columns={columns} data={boms.data ?? []} searchKey="productName" searchPlaceholder="Search product..." onRowClick={(b) => setDetail(b)} />
      )}

      <Dialog open={detail !== null} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{detail?.productName} · {detail?.version}</DialogTitle></DialogHeader>
          {detail && (
            <div className="space-y-4 text-xs">
              <div>
                <div className="font-bold mb-1">Bahan per unit</div>
                <div className="erp-table-scroll">
                  <table className="erp-table w-full"><tbody>
                    {detail.lines.map((l) => <tr key={l.id} className="border-t border-border"><td className="py-1.5"><span className="font-mono">{l.componentSku}</span> {l.componentName}</td><td className="py-1.5 text-right">{l.quantityRequired} {l.unit}</td></tr>)}
                  </tbody></table>
                </div>
              </div>
              <div>
                <div className="font-bold mb-1">Rute proses</div>
                {detail.processes?.length ? (
                  <div className="erp-table-scroll">
                    <table className="erp-table w-full"><tbody>
                      {detail.processes.map((p) => <tr key={p.id} className="border-t border-border"><td className="py-1.5 w-8">{p.sequence}</td><td className="py-1.5">{p.name}</td><td className="py-1.5 text-right text-muted-foreground">{p.standardMinutes ? `${p.standardMinutes} menit/unit` : "-"}{p.laborRatePerHour || p.overheadRatePerHour ? <div className="text-[10px]">TK {(p.laborRatePerHour ?? 0).toLocaleString("id-ID")} + OH {(p.overheadRatePerHour ?? 0).toLocaleString("id-ID")} /jam</div> : null}</td></tr>)}
                    </tbody></table>
                  </div>
                ) : <p className="text-muted-foreground">BOM ini tidak punya rute proses, jadi produksinya dicatat langsung sebagai selesai.</p>}
              </div>
              {(detail.createdBy || detail.updatedBy) && (
                <div className="pt-2 border-t border-border text-[11px] text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
                  {detail.createdBy && <span>Dibuat oleh: <strong className="text-foreground">{detail.createdBy}</strong></span>}
                  {detail.updatedBy && <span>Diperbarui oleh: <strong className="text-foreground">{detail.updatedBy}</strong></span>}
                </div>
              )}
              {canEdit && (
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs font-semibold"
                    onClick={() => {
                      const target = detail;
                      setDetail(null);
                      openEdit(target);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit BOM
                  </Button>
                </DialogFooter>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={isFormOpen}
        onOpenChange={(open) => {
          setIsFormOpen(open);
          if (!open) setEditingBom(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editingBom ? `Edit BOM · ${editingBom.productName || editingBom.name}` : "Create New BOM"}</DialogTitle></DialogHeader>
          <form onSubmit={handleSaveBom} className="space-y-4 text-xs">
            {formError && <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-medium">{formError}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <label className="space-y-1 font-semibold sm:col-span-2">Output Product *
                <div className="flex gap-1.5">
                  <Input value={productOptions.search} onChange={(e) => productOptions.setSearch(e.target.value)} placeholder="Cari SKU / nama" className="w-32 h-9 text-xs" aria-label="Cari produk" />
                  <select
                    value={productId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setProductId(nextId);
                      pick(nextId);
                      const picked = known[nextId] ?? options.find((p) => p.id === nextId);
                      if (!nameTouched && picked) {
                        setBomName(`${picked.name} Recipe`);
                      }
                    }}
                    className={select}
                    aria-label="Output product"
                  >
                    <option value="">Pilih produk...</option>
                    {showOutputFallback && editingBom && (
                      <option value={editingBom.productId}>{editingBom.productSku} — {editingBom.productName}</option>
                    )}
                    {options.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
                  </select>
                </div>
              </label>
              <label className="space-y-1 font-semibold">Revision<Input value={version} onChange={(e) => setVersion(e.target.value)} /></label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <label className="space-y-1 font-semibold sm:col-span-2">Nama Resep BOM *
                <Input
                  value={bomName}
                  onChange={(e) => {
                    setBomName(e.target.value);
                    setNameTouched(true);
                  }}
                  placeholder="Mis. Gula Semut Organik Recipe"
                  className="h-9 text-xs"
                />
              </label>
              <label className="space-y-1 font-semibold">Status
                <select
                  value={isActive ? "active" : "draft"}
                  onChange={(e) => setIsActive(e.target.value === "active")}
                  className={select}
                  aria-label="Status BOM"
                >
                  <option value="active">Aktif</option>
                  <option value="draft">Draft / Nonaktif</option>
                </select>
              </label>
            </div>

            <div className="space-y-2">
              <div className="font-bold">Bahan per 1 unit *</div>
              {components.map((c, i) => {
                const fallbackLine =
                  c.productId && !options.some((p) => p.id === c.productId)
                    ? editingBom?.lines.find((l) => l.componentProductId === c.productId)
                    : undefined;
                return (
                  <div key={i} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2 sm:p-0 rounded-lg border sm:border-0 border-border/60 bg-slate-50/50 sm:bg-transparent">
                    <select
                      value={c.productId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        const picked = known[nextId] ?? options.find((p) => p.id === nextId);
                        setComponent(i, { productId: nextId, unit: picked?.unit });
                        pick(nextId);
                      }}
                      className={`${select} sm:col-span-8`}
                      aria-label={`Komponen ${i + 1}`}
                    >
                      <option value="">Pilih komponen...</option>
                      {fallbackLine && (
                        <option value={fallbackLine.componentProductId}>
                          {fallbackLine.componentSku} — {fallbackLine.componentName}{fallbackLine.unit ? ` (${fallbackLine.unit})` : ""}
                        </option>
                      )}
                      {options.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name} ({p.unit})</option>)}
                    </select>
                    <div className="flex gap-2 sm:contents">
                      <Input type="number" min={0} step="any" value={c.quantity || ""} onChange={(e) => setComponent(i, { quantity: Number(e.target.value) })} className="flex-1 sm:col-span-3 h-9 text-xs" aria-label={`Jumlah komponen ${i + 1}`} />
                      <Button type="button" variant="outline" size="sm" className="h-9 sm:col-span-1 shrink-0" disabled={components.length === 1} onClick={() => setComponents((prev) => prev.filter((_, idx) => idx !== i))} aria-label={`Hapus komponen ${i + 1}`}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                );
              })}
              <div className="flex items-center justify-between">
                <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setComponents((prev) => [...prev, { productId: "", quantity: 1 }])}><Plus className="h-3.5 w-3.5" /> Tambah bahan</Button>
                <span className="font-semibold">Biaya material per unit: <MoneyDisplay amount={unitCost} /></span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold">Rute proses (opsional)</div>
              <p className="text-[11px] text-muted-foreground">Urutan langkah yang dilalui setiap unit. Unit hanya bisa selesai di satu langkah setelah selesai di langkah sebelumnya. Isi tarif tenaga kerja dan overhead per jam standar agar biayanya dibebankan ke Barang dalam Proses (menit/unit × tarif ÷ 60) dan masuk ke harga pokok barang jadi; kosongkan bila tidak dibebankan. Kosongkan rute bila produksi dicatat langsung selesai.</p>
              {processes.map((p, i) => (
                <div key={i} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 sm:p-0 rounded-lg border sm:border-0 border-border/60 bg-slate-50/50 sm:bg-transparent">
                  <span className="sm:col-span-1 text-left sm:text-center font-semibold">Langkah {i + 1}</span>
                  <Input value={p.name} onChange={(e) => setProcess(i, { name: e.target.value })} placeholder="Nama proses, mis. Potong" className="sm:col-span-3 h-9 text-xs" aria-label={`Nama proses ${i + 1}`} />
                  <Input type="number" min={0} step="any" value={p.minutes} onChange={(e) => setProcess(i, { minutes: e.target.value })} placeholder="Menit/unit" className="sm:col-span-2 h-9 text-xs" aria-label={`Menit proses ${i + 1}`} />
                  <Input type="number" min={0} step="any" value={p.labor} onChange={(e) => setProcess(i, { labor: e.target.value })} placeholder="Tenaga kerja Rp/jam" className="sm:col-span-2 h-9 text-xs" aria-label={`Tarif tenaga kerja proses ${i + 1}`} />
                  <Input type="number" min={0} step="any" value={p.overhead} onChange={(e) => setProcess(i, { overhead: e.target.value })} placeholder="Overhead Rp/jam" className="sm:col-span-2 h-9 text-xs" aria-label={`Tarif overhead proses ${i + 1}`} />
                  <div className="sm:col-span-2 flex justify-end sm:justify-start gap-1">
                    <Button type="button" variant="outline" size="sm" className="h-9 px-2" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Naikkan proses ${i + 1}`}><ArrowUp className="h-3.5 w-3.5" /></Button>
                    <Button type="button" variant="outline" size="sm" className="h-9 px-2" disabled={i === processes.length - 1} onClick={() => move(i, 1)} aria-label={`Turunkan proses ${i + 1}`}><ArrowDown className="h-3.5 w-3.5" /></Button>
                    <Button type="button" variant="outline" size="sm" className="h-9 px-2" onClick={() => setProcesses((prev) => prev.filter((_, idx) => idx !== i))} aria-label={`Hapus proses ${i + 1}`}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setProcesses((prev) => [...prev, { name: "", minutes: "", labor: "", overhead: "" }])}><Plus className="h-3.5 w-3.5" /> Tambah proses</Button>
            </div>

            <DialogFooter>
              <Button type="submit" variant="gradient" className="text-xs font-semibold" disabled={!valid || isSubmitting}>
                {isSubmitting ? "Menyimpan..." : editingBom ? "Simpan Perubahan" : "Create BOM"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
