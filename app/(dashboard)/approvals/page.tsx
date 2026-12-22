"use client";

import * as React from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  Check,
  X,
  Clock,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MoneyDisplay } from "@/components/shared/money-display";
import {
  approvalApi,
  ApprovalRequest,
  BulkActFailure,
  DocumentTypeDescriptor,
} from "@/lib/api/approval";
import { useConfirm, useAlert, usePrompt } from "@/components/shared/confirm-modal";
import {
  buildApprovalModuleTabs,
  getDocumentTypeBadgeClass,
  resolveApprovalModule,
  resolveDocumentDetailHref,
} from "@/lib/approval-document-types";
import { useApprovalStore } from "@/stores/approval-store";
import { useTranslation } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;

export default function ApprovalCenterPage() {
  const confirm = useConfirm();
  const alert = useAlert();
  const prompt = usePrompt();
  const { isIndonesian } = useTranslation();
  const setPendingCount = useApprovalStore((s) => s.setPendingCount);
  const [requests, setRequests] = React.useState<ApprovalRequest[]>([]);
  const [docTypes, setDocTypes] = React.useState<DocumentTypeDescriptor[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [actingId, setActingId] = React.useState<string | null>(null);
  const [isBulkActing, setIsBulkActing] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => new Set());
  const [activeModule, setActiveModule] = React.useState<string>("all");
  const [currentPage, setCurrentPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState<number>(10);
  const selectAllCheckboxRef = React.useRef<HTMLInputElement>(null);

  const docTypeMap = React.useMemo(() => {
    const map: Record<string, DocumentTypeDescriptor> = {};
    for (const d of docTypes) {
      map[d.code] = d;
    }
    return map;
  }, [docTypes]);

  const loadRequests = React.useCallback((): Promise<ApprovalRequest[] | null> => {
    return Promise.all([
      approvalApi.listMyPendingApprovals(),
      approvalApi.listDocumentTypes().catch(() => ({ data: [] as DocumentTypeDescriptor[] })),
    ])
      .then(([reqRes, dtRes]) => {
        const nextRequests = reqRes.data || [];
        setLoadError(null);
        setRequests(nextRequests);
        setPendingCount(nextRequests.length);
        setDocTypes(dtRes.data || []);
        const validIds = new Set(nextRequests.map((r) => r.id));
        setSelectedIds((prev) => {
          if (prev.size === 0) return prev;
          const pruned = new Set<string>();
          for (const id of prev) {
            if (validIds.has(id)) pruned.add(id);
          }
          return pruned.size === prev.size ? prev : pruned;
        });
        return nextRequests;
      })
      .catch((err) => {
        console.error("Failed to load pending approvals", err);
        setLoadError("Gagal memuat daftar approval dari server.");
        return null;
      })
      .finally(() => setIsLoading(false));
  }, [setPendingCount]);

  React.useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const moduleTabs = React.useMemo(
    () => buildApprovalModuleTabs(requests, docTypes, isIndonesian),
    [requests, docTypes, isIndonesian]
  );

  const effectiveModule = React.useMemo(
    () => (moduleTabs.some((t) => t.key === activeModule) ? activeModule : "all"),
    [moduleTabs, activeModule]
  );

  const activeModuleMeta = React.useMemo(
    () => moduleTabs.find((t) => t.key === effectiveModule),
    [moduleTabs, effectiveModule]
  );

  const filteredRequests = React.useMemo(() => {
    if (effectiveModule === "all") return requests;
    return requests.filter(
      (r) => resolveApprovalModule(r.documentType, docTypeMap) === effectiveModule
    );
  }, [requests, effectiveModule, docTypeMap]);

  const handleSelectModule = (moduleKey: string) => {
    setActiveModule(moduleKey);
    setCurrentPage(1);
    setSelectedIds(new Set());
  };

  const totalItems = filteredRequests.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedRequests = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRequests.slice(start, start + pageSize);
  }, [filteredRequests, safePage, pageSize]);

  const pageIds = React.useMemo(() => paginatedRequests.map((r) => r.id), [paginatedRequests]);
  const selectedOnPageCount = React.useMemo(
    () => pageIds.filter((id) => selectedIds.has(id)).length,
    [pageIds, selectedIds]
  );
  const allOnPageSelected = pageIds.length > 0 && selectedOnPageCount === pageIds.length;
  const someOnPageSelected = selectedOnPageCount > 0 && selectedOnPageCount < pageIds.length;
  const allSelected = totalItems > 0 && selectedIds.size === totalItems;
  const selectedCount = selectedIds.size;
  const isBusy = isBulkActing || actingId !== null;

  React.useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = someOnPageSelected;
    }
  }, [someOnPageSelected]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        for (const id of pageIds) next.delete(id);
      } else {
        for (const id of pageIds) next.add(id);
      }
      return next;
    });
  };

  const selectAllRequests = () => {
    setSelectedIds(new Set(filteredRequests.map((r) => r.id)));
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const formatFailureList = (
    failed: BulkActFailure[],
    docNumberById: Record<string, string>
  ) => (
    <ul className="mt-1 space-y-1 list-disc pl-4">
      {failed.map((f) => (
        <li key={f.requestId}>
          <span className="font-mono font-semibold">
            {f.documentNumber || docNumberById[f.requestId] || f.requestId}
          </span>
          : {f.error}
        </li>
      ))}
    </ul>
  );

  const handleApprove = async (req: ApprovalRequest) => {
    const docLabel = docTypeMap[req.documentType]?.label || req.documentType;
    const ok = await confirm({
      title: "Setujui Dokumen",
      message: `Setujui ${docLabel} "${req.documentNumber}"?`,
      confirmText: "Setujui",
      variant: "default",
    });
    if (!ok) return;

    setActingId(req.id);
    try {
      await approvalApi.approveStep(req.id);
      await loadRequests();
    } catch (err) {
      setActingId(null);
      await alert({
        title: "Gagal Menyetujui Dokumen",
        message: err instanceof Error ? err.message : "Gagal menyetujui dokumen.",
        variant: "destructive",
      });
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (req: ApprovalRequest) => {
    const docLabel = docTypeMap[req.documentType]?.label || req.documentType;
    const comments = await prompt({
      title: "Tolak Dokumen",
      message: `Masukkan alasan penolakan ${docLabel} "${req.documentNumber}":`,
      placeholder: "Tuliskan alasan penolakan (opsional)...",
      confirmText: "Tolak",
      cancelText: "Batal",
      variant: "destructive",
      inputType: "textarea",
    });
    if (comments === null) return;

    setActingId(req.id);
    try {
      await approvalApi.rejectStep(req.id, comments.trim());
      await loadRequests();
    } catch (err) {
      setActingId(null);
      await alert({
        title: "Gagal Menolak Dokumen",
        message: err instanceof Error ? err.message : "Gagal menolak dokumen.",
        variant: "destructive",
      });
    } finally {
      setActingId(null);
    }
  };

  const handleBulkApprove = async () => {
    if (selectedCount === 0 || isBusy) return;
    const targetIds = Array.from(selectedIds);
    const docNumberById: Record<string, string> = {};
    for (const r of requests) {
      docNumberById[r.id] = r.documentNumber;
    }

    const ok = await confirm({
      title: "Setujui Dokumen Terpilih",
      message: `Setujui ${targetIds.length} dokumen yang dipilih sekaligus?`,
      confirmText: `Approve Selected (${targetIds.length})`,
      variant: "default",
    });
    if (!ok) return;

    setIsBulkActing(true);
    try {
      const res = await approvalApi.bulkApproveSteps(targetIds);
      const result = res.data;
      const succeeded = result?.succeeded ?? [];
      const failed = result?.failed ?? [];

      const remaining = await loadRequests();
      const remainingIds = remaining ? new Set(remaining.map((r) => r.id)) : null;
      setSelectedIds(
        new Set(
          failed
            .map((f) => f.requestId)
            .filter((id) => !remainingIds || remainingIds.has(id))
        )
      );
      setIsBulkActing(false);

      if (failed.length === 0) {
        await alert({
          title: "Persetujuan Massal Berhasil",
          message: `${succeeded.length} dokumen berhasil disetujui.`,
          variant: "success",
        });
      } else if (succeeded.length > 0) {
        await alert({
          title: "Persetujuan Massal Selesai Sebagian",
          message: `${succeeded.length} dokumen disetujui, ${failed.length} dokumen gagal diproses.`,
          description: formatFailureList(failed, docNumberById),
          variant: "warning",
        });
      } else {
        await alert({
          title: "Persetujuan Massal Gagal",
          message: `Semua ${failed.length} dokumen gagal disetujui.`,
          description: formatFailureList(failed, docNumberById),
          variant: "destructive",
        });
      }
    } catch (err) {
      setIsBulkActing(false);
      await alert({
        title: "Gagal Memproses Persetujuan Massal",
        message: err instanceof Error ? err.message : "Gagal memproses persetujuan massal.",
        variant: "destructive",
      });
    } finally {
      setIsBulkActing(false);
    }
  };

  const handleBulkReject = async () => {
    if (selectedCount === 0 || isBusy) return;
    const targetIds = Array.from(selectedIds);
    const docNumberById: Record<string, string> = {};
    for (const r of requests) {
      docNumberById[r.id] = r.documentNumber;
    }

    const comments = await prompt({
      title: "Tolak Dokumen Terpilih",
      message: `Masukkan alasan penolakan untuk ${targetIds.length} dokumen yang dipilih:`,
      placeholder: "Tuliskan alasan penolakan (opsional)...",
      confirmText: `Reject Selected (${targetIds.length})`,
      cancelText: "Batal",
      variant: "destructive",
      inputType: "textarea",
    });
    if (comments === null) return;

    setIsBulkActing(true);
    try {
      const res = await approvalApi.bulkRejectSteps(targetIds, comments.trim());
      const result = res.data;
      const succeeded = result?.succeeded ?? [];
      const failed = result?.failed ?? [];

      const remaining = await loadRequests();
      const remainingIds = remaining ? new Set(remaining.map((r) => r.id)) : null;
      setSelectedIds(
        new Set(
          failed
            .map((f) => f.requestId)
            .filter((id) => !remainingIds || remainingIds.has(id))
        )
      );
      setIsBulkActing(false);

      if (failed.length === 0) {
        await alert({
          title: "Penolakan Massal Berhasil",
          message: `${succeeded.length} dokumen berhasil ditolak.`,
          variant: "success",
        });
      } else if (succeeded.length > 0) {
        await alert({
          title: "Penolakan Massal Selesai Sebagian",
          message: `${succeeded.length} dokumen ditolak, ${failed.length} dokumen gagal diproses.`,
          description: formatFailureList(failed, docNumberById),
          variant: "warning",
        });
      } else {
        await alert({
          title: "Penolakan Massal Gagal",
          message: `Semua ${failed.length} dokumen gagal ditolak.`,
          description: formatFailureList(failed, docNumberById),
          variant: "destructive",
        });
      }
    } catch (err) {
      setIsBulkActing(false);
      await alert({
        title: "Gagal Memproses Penolakan Massal",
        message: err instanceof Error ? err.message : "Gagal memproses penolakan massal.",
        variant: "destructive",
      });
    } finally {
      setIsBulkActing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2 flex-wrap">
          <ClipboardCheck className="h-6 w-6 text-brand-primary" />
          <span>Pusat Persetujuan (Approval Center)</span>
          {!isLoading && requests.length > 0 && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200">
              {requests.length} menunggu
            </span>
          )}
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Dokumen yang menunggu persetujuan Anda saat ini.
        </p>
      </div>

      {loadError && (
        <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      {!isLoading && moduleTabs.length > 1 && (
        <div
          role="tablist"
          aria-label="Filter modul persetujuan"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          <div className="inline-flex items-center gap-1 rounded-xl bg-muted p-1 border border-border/60 min-w-max">
            {moduleTabs.map((tab) => {
              const isActive = tab.key === effectiveModule;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSelectModule(tab.key)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                    isActive
                      ? "bg-white text-brand-dark shadow-xs font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/50"
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "inline-flex items-center justify-center min-w-[20px] h-4.5 px-1.5 rounded-full text-[10px] font-bold",
                      isActive
                        ? tab.count > 0
                          ? "bg-rose-600 text-white"
                          : "bg-slate-200 text-slate-700"
                        : tab.count > 0
                          ? "bg-rose-100 text-rose-700"
                          : "bg-slate-200/80 text-slate-600"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : requests.length === 0 ? (
        <div className="py-16 text-center text-xs text-muted-foreground space-y-2">
          <Clock className="h-8 w-8 text-muted-foreground/40 mx-auto" />
          <p>Tidak ada dokumen yang menunggu persetujuan Anda.</p>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="py-16 text-center text-xs text-muted-foreground space-y-2">
          <Clock className="h-8 w-8 text-muted-foreground/40 mx-auto" />
          <p>
            Tidak ada dokumen modul {activeModuleMeta?.label || effectiveModule} yang menunggu persetujuan Anda.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Selection & Page Size Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <label className="inline-flex items-center gap-3 text-xs font-semibold text-foreground cursor-pointer select-none">
                <input
                  ref={selectAllCheckboxRef}
                  type="checkbox"
                  checked={allOnPageSelected}
                  onChange={toggleSelectPage}
                  disabled={isBusy}
                  aria-label="Pilih semua di halaman ini"
                  className="h-4 w-4 shrink-0 rounded border-slate-300 accent-brand-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                />
                <span>Pilih Semua di Halaman Ini</span>
              </label>

              {filteredRequests.length > paginatedRequests.length && !allSelected && (
                <button
                  type="button"
                  onClick={selectAllRequests}
                  disabled={isBusy}
                  className="text-xs font-semibold text-brand-primary hover:underline cursor-pointer disabled:opacity-50"
                >
                  Pilih semua ({totalItems})
                </button>
              )}

              {selectedCount > 0 && (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-brand-tint text-brand-dark border border-brand-primary/20">
                    {selectedCount} dipilih
                  </span>
                  <button
                    type="button"
                    onClick={clearSelection}
                    disabled={isBusy}
                    className="text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-50"
                  >
                    Hapus pilihan
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <label htmlFor="approval-page-size">Tampilkan</label>
              <select
                id="approval-page-size"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                disabled={isBusy}
                className="h-8 px-2 rounded-lg border border-border bg-white text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size} per halaman
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Paginated List of Approval Cards with Checkbox Beside Each Container */}
          <div className="space-y-3">
            {paginatedRequests.map((req) => {
              const currentStep = req.steps.find((s) => s.levelOrder === req.currentLevel);
              const dtMeta = docTypeMap[req.documentType];
              const isMonetary = dtMeta ? dtMeta.requiresAmountRange : req.amount > 0;
              const detailHref = resolveDocumentDetailHref(dtMeta, req.documentId);
              const isSelected = selectedIds.has(req.id);
              return (
                <div key={req.id} className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(req.id)}
                    disabled={isBusy}
                    aria-label={`Pilih dokumen ${req.documentNumber}`}
                    className="h-4 w-4 shrink-0 rounded border-slate-300 accent-brand-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <Card
                    className={cn(
                      "flex-1 min-w-0 border-border shadow-2xs transition-colors",
                      isSelected && "border-brand-primary/50 bg-brand-tint/30"
                    )}
                  >
                    <CardContent className="erp-card-body flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-brand-primary">{req.documentNumber}</span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${getDocumentTypeBadgeClass(dtMeta?.badgeTone)}`}>
                            {dtMeta?.label || req.documentType}
                          </span>
                          {detailHref && (
                            <Link
                              href={detailHref}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-primary hover:underline"
                            >
                              <span>Lihat Detail</span>
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground break-words">
                          Diajukan oleh {req.requesterName || "-"} · Level {req.currentLevel} dari {req.steps.length} ({currentStep?.approverRole}
                          {currentStep?.stepName ? ` — ${currentStep.stepName}` : ""})
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 w-full sm:w-auto">
                        {isMonetary ? (
                          <MoneyDisplay amount={req.amount} className="text-sm font-black text-brand-dark" />
                        ) : (
                          <span className="text-xs font-medium text-foreground bg-slate-100 px-2.5 py-1 rounded-md">
                            {req.summary || "-"}
                          </span>
                        )}
                        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => handleReject(req)}
                            className="h-9 sm:h-8 gap-1 text-xs font-bold border-rose-300 text-rose-700 hover:bg-rose-50"
                          >
                            <X className="h-3.5 w-3.5" /> Tolak
                          </Button>
                          <Button
                            size="sm"
                            variant="gradient"
                            disabled={isBusy}
                            onClick={() => handleApprove(req)}
                            className="h-9 sm:h-8 gap-1 text-xs font-bold"
                          >
                            <Check className="h-3.5 w-3.5" /> Setujui
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              );
            })}
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground px-1 py-1">
            <span className="text-center sm:text-left">
              Menampilkan {(safePage - 1) * pageSize + 1} sampai{" "}
              {Math.min(safePage * pageSize, totalItems)} dari {totalItems} dokumen
            </span>

            <div className="flex items-center gap-1 flex-wrap justify-center">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={safePage === 1 || isBusy}
                onClick={() => setCurrentPage(1)}
                aria-label="Halaman pertama"
              >
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={safePage === 1 || isBusy}
                onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="px-2 sm:px-3 py-1 font-medium text-foreground text-center">
                Halaman {safePage} dari {totalPages}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={safePage === totalPages || isBusy}
                onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
                aria-label="Halaman berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={safePage === totalPages || isBusy}
                onClick={() => setCurrentPage(totalPages)}
                aria-label="Halaman terakhir"
              >
                <ChevronsRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Bulk Action Bar Below Pagination (sticky on mobile when items selected) */}
          <div className={cn(
            "erp-card p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3",
            selectedCount > 0 && "erp-sticky-bar shadow-lg border-brand-primary/40"
          )}>
            <span className="text-xs text-muted-foreground text-center sm:text-left">
              {selectedCount > 0
                ? `${selectedCount} dokumen dipilih`
                : "Centang dokumen di atas untuk melakukan persetujuan massal."}
            </span>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <Button
                size="sm"
                variant="outline"
                disabled={selectedCount === 0 || isBusy}
                onClick={handleBulkReject}
                className="h-9 gap-1.5 text-xs font-bold border-rose-300 text-rose-700 hover:bg-rose-50 flex-1 sm:flex-initial"
              >
                {isBulkActing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <X className="h-3.5 w-3.5" />
                )}
                <span>Reject Selected{selectedCount > 0 ? ` (${selectedCount})` : ""}</span>
              </Button>
              <Button
                size="sm"
                variant="gradient"
                disabled={selectedCount === 0 || isBusy}
                onClick={handleBulkApprove}
                className="h-9 gap-1.5 text-xs font-bold flex-1 sm:flex-initial"
              >
                {isBulkActing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                <span>Approve Selected{selectedCount > 0 ? ` (${selectedCount})` : ""}</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
