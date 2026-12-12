"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus, Trash2, ArrowLeftRight, CheckCircle2, Pencil, Ban, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { StatusBadge } from "@/components/shared/status-badge";
import { usePrompt, useConfirm } from "@/components/shared/confirm-modal";
import { CashBankAccountSelect } from "@/components/finance/cash-bank-account-select";
import { PartySelect, PartySelection } from "@/components/finance/party-select";
import { PeriodLockBanner } from "@/components/finance/period-lock-banner";
import { bankingApi, BankAccountOptionItem } from "@/lib/api/banking";
import { currencyApi } from "@/lib/api/currency";
import { financeApi, AccountItem, CashVoucherItem } from "@/lib/api/finance";
import { exportCashBankVouchersToExcel } from "@/lib/utils/export-finance-excel";

interface DraftLine {
  accountCode: string;
  description: string;
  amount: number;
}

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const emptyLine = (): DraftLine => ({ accountCode: "", description: "", amount: 0 });

const KIND_LABELS: Record<string, string> = {
  cash_in: "Kas Masuk (BKM)",
  cash_out: "Kas Keluar (BKK)",
  bank_in: "Bank Masuk (BBM)",
  bank_out: "Bank Keluar (BBK)",
};

function CashBankInner() {
  const searchParams = useSearchParams();
  const prompt = usePrompt();
  const confirm = useConfirm();

  const initialTab = searchParams.get("tab");
  const [typeFilter, setTypeFilter] = React.useState<"" | "receipt" | "payment">(
    initialTab === "in" ? "receipt" : initialTab === "out" ? "payment" : ""
  );
  const [statusFilter, setStatusFilter] = React.useState<"" | "draft" | "posted" | "void">("");
  const [accountFilter, setAccountFilter] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");

  const [vouchers, setVouchers] = React.useState<CashVoucherItem[]>([]);
  const [accounts, setAccounts] = React.useState<AccountItem[]>([]);
  const [bankOptions, setBankOptions] = React.useState<BankAccountOptionItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [type, setType] = React.useState<"receipt" | "payment">("receipt");
  const [date, setDate] = React.useState(today());
  const [cashBankAccountId, setCashBankAccountId] = React.useState("");
  const [selectedAcct, setSelectedAcct] = React.useState<BankAccountOptionItem | undefined>(undefined);
  const [exchangeRate, setExchangeRate] = React.useState(1);
  const [party, setParty] = React.useState<PartySelection>({ partyType: "", partyId: "", partyName: "" });
  const [paymentMethod, setPaymentMethod] = React.useState("Transfer");
  const [referenceNo, setReferenceNo] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [lines, setLines] = React.useState<DraftLine[]>([emptyLine()]);
  const [busy, setBusy] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const loadVouchers = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeApi.listCashVouchers({
        type: typeFilter || undefined,
        status: statusFilter || undefined,
        cashBankAccountId: accountFilter || undefined,
        from: from || undefined,
        to: to || undefined,
      });
      setVouchers(res.data || []);
      setError(null);
    } catch (e) {
      setError(errText(e, "Gagal memuat voucher Kas & Bank."));
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter, accountFilter, from, to]);

  React.useEffect(() => {
    loadVouchers();
  }, [loadVouchers]);

  React.useEffect(() => {
    Promise.all([financeApi.listAccounts({ perPage: 500 }), bankingApi.listAccountOptions()])
      .then(([a, b]) => {
        setAccounts((a.data || []).filter((x) => x.isActive));
        setBankOptions(b.data || []);
      })
      .catch(() => undefined);
  }, []);

  const acctCurrency = (selectedAcct?.currency || "IDR").toUpperCase();
  const isForeign = acctCurrency !== "IDR";

  const handleSelectBankAccount = async (id: string, opt?: BankAccountOptionItem) => {
    setCashBankAccountId(id);
    setSelectedAcct(opt);
    const curr = (opt?.currency || "IDR").toUpperCase();
    if (curr === "IDR") {
      setExchangeRate(1);
    } else {
      try {
        const res = await currencyApi.convert(1, curr, date);
        setExchangeRate(res.data?.rateToBase || 16000);
      } catch {
        setExchangeRate(16000);
      }
    }
  };

  const openCreate = (defaultType: "receipt" | "payment") => {
    setEditingId(null);
    setType(defaultType);
    setDate(today());
    setCashBankAccountId("");
    setSelectedAcct(undefined);
    setExchangeRate(1);
    setParty({ partyType: "", partyId: "", partyName: "" });
    setPaymentMethod("Transfer");
    setReferenceNo("");
    setDescription("");
    setLines([emptyLine()]);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditDraft = (v: CashVoucherItem) => {
    setEditingId(v.id);
    setType(v.type);
    setDate(v.date);
    const opt = bankOptions.find((o) => o.id === v.cashBankAccountId);
    setCashBankAccountId(v.cashBankAccountId || "");
    setSelectedAcct(opt);
    setExchangeRate(v.exchangeRate || 1);
    setParty({
      partyType: v.partyType || "",
      partyId: v.partyId || "",
      partyName: v.partyName || v.counterparty || "",
    });
    setPaymentMethod(v.paymentMethod || "Transfer");
    setReferenceNo(v.referenceNo || "");
    setDescription(v.description || "");
    setLines(
      (v.lines || []).length > 0
        ? v.lines.map((l) => ({
            accountCode: l.accountCode,
            description: l.description || "",
            amount: (v.currency && v.currency !== "IDR" ? l.amountFc : l.amount) || l.amount,
          }))
        : [emptyLine()]
    );
    setFormError(null);
    setModalOpen(true);
  };

  const counterAccounts = accounts.filter(
    (a) => !a.isHeader && (!selectedAcct?.glAccountCode || a.code !== selectedAcct.glAccountCode)
  );
  const totalFC = lines.reduce((s, l) => s + (l.amount > 0 ? l.amount : 0), 0);
  const totalIDR = isForeign ? totalFC * exchangeRate : totalFC;
  const accountName = (code: string) => accounts.find((a) => a.code === code)?.name ?? "";
  const updateLine = (i: number, patch: Partial<DraftLine>) =>
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const handleSave = async (saveAsDraft: boolean) => {
    if (!cashBankAccountId) {
      setFormError("Rekening Kas / Bank wajib dipilih.");
      return;
    }
    if (isForeign && exchangeRate <= 0) {
      setFormError(`Kurs ${acctCurrency} → IDR wajib diisi.`);
      return;
    }
    if (lines.length === 0 || lines.some((l) => !l.accountCode || l.amount <= 0)) {
      setFormError("Setiap baris rincian wajib memiliki Akun Lawan dan Nominal > 0.");
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      const payload = {
        type,
        date,
        cashBankAccountId,
        cashAccountCode: selectedAcct?.glAccountCode,
        partyType: party.partyType || undefined,
        partyId: party.partyId || null,
        partyName: party.partyName || undefined,
        counterparty: party.partyName || undefined,
        description,
        exchangeRate: isForeign ? exchangeRate : 1,
        paymentMethod,
        referenceNo,
        saveAsDraft,
        lines: lines.map((l) => ({
          accountCode: l.accountCode,
          description: l.description,
          amount: l.amount,
          partyType: party.partyType || undefined,
          partyId: party.partyId || null,
          partyName: party.partyName || undefined,
        })),
      };

      let res;
      if (editingId) {
        res = await financeApi.updateCashVoucher(editingId, payload);
        if (!saveAsDraft) {
          res = await financeApi.postCashVoucher(editingId);
        }
      } else {
        res = await financeApi.createCashVoucher(payload);
      }

      setModalOpen(false);
      setNotice(
        saveAsDraft
          ? `Draft ${res.data.number} berhasil disimpan.`
          : `Voucher ${res.data.number} berhasil diposting ke Jurnal Umum & Buku Besar.`
      );
      await loadVouchers();
    } catch (e) {
      setFormError(errText(e, "Gagal menyimpan voucher Kas / Bank."));
    } finally {
      setBusy(false);
    }
  };

  const handlePost = async (v: CashVoucherItem) => {
    setBusy(true);
    setError(null);
    try {
      const res = await financeApi.postCashVoucher(v.id);
      setNotice(`Voucher ${res.data.number} berhasil diposting ke Jurnal Umum.`);
      await loadVouchers();
    } catch (e) {
      setError(errText(e, "Gagal memposting voucher."));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteDraft = async (v: CashVoucherItem) => {
    const ok = await confirm({
      title: "Hapus Draft Voucher",
      message: `Hapus draft ${v.number}?`,
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await financeApi.deleteCashVoucher(v.id);
      setNotice(`Draft ${v.number} dihapus.`);
      await loadVouchers();
    } catch (e) {
      setError(errText(e, "Gagal menghapus draft."));
    }
  };

  const handleVoid = async (v: CashVoucherItem) => {
    const reason = await prompt({
      title: `Void Voucher ${v.number}`,
      message: "Masukkan alasan pembatalan (akan membuat jurnal pembalik otomatis):",
      placeholder: "Mis. Salah input nominal / batal transfer",
      variant: "destructive",
      confirmText: "Void Voucher",
    });
    if (!reason || !reason.trim()) return;
    try {
      await financeApi.voidCashVoucher(v.id, reason.trim());
      setNotice(`Voucher ${v.number} di-void dan jurnal pembalik sudah dicatat.`);
      await loadVouchers();
    } catch (e) {
      setError(errText(e, "Gagal void voucher."));
    }
  };

  const isSourceAuto = (v: CashVoucherItem) =>
    v.sourceType && !["manual", ""].includes(v.sourceType);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kas & Bank (Masuk & Keluar)"
        description="Pencatatan BKM / BKK / BBM / BBK per rekening kas/bank/kartu kredit yang langsung mengalir ke Jurnal Umum, Buku Besar, dan Rekap Rekening."
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          disabled={vouchers.length === 0}
          onClick={() => exportCashBankVouchersToExcel(vouchers)}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel (.xlsx)
        </Button>
        <Link href="/finance/cash-bank/transfer">
          <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs">
            <ArrowLeftRight className="h-3.5 w-3.5" /> Transfer Antar Rekening
          </Button>
        </Link>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={() => openCreate("payment")}>
          <Plus className="h-3.5 w-3.5" /> Kas / Bank Keluar
        </Button>
        <Button variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-semibold" onClick={() => openCreate("receipt")}>
          <Plus className="h-3.5 w-3.5" /> Kas / Bank Masuk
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

      {/* Filter bar */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-6">
          <div className="flex gap-1 md:col-span-2">
            {(
              [
                ["", "Semua"],
                ["receipt", "Masuk"],
                ["payment", "Keluar"],
              ] as const
            ).map(([k, lbl]) => (
              <Button
                key={k || "all"}
                type="button"
                variant={typeFilter === k ? "default" : "outline"}
                size="sm"
                className="h-9 flex-1 text-xs"
                onClick={() => setTypeFilter(k)}
              >
                {lbl}
              </Button>
            ))}
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "" | "draft" | "posted" | "void")}
            className="h-9 rounded-md border border-input bg-white px-2.5 text-xs"
          >
            <option value="">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="posted">Posted</option>
            <option value="void">Void</option>
          </select>
          <CashBankAccountSelect
            value={accountFilter}
            onChange={(id) => setAccountFilter(id)}
            placeholder="Semua Rekening"
            className="h-9 text-xs"
          />
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 text-xs" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 text-xs" />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b bg-slate-50 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">No. Bukti</th>
                <th className="px-4 py-3 font-semibold">Tanggal</th>
                <th className="px-4 py-3 font-semibold">Jenis / Rekening</th>
                <th className="px-4 py-3 font-semibold">Pihak & Keterangan</th>
                <th className="px-4 py-3 font-semibold text-right">Nominal</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    Memuat transaksi Kas & Bank...
                  </td>
                </tr>
              ) : vouchers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    Belum ada transaksi Kas & Bank sesuai filter.
                  </td>
                </tr>
              ) : (
                vouchers.map((v) => {
                  const st = v.voided ? "void" : v.status || (v.posted ? "posted" : "draft");
                  const curr = (v.currency || "IDR").toUpperCase();
                  const acct = bankOptions.find((b) => b.id === v.cashBankAccountId);
                  return (
                    <tr key={v.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-mono font-bold text-brand-primary">
                        {v.number}
                        {v.sourceNo && <div className="text-[10px] font-normal text-muted-foreground">Ref: {v.sourceNo}</div>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{v.date}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {(v.kind && KIND_LABELS[v.kind]) || (v.type === "receipt" ? "Kas/Bank Masuk" : "Kas/Bank Keluar")}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {acct ? acct.name : `COA ${v.cashAccountCode}`}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{v.partyName || v.counterparty || "-"}</div>
                        <div className="text-[11px] text-muted-foreground line-clamp-1">{v.description}</div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {curr !== "IDR" && (v.totalFc || 0) > 0 ? (
                          <div>
                            <div className="font-semibold">
                              <MoneyDisplay amount={v.totalFc || 0} currency={curr} />
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              <MoneyDisplay amount={v.total} currency="IDR" />
                            </div>
                          </div>
                        ) : (
                          <MoneyDisplay amount={v.total} currency="IDR" />
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={st === "void" ? "cancelled" : st === "posted" ? "completed" : "draft"}
                          label={st.toUpperCase()}
                        />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex justify-end gap-1">
                          {st === "draft" && (
                            <>
                              <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => openEditDraft(v)}>
                                <Pencil className="h-3 w-3" /> Edit
                              </Button>
                              <Button
                                type="button"
                                variant="gradient"
                                size="sm"
                                className="h-7 gap-1 text-xs"
                                disabled={busy}
                                onClick={() => handlePost(v)}
                              >
                                <CheckCircle2 className="h-3 w-3" /> Posting
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs text-rose-600"
                                onClick={() => handleDeleteDraft(v)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </>
                          )}
                          {st === "posted" && !isSourceAuto(v) && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1 text-xs text-rose-600"
                              onClick={() => handleVoid(v)}
                            >
                              <Ban className="h-3 w-3" /> Void
                            </Button>
                          )}
                          {st === "posted" && isSourceAuto(v) && (
                            <span className="text-[10px] text-muted-foreground" title="Batalkan dari modul Invoice terkait">
                              Auto ({v.sourceType})
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {editingId ? "Edit Draft Kas / Bank" : type === "receipt" ? "Catat Kas / Bank Masuk" : "Catat Kas / Bank Keluar"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-xs">
            <PeriodLockBanner date={date} />
            {formError && (
              <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-2.5 text-rose-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold">Arus Dana *</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={type === "receipt" ? "default" : "outline"}
                    className="h-9 text-xs"
                    onClick={() => setType("receipt")}
                  >
                    Masuk (Debit)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={type === "payment" ? "default" : "outline"}
                    className="h-9 text-xs"
                    onClick={() => setType("payment")}
                  >
                    Keluar (Kredit)
                  </Button>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Tanggal *</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 text-xs" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Metode Pembayaran</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs"
                >
                  <option value="Transfer">Transfer Bank</option>
                  <option value="Tunai">Tunai / Kas</option>
                  <option value="Giro">Cek / Giro</option>
                  <option value="Kartu Kredit">Kartu Kredit</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold">Rekening Kas / Bank / Kartu Kredit *</label>
                <CashBankAccountSelect
                  value={cashBankAccountId}
                  options={bankOptions}
                  onChange={handleSelectBankAccount}
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">No. Referensi Bank / Bukti</label>
                <Input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="Mis. TRF-1234" />
              </div>
            </div>

            {isForeign && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="mb-1 block font-semibold">Kurs {acctCurrency} → IDR *</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={exchangeRate || ""}
                    onChange={(e) => setExchangeRate(parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className="sm:col-span-2 text-xs">
                  Total Rekening: <strong>{acctCurrency} {totalFC.toLocaleString("id-ID", { maximumFractionDigits: 2 })}</strong>{" "}
                  (Buku Besar IDR: <strong><MoneyDisplay amount={totalIDR} currency="IDR" /></strong>)
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block font-semibold">Pihak Terkait (Customer / Supplier / Karyawan / Pihak Lain)</label>
              <PartySelect partyType={party.partyType} partyId={party.partyId} partyName={party.partyName} onChange={setParty} />
            </div>

            <div>
              <label className="mb-1 block font-semibold">Keterangan Umum</label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mis. Terima pelunasan / Dana talangan Bu Ela / Bayar KBKP"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Rincian Akun Lawan ({acctCurrency})</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 text-xs"
                  onClick={() => setLines((prev) => [...prev, emptyLine()])}
                >
                  <Plus className="h-3 w-3" /> Tambah Baris
                </Button>
              </div>
              <div className="space-y-2">
                {lines.map((l, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2 sm:p-0 rounded-lg border sm:border-0 border-border/60 bg-slate-50/40 sm:bg-transparent">
                    <div className="sm:col-span-5">
                      <select
                        value={l.accountCode}
                        onChange={(e) => updateLine(idx, { accountCode: e.target.value })}
                        className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs"
                      >
                        <option value="">-- Pilih Akun COA --</option>
                        {counterAccounts.map((a) => (
                          <option key={a.id} value={a.code}>
                            {a.code} - {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <Input
                        value={l.description}
                        onChange={(e) => updateLine(idx, { description: e.target.value })}
                        placeholder={l.accountCode ? accountName(l.accountCode) : "Keterangan baris"}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-2 sm:contents">
                      <div className="flex-1 sm:col-span-2">
                        <Input
                          type="number"
                          min={0}
                          step={isForeign ? "0.01" : "1"}
                          value={l.amount || ""}
                          onChange={(e) => updateLine(idx, { amount: parseFloat(e.target.value) || 0 })}
                          placeholder="0"
                          className="h-9 text-xs text-right"
                        />
                      </div>
                      <div className="sm:col-span-1 text-right shrink-0">
                        {lines.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-rose-600"
                            onClick={() => setLines((prev) => prev.filter((_, j) => j !== idx))}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex justify-end border-t pt-2 text-xs font-semibold">
                Total ({acctCurrency}):{" "}
                <span className="ml-2 text-brand-primary">
                  <MoneyDisplay amount={totalFC} currency={acctCurrency} />
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => handleSave(true)}>
              Simpan Draft
            </Button>
            <Button type="button" variant="gradient" size="sm" disabled={busy} onClick={() => handleSave(false)}>
              {busy ? "Memproses..." : "Simpan & Posting ke Jurnal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function CashBankPage() {
  return (
    <React.Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Memuat Kas & Bank...</div>}>
      <CashBankInner />
    </React.Suspense>
  );
}
