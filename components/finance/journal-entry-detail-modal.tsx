"use client";

import * as React from "react";
import Link from "next/link";
import { ExternalLink, Pencil, Check, X, RotateCcw } from "lucide-react";
import { GlobalModal } from "@/components/shared/global-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { financeApi, JournalEntryItem } from "@/lib/api/finance";

interface Props {
  entryId: string | null;
  open: boolean;
  onClose: () => void;
  onUpdated?: (updated: JournalEntryItem) => void;
}

export function JournalEntryDetailModal({ entryId, open, onClose, onUpdated }: Props) {
  const [entry, setEntry] = React.useState<JournalEntryItem | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [editingVoucher, setEditingVoucher] = React.useState(false);
  const [voucherDraft, setVoucherDraft] = React.useState("");
  const [savingVoucher, setSavingVoucher] = React.useState(false);

  React.useEffect(() => {
    if (!open || !entryId) {
      setEntry(null);
      setError(null);
      setEditingVoucher(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    setError(null);
    financeApi
      .getJournalEntry(entryId)
      .then((res) => {
        if (!mounted) return;
        setEntry(res.data);
        setVoucherDraft(res.data.voucherNumber || "");
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : "Gagal memuat detail jurnal");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [open, entryId]);

  const handleSaveVoucher = async () => {
    if (!entry) return;
    setSavingVoucher(true);
    try {
      const res = await financeApi.updateJournalVoucherNumber(entry.id, voucherDraft.trim());
      setEntry(res.data);
      setEditingVoucher(false);
      onUpdated?.(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan nomor bukti");
    } finally {
      setSavingVoucher(false);
    }
  };

  const handleReverse = async () => {
    if (!entry || !confirm("Balik (reverse) jurnal ini? Tindakan ini membuat jurnal pembalik baru.")) return;
    setLoading(true);
    try {
      const res = await financeApi.reverseJournalEntry(entry.id);
      setEntry(res.data);
      onUpdated?.(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membalik jurnal");
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlobalModal
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={entry ? `Detail Jurnal ${entry.entryNumber}` : "Detail Jurnal Umum"}
      description={entry ? `Tanggal ${entry.date}${entry.journalType ? ` · Jenis ${entry.journalType}` : ""}` : undefined}
      size="xl"
    >
      {loading && <div className="py-8 text-center text-sm text-muted-foreground">Memuat detail jurnal...</div>}
      {error && <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}
      {!loading && entry && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-slate-50/70 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="text-muted-foreground">No. Jurnal Sistem</div>
              <div className="font-mono font-semibold text-foreground">{entry.entryNumber}</div>
            </div>
            <div>
              <div className="text-muted-foreground">Nomor Bukti (Manual)</div>
              {editingVoucher ? (
                <div className="mt-0.5 flex items-center gap-1">
                  <Input
                    value={voucherDraft}
                    onChange={(e) => setVoucherDraft(e.target.value)}
                    placeholder="Isi nomor bukti..."
                    className="h-7 text-xs"
                    disabled={savingVoucher}
                  />
                  <Button size="sm" variant="gradient" className="h-7 px-2" onClick={handleSaveVoucher} disabled={savingVoucher}>
                    <Check className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => { setEditingVoucher(false); setVoucherDraft(entry.voucherNumber || ""); }}>
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-medium text-foreground">{entry.voucherNumber || "—"}</span>
                  <button
                    type="button"
                    onClick={() => setEditingVoucher(true)}
                    className="text-brand-primary hover:underline inline-flex items-center gap-0.5"
                    title="Ubah Nomor Bukti"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                </div>
              )}
            </div>
            <div>
              <div className="text-muted-foreground">Status</div>
              <Badge variant={entry.status === "posted" ? "success" : "secondary"} className="mt-0.5 uppercase">
                {entry.status}
              </Badge>
            </div>
            <div>
              <div className="text-muted-foreground">Dokumen Sumber</div>
              <div className="truncate font-mono text-foreground" title={entry.sourceDoc}>{entry.sourceDoc || "Manual"}</div>
            </div>
          </div>

          {entry.memo && (
            <div className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Memo:</span> {entry.memo}
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Akun</th>
                  <th className="px-3 py-2 text-left font-medium">Keterangan</th>
                  <th className="px-3 py-2 text-right font-medium">Debit (IDR)</th>
                  <th className="px-3 py-2 text-right font-medium">Kredit (IDR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(entry.lines || []).map((ln) => (
                  <tr key={ln.id}>
                    <td className="px-3 py-2">
                      <div className="font-mono font-medium text-foreground">{ln.accountCode || "-"}</div>
                      <div className="text-[11px] text-muted-foreground">{ln.accountName || ln.accountId}</div>
                    </td>
                    <td className="px-3 py-2 text-foreground">
                      {ln.description || "—"}
                      {ln.partyName && <div className="text-[11px] text-muted-foreground">{ln.partyName}</div>}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {ln.debit > 0 ? <MoneyDisplay amount={ln.debit} /> : "—"}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {ln.credit > 0 ? <MoneyDisplay amount={ln.credit} /> : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-semibold">
                <tr>
                  <td colSpan={2} className="px-3 py-2 text-right">Total</td>
                  <td className="px-3 py-2 text-right tabular-nums"><MoneyDisplay amount={entry.totalDebit} /></td>
                  <td className="px-3 py-2 text-right tabular-nums"><MoneyDisplay amount={entry.totalCredit} /></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Link
              href={`/finance/journal-entries?entryId=${entry.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-primary hover:underline"
              onClick={onClose}
            >
              <ExternalLink className="h-3.5 w-3.5" /> Buka di Jurnal Umum
            </Link>
            <div className="flex items-center gap-2">
              {entry.status === "posted" && !entry.reversedById && (
                <Button variant="outline" size="sm" onClick={handleReverse} className="gap-1.5 text-rose-600 hover:text-rose-700">
                  <RotateCcw className="h-3.5 w-3.5" /> Reverse Jurnal
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={onClose}>Tutup</Button>
            </div>
          </div>
        </div>
      )}
    </GlobalModal>
  );
}
