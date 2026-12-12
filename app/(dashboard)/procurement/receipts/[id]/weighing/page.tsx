"use client";

import * as React from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Scale,
  CheckCircle2,
  AlertCircle,
  Save,
  ChevronLeft,
  ChevronRight,
  Printer,
  RotateCcw,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  procurementApi,
  GoodsReceiptItem,
  GoodsReceiptLineItem,
  BagEntryItem,
} from "@/lib/api/procurement";
import { productsApi } from "@/lib/api/products";
import {
  computeBagMarking,
  formatWeightForInput,
  getTargetPrefix,
  parseWeightInput,
} from "@/lib/utils/bag-weighing";
import { printBagStickers } from "@/lib/utils/print-bag-stickers";

export default function WeighingModePage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const receiptId = (Array.isArray(params?.id) ? params.id[0] : params?.id) as string;
  const lineId = searchParams.get("lineId") || "";
  const targetParam = parseFloat(searchParams.get("target") || "");

  const [receipt, setReceipt] = React.useState<GoodsReceiptItem | null>(null);
  const [line, setLine] = React.useState<GoodsReceiptLineItem | null>(null);
  const [productName, setProductName] = React.useState<string>("");
  const [vendorName, setVendorName] = React.useState<string>("");
  const [entries, setEntries] = React.useState<BagEntryItem[]>([]);
  const [currentIndex, setCurrentIndex] = React.useState<number>(0);

  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const inputRef = React.useRef<HTMLInputElement>(null);
  const saveBtnRef = React.useRef<HTMLButtonElement>(null);
  // Text shown in the input. Pre-filled with the configured package target prefix
  // (e.g. "25,") so staff only types the decimals ("08" -> 25,08).
  const [weightText, setWeightText] = React.useState<string>("");

  // Load GR and find matching line
  React.useEffect(() => {
    if (!receiptId) return;
    setIsLoading(true);
    procurementApi
      .getGoodsReceiptById(receiptId)
      .then(async (res) => {
        if (!res.success || !res.data) {
          throw new Error(res.message || "Gagal memuat detail LBM.");
        }
        setReceipt(res.data);

        // Find line
        const targetLine = lineId
          ? res.data.lines?.find((l) => l.id === lineId)
          : res.data.lines?.[0];

        if (!targetLine) {
          throw new Error("Baris barang tidak ditemukan.");
        }
        setLine(targetLine);

        // Load product & PO vendor name (best effort)
        const [pRes, poRes] = await Promise.allSettled([
          productsApi.list({ perPage: 200 }),
          procurementApi.listPurchaseOrders({ perPage: 100 }),
        ]);

        if (pRes.status === "fulfilled") {
          const prod = pRes.value.data?.find((p) => p.id === targetLine.productId);
          setProductName(prod?.name || `Produk #${targetLine.productId.slice(0, 8)}`);
        } else {
          setProductName(`Produk #${targetLine.productId.slice(0, 8)}`);
        }

        if (poRes.status === "fulfilled") {
          const po = poRes.value.data?.find((o) => o.id === res.data?.purchaseOrderId);
          setVendorName(po?.supplierName || "");
        }

        const bEntries = targetLine.bagEntries || [];
        setEntries(bEntries);
        setHasUnsavedChanges(false);

        // Auto jump to first unfilled bag
        const firstEmptyIdx = bEntries.findIndex((e) => e.weightActual === null);
        if (firstEmptyIdx >= 0) {
          setCurrentIndex(firstEmptyIdx);
        } else {
          setCurrentIndex(0);
        }
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : "Gagal memuat data.");
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [receiptId, lineId]);

  const targetWeight =
    line?.packageSize && line.packageSize > 0
      ? line.packageSize
      : Number.isFinite(targetParam) && targetParam > 0
      ? targetParam
      : 10;
  const targetPrefix = getTargetPrefix(targetWeight);
  const exactWeightText = formatWeightForInput(targetWeight, targetWeight);
  const targetLabel = Number.isInteger(targetWeight)
    ? String(targetWeight)
    : String(targetWeight).replace(".", ",");

  const focusInputEnd = React.useCallback(() => {
    return requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
    });
  }, []);

  // On row change: sync input text (preserving trailing zeros or default prefix), then focus caret at end
  React.useEffect(() => {
    if (isLoading || entries.length === 0) return;
    const w = entries[currentIndex]?.weightActual;
    setWeightText(formatWeightForInput(w, targetWeight));
    const rafId = focusInputEnd();
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, isLoading, entries.length, targetWeight, focusInputEnd]);

  const currentEntry = entries[currentIndex];
  const marking = computeBagMarking(currentEntry?.weightActual, targetWeight);
  const currentDiff = marking.diff;

  const updateCurrentWeight = (val: number | null, displayText: string) => {
    setWeightText(displayText);
    setHasUnsavedChanges(true);
    setEntries((prev) =>
      prev.map((e, idx) => (idx === currentIndex ? { ...e, weightActual: val } : e))
    );
  };

  // Handle weight change on current entry
  const handleWeightChange = (raw: string) => {
    const { cleaned, weight } = parseWeightInput(raw, targetPrefix);
    updateCurrentWeight(weight, cleaned);
  };

  const handleSetExact = () => {
    updateCurrentWeight(targetWeight, exactWeightText);
    focusInputEnd();
  };

  const handleResetCurrent = () => {
    updateCurrentWeight(null, targetPrefix);
    focusInputEnd();
  };

  const handlePrintCurrentSticker = () => {
    if (!receipt || !line || !currentEntry || currentEntry.weightActual === null) return;
    printBagStickers({
      receiptNo: receipt.receiptNo,
      documentCode: receipt.documentCode,
      receivedDate: receipt.receivedDate,
      deliveryNoteNo: receipt.deliveryNoteNo,
      vendorName: vendorName || undefined,
      productName,
      lotNumber: line.lotNumber,
      packageSize: targetWeight,
      totalBags: entries.length,
      entries: [currentEntry],
      defaultLayout: "thermal",
    });
  };

  const handleNext = () => {
    if (currentIndex < entries.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (currentIndex < entries.length - 1) {
        handleNext();
      } else {
        saveBtnRef.current?.focus();
      }
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      handleNext();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      handlePrev();
    }
  };

  const handleBackToDetail = () => {
    if (hasUnsavedChanges) {
      const ok = window.confirm(
        "Ada perubahan timbangan yang belum disimpan. Yakin ingin kembali tanpa menyimpan?"
      );
      if (!ok) return;
    }
    router.push(`/procurement/receipts/${receiptId}`);
  };

  // Save all entries & return
  const handleSaveAndBack = async () => {
    if (!line) return;
    setIsSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await procurementApi.saveBagEntries(receiptId, {
        lineId: line.id,
        entries: entries.map((e) => ({
          rowNumber: e.rowNumber,
          weightActual: e.weightActual,
        })),
      });

      if (!res.success) {
        throw new Error(res.message || "Gagal menyimpan timbangan.");
      }

      setHasUnsavedChanges(false);
      router.push(`/procurement/receipts/${receiptId}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setIsSaving(false);
    }
  };

  const filledCount = entries.filter((e) => e.weightActual !== null).length;
  const progressPercent = entries.length > 0 ? (filledCount / entries.length) * 100 : 0;

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-muted-foreground">
        Memuat mode penimbangan karung...
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="max-w-md mx-auto p-8 text-center space-y-4">
        <Scale className="h-10 w-10 text-slate-400 mx-auto" />
        <h2 className="text-base font-bold text-slate-800">Tabel Kemasan Belum Dibuat</h2>
        <p className="text-xs text-muted-foreground">
          Silakan kembali ke halaman detail LBM dan tentukan ukuran kemasan (kg) untuk membuat tabel
          timbangan terlebih dahulu.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push(`/procurement/receipts/${receiptId}`)}
        >
          <ArrowLeft className="h-4 w-4 mr-1.5" /> Kembali ke Detail LBM
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto p-4 sm:p-6 space-y-6 pb-20">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleBackToDetail}
          className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Detail LBM
        </Button>

        <div className="flex items-center gap-2">
          {hasUnsavedChanges && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
              Belum disimpan
            </span>
          )}
          <span className="text-xs font-mono font-semibold text-slate-500">
            {receipt?.receiptNo}
          </span>
        </div>
      </div>

      {/* Product Title */}
      <div className="text-center space-y-1">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold">
          <Scale className="h-3.5 w-3.5" /> Mode Input Satu per Satu
        </div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">{productName}</h1>
        <p className="text-xs text-muted-foreground">
          Target Kemasan: <strong>{targetLabel} kg</strong> &bull; Surat Jalan:{" "}
          <strong>{line?.weightNet} kg</strong>
        </p>
      </div>

      {/* Notification */}
      {errorMsg && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div role="status" className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Main Weighing Card */}
      <div className="bg-white border-2 border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="text-center space-y-1">
          <div className="text-xs uppercase font-bold text-brand-primary tracking-wider">
            Nomor Sak / Urut
          </div>
          <div className="text-5xl font-mono font-black text-slate-900">
            #{currentEntry?.rowNumber}
          </div>
          <div className="text-xs text-muted-foreground">
            dari <strong>{entries.length}</strong> kemasan sak
          </div>
        </div>

        {/* Big Input */}
        <div className="space-y-2.5">
          <div className="relative">
            <input
              ref={inputRef}
              type="text"
              value={weightText}
              onChange={(e) => handleWeightChange(e.target.value)}
              onFocus={(e) => {
                if (e.currentTarget.value === targetPrefix) {
                  const end = e.currentTarget.value.length;
                  e.currentTarget.setSelectionRange(end, end);
                }
              }}
              onKeyDown={handleKeyDown}
              placeholder={`${targetPrefix}00`}
              inputMode="decimal"
              autoComplete="off"
              className="w-full text-center text-4xl sm:text-5xl font-mono font-bold border-2 border-slate-300 rounded-xl px-4 py-6 text-slate-900 focus:outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/10 transition-all placeholder:text-slate-300"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">
              kg
            </span>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-[11px] gap-1 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
              onClick={handleSetExact}
            >
              <Check className="h-3 w-3" /> Pas {exactWeightText}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-[11px] gap-1 text-slate-600 border-slate-200 hover:bg-slate-50"
              onClick={handleResetCurrent}
            >
              <RotateCcw className="h-3 w-3" /> Reset ({targetPrefix})
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-[11px] gap-1 text-indigo-700 border-indigo-200 hover:bg-indigo-50"
              disabled={!currentEntry || currentEntry.weightActual === null}
              onClick={handlePrintCurrentSticker}
            >
              <Printer className="h-3 w-3" /> Cetak Stiker
            </Button>
          </div>

          <p className="text-[11px] text-center text-muted-foreground">
            Default terisi <strong>{targetPrefix}</strong> &mdash; ketik angka desimal saja (mis.{" "}
            <strong>08</strong> &rarr; {targetPrefix}08), atau biarkan kosong / ketik{" "}
            <strong>00</strong> bila pas, lalu tekan <strong>Enter</strong>
          </p>
        </div>

        {/* Nomor Kemas Highlight Panel */}
        <div
          className={`rounded-xl border-2 p-4 flex items-center justify-between gap-3 ${
            marking.status === "excess"
              ? "bg-teal-50/80 border-teal-300"
              : marking.status === "exact"
              ? "bg-emerald-50/70 border-emerald-200"
              : marking.status === "over_one_kg"
              ? "bg-amber-50/80 border-amber-300"
              : marking.status === "under"
              ? "bg-rose-50/80 border-rose-200"
              : "bg-slate-50 border-slate-200"
          }`}
        >
          <div className="space-y-0.5">
            <span className="text-[11px] uppercase font-bold tracking-wider text-slate-600 block">
              Nomor Kemas
            </span>
            <span className="text-xs text-slate-600 block">{marking.hint}</span>
          </div>
          <div className="text-right shrink-0">
            <div
              className={`font-mono font-black text-3xl sm:text-4xl leading-none ${
                marking.status === "excess"
                  ? "text-teal-800"
                  : marking.status === "exact"
                  ? "text-emerald-700"
                  : marking.status === "over_one_kg"
                  ? "text-amber-700"
                  : marking.status === "under"
                  ? "text-rose-700"
                  : "text-slate-400"
              }`}
            >
              {marking.code ?? "—"}
            </div>
            {marking.status === "exact" && (
              <span className="text-[10px] font-semibold text-emerald-700">Pas (opsional)</span>
            )}
            {(marking.status === "under" || marking.status === "over_one_kg") && (
              <span className="text-[10px] font-semibold text-slate-600">Berat penuh</span>
            )}
          </div>
        </div>

        {/* Diff Feedback */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
          <div>
            <span className="text-slate-500 block text-[11px]">Target Standar:</span>
            <span className="font-mono font-bold text-slate-800">{targetWeight.toFixed(3)} kg</span>
          </div>

          <div className="text-right">
            <span className="text-slate-500 block text-[11px]">Selisih Toleransi:</span>
            {currentDiff === null ? (
              <span className="text-slate-400 font-mono">Belum diinput</span>
            ) : (
              <span
                className={`font-mono font-bold ${
                  Math.abs(currentDiff) < 0.001
                    ? "text-emerald-600"
                    : currentDiff > 0
                    ? "text-amber-600"
                    : "text-rose-600"
                }`}
              >
                {currentDiff > 0 ? `+${currentDiff.toFixed(3)}` : currentDiff.toFixed(3)} kg
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Progress Bar & Counter */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground font-medium">
            Progress Pengisian: <strong>{filledCount}</strong> / {entries.length} kemasan
          </span>
          <span className="font-mono font-bold text-brand-primary">
            {progressPercent.toFixed(0)}%
          </span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden border">
          <div
            className="bg-brand-primary h-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Navigation Controls */}
      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="outline"
          className="h-12 text-sm font-semibold gap-1.5 border-slate-300"
          disabled={currentIndex === 0}
          onClick={handlePrev}
        >
          <ChevronLeft className="h-4 w-4" /> Sebelumnya
        </Button>

        <Button
          variant="gradient"
          className="h-12 text-sm font-semibold gap-1.5"
          disabled={currentIndex >= entries.length - 1}
          onClick={handleNext}
        >
          Berikutnya <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Save & Exit */}
      <div className="pt-2">
        <Button
          ref={saveBtnRef}
          variant="outline"
          className="w-full h-10 text-xs font-semibold gap-2 text-slate-700 border-slate-300 hover:bg-slate-50"
          onClick={handleSaveAndBack}
          disabled={isSaving}
        >
          <Save className="h-4 w-4" />
          {isSaving ? "Menyimpan Timbangan..." : "Simpan & Kembali ke Tabel Detail"}
        </Button>
      </div>
    </div>
  );
}
