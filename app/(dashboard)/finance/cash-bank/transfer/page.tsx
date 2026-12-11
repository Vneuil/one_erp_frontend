"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeftRight, Plus, CheckCircle2, Ban, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { StatusBadge } from "@/components/shared/status-badge";
import { usePrompt } from "@/components/shared/confirm-modal";
import { CashBankAccountSelect } from "@/components/finance/cash-bank-account-select";
import { PeriodLockBanner } from "@/components/finance/period-lock-banner";
import { bankingApi, BankAccountOptionItem } from "@/lib/api/banking";
import { currencyApi } from "@/lib/api/currency";
import { financeApi, CashBankTransferItem } from "@/lib/api/finance";
import { exportCashBankTransfersToExcel } from "@/lib/utils/export-finance-excel";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export default function CashBankTransferPage() {
  const prompt = usePrompt();
  const [items, setItems] = React.useState<CashBankTransferItem[]>([]);
  const [options, setOptions] = React.useState<BankAccountOptionItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [open, setOpen] = React.useState(false);
  const [date, setDate] = React.useState(today());
  const [fromId, setFromId] = React.useState("");
  const [toId, setToId] = React.useState("");
  const [fromAmount, setFromAmount] = React.useState(0);
  const [fromRate, setFromRate] = React.useState(1);
  const [toAmount, setToAmount] = React.useState(0);
  const [toRate, setToRate] = React.useState(1);
  const [bankFeeIdr, setBankFeeIdr] = React.useState(0);
  const [description, setDescription] = React.useState("");
  const [referenceNo, setReferenceNo] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, optRes] = await Promise.all([financeApi.listTransfers(), bankingApi.listAccountOptions()]);
      setItems(tRes.data || []);
      setOptions(optRes.data || []);
      setError(null);
    } catch (e) {
      setError(errText(e, "Gagal memuat daftar transfer kas/bank."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const fromAcct = options.find((o) => o.id === fromId);
  const toAcct = options.find((o) => o.id === toId);
  const fromCurr = (fromAcct?.currency || "IDR").toUpperCase();
  const toCurr = (toAcct?.currency || "IDR").toUpperCase();
  const isCrossCurrency = fromAcct && toAcct && fromCurr !== toCurr;

  const fetchDefaultRate = async (curr: string, setter: (n: number) => void) => {
    if (curr === "IDR") {
      setter(1);
      return;
    }
    try {
      const r = await currencyApi.convert(1, curr, date);
      setter(r.data?.rateToBase || 16000);
    } catch {
      setter(16000);
    }
  };

  const fromIdr = fromAmount * (fromCurr === "IDR" ? 1 : fromRate);
  const toIdr = isCrossCurrency
    ? toCurr === "IDR"
      ? toAmount
      : toAmount * toRate
    : fromCurr === "IDR"
      ? fromAmount
      : fromIdr;
  const fxDiff = toIdr - fromIdr;

  const openModal = () => {
    setDate(today());
    setFromId("");
    setToId("");
    setFromAmount(0);
    setFromRate(1);
    setToAmount(0);
    setToRate(1);
    setBankFeeIdr(0);
    setDescription("");
    setReferenceNo("");
    setFormError(null);
    setOpen(true);
  };

  const handleSave = async (saveAsDraft: boolean) => {
    if (!fromId || !toId) {
      setFormError("Rekening asal dan rekening tujuan wajib dipilih.");
      return;
    }
    if (fromId === toId) {
      setFormError("Rekening asal dan tujuan tidak boleh sama.");
      return;
    }
    if (fromAmount <= 0) {
      setFormError("Nominal transfer harus lebih dari 0.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const res = await financeApi.createTransfer({
        date,
        fromAccountId: fromId,
        toAccountId: toId,
        fromAmountFc: fromAmount,
        fromRate: fromCurr === "IDR" ? 1 : fromRate,
        toAmountFc: isCrossCurrency ? toAmount : fromAmount,
        toRate: toCurr === "IDR" ? 1 : isCrossCurrency ? toRate : fromRate,
        bankFeeIdr,
        description,
        referenceNo,
        saveAsDraft,
      });
      setOpen(false);
      setNotice(
        saveAsDraft
          ? `Draft transfer ${res.data.number} disimpan.`
          : `Transfer ${res.data.number} diposting ke Jurnal Umum.`
      );
      await load();
    } catch (e) {
      setFormError(errText(e, "Gagal menyimpan transfer."));
    } finally {
      setBusy(false);
    }
  };

  const handlePost = async (t: CashBankTransferItem) => {
    setBusy(true);
    try {
      await financeApi.postTransfer(t.id);
      setNotice(`Transfer ${t.number} berhasil diposting ke Jurnal Umum.`);
      await load();
    } catch (e) {
      setError(errText(e, "Gagal memposting transfer."));
    } finally {
      setBusy(false);
    }
  };

  const handleVoid = async (t: CashBankTransferItem) => {
    const reason = await prompt({
      title: `Void Transfer ${t.number}`,
      message: "Masukkan alasan pembatalan transfer:",
      variant: "destructive",
      confirmText: "Void Transfer",
    });
    if (!reason || !reason.trim()) return;
    try {
      await financeApi.voidTransfer(t.id, reason.trim());
      setNotice(`Transfer ${t.number} telah di-void.`);
      await load();
    } catch (e) {
      setError(errText(e, "Gagal void transfer."));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transfer / Mutasi Antar Kas & Bank"
        description="Pemindahan dana internal antar rekening (termasuk tukar valas USD ↔ IDR beserta selisih kurs & biaya admin bank)."
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          disabled={items.length === 0}
          onClick={() => exportCashBankTransfersToExcel(items)}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel (.xlsx)
        </Button>
        <Link href="/finance/cash-bank">
          <Button variant="outline" size="sm" className="h-9 text-xs">
            Kembali ke Kas & Bank
          </Button>
        </Link>
        <Button variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-semibold" onClick={openModal}>
          <Plus className="h-3.5 w-3.5" /> Buat Transfer Dana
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

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b bg-slate-50 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">No. Transfer</th>
                <th className="px-4 py-3 font-semibold">Tanggal</th>
                <th className="px-4 py-3 font-semibold">Dari Rekening</th>
                <th className="px-4 py-3 font-semibold">Ke Rekening</th>
                <th className="px-4 py-3 font-semibold text-right">Biaya Admin</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    Memuat data transfer...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    Belum ada transaksi transfer antar rekening.
                  </td>
                </tr>
              ) : (
                items.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono font-bold text-brand-primary">{t.number}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{t.date}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{t.fromAccountName}</div>
                      <div className="text-[11px] text-muted-foreground">
                        <MoneyDisplay amount={t.fromAmountFc} currency={t.fromCurrency || "IDR"} />
                        {t.fromCurrency !== "IDR" && ` (≈ Rp ${t.fromAmountIdr.toLocaleString("id-ID")})`}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{t.toAccountName}</div>
                      <div className="text-[11px] text-muted-foreground">
                        <MoneyDisplay amount={t.toAmountFc} currency={t.toCurrency || "IDR"} />
                        {t.toCurrency !== "IDR" && ` (≈ Rp ${t.toAmountIdr.toLocaleString("id-ID")})`}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <MoneyDisplay amount={t.bankFeeIdr || 0} currency="IDR" />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={t.status === "void" ? "cancelled" : t.status === "posted" ? "completed" : "draft"}
                        label={t.status.toUpperCase()}
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {t.status === "draft" && (
                        <Button type="button" variant="gradient" size="sm" className="h-7 gap-1 text-xs" disabled={busy} onClick={() => handlePost(t)}>
                          <CheckCircle2 className="h-3 w-3" /> Posting
                        </Button>
                      )}
                      {t.status === "posted" && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 text-xs text-rose-600"
                          onClick={() => handleVoid(t)}
                        >
                          <Ban className="h-3 w-3" /> Void
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <ArrowLeftRight className="h-4 w-4 text-brand-primary" /> Transfer Dana Antar Rekening
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3.5 text-xs">
            <PeriodLockBanner date={date} />
            {formError && (
              <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-2.5 text-rose-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold">Tanggal Transfer *</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block font-semibold">No. Referensi</label>
                <Input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="Mis. TRF-001" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border p-3 space-y-2">
                <label className="block font-semibold text-rose-700">Dari Rekening (Keluar) *</label>
                <CashBankAccountSelect
                  value={fromId}
                  options={options}
                  excludeId={toId}
                  onChange={(id, o) => {
                    setFromId(id);
                    fetchDefaultRate((o?.currency || "IDR").toUpperCase(), setFromRate);
                  }}
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-muted-foreground">Nominal Keluar ({fromCurr})</label>
                    <Input
                      type="number"
                      step={fromCurr === "IDR" ? "1" : "0.01"}
                      value={fromAmount || ""}
                      onChange={(e) => setFromAmount(parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  {fromCurr !== "IDR" && (
                    <div>
                      <label className="mb-1 block text-[11px] text-muted-foreground">Kurs {fromCurr}</label>
                      <Input
                        type="number"
                        step="0.01"
                        value={fromRate || ""}
                        onChange={(e) => setFromRate(parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-lg border p-3 space-y-2">
                <label className="block font-semibold text-emerald-700">Ke Rekening (Masuk) *</label>
                <CashBankAccountSelect
                  value={toId}
                  options={options}
                  excludeId={fromId}
                  onChange={(id, o) => {
                    setToId(id);
                    fetchDefaultRate((o?.currency || "IDR").toUpperCase(), setToRate);
                  }}
                />
                {isCrossCurrency ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-muted-foreground">Diterima ({toCurr})</label>
                      <Input
                        type="number"
                        step={toCurr === "IDR" ? "1" : "0.01"}
                        value={toAmount || ""}
                        onChange={(e) => setToAmount(parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    {toCurr !== "IDR" && (
                      <div>
                        <label className="mb-1 block text-[11px] text-muted-foreground">Kurs {toCurr}</label>
                        <Input
                          type="number"
                          step="0.01"
                          value={toRate || ""}
                          onChange={(e) => setToRate(parseFloat(e.target.value) || 0)}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground pt-2">
                    Nominal masuk sama: <MoneyDisplay amount={fromAmount} currency={fromCurr} />
                  </p>
                )}
              </div>
            </div>

            {isCrossCurrency && toAmount > 0 && fromAmount > 0 && (
              <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs">
                Keluar: <MoneyDisplay amount={fromIdr} currency="IDR" /> → Masuk:{" "}
                <MoneyDisplay amount={toIdr} currency="IDR" /> •{" "}
                {Math.abs(fxDiff) < 0.01 ? (
                  "Tidak ada selisih kurs."
                ) : fxDiff > 0 ? (
                  <span className="font-semibold text-emerald-700">
                    Laba Selisih Kurs (4310): <MoneyDisplay amount={fxDiff} currency="IDR" />
                  </span>
                ) : (
                  <span className="font-semibold text-rose-700">
                    Rugi Selisih Kurs (5910): <MoneyDisplay amount={Math.abs(fxDiff)} currency="IDR" />
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold">Biaya Admin Bank (IDR → 5920)</label>
                <Input
                  type="number"
                  min={0}
                  value={bankFeeIdr || ""}
                  onChange={(e) => setBankFeeIdr(parseFloat(e.target.value) || 0)}
                  placeholder="0"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Keterangan</label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Mis. Tarik USD ke Kas Operasional" />
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => handleSave(true)}>
              Simpan Draft
            </Button>
            <Button type="button" variant="gradient" size="sm" disabled={busy} onClick={() => handleSave(false)}>
              {busy ? "Memproses..." : "Simpan & Posting"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
