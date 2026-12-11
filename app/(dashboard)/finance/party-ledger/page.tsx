"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { BookUser, Download, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { PartySelect, PartySelection } from "@/components/finance/party-select";
import { financeApi, PartyLedgerReport, PartyType } from "@/lib/api/finance";
import { downloadCsv } from "@/lib/utils/csv";
import { exportPartyLedgerToExcel } from "@/lib/utils/export-finance-excel";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const monthStart = () => today().slice(0, 8) + "01";
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function PartyLedgerInner() {
  const searchParams = useSearchParams();
  const [party, setParty] = React.useState<PartySelection>({
    partyType: (searchParams.get("partyType") as PartyType) || "other",
    partyId: searchParams.get("partyId") || "",
    partyName: searchParams.get("partyName") || "",
  });
  const [from, setFrom] = React.useState(monthStart());
  const [to, setTo] = React.useState(today());
  const [report, setReport] = React.useState<PartyLedgerReport | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!party.partyId && !party.partyName.trim()) {
      setReport(null);
      return;
    }
    setLoading(true);
    try {
      const res = await financeApi.partyLedger({
        partyType: party.partyType || undefined,
        partyId: party.partyId || undefined,
        partyName: party.partyName || undefined,
        from,
        to,
      });
      setReport(res.data);
      setError(null);
    } catch (e) {
      setError(errText(e, "Gagal memuat Kartu Pihak."));
    } finally {
      setLoading(false);
    }
  }, [party, from, to]);

  React.useEffect(() => {
    load();
  }, [load]);

  const exportCsv = () => {
    if (!report) return;
    downloadCsv(
      `kartu-pihak-${report.partyName || "pihak"}-${from}-${to}.csv`,
      ["Tanggal", "No. Jurnal", "Akun", "Keterangan", "Debit", "Kredit", "Saldo Berjalan"],
      report.lines.map((l) => [
        l.date,
        l.entryNumber,
        `${l.accountCode} - ${l.accountName}`,
        l.description || l.memo,
        l.debit,
        l.credit,
        l.runningBalance,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kartu Pihak (Customer / Supplier / Karyawan / Pihak Lain)"
        description="Lacak riwayat saldo & transaksi per pihak tertentu — termasuk dana talangan Bu Ela, kasbon karyawan, maupun rincian customer/supplier."
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          disabled={!report}
          onClick={() => report && exportPartyLedgerToExcel(report)}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel (.xlsx)
        </Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" disabled={!report} onClick={exportCsv}>
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-6 items-end">
          <div className="md:col-span-4 space-y-1">
            <label className="block text-xs font-semibold">Pilih Pihak *</label>
            <PartySelect partyType={party.partyType} partyId={party.partyId} partyName={party.partyName} allowEmpty={false} onChange={setParty} />
          </div>
          <label className="space-y-1 text-xs font-semibold">
            Dari
            <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            Sampai
            <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </label>
        </CardContent>
      </Card>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {!report && !loading ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <BookUser className="mb-3 h-10 w-10 text-muted-foreground/60" />
            <p className="text-xs text-muted-foreground">Pilih Customer, Supplier, Karyawan, atau Pihak Lain di atas untuk menampilkan Kartu Pihak.</p>
          </CardContent>
        </Card>
      ) : (
        report && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Saldo Awal</div><div className="mt-1 text-base font-bold"><MoneyDisplay amount={report.openingBalance} /></div></CardContent></Card>
              <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Total Debit</div><div className="mt-1 text-base font-bold"><MoneyDisplay amount={report.totalDebit} /></div></CardContent></Card>
              <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Total Kredit</div><div className="mt-1 text-base font-bold"><MoneyDisplay amount={report.totalCredit} /></div></CardContent></Card>
              <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Saldo Akhir</div><div className="mt-1 text-base font-bold"><MoneyDisplay amount={report.closingBalance} highlight /></div></CardContent></Card>
            </div>

            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b bg-slate-50 text-left text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Tanggal</th>
                      <th className="px-4 py-3 font-semibold">No. Jurnal</th>
                      <th className="px-4 py-3 font-semibold">Akun COA</th>
                      <th className="px-4 py-3 font-semibold">Keterangan</th>
                      <th className="px-4 py-3 font-semibold text-right">Debit</th>
                      <th className="px-4 py-3 font-semibold text-right">Kredit</th>
                      <th className="px-4 py-3 font-semibold text-right">Saldo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {report.lines.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                          Belum ada mutasi transaksi untuk {report.partyName || "pihak ini"} pada periode terpilih.
                        </td>
                      </tr>
                    ) : (
                      report.lines.map((l, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2.5 whitespace-nowrap">{l.date}</td>
                          <td className="px-4 py-2.5 font-mono font-bold text-brand-primary">{l.entryNumber}</td>
                          <td className="px-4 py-2.5">{l.accountCode} - {l.accountName}</td>
                          <td className="px-4 py-2.5">{l.description || l.memo}</td>
                          <td className="px-4 py-2.5 text-right">{l.debit > 0 ? <MoneyDisplay amount={l.debit} /> : "-"}</td>
                          <td className="px-4 py-2.5 text-right">{l.credit > 0 ? <MoneyDisplay amount={l.credit} /> : "-"}</td>
                          <td className="px-4 py-2.5 text-right font-semibold"><MoneyDisplay amount={l.runningBalance} /></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </>
        )
      )}
    </div>
  );
}

export default function PartyLedgerPage() {
  return (
    <React.Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Memuat Kartu Pihak...</div>}>
      <PartyLedgerInner />
    </React.Suspense>
  );
}
