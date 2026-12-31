"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { BookOpen, Plus, Trash2, CheckCircle2, RotateCcw, ChevronDown, ChevronRight, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { StatusBadge } from "@/components/shared/status-badge";
import { useConfirm } from "@/components/shared/confirm-modal";
import { PeriodLockBanner } from "@/components/finance/period-lock-banner";
import { PartySelect, PartySelection } from "@/components/finance/party-select";
import { describeSource } from "@/lib/utils/finance-source";
import { financeApi, AccountItem, JournalEntryItem } from "@/lib/api/finance";
import { exportJournalEntriesToExcel } from "@/lib/utils/export-finance-excel";
import { todayStamp } from "@/lib/utils/excel-helpers";

interface DraftJournalLine {
  accountId: string;
  debit: number;
  credit: number;
  description: string;
  party: PartySelection;
}

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const emptyJLine = (): DraftJournalLine => ({
  accountId: "",
  debit: 0,
  credit: 0,
  description: "",
  party: { partyType: "", partyId: "", partyName: "" },
});

const JOURNAL_TYPES = [
  { value: "", label: "Semua Jenis Jurnal" },
  { value: "JM", label: "JM — Jurnal Memorial / Umum" },
  { value: "KM", label: "KM — Kas Masuk" },
  { value: "KK", label: "KK — Kas Keluar" },
  { value: "BM", label: "BM — Bank Masuk" },
  { value: "BK", label: "BK — Bank Keluar" },
  { value: "TRF", label: "TRF — Transfer Kas/Bank" },
  { value: "ND", label: "ND — Nota Debit" },
  { value: "NK", label: "NK — Nota Kredit" },
  { value: "SI", label: "SI — Faktur Penjualan" },
  { value: "PI", label: "PI — Faktur Pembelian" },
  { value: "SR", label: "SR — Retur Penjualan" },
  { value: "PR", label: "PR — Retur Pembelian" },
  { value: "AUTO", label: "AUTO — Jurnal Otomatis Modul" },
  { value: "OB", label: "OB — Saldo Awal" },
  { value: "CL", label: "CL — Jurnal Penutup" },
];

