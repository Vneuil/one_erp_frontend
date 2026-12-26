"use client";

import * as React from "react";
import { AlertTriangle, Lock, ArrowRight, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import {
  bankingApi,
  BankAccountItem,
  CurrencyChangeImpact,
  ReplaceCurrencyAccountResult,
} from "@/lib/api/banking";

const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function suggestPrefix(oldPrefix: string, targetCurrency: string): string {
  const clean = (oldPrefix || "REK").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const curr = targetCurrency.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const base = clean.endsWith(curr) ? clean : clean.slice(0, Math.max(1, 12 - curr.length));
  return `${base}${curr}`.slice(0, 12);
}

export interface CurrencyRevisionWarningModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: BankAccountItem | null;
  impact: CurrencyChangeImpact | null;
  onContinueRevision: () => void;
  onReplaced: (result: ReplaceCurrencyAccountResult) => void;
}

export function CurrencyRevisionWarningModal({
  open,
  onOpenChange,
  account,
  impact,
  onContinueRevision,
  onReplaced,
}: CurrencyRevisionWarningModalProps) {
  const [showReplaceForm, setShowReplaceForm] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newCode, setNewCode] = React.useState("");
  const [newPrefix, setNewPrefix] = React.useState("");
  const [newAccountNumber, setNewAccountNumber] = React.useState("");
  const [newAccountHolder, setNewAccountHolder] = React.useState("");
  const [newBranch, setNewBranch] = React.useState("");
  const [openingAmount, setOpeningAmount] = React.useState(0);
  const [openingRate, setOpeningRate] = React.useState(16000);
  const [openingDate, setOpeningDate] = React.useState("2026-12-01");
  const [deactivateReason, setDeactivateReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open || !account || !impact) return;
    setShowReplaceForm(!impact.canRevise);
    setFormError(null);
    const target = impact.targetCurrency;
    const prefix = suggestPrefix(account.voucherPrefix || account.code || "REK", target);
    setNewName(`${account.name || account.bankName} (${target})`);
    setNewCode(prefix);
    setNewPrefix(prefix);
    setNewAccountNumber(account.accountNumber || "");
    setNewAccountHolder(account.accountHolder || "");
    setNewBranch(account.branch || "");
    setOpeningAmount(0);
    setOpeningRate(target === "IDR" ? 1 : target === "USD" ? 16000 : 1);
    setOpeningDate(new Date().toISOString().slice(0, 10));
    setDeactivateReason(
      `Pergantian mata uang ${impact.currentCurrency} → ${target} (historis periode tutup buku dikunci)`
    );
  }, [open, account, impact]);

  if (!account || !impact) return null;

  const isIDR = impact.targetCurrency === "IDR";

  const handleReplace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPrefix.trim()) {
      setFormError("Nama rekening dan prefix nomor bukti wajib diisi.");
      return;
    }
    if (!isIDR && openingAmount > 0 && openingRate <= 0) {
      setFormError("Kurs saldo awal wajib diisi untuk mata uang asing.");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await bankingApi.replaceCurrencyAccount(account.id, {
        type: account.type,
        bankId: account.bankId || null,
        bankName: account.bankName,
        name: newName.trim(),
        code: (newCode || newPrefix).trim().toUpperCase(),
        voucherPrefix: newPrefix.trim().toUpperCase(),
        accountNumber: newAccountNumber.trim(),
        accountHolder: newAccountHolder.trim(),
        branch: newBranch.trim(),
        currency: impact.targetCurrency,
        openingDate,
        openingBalance: isIDR ? openingAmount : Math.round(openingAmount * openingRate * 100) / 100,
        openingBalanceFc: openingAmount,
        openingRate: isIDR ? 1 : openingRate,
        deactivateReason: deactivateReason.trim(),
      });
      onReplaced(res.data);
      onOpenChange(false);
    } catch (err) {
      setFormError(errText(err, "Gagal menonaktifkan rekening lama & membuat rekening baru."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModal
      open={open}
      onOpenChange={onOpenChange}
      size={showReplaceForm ? "lg" : "md"}
      title={
        <div className="flex items-center gap-2 text-base font-bold">
          {impact.canRevise ? (
            <>
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <span>Peringatan Perubahan Mata Uang</span>
            </>
          ) : (
            <>
              <Lock className="h-5 w-5 text-rose-600" />
              <span>Historis Periode Tutup Buku Terkunci</span>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        {/* Main warning banner */}
        {impact.canRevise ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-amber-900">
            <p className="text-sm font-bold">
              Data dipakai di {impact.totalCount} data
            </p>
            <p className="mt-1 leading-relaxed">
              Rekening <strong>{account.name}</strong> ({account.accountNumber || account.code}) saat ini bermata uang{" "}
              <strong>{impact.currentCurrency}</strong> dan akan diubah menjadi{" "}
              <strong>{impact.targetCurrency}</strong>. Jika dilanjutkan, Anda akan diarahkan ke halaman revisi untuk
              memperbarui seluruh <strong>{impact.totalCount} data</strong> terkait.
            </p>
            <p className="mt-1.5 text-[11px] text-amber-800">
              Mata uang rekening di database <strong>belum berubah</strong> sampai seluruh revisi selesai divalidasi dan diterapkan.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-rose-900">
            <p className="text-sm font-bold">
              Data dipakai di {impact.totalCount} data ({impact.closedPeriodTxCount} di Periode Tutup Buku)
            </p>
            <p className="mt-1 leading-relaxed">
              Rekening <strong>{account.name}</strong> memiliki transaksi yang sudah tercatat pada periode Tutup Buku:{" "}
              <span className="font-mono font-semibold">{impact.closedPeriods.join(", ")}</span>.
              Untuk menjaga keutuhan Buku Besar, Neraca Saldo, dan Jurnal Penutup historis, mata uang rekening lama{" "}
              <strong>tidak dapat diubah</strong>.
            </p>
            <p className="mt-1.5 text-[11px] text-rose-800">
              Solusi (Opsi 2): <strong>nonaktifkan rekening {impact.currentCurrency} lama</strong> dan{" "}
              <strong>buat rekening baru {impact.targetCurrency}</strong> dengan nomor rekening yang sama.
            </p>
          </div>
        )}

        {/* Category Breakdown */}
        <div>
          <p className="mb-2 font-semibold text-foreground">Ringkasan data yang menggunakan rekening ini:</p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {impact.summaryByCategory.map((cat) => (
              <div
                key={cat.category}
                className="flex items-center justify-between rounded-md border border-border bg-slate-50 px-2.5 py-1.5"
              >
                <span className="text-foreground">{cat.label}</span>
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                    {cat.count}
                  </span>
                  {cat.closedCount > 0 && (
                    <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                      {cat.closedCount} tutup buku
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Option 2 Form: Deactivate old + Create new */}
        {!impact.canRevise && showReplaceForm && (
          <form id="replace-currency-form" onSubmit={handleReplace} className="space-y-3 rounded-lg border border-border bg-white p-3.5">
            <div className="flex items-center gap-1.5 border-b border-border pb-2 text-xs font-bold text-foreground">
              <PlusCircle className="h-4 w-4 text-brand-primary" />
              <span>Form Rekening Baru ({impact.targetCurrency}) — Rekening Lama Akan Dinonaktifkan</span>
            </div>

            {formError && (
              <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-2 text-rose-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold">Nama Rekening Baru *</label>
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Nomor Rekening</label>
                <Input value={newAccountNumber} onChange={(e) => setNewAccountNumber(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Prefix Penomoran Bukti Baru *</label>
                <Input
                  value={newPrefix}
                  onChange={(e) => setNewPrefix(e.target.value.toUpperCase())}
                  required
                />
                <p className="mt-0.5 text-[10px] text-muted-foreground">Harus berbeda dari prefix lama ({account.voucherPrefix})</p>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Kode Singkat Baru</label>
                <Input value={newCode} onChange={(e) => setNewCode(e.target.value.toUpperCase())} />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Atas Nama</label>
                <Input value={newAccountHolder} onChange={(e) => setNewAccountHolder(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Cabang</label>
                <Input value={newBranch} onChange={(e) => setNewBranch(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 rounded-md border border-border bg-slate-50 p-2.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] text-muted-foreground">
                  Saldo Awal ({impact.targetCurrency})
                </label>
                <Input
                  type="number"
                  step={isIDR ? "1" : "0.01"}
                  value={openingAmount || ""}
                  onChange={(e) => setOpeningAmount(parseFloat(e.target.value) || 0)}
                />
              </div>
              {!isIDR && (
                <div>
                  <label className="mb-1 block text-[11px] text-muted-foreground">Kurs Awal</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={openingRate || ""}
                    onChange={(e) => setOpeningRate(parseFloat(e.target.value) || 0)}
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-[11px] text-muted-foreground">Tgl Saldo Awal</label>
                <Input type="date" value={openingDate} onChange={(e) => setOpeningDate(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold">Alasan Penggantian (Audit Log)</label>
              <Input value={deactivateReason} onChange={(e) => setDeactivateReason(e.target.value)} />
            </div>
          </form>
        )}

        <GlobalModalFooter className="pt-2">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={submitting}>
            Batal
          </Button>
          {impact.canRevise ? (
            <Button type="button" variant="gradient" size="sm" className="gap-1.5" onClick={onContinueRevision}>
              Lanjutkan Perubahan <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button type="submit" form="replace-currency-form" variant="gradient" size="sm" disabled={submitting}>
              {submitting ? "Memproses..." : `Nonaktifkan & Buat Rekening Baru (${impact.targetCurrency})`}
            </Button>
          )}
        </GlobalModalFooter>
      </div>
    </GlobalModal>
  );
}
