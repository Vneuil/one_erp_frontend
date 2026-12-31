"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Plus, Trash2, Pencil, Workflow as WorkflowIcon, GitBranch, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { approvalApi, DocumentTypeDescriptor, Workflow, WorkflowLevel } from "@/lib/api/approval";
import { rbacApi, RoleItem } from "@/lib/api/rbac";
import { useConfirm, useAlert } from "@/components/shared/confirm-modal";
import { getDocumentTypeBadgeClass } from "@/lib/approval-document-types";

function rangesOverlap(
  aMin: number,
  aMax: number | null | undefined,
  bMin: number,
  bMax: number | null | undefined
): boolean {
  const aHasMax = aMax !== null && aMax !== undefined;
  const bHasMax = bMax !== null && bMax !== undefined;
  return (!aHasMax || aMax >= bMin) && (!bHasMax || bMax >= aMin);
}

/** Jenis dokumen yang bisa dibedakan berdasarkan keterkaitan Sales Order. */
const SO_CONDITION_TYPES = ["purchase_request", "purchase_order"];
const CONDITION_LABELS: Record<string, string> = {
  "": "Semua pembelian",
  sales_order: "Terkait Sales Order",
  non_sales_order: "Stok internal (tanpa SO)",
};

function formatRangeText(minAmount: number, maxAmount?: number | null): string {
  const minText = `Rp ${Number(minAmount).toLocaleString("id-ID")}`;
  if (maxAmount === null || maxAmount === undefined) {
    return `${minText} – Tidak Terbatas`;
  }
  return `${minText} – Rp ${Number(maxAmount).toLocaleString("id-ID")}`;
}

