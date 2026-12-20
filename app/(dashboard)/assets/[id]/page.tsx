"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Calculator,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  History,
  Pencil,
  Scale,
  Send,
  AlertCircle,
} from "lucide-react";
import { EditAssetModal } from "@/components/assets/edit-asset-modal";
import { EditReassessmentModal } from "@/components/assets/edit-reassessment-modal";
import { GlobalModal, useConfirm, usePrompt } from "@/components/shared/global-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { useAssetCategories } from "@/components/assets/use-asset-categories";
import {
  assetsApi,
  ASSET_STATUS_LABELS,
  AssetAuditLog,
  AssetItem,
  AssetReassessment,
  DEPRECIATION_FREQUENCIES,
  DepreciationBook,
  DepreciationBookType,
  DepreciationFrequency,
  DepreciationScheduleItem,
  FISCAL_GROUPS,
  ReassessmentSimulation,
  RESIDUAL_VALUE_BASES,
  ResidualValueBasis,
} from "@/lib/api/assets";

const selectClass =
  "mt-1 flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary";

const textareaClass =
  "mt-1 flex w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary";

const todayJakarta = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

const basisLabel = (b?: string) =>
  RESIDUAL_VALUE_BASES.find((x) => x.value === b)?.label ?? b ?? "-";

const freqLabel = (f?: string) =>
  DEPRECIATION_FREQUENCIES.find((x) => x.value === f)?.label ?? f ?? "-";

const statusBadge = (status: AssetReassessment["status"], autoApproved?: boolean) => {
  switch (status) {
    case "approved":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-3 w-3" />
          {autoApproved ? "Auto-Approved" : "Disetujui"}
        </span>
      );
    case "pending_approval":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-amber-700">
          <Clock className="h-3 w-3" />
          Menunggu Approval
        </span>
      );
    case "revised":
      return (
        <span className="inline-flex items-center rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
          Revised
        </span>
      );
    case "rejected":
      return (
        <span className="inline-flex items-center rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-medium text-rose-700">
          Ditolak
        </span>
      );
    case "cancelled":
      return (
        <span className="inline-flex items-center rounded-full bg-muted border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
          Dibatalkan
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-xs font-medium text-sky-700">
          Draft
        </span>
      );
  }
};

