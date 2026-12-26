"use client";

import * as React from "react";
import { Save, RotateCcw, Lock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { financeApi, OpeningBalanceLine } from "@/lib/api/finance";

export default function OpeningBalancesPage() {
  const [fiscalYear, setFiscalYear] = React.useState(2027);
  const [lines, setLines] = React.useState<OpeningBalanceLine[]>([]);
  const [journalNumber, setJournalNumber] = React.useState<string>("");
  const [periodLocked, setPeriodLocked] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async (year: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await financeApi.getOpeningBalances(year);
      setLines(res.data.lines || []);
      setJournalNumber(res.data.journalNumber || "");
      setPeriodLocked(!!res.data.periodLocked);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat saldo awal COA");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load(fiscalYear);
  }, [fiscalYear, load]);

  const updateLine = (accountId: string, patch: Partial<OpeningBalanceLine>) => {
    setLines((prev) =>
      prev.map((l) => (l.accountId === accountId ? { ...l, ...patch } : l))
    );
  };

  const resetAllZero = () => {
    if (!confirm(`Reset seluruh saldo awal tahun ${fiscalYear} menjadi 0? (Belum tersimpan sampai Anda klik Simpan)`)) return;
    setLines((prev) => prev.map((l) => ({ ...l, debit: 0, credit: 0 })));
  };

  const totalDebit = React.useMemo(() => lines.reduce((s, l) => s + (Number(l.debit) || 0), 0), [lines]);
  const totalCredit = React.useMemo(() => lines.reduce((s, l) => s + (Number(l.credit) || 0), 0), [lines]);
  const diff = Math.round((totalDebit - totalCredit) * 100) / 100;

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return lines;
    return lines.filter(
      (l) =>
        l.accountCode.toLowerCase().includes(q) ||
        l.accountName.toLowerCase().includes(q) ||
        l.accountType.toLowerCase().includes(q)
    );
  }, [lines, search]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await financeApi.saveOpeningBalances({
        fiscalYear,
        lines: lines.map((l) => ({
          accountId: l.accountId,
          debit: Number(l.debit) || 0,
          credit: Number(l.credit) || 0,
          notes: l.notes || "",
        })),
      });
      setLines(res.data.lines || []);
      setJournalNumber(res.data.journalNumber || "");
      setNotice(`Saldo awal COA tahun ${fiscalYear} berhasil disimpan${res.data.journalNumber ? ` (Jurnal OB: ${res.data.journalNumber})` : ""}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan saldo awal COA");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Saldo Awal COA (${fiscalYear})`}
        description="Mulai dari 0 dan tetap dapat diedit kapan saja setelah saldo akhir tahun sebelumnya final (selama periode Januari belum ditutup)."
      >
        <select
          value={fiscalYear}
          onChange={(e) => setFiscalYear(Number(e.target.value))}
          className="h-9 rounded-md border border-border bg-white px-2.5 text-xs font-medium"
        >
          {[2026, 2027, 2028].map((y) => (
            <option key={y} value={y}>Tahun {y}</option>
          ))}
        </select>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={resetAllZero} disabled={periodLocked || saving}>
          <RotateCcw className="h-3.5 w-3.5" /> Reset ke 0
        </Button>
        <Button variant="gradient" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleSave} disabled={periodLocked || saving}>
          <Save className="h-3.5 w-3.5" /> {saving ? "Menyimpan..." : "Simpan Saldo Awal"}
        </Button>
      </PageHeader>

      {periodLocked && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <Lock className="h-4 w-4 shrink-0" /> Periode {fiscalYear}-01 sudah ditutup. Buka kembali periode di menu Tutup Buku untuk mengedit saldo awal.
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <Card><CardContent className="p-3 text-xs"><div className="text-muted-foreground">Total Debit</div><div className="text-base font-bold"><MoneyDisplay amount={totalDebit} /></div></CardContent></Card>
        <Card><CardContent className="p-3 text-xs"><div className="text-muted-foreground">Total Kredit</div><div className="text-base font-bold"><MoneyDisplay amount={totalCredit} /></div></CardContent></Card>
        <Card><CardContent className="p-3 text-xs"><div className="text-muted-foreground">Penyeimbang otomatis (3050 Ekuitas Saldo Awal)</div><div className={`text-base font-bold ${diff !== 0 ? "text-amber-700" : "text-emerald-700"}`}><MoneyDisplay amount={Math.abs(diff)} /> {diff > 0 ? "(Kredit)" : diff < 0 ? "(Debit)" : "(Seimbang)"}</div></CardContent></Card>
        <Card><CardContent className="p-3 text-xs"><div className="text-muted-foreground">Jurnal Saldo Awal (OB)</div><div className="font-mono text-sm font-semibold">{journalNumber || "Belum dibuat"}</div></CardContent></Card>
      </div>

      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Cari kode akun, nama akun, atau tipe..."
        className="max-w-md h-9 text-xs"
      />

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b bg-slate-50 text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Kode</th>
                <th className="px-3 py-2.5 font-semibold">Nama Akun</th>
                <th className="px-3 py-2.5 font-semibold">Tipe</th>
                <th className="px-3 py-2.5 font-semibold text-right">Debit (IDR)</th>
                <th className="px-3 py-2.5 font-semibold text-right">Kredit (IDR)</th>
                <th className="px-3 py-2.5 font-semibold">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Memuat daftar akun COA...</td></tr>
              ) : filtered.map((l) => (
                <tr key={l.accountId} className="hover:bg-slate-50/60">
                  <td className="px-3 py-2 font-mono font-semibold text-brand-primary">{l.accountCode}</td>
                  <td className="px-3 py-2">{l.accountName}</td>
                  <td className="px-3 py-2 capitalize text-muted-foreground">{l.accountType}</td>
                  <td className="px-3 py-1.5 text-right">
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      disabled={periodLocked}
                      value={l.debit || ""}
                      placeholder="0"
                      onChange={(e) => updateLine(l.accountId, { debit: Number(e.target.value) || 0, credit: Number(e.target.value) > 0 ? 0 : l.credit })}
                      className="h-8 w-36 ml-auto text-right tabular-nums text-xs"
                    />
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      disabled={periodLocked}
                      value={l.credit || ""}
                      placeholder="0"
                      onChange={(e) => updateLine(l.accountId, { credit: Number(e.target.value) || 0, debit: Number(e.target.value) > 0 ? 0 : l.debit })}
                      className="h-8 w-36 ml-auto text-right tabular-nums text-xs"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <Input
                      disabled={periodLocked}
                      value={l.notes || ""}
                      onChange={(e) => updateLine(l.accountId, { notes: e.target.value })}
                      placeholder="Opsional..."
                      className="h-8 text-xs"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