export default function ApprovalWorkflowsPage() {
  const confirm = useConfirm();
  const alert = useAlert();
  const [workflows, setWorkflows] = React.useState<Workflow[]>([]);
  const [documentTypes, setDocumentTypes] = React.useState<DocumentTypeDescriptor[]>([]);
  const [roles, setRoles] = React.useState<RoleItem[]>([]);
  const [activeFilter, setActiveFilter] = React.useState<string>("all");
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingWorkflow, setEditingWorkflow] = React.useState<Workflow | null>(null);
  const [documentType, setDocumentType] = React.useState("");
  const [name, setName] = React.useState("");
  const [condition, setCondition] = React.useState("");
  const [minAmount, setMinAmount] = React.useState("0");
  const [maxAmount, setMaxAmount] = React.useState("");
  const [noMaxLimit, setNoMaxLimit] = React.useState(false);
  const [isActive, setIsActive] = React.useState(true);
  const [levels, setLevels] = React.useState<WorkflowLevel[]>([]);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const defaultLevel = React.useCallback((): WorkflowLevel => {
    const first = roles[0];
    return {
      levelOrder: 1,
      approverRoleId: first?.id ?? null,
      approverRole: first?.name ?? "",
      stepName: "",
    };
  }, [roles]);

  const loadWorkflows = React.useCallback(() => {
    setIsLoading(true);
    approvalApi
      .listWorkflows()
      .then((res) => setWorkflows(res.data || []))
      .catch((err) => {
        console.error("Failed to load approval workflows", err);
        setLoadError("Gagal memuat data approval workflow dari server.");
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    loadWorkflows();
    approvalApi
      .listDocumentTypes()
      .then((res) => setDocumentTypes(res.data || []))
      .catch((err) => console.error("Failed to load approval document types", err));

    rbacApi
      .listRoles()
      .then((res) => setRoles(res.data || []))
      .catch((err) => console.error("Failed to load RBAC roles", err));
  }, [loadWorkflows]);

  const selectedDocType = React.useMemo(
    () => documentTypes.find((d) => d.code === documentType),
    [documentTypes, documentType]
  );
  const requiresAmountRange = selectedDocType ? selectedDocType.requiresAmountRange : true;

  const openCreate = () => {
    setEditingWorkflow(null);
    setDocumentType(activeFilter === "all" ? "" : activeFilter);
    setName("");
    setCondition("");
    setMinAmount("0");
    setMaxAmount("");
    setNoMaxLimit(false);
    setIsActive(true);
    setLevels([defaultLevel()]);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEdit = (w: Workflow) => {
    setEditingWorkflow(w);
    setDocumentType(w.documentType);
    setName(w.name);
    setCondition(w.condition || "");
    setMinAmount(String(w.minAmount ?? 0));
    if (w.maxAmount === null || w.maxAmount === undefined) {
      setNoMaxLimit(true);
      setMaxAmount("");
    } else {
      setNoMaxLimit(false);
      setMaxAmount(String(w.maxAmount));
    }
    setIsActive(w.isActive ?? true);
    setLevels(
      w.levels && w.levels.length > 0
        ? w.levels.map((l, i) => {
            const matchedRole =
              (l.approverRoleId && roles.find((r) => r.id === l.approverRoleId)) ||
              roles.find((r) => r.name.toLowerCase() === l.approverRole.toLowerCase());
            return {
              levelOrder: i + 1,
              approverRoleId: matchedRole?.id ?? l.approverRoleId ?? null,
              approverRole: matchedRole?.name ?? l.approverRole,
              stepName: l.stepName || "",
            };
          })
        : [defaultLevel()]
    );
    setFormError(null);
    setIsModalOpen(true);
  };

  const addLevel = () => {
    const first = roles[0];
    setLevels((prev) => [
      ...prev,
      {
        levelOrder: prev.length + 1,
        approverRoleId: first?.id ?? null,
        approverRole: first?.name ?? "",
        stepName: "",
      },
    ]);
  };

  const removeLevel = (idx: number) => {
    setLevels((prev) => prev.filter((_, i) => i !== idx).map((l, i) => ({ ...l, levelOrder: i + 1 })));
  };

  const updateLevelRoleById = (idx: number, selectedValue: string) => {
    const matched = roles.find((r) => r.id === selectedValue);
    setLevels((prev) =>
      prev.map((l, i) =>
        i === idx
          ? {
              ...l,
              approverRoleId: matched ? matched.id : null,
              approverRole: matched ? matched.name : selectedValue,
            }
          : l
      )
    );
  };

  const updateLevelStepName = (idx: number, stepName: string) => {
    setLevels((prev) => prev.map((l, i) => (i === idx ? { ...l, stepName } : l)));
  };

  const parsedMinAmount = requiresAmountRange ? (minAmount.trim() === "" ? NaN : Number(minAmount)) : 0;
  const parsedMaxAmount: number | null = !requiresAmountRange
    ? null
    : noMaxLimit
      ? null
      : maxAmount.trim() === ""
        ? NaN
        : Number(maxAmount);

  const rangeValidationError = React.useMemo(() => {
    if (requiresAmountRange) {
      if (!Number.isFinite(parsedMinAmount) || parsedMinAmount < 0) {
        return "Batas bawah nominal harus berupa angka minimal 0.";
      }
      if (!noMaxLimit) {
        if (parsedMaxAmount === null || !Number.isFinite(parsedMaxAmount) || parsedMaxAmount < 0) {
          return "Masukkan batas atas nominal atau centang 'Tanpa batas atas'.";
        }
        if (parsedMaxAmount < parsedMinAmount) {
          return "Batas atas nominal harus lebih besar atau sama dengan batas bawah.";
        }
      }
    }
    const willBeActive = editingWorkflow ? isActive : true;
    if (documentType && willBeActive) {
      const conflict = workflows.find(
        (other) =>
          other.id !== editingWorkflow?.id &&
          other.isActive !== false &&
          other.documentType === documentType &&
          (other.condition || "") === condition &&
          rangesOverlap(parsedMinAmount, parsedMaxAmount, other.minAmount, other.maxAmount)
      );
      if (conflict) {
        return requiresAmountRange
          ? `Rentang nominal bersinggungan dengan workflow "${conflict.name}" (${formatRangeText(
              conflict.minAmount,
              conflict.maxAmount
            )}). Ubah batas bawah/atas agar tidak tumpang tindih.`
          : `Sudah terdapat workflow aktif "${conflict.name}" untuk jenis dokumen ini. Nonaktifkan terlebih dahulu atau edit workflow tersebut.`;
      }
    }
    return null;
  }, [requiresAmountRange, parsedMinAmount, parsedMaxAmount, noMaxLimit, documentType, condition, editingWorkflow, isActive, workflows]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!documentType) {
      setFormError("Silakan pilih Jenis Dokumen terlebih dahulu.");
      return;
    }
    if (!name.trim() || levels.length === 0) return;
    if (levels.some((l) => !l.approverRole.trim() && !l.approverRoleId)) {
      setFormError("Setiap level wajib memiliki role penyetuju.");
      return;
    }
    if (rangeValidationError) {
      setFormError(rangeValidationError);
      return;
    }
    setIsSubmitting(true);
    setFormError(null);
    try {
      const payloadLevels = levels.map((l, idx) => ({
        levelOrder: idx + 1,
        approverRoleId: l.approverRoleId || null,
        approverRole: l.approverRole,
        stepName: l.stepName?.trim() || undefined,
      }));
      if (editingWorkflow) {
        await approvalApi.updateWorkflow(editingWorkflow.id, {
          documentType,
          name: name.trim(),
          condition: SO_CONDITION_TYPES.includes(documentType) ? condition : "",
          minAmount: requiresAmountRange ? parsedMinAmount : 0,
          maxAmount: requiresAmountRange ? parsedMaxAmount : null,
          isActive,
          levels: payloadLevels,
        });
      } else {
        await approvalApi.createWorkflow({
          documentType,
          name: name.trim(),
          condition: SO_CONDITION_TYPES.includes(documentType) ? condition : "",
          minAmount: requiresAmountRange ? parsedMinAmount : 0,
          maxAmount: requiresAmountRange ? parsedMaxAmount : null,
          levels: payloadLevels,
        });
      }
      setIsModalOpen(false);
      setEditingWorkflow(null);
      setName("");
      setMinAmount("0");
      setMaxAmount("");
      setNoMaxLimit(false);
      setIsActive(true);
      setLevels([defaultLevel()]);
      loadWorkflows();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan approval workflow.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (w: Workflow) => {
    const ok = await confirm({
      title: "Hapus Workflow",
      message: `Hapus workflow "${w.name}"?`,
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await approvalApi.deleteWorkflow(w.id);
      loadWorkflows();
    } catch (err) {
      await alert({
        title: "Gagal Menghapus Workflow",
        message: err instanceof Error ? err.message : "Gagal menghapus workflow.",
        variant: "destructive",
      });
    }
  };

  const documentTypeMeta = (dt: string) => documentTypes.find((d) => d.code === dt);
  const documentTypeLabel = (dt: string) => documentTypeMeta(dt)?.label || dt;

  const filteredWorkflows = React.useMemo(() => {
    if (activeFilter === "all") return workflows;
    return workflows.filter((w) => w.documentType === activeFilter);
  }, [workflows, activeFilter]);

  const overlappingIds = React.useMemo(() => {
    const active = workflows.filter((w) => w.isActive !== false);
    const overlaps = new Set<string>();
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i];
        const b = active[j];
        if (a.documentType === b.documentType && (a.condition || "") === (b.condition || "") && rangesOverlap(a.minAmount, a.maxAmount, b.minAmount, b.maxAmount)) {
          overlaps.add(a.id);
          overlaps.add(b.id);
        }
      }
    }
    return overlaps;
  }, [workflows]);

  const sameTypeActiveWorkflows = React.useMemo(() => {
    if (!documentType) return [];
    return workflows.filter(
      (w) => w.documentType === documentType && w.isActive !== false && w.id !== editingWorkflow?.id
    );
  }, [workflows, documentType, editingWorkflow?.id]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approval Workflow (Persetujuan Berjenjang)"
        description="Atur aturan approval dinamis berdasarkan jenis dokumen, rentang nominal (jika berlaku), serta urutan role penyetuju."
      >
        <Button variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-semibold" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" /> Buat Workflow Baru
        </Button>
      </PageHeader>

      {loadError && (
        <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      {/* Filter tabs per document type (loaded dynamically from API) */}
      <div className="flex items-center gap-1.5 flex-wrap border-b border-border pb-2">
        <button
          type="button"
          onClick={() => setActiveFilter("all")}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeFilter === "all"
              ? "bg-brand-primary text-white"
              : "bg-slate-100 text-muted-foreground hover:text-foreground"
          }`}
        >
          Semua ({workflows.length})
        </button>
        {documentTypes.map((dt) => {
          const count = workflows.filter((w) => w.documentType === dt.code).length;
          return (
            <button
              key={dt.code}
              type="button"
              onClick={() => setActiveFilter(dt.code)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeFilter === dt.code
                  ? "bg-brand-primary text-white"
                  : "bg-slate-100 text-muted-foreground hover:text-foreground"
              }`}
            >
              {dt.shortCode} ({count})
            </button>
          );
        })}
      </div>

      {overlappingIds.size > 0 && (
        <div className="px-3 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Ditemukan workflow aktif yang bersinggungan pada jenis dokumen yang sama. Silakan edit rentang atau nonaktifkan salah satu agar tidak tumpang tindih.
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : filteredWorkflows.length === 0 ? (
        <div className="py-16 text-center text-xs text-muted-foreground space-y-2">
          <WorkflowIcon className="h-8 w-8 text-muted-foreground/40 mx-auto" />
          <p>Belum ada workflow untuk kategori ini. Tanpa workflow, dokumen tidak melewati approval berjenjang.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredWorkflows.map((w) => {
            const dtMeta = documentTypeMeta(w.documentType);
            const hasOverlap = overlappingIds.has(w.id);
            const isNonMonetary = dtMeta ? !dtMeta.requiresAmountRange : false;
            return (
              <Card key={w.id} className={`border-border shadow-2xs hover:shadow-xs transition-shadow ${hasOverlap ? "border-amber-300" : ""}`}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {dtMeta && (
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border ${getDocumentTypeBadgeClass(dtMeta.badgeTone)}`}>
                            {dtMeta.shortCode}
                          </span>
                        )}
                        <h3 className="text-sm font-bold text-foreground">{w.name}</h3>
                        {w.isActive === false ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                            <XCircle className="h-2.5 w-2.5 text-slate-500" /> Nonaktif
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="h-2.5 w-2.5 text-emerald-600" /> Aktif
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">{documentTypeLabel(w.documentType)}</p>
                    </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(w)}
                      className="p-1.5 rounded-md text-muted-foreground hover:text-brand-primary hover:bg-slate-100 transition-colors cursor-pointer"
                      title="Edit Workflow"
                      aria-label="Edit Workflow"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(w)}
                      className="p-1.5 rounded-md text-muted-foreground hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Hapus Workflow"
                      aria-label="Hapus Workflow"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-50 border border-border gap-2">
                  <span className="text-muted-foreground shrink-0">{isNonMonetary ? "Cakupan Aturan" : "Rentang Nominal"}</span>
                  {isNonMonetary ? (
                    <span className="font-semibold text-teal-700">Berlaku untuk Semua Dokumen (Non-Nominal)</span>
                  ) : (
                    <span className="font-bold text-foreground flex items-center gap-1 flex-wrap justify-end">
                      <MoneyDisplay amount={w.minAmount} className="font-bold" />
                      <span>–</span>
                      {w.maxAmount !== null && w.maxAmount !== undefined ? (
                        <MoneyDisplay amount={w.maxAmount} className="font-bold" />
                      ) : (
                        <span className="text-brand-primary font-bold">Tidak Terbatas</span>
                      )}
                    </span>
                  )}
                </div>
                {w.condition && <p className="text-[11px] font-semibold text-teal-700">Hanya: {CONDITION_LABELS[w.condition] ?? w.condition}</p>}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <GitBranch className="h-3 w-3" /> Urutan Approval
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {w.levels.map((l, idx) => (
                      <React.Fragment key={l.levelOrder}>
                        <span className="px-2 py-1 rounded-md bg-brand-tint text-brand-primary text-[11px] font-bold">
                          {l.levelOrder}. {l.approverRole}
                          {l.stepName ? ` (${l.stepName})` : ""}
                        </span>
                        {idx < w.levels.length - 1 && <span className="text-muted-foreground text-xs">→</span>}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <GlobalModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        size="lg"
        title={editingWorkflow ? "Edit Approval Workflow" : "Buat Approval Workflow Baru"}
      >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Jenis Dokumen</label>
              <SearchSelect
                value={documentType}
                onChange={(e) => {
                  setDocumentType(e.target.value);
                  setFormError(null);
                }}
                required
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm"
              >
                <option value="">-- Pilih Jenis Dokumen --</option>
                {documentTypes.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.label}
                  </option>
                ))}
                {documentType && !documentTypes.some((d) => d.code === documentType) && (
                  <option value={documentType}>{documentType}</option>
                )}
              </SearchSelect>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Nama Workflow</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={requiresAmountRange ? "Contoh: Persetujuan Dokumen di atas Rp 50 Juta" : "Contoh: Monitoring Harian Kekuatan Magnet"}
                required
              />
            </div>
            {SO_CONDITION_TYPES.includes(documentType) && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Berlaku Untuk</label>
                <select value={condition} onChange={(e) => setCondition(e.target.value)} className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm">
                  {Object.entries(CONDITION_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                <p className="text-[11px] text-muted-foreground">Aturan khusus SO / tanpa SO didahulukan daripada aturan &quot;Semua pembelian&quot;.</p>
              </div>
            )}
            {requiresAmountRange ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Batas Bawah (Rp)</label>
                    <Input
                      type="number"
                      value={minAmount}
                      onChange={(e) => {
                        setMinAmount(e.target.value);
                        setFormError(null);
                      }}
                      min={0}
                      step="any"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Batas Atas (Rp)</label>
                    <Input
                      type="number"
                      value={noMaxLimit ? "" : maxAmount}
                      onChange={(e) => {
                        setMaxAmount(e.target.value);
                        setFormError(null);
                      }}
                      min={0}
                      step="any"
                      disabled={noMaxLimit}
                      placeholder={noMaxLimit ? "Tidak Terbatas" : "Contoh: 500000"}
                      required={!noMaxLimit}
                    />
                  </div>
                </div>
                <label htmlFor="no-max-limit-toggle" className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                  <input
                    id="no-max-limit-toggle"
                    type="checkbox"
                    checked={noMaxLimit}
                    onChange={(e) => {
                      setNoMaxLimit(e.target.checked);
                      setFormError(null);
                    }}
                    className="h-3.5 w-3.5 rounded border-gray-300 text-brand-primary focus:ring-brand-primary cursor-pointer"
                  />
                  <span>Tanpa batas atas (berlaku dari batas bawah ke atas / tak terbatas)</span>
                </label>
              </>
            ) : (
              <div className="px-3 py-2 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-800">
                Jenis dokumen ini bersifat operasional (non-nominal), sehingga workflow berlaku untuk seluruh dokumen tanpa batas nilai Rupiah.
              </div>
            )}

            {sameTypeActiveWorkflows.length > 0 && (
              <div className="p-2.5 rounded-lg bg-slate-50 border border-border text-[11px] text-muted-foreground space-y-1">
                <p className="font-semibold text-foreground">Workflow aktif lain pada jenis dokumen ini:</p>
                <div className="flex flex-wrap gap-1.5">
                  {sameTypeActiveWorkflows.map((other) => (
                    <span key={other.id} className="px-2 py-0.5 rounded bg-white border border-border text-[10px] font-medium text-foreground">
                      {other.name}{requiresAmountRange ? `: ${formatRangeText(other.minAmount, other.maxAmount)}` : ""}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(() => {
              const showLiveRangeError =
                rangeValidationError &&
                (!requiresAmountRange || noMaxLimit || maxAmount.trim() !== "" || !Number.isFinite(parsedMinAmount) || parsedMinAmount < 0);
              return showLiveRangeError ? (
                <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{rangeValidationError}</span>
                </div>
              ) : null;
            })()}

            {editingWorkflow && (
              <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-slate-50/50">
                <div>
                  <label htmlFor="is-active-toggle" className="text-xs font-medium text-foreground block cursor-pointer">
                    Status Aktif
                  </label>
                  <p className="text-[11px] text-muted-foreground">
                    Workflow nonaktif tidak akan digunakan untuk mencocokkan dokumen baru.
                  </p>
                </div>
                <input
                  id="is-active-toggle"
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary cursor-pointer"
                />
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-foreground">Urutan Level Approval (Role dari RBAC)</label>
                <Button type="button" size="sm" variant="outline" onClick={addLevel} className="h-7 gap-1 text-[11px]" disabled={roles.length === 0}>
                  <Plus className="h-3 w-3" /> Tambah Level
                </Button>
              </div>
              {roles.length === 0 && (
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                  Belum ada daftar role termuat. Pastikan role sudah dikonfigurasi di Pengaturan → Role & Hak Akses.
                </p>
              )}
              {levels.map((l, idx) => {
                const selectVal =
                  l.approverRoleId && roles.some((r) => r.id === l.approverRoleId)
                    ? l.approverRoleId
                    : roles.find((r) => r.name.toLowerCase() === l.approverRole.toLowerCase())?.id || l.approverRole;
                return (
                  <div key={idx} className="space-y-1.5 p-2.5 rounded-lg border border-border bg-slate-50/40">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-muted-foreground w-14 shrink-0">Level {l.levelOrder}</span>
                      <SearchSelect
                        value={selectVal}
                        onChange={(e) => updateLevelRoleById(idx, e.target.value)}
                        required
                        className="flex h-8 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-sm"
                      >
                        {!selectVal && <option value="">-- Pilih Role Penyetuju --</option>}
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                        {selectVal && !roles.some((r) => r.id === selectVal) && (
                          <option value={selectVal}>{l.approverRole}</option>
                        )}
                      </SearchSelect>
                      {levels.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLevel(idx)}
                          className="text-muted-foreground hover:text-rose-600 cursor-pointer shrink-0"
                          aria-label={`Hapus Level ${l.levelOrder}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="pl-16">
                      <Input
                        value={l.stepName || ""}
                        onChange={(e) => updateLevelStepName(idx, e.target.value)}
                        placeholder="Label tahap (opsional, mis. Monitoring QC / Verifikasi Bulanan)"
                        className="h-7 text-[11px] bg-white"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {formError &&
              (!rangeValidationError ||
                formError !== rangeValidationError ||
                !(noMaxLimit || maxAmount.trim() !== "" || !Number.isFinite(parsedMinAmount) || parsedMinAmount < 0)) && (
                <p className="text-xs text-rose-600 font-semibold">{formError}</p>
              )}
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                variant="gradient"
                size="sm"
                disabled={
                  isSubmitting ||
                  Boolean(rangeValidationError && (!requiresAmountRange || noMaxLimit || maxAmount.trim() !== ""))
                }
              >
                {isSubmitting ? "Menyimpan..." : editingWorkflow ? "Simpan Perubahan" : "Buat Workflow"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