function JournalEntriesInner() {
  const searchParams = useSearchParams();
  const confirm = useConfirm();

  const initialType = searchParams.get("type") || "";
  const [journalType, setJournalType] = React.useState(initialType);
  const [statusFilter, setStatusFilter] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");

  const [journals, setJournals] = React.useState<JournalEntryItem[]>([]);
  const [accounts, setAccounts] = React.useState<AccountItem[]>([]);
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  // Create modal
  const [open, setOpen] = React.useState(false);
  const [date, setDate] = React.useState(today());
  const [voucherNumber, setVoucherNumber] = React.useState("");
  const [memo, setMemo] = React.useState("");
  const [referenceNo, setReferenceNo] = React.useState("");
  const [lines, setLines] = React.useState<DraftJournalLine[]>([emptyJLine(), emptyJLine()]);
  const [busy, setBusy] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [editingVoucherId, setEditingVoucherId] = React.useState<string | null>(null);
  const [editingVoucherValue, setEditingVoucherValue] = React.useState("");
  const [savingVoucher, setSavingVoucher] = React.useState(false);

  React.useEffect(() => {
    setJournalType(searchParams.get("type") || "");
    const entryId = searchParams.get("entryId");
    if (entryId) {
      setExpanded((p) => ({ ...p, [entryId]: true }));
    }
  }, [searchParams]);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeApi.listJournalEntries({
        perPage: 100,
        journalType: journalType || undefined,
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        from: from || undefined,
        to: to || undefined,
      });
      setJournals(res.data || []);
      setError(null);
    } catch (e) {
      setError(errText(e, "Gagal memuat Jurnal Umum."));
    } finally {
      setLoading(false);
    }
  }, [journalType, statusFilter, search, from, to]);

  React.useEffect(() => {
    load();
  }, [load]);

  React.useEffect(() => {
    financeApi
      .listAccounts({ perPage: 500 })
      .then((res) => setAccounts((res.data || []).filter((a) => a.isActive && !a.isHeader)))
      .catch(() => undefined);
  }, []);

  const acctMap = React.useMemo(() => {
    const m = new Map<string, AccountItem>();
    for (const a of accounts) m.set(a.id, a);
    return m;
  }, [accounts]);

  const totalDebit = lines.reduce((s, l) => s + (l.debit || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + (l.credit || 0), 0);
  const diff = Math.abs(totalDebit - totalCredit);
  const isBalanced = totalDebit > 0 && diff < 0.01;

  const updateLine = (i: number, patch: Partial<DraftJournalLine>) =>
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const handleCreate = async (autoPost: boolean) => {
    if (!memo.trim()) {
      setFormError("Memo / keterangan jurnal wajib diisi.");
      return;
    }
    if (lines.length < 2 || lines.some((l) => !l.accountId || (l.debit <= 0 && l.credit <= 0))) {
      setFormError("Minimal 2 baris dan setiap baris wajib memiliki akun & nominal Debit atau Kredit.");
      return;
    }
    if (!isBalanced) {
      setFormError("Total Debit dan Total Kredit harus seimbang (balance).");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const res = await financeApi.createJournalEntry({
        date,
        voucherNumber: voucherNumber.trim() || undefined,
        memo: memo.trim(),
        referenceNo: referenceNo.trim() || undefined,
        journalType: "JM",
        autoPost,
        lines: lines.map((l) => ({
          accountId: l.accountId,
          debit: l.debit,
          credit: l.credit,
          description: l.description,
          partyType: l.party.partyType || undefined,
          partyId: l.party.partyId || null,
          partyName: l.party.partyName || undefined,
        })),
      });
      setOpen(false);
      setVoucherNumber("");
      setMemo("");
      setReferenceNo("");
      setLines([emptyJLine(), emptyJLine()]);
      setNotice(
        autoPost
          ? `Jurnal ${res.data.entryNumber} diposting ke Buku Besar & Neraca Saldo.`
          : `Draft jurnal ${res.data.entryNumber} berhasil disimpan.`
      );
      await load();
    } catch (e) {
      setFormError(errText(e, "Gagal menyimpan jurnal."));
    } finally {
      setBusy(false);
    }
  };

  const saveReferenceNo = async (je: JournalEntryItem, input: HTMLInputElement) => {
    const value = input.value.trim();
    if (value === (je.referenceNo || "")) return;
    try {
      await financeApi.setJournalReferenceNo(je.id, value);
      setJournals((prev) => prev.map((j) => (j.id === je.id ? { ...j, referenceNo: value } : j)));
      setError(null);
    } catch (e) {
      input.value = je.referenceNo || "";
      setError(errText(e, "Gagal menyimpan nomor bukti."));
    }
  };

  const handlePost = async (je: JournalEntryItem) => {
    try {
      await financeApi.postJournalEntry(je.id);
      setNotice(`Jurnal ${je.entryNumber} berhasil diposting ke Buku Besar.`);
      await load();
    } catch (e) {
      setError(errText(e, "Gagal memposting jurnal."));
    }
  };

  const handleDeleteDraft = async (je: JournalEntryItem) => {
    const ok = await confirm({
      title: "Hapus Draft Jurnal",
      message: `Yakin ingin menghapus draft jurnal "${je.entryNumber}"? Data yang dihapus tidak bisa dikembalikan.`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await financeApi.deleteJournalEntry(je.id);
      setNotice(`Draft jurnal ${je.entryNumber} berhasil dihapus.`);
      await load();
    } catch (e) {
      setError(errText(e, "Gagal menghapus draft jurnal."));
    }
  };

  const handleReverse = async (je: JournalEntryItem) => {
    const ok = await confirm({
      title: `Balik (Reverse) Jurnal ${je.entryNumber}`,
      message: "Buat jurnal pembalik otomatis untuk jurnal ini?",
      variant: "destructive",
      confirmText: "Buat Jurnal Pembalik",
    });
    if (!ok) return;
    try {
      const res = await financeApi.reverseJournalEntry(je.id);
      setNotice(`Jurnal pembalik ${res.data.entryNumber} telah dibuat dan diposting.`);
      await load();
    } catch (e) {
      setError(errText(e, "Gagal membalik jurnal."));
    }
  };

  const isJMView = journalType === "JM";

  return (
    <div className="space-y-6">
      <PageHeader
        title={isJMView ? "Jurnal Memorial / Penyesuaian (JM)" : "Jurnal Umum (General Journal)"}
        description="Seluruh pencatatan double-entry dari Kas/Bank, Nota Debit/Kredit, Invoice, Pembayaran, dan Jurnal Memorial manual yang otomatis masuk ke Buku Besar."
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          disabled={journals.length === 0}
          onClick={() => {
            const filterParts = [
              journalType ? `Jenis: ${journalType}` : "Semua Jenis",
              statusFilter ? `Status: ${statusFilter.toUpperCase()}` : "Semua Status",
              from || to ? `Periode: ${from || "..."} s/d ${to || "..."}` : "",
              search.trim() ? `Pencarian: "${search.trim()}"` : "",
            ].filter(Boolean);
            exportJournalEntriesToExcel(journals, {
              acctMap,
              title: isJMView ? "LAPORAN JURNAL MEMORIAL / PENYESUAIAN (JM)" : "LAPORAN JURNAL UMUM (GENERAL JOURNAL)",
              subtitle: `${filterParts.join(" | ")} | Jumlah: ${journals.length}`,
              filename: `${isJMView ? "Jurnal-Memorial" : "Jurnal-Umum"}-${todayStamp()}.xlsx`,
            });
          }}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel (.xlsx)
        </Button>
        <Button
          variant="gradient"
          size="sm"
          className="h-9 gap-1.5 text-xs font-semibold"
          onClick={() => {
            setFormError(null);
            setDate(today());
            setOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" /> Buat Jurnal Memorial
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
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-6">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. jurnal, nomor bukti, atau memo..."
            className="h-9 text-xs md:col-span-2"
          />
          <select
            value={journalType}
            onChange={(e) => setJournalType(e.target.value)}
            className="h-9 rounded-md border border-input bg-white px-2.5 text-xs"
          >
            {JOURNAL_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-white px-2.5 text-xs"
          >
            <option value="">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="posted">Posted</option>
            <option value="reversed">Reversed</option>
          </select>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 text-xs" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 text-xs" />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b bg-slate-50 text-left text-muted-foreground">
              <tr>
                <th className="w-8 px-3 py-3" />
                <th className="px-3 py-3 font-semibold">No. Jurnal</th>
                <th className="px-3 py-3 font-semibold">No. Bukti</th>
                <th className="px-3 py-3 font-semibold">No. Referensi</th>
                <th className="px-3 py-3 font-semibold">Tanggal</th>
                <th className="px-3 py-3 font-semibold">Jenis / Sumber</th>
                <th className="px-3 py-3 font-semibold">Memo</th>
                <th className="px-3 py-3 font-semibold text-right">Total Debit</th>
                <th className="px-3 py-3 font-semibold text-right">Total Kredit</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-muted-foreground">
                    Memuat Jurnal Umum...
                  </td>
                </tr>
              ) : journals.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-muted-foreground">
                    Belum ada entri jurnal sesuai filter.
                  </td>
                </tr>
              ) : (
                journals.map((je) => {
                  const isOpen = !!expanded[je.id];
                  const src = describeSource(je.sourceDoc);
                  return (
                    <React.Fragment key={je.id}>
                      <tr className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            className="p-1 text-muted-foreground hover:text-foreground"
                            onClick={() => setExpanded((p) => ({ ...p, [je.id]: !isOpen }))}
                          >
                            {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 font-mono font-bold text-brand-primary whitespace-nowrap">
                          {je.entryNumber}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {editingVoucherId === je.id ? (
                            <div className="flex items-center gap-1">
                              <Input
                                value={editingVoucherValue}
                                onChange={(e) => setEditingVoucherValue(e.target.value)}
                                className="h-7 w-28 text-xs font-mono"
                                placeholder="No. Bukti..."
                                disabled={savingVoucher}
                                onKeyDown={async (e) => {
                                  if (e.key === "Escape") setEditingVoucherId(null);
                                  if (e.key === "Enter") {
                                    setSavingVoucher(true);
                                    try {
                                      await financeApi.updateJournalVoucherNumber(je.id, editingVoucherValue.trim());
                                      setEditingVoucherId(null);
                                      await load();
                                    } finally {
                                      setSavingVoucher(false);
                                    }
                                  }
                                }}
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="gradient"
                                className="h-7 px-2 text-[10px]"
                                disabled={savingVoucher}
                                onClick={async () => {
                                  setSavingVoucher(true);
                                  try {
                                    await financeApi.updateJournalVoucherNumber(je.id, editingVoucherValue.trim());
                                    setEditingVoucherId(null);
                                    await load();
                                  } finally {
                                    setSavingVoucher(false);
                                  }
                                }}
                              >
                                OK
                              </Button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="font-mono text-left text-xs text-muted-foreground hover:text-brand-primary hover:underline"
                              onClick={() => {
                                setEditingVoucherId(je.id);
                                setEditingVoucherValue(je.voucherNumber || "");
                              }}
                              title="Klik untuk mengisi/mengubah Nomor Bukti manual"
                            >
                              {je.voucherNumber || "+ Isi"}
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <Input
                            key={je.referenceNo || ""}
                            defaultValue={je.referenceNo || ""}
                            maxLength={100}
                            aria-label={`Nomor referensi ${je.entryNumber}`}
                            placeholder="Isi no. referensi"
                            className="h-8 w-36 text-xs"
                            onBlur={(e) => saveReferenceNo(je, e.currentTarget)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") e.currentTarget.blur();
                            }}
                          />
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{je.date}</td>
                        <td className="px-3 py-2.5">
                          <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                            {je.journalType || "JM"}
                          </span>
                          <span className="text-[11px] text-muted-foreground">{src.label}</span>
                        </td>
                        <td className="px-3 py-2.5 max-w-xs truncate" title={je.memo}>
                          {je.memo}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <MoneyDisplay amount={je.totalDebit} currency="IDR" />
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <MoneyDisplay amount={je.totalCredit} currency="IDR" />
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge
                            status={je.status === "posted" ? "completed" : je.status === "reversed" ? "cancelled" : "draft"}
                            label={je.status.toUpperCase()}
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {je.status === "draft" && (
                            <div className="inline-flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                title="Hapus Draft Jurnal"
                                className="h-7 w-7 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                onClick={() => handleDeleteDraft(je)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button type="button" variant="gradient" size="sm" className="h-7 gap-1 text-xs" onClick={() => handlePost(je)}>
                                <CheckCircle2 className="h-3 w-3" /> Post
                              </Button>
                            </div>
                          )}
                          {je.status === "posted" && !je.reversedById && !je.reversalOfId && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1 text-xs"
                              onClick={() => handleReverse(je)}
                            >
                              <RotateCcw className="h-3 w-3" /> Reverse
                            </Button>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={11} className="px-8 py-3">
                            <table className="w-full text-[11px]">
                              <thead>
                                <tr className="border-b text-muted-foreground">
                                  <th className="py-1 text-left">Akun</th>
                                  <th className="py-1 text-left">Pihak</th>
                                  <th className="py-1 text-left">Keterangan Baris</th>
                                  <th className="py-1 text-right">Debit (IDR)</th>
                                  <th className="py-1 text-right">Kredit (IDR)</th>
                                  <th className="py-1 text-right">Valas</th>
                                </tr>
                              </thead>
                              <tbody>
                                {(je.lines || []).map((ln) => {
                                  const a = acctMap.get(ln.accountId);
                                  const code = ln.accountCode || a?.code || "";
                                  const name = ln.accountName || a?.name || ln.accountId;
                                  const curr = (ln.currency || "IDR").toUpperCase();
                                  const fc = ln.debitFc || ln.creditFc || 0;
                                  return (
                                    <tr key={ln.id} className="border-b border-slate-200/60 last:border-0">
                                      <td className="py-1.5 font-medium">
                                        {code ? `${code} - ` : ""}
                                        {name}
                                      </td>
                                      <td className="py-1.5 text-muted-foreground">{ln.partyName || "-"}</td>
                                      <td className="py-1.5 text-muted-foreground">{ln.description || "-"}</td>
                                      <td className="py-1.5 text-right">{ln.debit > 0 ? <MoneyDisplay amount={ln.debit} /> : "-"}</td>
                                      <td className="py-1.5 text-right">{ln.credit > 0 ? <MoneyDisplay amount={ln.credit} /> : "-"}</td>
                                      <td className="py-1.5 text-right font-mono text-muted-foreground">
                                        {curr !== "IDR" && fc > 0 ? `${curr} ${fc.toLocaleString("id-ID")} @ ${ln.exchangeRate}` : "-"}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <GlobalModal
        open={open}
        onOpenChange={setOpen}
        size="4xl"
        bodyClassName="space-y-4"
        title={<span className="flex items-center gap-2 text-base font-bold"><BookOpen className="h-4 w-4 text-brand-primary" /> Buat Jurnal Memorial / Umum (JM)</span>}
      >
          <div className="space-y-3.5 text-xs">
            <PeriodLockBanner date={date} />
            {formError && (
              <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-2.5 text-rose-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold">Tanggal Jurnal *</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block font-semibold">No. Bukti (Opsional)</label>
                <Input value={voucherNumber} onChange={(e) => setVoucherNumber(e.target.value)} placeholder="Manual / kosong" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">No. Referensi (Opsional)</label>
                <Input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} maxLength={100} placeholder="Nomor referensi..." />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block font-semibold">Memo / Keterangan *</label>
                <Input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="Mis. Penyesuaian biaya akrual Desember" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Baris Jurnal (Min. 2 baris & harus Balance)</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 text-xs"
                  onClick={() => setLines((prev) => [...prev, emptyJLine()])}
                >
                  <Plus className="h-3 w-3" /> Tambah Baris
                </Button>
              </div>
              <div className="space-y-2">
                {lines.map((l, idx) => (
                  <div key={idx} className="rounded-md border border-border p-2 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <div className="sm:col-span-5">
                        <SearchSelect
                          value={l.accountId}
                          onChange={(e) => updateLine(idx, { accountId: e.target.value })}
                          className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs"
                        >
                          <option value="">-- Pilih Akun COA --</option>
                          {accounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.code} - {a.name} ({a.currency || "IDR"})
                            </option>
                          ))}
                        </SearchSelect>
                      </div>
                      <div className="sm:col-span-3">
                        <Input
                          value={l.description}
                          onChange={(e) => updateLine(idx, { description: e.target.value })}
                          placeholder="Keterangan baris"
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:contents">
                        <div className="sm:col-span-2">
                          <Input
                            type="number"
                            min={0}
                            value={l.debit || ""}
                            onChange={(e) => updateLine(idx, { debit: parseFloat(e.target.value) || 0, credit: 0 })}
                            placeholder="Debit"
                            className="h-9 text-xs text-right"
                          />
                        </div>
                        <div className="sm:col-span-2 flex items-center gap-1">
                          <Input
                            type="number"
                            min={0}
                            value={l.credit || ""}
                            onChange={(e) => updateLine(idx, { credit: parseFloat(e.target.value) || 0, debit: 0 })}
                            placeholder="Kredit"
                            className="h-9 text-xs text-right"
                          />
                          {lines.length > 2 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-rose-600 shrink-0"
                              onClick={() => setLines((prev) => prev.filter((_, j) => j !== idx))}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between border-t pt-2 text-xs">
                <span className={isBalanced ? "font-semibold text-emerald-700" : "font-semibold text-rose-700"}>
                  {isBalanced ? "Seimbang (Balanced)" : `Selisih: Rp ${diff.toLocaleString("id-ID")}`}
                </span>
                <div className="flex gap-4 font-semibold">
                  <span>Total Debit: <MoneyDisplay amount={totalDebit} /></span>
                  <span>Total Kredit: <MoneyDisplay amount={totalCredit} /></span>
                </div>
              </div>
            </div>
          </div>

          <GlobalModalFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={busy || !isBalanced} onClick={() => handleCreate(false)}>
              Simpan Draft
            </Button>
            <Button type="button" variant="gradient" size="sm" disabled={busy || !isBalanced} onClick={() => handleCreate(true)}>
              {busy ? "Memposting..." : "Simpan & Posting"}
            </Button>
          </GlobalModalFooter>
        </GlobalModal>
    </div>
  );
}

export default function JournalEntriesPage() {
  return (
    <React.Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Memuat Jurnal Umum...</div>}>
      <JournalEntriesInner />
    </React.Suspense>
  );
}