export default function AssetDetailPage() {
  const { labelOf: categoryLabel } = useAssetCategories();
  const confirm = useConfirm();
  const prompt = usePrompt();
  const params = useParams<{ id: string }>();
  const assetId = params?.id;

  const [asset, setAsset] = React.useState<AssetItem | null>(null);
  const [activeBook, setActiveBook] = React.useState<DepreciationBookType>("commercial");
  const [detailTab, setDetailTab] = React.useState<"schedule" | "reassessments" | "audit">("schedule");
  const [schedule, setSchedule] = React.useState<DepreciationScheduleItem[]>([]);
  const [reassessments, setReassessments] = React.useState<AssetReassessment[]>([]);
  const [auditLogs, setAuditLogs] = React.useState<AssetAuditLog[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  // Modal Edit Asset & Edit Draft Reassessment
  const [isEditAssetOpen, setIsEditAssetOpen] = React.useState(false);
  const [editingReassessment, setEditingReassessment] = React.useState<AssetReassessment | null>(null);

  // Modal Reassessment
  const [isReassessOpen, setIsReassessOpen] = React.useState(false);
  const [reassessForm, setReassessForm] = React.useState({
    bookType: "commercial" as DepreciationBookType,
    effectiveDate: todayJakarta(),
    newResidualValue: 0,
    newResidualValueBasis: "estimated_resale" as ResidualValueBasis,
    newUsefulLifeMonths: 60,
    newDepreciationFrequency: "monthly" as DepreciationFrequency,
    reason: "",
    supportingNotes: "",
    submitNow: false,
  });
  const [simResult, setSimResult] = React.useState<ReassessmentSimulation | null>(null);
  const [simLoading, setSimLoading] = React.useState(false);
  const [reassessSubmitting, setReassessSubmitting] = React.useState(false);
  const [reassessError, setReassessError] = React.useState<string | null>(null);

  // Modal Add Fiscal Book
  const [isFiscalOpen, setIsFiscalOpen] = React.useState(false);
  const [fiscalForm, setFiscalForm] = React.useState({
    fiscalGroup: "kel_2",
    usefulLifeYears: 8,
    residualValue: 0,
    depreciationStartDate: todayJakarta(),
    depreciationFrequency: "monthly" as DepreciationFrequency,
  });
  const [fiscalSubmitting, setFiscalSubmitting] = React.useState(false);

  const loadData = React.useCallback(async (showSpinner = true) => {
    if (!assetId) return;
    try {
      if (showSpinner) setLoading(true);
      const [assetRes, schedRes, reassRes, auditRes] = await Promise.all([
        assetsApi.getAsset(assetId),
        assetsApi.getSchedule(assetId, activeBook),
        assetsApi.listReassessments({ assetId }),
        assetsApi.listAuditLogs(assetId),
      ]);
      setError(null);
      setAsset(assetRes.data);
      setSchedule(schedRes.data || []);
      setReassessments(reassRes.data || []);
      setAuditLogs(auditRes.data || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal memuat detail aktiva");
    } finally {
      setLoading(false);
    }
  }, [assetId, activeBook]);

  React.useEffect(() => {
    void Promise.resolve().then(() => loadData(false));
  }, [loadData]);

  const currentBook: DepreciationBook | undefined = asset?.books?.[activeBook];

  const openReassessmentModal = (overrideBook?: DepreciationBookType) => {
    const targetType = overrideBook ?? activeBook;
    const book = asset?.books?.[targetType] ?? asset?.books?.commercial;
    if (!book) return;
    setReassessForm({
      bookType: book.bookType,
      effectiveDate: todayJakarta(),
      newResidualValue: book.residualValue,
      newResidualValueBasis: book.residualValueBasis,
      newUsefulLifeMonths: book.usefulLifeMonths,
      newDepreciationFrequency: book.depreciationFrequency,
      reason: "",
      supportingNotes: "",
      submitNow: false,
    });
    setSimResult(null);
    setReassessError(null);
    setIsReassessOpen(true);
  };

  const handleSubmitDraftReassessment = async (r: AssetReassessment) => {
    const ok = await confirm({
      title: "Ajukan Asset Reassessment",
      message: `Ajukan ${r.reassessmentNumber}?`,
      description: "Jika belum ada hierarki approval aktif, pengajuan akan otomatis disetujui (Auto-Approved).",
      confirmText: "Ajukan Sekarang",
    });
    if (!ok) return;
    try {
      const res = await assetsApi.submitReassessment(r.id);
      setNotice(
        res.data.status === "approved"
          ? `${r.reassessmentNumber} disetujui otomatis (${res.data.autoApproved ? "Auto-Approved" : "Approved"}).`
          : `${r.reassessmentNumber} masuk antrean persetujuan.`
      );
      loadData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal mengajukan reassessment");
    }
  };

  const handleApproveReassessment = async (r: AssetReassessment) => {
    const comments = await prompt({
      title: "Setujui Asset Reassessment",
      message: `Setujui ${r.reassessmentNumber} (efektif ${r.effectiveDate})?`,
      placeholder: "Catatan persetujuan (opsional)",
      confirmText: "Setujui",
    });
    if (comments === null) return;
    try {
      await assetsApi.approveReassessment(r.id, comments || undefined);
      setNotice(`${r.reassessmentNumber} disetujui.`);
      loadData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal menyetujui reassessment");
    }
  };

  const handleRejectReassessment = async (r: AssetReassessment) => {
    const reason = await prompt({
      title: "Tolak Asset Reassessment",
      message: `Masukkan alasan penolakan untuk ${r.reassessmentNumber}:`,
      placeholder: "Alasan penolakan (wajib)",
      confirmText: "Tolak",
      required: true,
    });
    if (!reason) return;
    try {
      await assetsApi.rejectReassessment(r.id, reason);
      setNotice(`${r.reassessmentNumber} ditolak.`);
      loadData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal menolak reassessment");
    }
  };

  const handleCancelReassessment = async (r: AssetReassessment) => {
    const ok = await confirm({
      title: "Batalkan Draft Reassessment",
      message: `Batalkan draft ${r.reassessmentNumber}?`,
      variant: "warning",
      confirmText: "Batalkan",
    });
    if (!ok) return;
    try {
      await assetsApi.cancelReassessment(r.id);
      setNotice(`${r.reassessmentNumber} dibatalkan.`);
      loadData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal membatalkan reassessment");
    }
  };

  const runSimulation = async () => {
    if (!assetId) return;
    try {
      setSimLoading(true);
      setReassessError(null);
      const res = await assetsApi.simulateReassessment(assetId, {
        bookType: reassessForm.bookType,
        effectiveDate: reassessForm.effectiveDate,
        newResidualValue: Number(reassessForm.newResidualValue),
        newResidualValueBasis: reassessForm.newResidualValueBasis,
        newUsefulLifeMonths: Number(reassessForm.newUsefulLifeMonths),
        newDepreciationFrequency: reassessForm.newDepreciationFrequency,
      });
      setSimResult(res.data);
    } catch (e: unknown) {
      setReassessError(e instanceof Error ? e.message : "Gagal menjalankan simulasi");
    } finally {
      setSimLoading(false);
    }
  };

  const submitReassessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetId) return;
    setReassessError(null);
    try {
      setReassessSubmitting(true);
      const res = await assetsApi.createReassessment(assetId, {
        bookType: reassessForm.bookType,
        effectiveDate: reassessForm.effectiveDate,
        newResidualValue: Number(reassessForm.newResidualValue),
        newResidualValueBasis: reassessForm.newResidualValueBasis,
        newUsefulLifeMonths: Number(reassessForm.newUsefulLifeMonths),
        newDepreciationFrequency: reassessForm.newDepreciationFrequency,
        reason: reassessForm.reason,
        supportingNotes: reassessForm.supportingNotes || undefined,
        submitNow: reassessForm.submitNow,
      });
      setIsReassessOpen(false);
      const r = res.data;
      setNotice(
        r.status === "approved"
          ? `Asset Reassessment ${r.reassessmentNumber} langsung disetujui (${r.autoApproved ? "Auto-Approved" : "Approved"}) dan diterapkan mulai ${r.effectiveDate}.`
          : r.status === "pending_approval"
          ? `Asset Reassessment ${r.reassessmentNumber} dikirim ke Approval Center untuk persetujuan.`
          : `Draft Asset Reassessment ${r.reassessmentNumber} berhasil disimpan.`
      );
      loadData();
    } catch (e: unknown) {
      setReassessError(e instanceof Error ? e.message : "Gagal menyimpan reassessment");
    } finally {
      setReassessSubmitting(false);
    }
  };

  const handleSaveFiscalBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asset) return;
    try {
      setFiscalSubmitting(true);
      await assetsApi.updateAsset(asset.id, {
        fiscalBook: {
          depreciationMethod: "straight_line",
          usefulLifeYears: Number(fiscalForm.usefulLifeYears),
          residualValue: Number(fiscalForm.residualValue),
          residualValueBasis: fiscalForm.residualValue > 0 ? "estimated_resale" : "zero_value",
          depreciationStartDate: fiscalForm.depreciationStartDate || asset.purchaseDate,
          depreciationFrequency: fiscalForm.depreciationFrequency,
          fiscalGroup: fiscalForm.fiscalGroup || undefined,
        },
      });
      setIsFiscalOpen(false);
      setNotice("Buku Fiskal berhasil dikonfigurasi.");
      loadData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan buku fiskal");
    } finally {
      setFiscalSubmitting(false);
    }
  };

  if (loading && !asset) {
    return <div className="p-6 text-sm text-muted-foreground">Memuat detail aktiva...</div>;
  }

  if (!asset) {
    return (
      <div className="space-y-4">
        <Link href="/assets">
          <Button variant="outline" size="sm" className="gap-1.5">
            <ArrowLeft className="h-4 w-4" /> Kembali
          </Button>
        </Link>
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error ?? "Aktiva tidak ditemukan."}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${asset.assetCode} — ${asset.name}`}
        description={`${categoryLabel(asset.category)} • ${asset.location || "Lokasi belum diisi"} • Perolehan ${asset.purchaseDate}`}
      >
        <div className="flex items-center gap-2">
          <Link href="/assets">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft className="h-4 w-4" /> Daftar Aktiva
            </Button>
          </Link>
          {asset.status !== "Disposed" && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setIsEditAssetOpen(true)}>
              <Pencil className="h-4 w-4" /> Edit Aktiva
            </Button>
          )}
          {asset.status !== "Disposed" && currentBook && (
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openReassessmentModal()}>
              <Scale className="h-4 w-4" /> Ajukan Reassessment
            </Button>
          )}
        </div>
      </PageHeader>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
          {notice}
        </div>
      )}

      {/* Top Asset Overview */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground font-medium">Harga Perolehan (Acquisition Cost)</div>
            <div className="mt-1 text-xl font-bold text-foreground"><MoneyDisplay amount={asset.purchasePrice} /></div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              Status: {ASSET_STATUS_LABELS[asset.status] ?? asset.status}
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground font-medium">
              Nilai Residu ({activeBook === "commercial" ? "Komersial" : "Fiskal"})
            </div>
            <div className="mt-1 text-xl font-bold">
              <MoneyDisplay amount={currentBook?.residualValue ?? 0} className="text-brand-indigo" />
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              {currentBook ? basisLabel(currentBook.residualValueBasis) : "Buku fiskal belum diatur"}
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground font-medium">Akumulasi Penyusutan</div>
            <div className="mt-1 text-xl font-bold">
              <MoneyDisplay amount={currentBook?.accumulatedDepreciation ?? 0} className="text-amber-700" />
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              {currentBook?.lastPostedPeriod ? `Terposting s/d ${currentBook.lastPostedPeriod}` : "Belum ada posting"}
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground font-medium">Nilai Buku Saat Ini</div>
            <div className="mt-1 text-xl font-bold">
              <MoneyDisplay amount={currentBook?.currentBookValue ?? asset.purchasePrice} className="text-emerald-700" />
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              {currentBook ? `Beban/bln: Rp ${currentBook.monthlyDepreciation.toLocaleString("id-ID")}` : "-"}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Book Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={activeBook === "commercial" ? "gradient" : "outline"}
            onClick={() => setActiveBook("commercial")}
          >
            Commercial Book (PSAK 16 / GL)
          </Button>
          <Button
            size="sm"
            variant={activeBook === "fiscal" ? "gradient" : "outline"}
            onClick={() => setActiveBook("fiscal")}
          >
            Fiscal Book (UU PPh / Non-GL)
          </Button>
        </div>
        {activeBook === "fiscal" && !asset.books?.fiscal && asset.status !== "Disposed" && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setFiscalForm({
                fiscalGroup: "kel_2",
                usefulLifeYears: 8,
                residualValue: 0,
                depreciationStartDate: asset.purchaseDate,
                depreciationFrequency: "monthly",
              });
              setIsFiscalOpen(true);
            }}
          >
            Konfigurasi Buku Fiskal
          </Button>
        )}
      </div>

      {/* 7 Master Depreciation Fields Card */}
      {currentBook ? (
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <div className="text-muted-foreground">Acquisition Cost</div>
              <div className="font-semibold mt-0.5 text-foreground"><MoneyDisplay amount={asset.purchasePrice} /></div>
            </div>
            <div>
              <div className="text-muted-foreground">Useful Life</div>
              <div className="font-semibold mt-0.5 text-foreground">
                {currentBook.usefulLifeYears} tahun ({currentBook.usefulLifeMonths} bulan)
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Residual Value</div>
              <div className="font-semibold mt-0.5"><MoneyDisplay amount={currentBook.residualValue} className="text-brand-indigo" /></div>
              <div className="text-[11px] text-muted-foreground">{basisLabel(currentBook.residualValueBasis)}</div>
            </div>
            <div>
              <div className="text-muted-foreground">Nilai Disusutkan (Depreciable Base)</div>
              <div className="font-semibold mt-0.5 text-foreground"><MoneyDisplay amount={currentBook.depreciableBase} /></div>
            </div>
            <div>
              <div className="text-muted-foreground">Depreciation Method</div>
              <div className="font-semibold mt-0.5 text-foreground">Straight Line</div>
            </div>
            <div>
              <div className="text-muted-foreground">Depreciation Start Date</div>
              <div className="font-semibold mt-0.5 text-foreground">{currentBook.depreciationStartDate}</div>
            </div>
            <div>
              <div className="text-muted-foreground">Depreciation Frequency</div>
              <div className="font-semibold mt-0.5 text-foreground">{freqLabel(currentBook.depreciationFrequency)}</div>
            </div>
            <div>
              <div className="text-muted-foreground">Depreciation Book</div>
              <div className="font-semibold mt-0.5 text-foreground">
                {currentBook.bookType === "commercial" ? "Commercial (Posting ke GL)" : "Fiscal (Non-GL)"}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            Buku Fiskal belum dikonfigurasi untuk aktiva ini.
          </CardContent>
        </Card>
      )}

      {/* Detail Tabs */}
      <div className="flex gap-2 border-b border-border pb-2">
        <Button
          size="sm"
          variant={detailTab === "schedule" ? "default" : "ghost"}
          className="gap-1.5 text-xs"
          onClick={() => setDetailTab("schedule")}
        >
          <Calendar className="h-3.5 w-3.5" /> Jadwal Penyusutan ({schedule.length})
        </Button>
        <Button
          size="sm"
          variant={detailTab === "reassessments" ? "default" : "ghost"}
          className="gap-1.5 text-xs"
          onClick={() => setDetailTab("reassessments")}
        >
          <FileCheck2 className="h-3.5 w-3.5" /> Riwayat Reassessment ({reassessments.length})
        </Button>
        <Button
          size="sm"
          variant={detailTab === "audit" ? "default" : "ghost"}
          className="gap-1.5 text-xs"
          onClick={() => setDetailTab("audit")}
        >
          <History className="h-3.5 w-3.5" /> Audit Trail ({auditLogs.length})
        </Button>
      </div>

      {/* Tab 1: Schedule */}
      {detailTab === "schedule" && (
        <Card className="border-border bg-white shadow-xs overflow-hidden">
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-border bg-muted/60 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 text-left">Periode</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                  <th className="px-3 py-2.5 text-left">Frekuensi</th>
                  <th className="px-3 py-2.5 text-right">Beban Penyusutan</th>
                  <th className="px-3 py-2.5 text-right">Akumulasi</th>
                  <th className="px-3 py-2.5 text-right">Nilai Buku Akhir</th>
                  <th className="px-3 py-2.5 text-right">Target Nilai Residu</th>
                  <th className="px-3 py-2.5 text-left">Referensi Jurnal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {schedule.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                      Tidak ada jadwal penyusutan untuk buku ini.
                    </td>
                  </tr>
                ) : (
                  schedule.map((row) => (
                    <tr key={row.period} className="hover:bg-brand-tint/40 transition-colors">
                      <td className="px-3 py-2.5 font-mono font-semibold text-foreground">{row.period}</td>
                      <td className="px-3 py-2.5">
                        {row.status === "posted" ? (
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                            Terposting
                          </span>
                        ) : row.status === "paused" ? (
                          <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
                            Dihentikan (Residu)
                          </span>
                        ) : (
                          <span className="rounded-full bg-muted border border-border px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            Terjadwal
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-foreground">{freqLabel(row.frequency)}</td>
                      <td className="px-3 py-2.5 text-right"><MoneyDisplay amount={row.amount} /></td>
                      <td className="px-3 py-2.5 text-right"><MoneyDisplay amount={row.accumulated} className="text-amber-700" /></td>
                      <td className="px-3 py-2.5 text-right"><MoneyDisplay amount={row.bookValue} className="text-emerald-700 font-bold" /></td>
                      <td className="px-3 py-2.5 text-right"><MoneyDisplay amount={row.residualValue} className="text-muted-foreground" /></td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground">
                        {row.journalSourceDoc || (activeBook === "fiscal" ? "Non-GL (Fiskal)" : "-")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Tab 2: Reassessments */}
      {detailTab === "reassessments" && (
        <Card className="border-border bg-white shadow-xs overflow-hidden">
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-border bg-muted/60 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 text-left">Nomor</th>
                  <th className="px-3 py-2.5 text-left">Buku</th>
                  <th className="px-3 py-2.5 text-left">Tgl Efektif</th>
                  <th className="px-3 py-2.5 text-right">Residu Lama → Baru</th>
                  <th className="px-3 py-2.5 text-right">Umur (Bln)</th>
                  <th className="px-3 py-2.5 text-right">Beban/Prd Lama → Baru</th>
                  <th className="px-3 py-2.5 text-left">Alasan</th>
                  <th className="px-3 py-2.5 text-left">Status & Approver</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {reassessments.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                      Belum ada riwayat Asset Reassessment untuk aktiva ini.
                    </td>
                  </tr>
                ) : (
                  reassessments.map((r) => (
                    <tr key={r.id} className="hover:bg-brand-tint/40 transition-colors">
                      <td className="px-3 py-2.5 font-mono font-semibold text-foreground">{r.reassessmentNumber}</td>
                      <td className="px-3 py-2.5 uppercase font-semibold text-foreground">{r.bookType}</td>
                      <td className="px-3 py-2.5 text-foreground">{r.effectiveDate}</td>
                      <td className="px-3 py-2.5 text-right">
                        <MoneyDisplay amount={r.oldResidualValue} /> → <MoneyDisplay amount={r.newResidualValue} className="text-brand-indigo" />
                      </td>
                      <td className="px-3 py-2.5 text-right text-foreground">
                        {r.oldUsefulLifeMonths} → {r.newUsefulLifeMonths}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <MoneyDisplay amount={r.oldPeriodicDepreciation} /> → <MoneyDisplay amount={r.newPeriodicDepreciation} className="text-emerald-700" />
                      </td>
                      <td className="px-3 py-2.5 max-w-xs text-foreground">{r.reason}</td>
                      <td className="px-3 py-2.5 space-y-1">
                        <div>{statusBadge(r.status, r.autoApproved)}</div>
                        {r.approvedByName && <div className="text-[11px] text-muted-foreground">Oleh: {r.approvedByName}</div>}
                        {r.rejectionReason && <div className="text-[11px] text-rose-700">Alasan tolak: {r.rejectionReason}</div>}
                      </td>
                      <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                        {["draft", "revised", "rejected"].includes(r.status) && (
                          <Button size="sm" variant="outline" className="h-7 gap-1 text-[11px]" onClick={() => setEditingReassessment(r)}>
                            <Pencil className="h-3 w-3" /> {r.status === "rejected" ? "Revisi" : "Edit"}
                          </Button>
                        )}
                        {["draft", "revised"].includes(r.status) && (
                          <Button size="sm" variant="outline" className="h-7 gap-1 text-[11px]" onClick={() => handleSubmitDraftReassessment(r)}>
                            <Send className="h-3 w-3" /> Submit
                          </Button>
                        )}
                        {r.status === "draft" && (
                          <Button size="sm" variant="ghost" className="h-7 text-[11px] text-rose-700" onClick={() => handleCancelReassessment(r)}>
                            Batal
                          </Button>
                        )}
                        {r.status === "pending_approval" && (
                          <>
                            <Button size="sm" variant="outline" className="h-7 text-[11px] text-emerald-700 border-emerald-200 hover:bg-emerald-50" onClick={() => handleApproveReassessment(r)}>
                              Setujui
                            </Button>
                            <Button size="sm" variant="outline" className="h-7 text-[11px] text-rose-700 border-rose-200 hover:bg-rose-50" onClick={() => handleRejectReassessment(r)}>
                              Tolak
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Tab 3: Audit Trail */}
      {detailTab === "audit" && (
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4 space-y-3">
            {auditLogs.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">Belum ada catatan audit.</div>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="rounded-xl border border-border bg-muted/20 p-3 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="h-3.5 w-3.5 text-brand-primary" />
                      <span className="font-bold uppercase text-foreground">{log.action.replaceAll("_", " ")}</span>
                      {log.bookType && (
                        <span className="rounded bg-brand-tint border border-brand-primary/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brand-indigo">
                          {log.bookType}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {new Date(log.createdAt).toLocaleString("id-ID")} • Oleh: <span className="font-semibold text-foreground">{log.actorName}</span>
                    </div>
                  </div>
                  {log.effectiveDate && (
                    <div className="text-[11px] text-muted-foreground">Tanggal Efektif: {log.effectiveDate}</div>
                  )}
                  {log.reason && <div className="text-foreground">Keterangan: {log.reason}</div>}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Modal Ajukan Asset Reassessment */}
      <GlobalModal
        open={isReassessOpen}
        onOpenChange={(next) => {
          if (!reassessSubmitting) setIsReassessOpen(next);
        }}
        size="xl"
        title="Ajukan Asset Reassessment"
        description="Perubahan nilai residu, umur ekonomis, atau frekuensi dihitung secara prospektif mulai tanggal efektif tanpa mengubah histori penyusutan sebelumnya."
        dismissible={!reassessSubmitting}
      >
        <div>

            {reassessError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {reassessError}
              </div>
            )}

            <form onSubmit={submitReassessment} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Buku Penyusutan</label>
                  <select
                    className={selectClass}
                    value={reassessForm.bookType}
                    onChange={(e) => {
                      const bt = e.target.value as DepreciationBookType;
                      const b = asset.books?.[bt];
                      setReassessForm((prev) => ({
                        ...prev,
                        bookType: bt,
                        newResidualValue: b?.residualValue ?? prev.newResidualValue,
                        newResidualValueBasis: b?.residualValueBasis ?? prev.newResidualValueBasis,
                        newUsefulLifeMonths: b?.usefulLifeMonths ?? prev.newUsefulLifeMonths,
                        newDepreciationFrequency: b?.depreciationFrequency ?? prev.newDepreciationFrequency,
                      }));
                      setSimResult(null);
                    }}
                  >
                    <option value="commercial">Commercial Book (GL)</option>
                    {asset.books?.fiscal && <option value="fiscal">Fiscal Book (Non-GL)</option>}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Tanggal Efektif *</label>
                  <Input
                    type="date"
                    value={reassessForm.effectiveDate}
                    onChange={(e) => setReassessForm({ ...reassessForm, effectiveDate: e.target.value })}
                    required
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Nilai Residu Baru (Rp) *</label>
                  <Input
                    type="number"
                    min="0"
                    value={reassessForm.newResidualValue}
                    onChange={(e) => setReassessForm({ ...reassessForm, newResidualValue: Number(e.target.value) || 0 })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Pendekatan Estimasi</label>
                  <select
                    className={selectClass}
                    value={reassessForm.newResidualValueBasis}
                    onChange={(e) => setReassessForm({ ...reassessForm, newResidualValueBasis: e.target.value as ResidualValueBasis })}
                  >
                    {RESIDUAL_VALUE_BASES.map((b) => (
                      <option key={b.value} value={b.value}>{b.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Total Umur Ekonomis Baru (Bulan)</label>
                  <Input
                    type="number"
                    min="1"
                    value={reassessForm.newUsefulLifeMonths}
                    onChange={(e) => setReassessForm({ ...reassessForm, newUsefulLifeMonths: Number(e.target.value) || 1 })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Frekuensi Baru</label>
                  <select
                    className={selectClass}
                    value={reassessForm.newDepreciationFrequency}
                    onChange={(e) => setReassessForm({ ...reassessForm, newDepreciationFrequency: e.target.value as DepreciationFrequency })}
                  >
                    {DEPRECIATION_FREQUENCIES.map((f) => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Alasan Penilaian Ulang (Min. 10 karakter) *</label>
                <textarea
                  rows={3}
                  className={textareaClass}
                  placeholder="Contoh: Revisi estimasi harga jual bekas mesin berdasarkan survei pasar & evaluasi tim engineering."
                  value={reassessForm.reason}
                  onChange={(e) => setReassessForm({ ...reassessForm, reason: e.target.value })}
                  required
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reassessForm.submitNow}
                    onChange={(e) => setReassessForm({ ...reassessForm, submitNow: e.target.checked })}
                  />
                  Langsung Ajukan (Submit & Approval)
                </label>
                <Button type="button" variant="outline" size="sm" onClick={runSimulation} disabled={simLoading} className="gap-1.5 text-xs">
                  <Calculator className="h-3.5 w-3.5" />
                  {simLoading ? "Menghitung..." : "Simulasi Dampak"}
                </Button>
              </div>

              {simResult && (
                <div className="rounded-xl border border-brand-primary/30 bg-brand-tint/50 p-3 text-xs space-y-2">
                  <div className="font-bold text-brand-indigo">Simulasi Dampak Prospektif</div>
                  <div className="grid grid-cols-2 gap-2 text-foreground">
                    <div>Nilai Buku per {simResult.effectiveDate}: <span className="font-bold"><MoneyDisplay amount={simResult.nbvAtEffectiveDate} /></span></div>
                    <div>Sisa Umur Manfaat: <span className="font-bold">{simResult.remainingMonths} bulan</span></div>
                    <div>Penyusutan/Bln Lama: <span className="font-semibold"><MoneyDisplay amount={simResult.oldMonthlyDepreciation} /></span></div>
                    <div>Penyusutan/Bln Baru: <span className="font-bold"><MoneyDisplay amount={simResult.newMonthlyDepreciation} className="text-brand-indigo" /></span></div>
                  </div>
                  {simResult.pausedByResidualFloor && (
                    <div className="text-amber-700 font-semibold">
                      Perhatian (PSAK 16): Nilai buku saat ini sudah &lt;= nilai residu baru. Penyusutan akan dihentikan sementara (Rp0).
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsReassessOpen(false)} disabled={reassessSubmitting}>
                  Batal
                </Button>
                <Button type="submit" variant="gradient" disabled={reassessSubmitting}>
                  {reassessSubmitting ? "Menyimpan..." : reassessForm.submitNow ? "Ajukan Reassessment" : "Simpan Draft"}
                </Button>
              </div>
            </form>
        </div>
      </GlobalModal>

      {/* Modal Tambah Buku Fiskal */}
      <GlobalModal
        open={isFiscalOpen}
        onOpenChange={(next) => {
          if (!fiscalSubmitting) setIsFiscalOpen(next);
        }}
        size="md"
        title="Konfigurasi Buku Fiskal"
        dismissible={!fiscalSubmitting}
      >
        <div>
            <form onSubmit={handleSaveFiscalBook} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Kelompok Harta Fiskal</label>
                <select
                  className={selectClass}
                  value={fiscalForm.fiscalGroup}
                  onChange={(e) => {
                    const g = FISCAL_GROUPS.find((x) => x.value === e.target.value);
                    setFiscalForm((prev) => ({
                      ...prev,
                      fiscalGroup: e.target.value,
                      usefulLifeYears: g && g.years > 0 ? g.years : prev.usefulLifeYears,
                    }));
                  }}
                >
                  {FISCAL_GROUPS.map((g) => (
                    <option key={g.value} value={g.value}>{g.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Umur Fiskal (Tahun)</label>
                  <Input
                    type="number"
                    min="1"
                    value={fiscalForm.usefulLifeYears}
                    onChange={(e) => setFiscalForm({ ...fiscalForm, usefulLifeYears: Number(e.target.value) || 1 })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Nilai Residu Fiskal</label>
                  <Input
                    type="number"
                    min="0"
                    value={fiscalForm.residualValue}
                    onChange={(e) => setFiscalForm({ ...fiscalForm, residualValue: Number(e.target.value) || 0 })}
                    className="mt-1"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <Button type="button" variant="outline" onClick={() => setIsFiscalOpen(false)} disabled={fiscalSubmitting}>
                  Batal
                </Button>
                <Button type="submit" variant="gradient" disabled={fiscalSubmitting}>
                  {fiscalSubmitting ? "Menyimpan..." : "Simpan Buku Fiskal"}
                </Button>
              </div>
            </form>
        </div>
      </GlobalModal>
      <EditAssetModal
        assetId={asset.id}
        open={isEditAssetOpen}
        onClose={() => setIsEditAssetOpen(false)}
        onSaved={() => {
          setNotice("Data aktiva tetap berhasil diperbarui.");
          loadData();
        }}
        onRequestReassessment={(_id, bt) => {
          setActiveBook(bt);
          openReassessmentModal(bt);
        }}
      />

      <EditReassessmentModal
        reassessment={editingReassessment}
        open={Boolean(editingReassessment)}
        onClose={() => setEditingReassessment(null)}
        onSaved={(updated) => {
          setNotice(
            updated.status === "approved"
              ? `${updated.reassessmentNumber} diperbarui & disetujui (${updated.autoApproved ? "Auto-Approved" : "Approved"}).`
              : updated.status === "pending_approval"
              ? `${updated.reassessmentNumber} diperbarui & diajukan untuk approval.`
              : `Draft ${updated.reassessmentNumber} diperbarui.`
          );
          loadData();
        }}
      />
    </div>
  );
}
