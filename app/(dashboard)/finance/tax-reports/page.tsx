"use client";

import * as React from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { taxApi, SalesBook, VATSummary, PPhSummaryReport } from "@/lib/api/tax";
import { downloadCsv } from "@/lib/utils/csv";
import { exportTaxReportsToExcel } from "@/lib/utils/export-finance-excel";
import { formatNpwp, formatNik } from "@/lib/utils/tax-id";

type Tab = "salesBook" | "vat" | "pph";
type PPhView = "vendor" | "type" | "detail";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const STATUS_LABEL: Record<string, string> = { draft: "Draft", issued: "Terbit", cancelled: "Batal", replaced: "Diganti" };

export default function TaxReportsPage() {
  const [tab, setTab] = React.useState<Tab>("salesBook");
  const [from, setFrom] = React.useState(today().slice(0, 8) + "01");
  const [to, setTo] = React.useState(today());
  const [saleType, setSaleType] = React.useState<"" | "local" | "export">("");
  const [pphType, setPphType] = React.useState("");
  const [pphView, setPphView] = React.useState<PPhView>("vendor");
  // Results are tagged with the query that produced them, so "loading" is derived.
  const key = `${tab}|${from}|${to}|${saleType}|${pphType}`;
  const [result, setResult] = React.useState<{ key: string; book: SalesBook | null; vat: VATSummary | null; pph: PPhSummaryReport | null; error: string | null } | null>(null);

  React.useEffect(() => {
    let alive = true;
    const req = tab === "salesBook"
      ? taxApi.salesBook(from, to, saleType || undefined).then((r) => ({ book: r.data, vat: null, pph: null }))
      : tab === "vat"
      ? taxApi.vatSummary(from.slice(0, 4) + "-01-01", to).then((r) => ({ book: null, vat: r.data, pph: null }))
      : taxApi.pphSummary({ from, to, pphType: pphType || undefined }).then((r) => ({ book: null, vat: null, pph: r.data }));
    req
      .then((r) => alive && setResult({ key, ...r, error: null }))
      .catch((e) => alive && setResult({ key, book: null, vat: null, pph: null, error: errText(e, "Gagal memuat laporan.") }));
    return () => {
      alive = false;
    };
  }, [key, tab, from, to, saleType, pphType]);

  const current = result?.key === key ? result : null;
  const loading = current === null;
  const book = current?.book ?? null;
  const vat = current?.vat ?? null;
  const pph = current?.pph ?? null;

  const exportCsv = () => {
    if (book) {
      downloadCsv(`buku-penjualan-${from}-${to}.csv`,
        ["Tanggal", "No. Invoice", "Jenis", "Mata Uang", "Customer", "NPWP", "NIK", "Penjualan Bruto", "Diskon", "DPP", "PPN", "Total", "No. Faktur Pajak", "Status Faktur"],
        book.rows.map((r) => [r.date, r.invoiceNumber, r.saleType || "local", r.currency || "IDR", r.customerName, r.customerNpwp, r.customerNik, r.gross, r.discount, r.taxBase, r.vatAmount, r.total, r.taxNumber || r.taxInvoiceNumber || "", r.taxInvoiceStatus ? STATUS_LABEL[r.taxInvoiceStatus] : ""]));
    } else if (vat) {
      downloadCsv(`ringkasan-ppn-${vat.from}-${vat.to}.csv`,
        ["Masa", "PPN Keluaran", "Retur Penjualan", "PPN Masukan", "Retur Pembelian", "Kurang/(Lebih) Bayar", "Keluaran tanpa Faktur", "Masukan tanpa Faktur"],
        [...vat.periods, vat.total].map((p) => [p.period, p.outputVat, p.outputReturnVat, p.inputVat, p.inputReturnVat, p.net, p.outputWithoutFaktur, p.inputWithoutFaktur]));
    } else if (pph) {
      downloadCsv(`laporan-pph-${from}-${to}.csv`,
        ["Tanggal", "Dokumen", "Sumber", "Vendor", "Jenis PPh", "Tarif (%)", "DPP", "Nilai Bruto", "Nilai PPh (IDR)"],
        pph.rows.map((r) => [r.date, r.docNumber, r.sourceType, r.supplierName, r.pphLabel, r.pphRate, r.taxBase, r.grossTotal, r.pphAmount]));
    }
  };

  const th = "text-left text-[11px] font-bold text-muted-foreground px-3 py-2";
  const thr = `${th} text-right`;
  const td = "px-3 py-1.5 text-xs";
  const tdr = `${td} text-right tabular-nums`;

  return (
    <div className="space-y-6">
      <PageHeader title="Laporan Pajak" description="Buku Penjualan (Lokal/Ekspor), ringkasan PPN, serta rekap PPh 21/22/23 per vendor dan jenis PPh.">
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          disabled={!book && !vat}
          onClick={() => exportTaxReportsToExcel({ book, vat, from, to })}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel (.xlsx)
        </Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" disabled={!book && !vat && !pph} onClick={exportCsv}><Download className="h-3.5 w-3.5" /> Export CSV</Button>
        <Button variant="outline" size="sm" className="h-9 text-xs" onClick={() => window.print()}>Cetak</Button>
      </PageHeader>

      <Card className="border-border shadow-2xs print:hidden">
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <label className="space-y-1 text-xs font-semibold">Dari<Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="space-y-1 text-xs font-semibold">Sampai<Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
          {tab === "salesBook" && (
            <label className="space-y-1 text-xs font-semibold">
              Jenis Penjualan
              <select value={saleType} onChange={(e) => setSaleType(e.target.value as "" | "local" | "export")} className="flex h-10 w-full rounded-lg border border-border bg-white px-2.5 text-xs font-normal">
                <option value="">Semua</option>
                <option value="local">Lokal</option>
                <option value="export">Ekspor</option>
              </select>
            </label>
          )}
          {tab === "pph" && (
            <label className="space-y-1 text-xs font-semibold">
              Jenis PPh
              <select value={pphType} onChange={(e) => setPphType(e.target.value)} className="flex h-10 w-full rounded-lg border border-border bg-white px-2.5 text-xs font-normal">
                <option value="">Semua PPh</option>
                <option value="pph21_commission">PPh 21 (Komisi)</option>
                <option value="pph22">PPh 22</option>
                <option value="pph23">PPh 23</option>
              </select>
            </label>
          )}
          <div className={`${tab === "vat" ? "sm:col-span-3" : "sm:col-span-2"} flex flex-wrap gap-1.5`}>
            {([["salesBook", "Buku Penjualan"], ["vat", "Ringkasan PPN"], ["pph", "Laporan PPh (21/22/23)"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} className={`px-3 py-2 rounded text-xs font-semibold cursor-pointer ${tab === k ? "bg-brand-primary text-white" : "bg-slate-100 text-muted-foreground hover:text-foreground"}`}>{l}</button>
            ))}
          </div>
        </CardContent>
      </Card>

      {current?.error && <div role="alert" className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{current.error}</div>}
      {loading && <div className="py-10 text-center text-xs text-muted-foreground">Memuat laporan...</div>}

      {!loading && book && (
        <>
          {book.pendingFaktur > 0 && (
            <div role="status" className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">{book.pendingFaktur} invoice ber-PPN belum memiliki Faktur Pajak yang terbit.</div>
          )}
          <Card className="border-border shadow-2xs">
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full">
                <thead><tr><th className={th}>Tanggal</th><th className={th}>No. Invoice</th><th className={th}>Tipe</th><th className={th}>Customer</th><th className={th}>NPWP / NIK</th><th className={thr}>DPP</th><th className={thr}>PPN</th><th className={thr}>Total</th><th className={th}>Faktur Pajak</th></tr></thead>
                <tbody>
                  {book.rows.length === 0 && <tr><td className={td} colSpan={9}>Tidak ada penjualan pada periode ini.</td></tr>}
                  {book.rows.map((r) => (
                    <tr key={r.invoiceId} className="border-t border-border">
                      <td className={td}>{r.date}</td>
                      <td className={`${td} font-mono`}>{r.invoiceNumber}</td>
                      <td className={td}><span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${r.saleType === "export" ? "bg-indigo-100 text-indigo-800" : "bg-slate-100 text-slate-700"}`}>{r.saleType === "export" ? "Ekspor" : "Lokal"}</span></td>
                      <td className={td}>{r.customerName}</td>
                      <td className={`${td} font-mono`}>{r.customerNpwp ? formatNpwp(r.customerNpwp) : r.customerNik ? `NIK ${formatNik(r.customerNik)}` : "-"}</td>
                      <td className={tdr}><MoneyDisplay amount={r.taxBase} /></td>
                      <td className={tdr}>{r.vatAmount ? <MoneyDisplay amount={r.vatAmount} /> : "-"}</td>
                      <td className={tdr}><MoneyDisplay amount={r.total} /></td>
                      <td className={td}>{r.taxInvoiceStatus ? <>{r.taxNumber || r.taxInvoiceNumber} <span className="text-muted-foreground">({STATUS_LABEL[r.taxInvoiceStatus]})</span></> : r.vatAmount ? <span className="text-amber-700 font-semibold">Belum dibuat</span> : "-"}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-border font-bold bg-slate-50">
                    <td className={td} colSpan={5}>Total ({book.count} invoice)</td>
                    <td className={tdr}><MoneyDisplay amount={book.taxBase} /></td><td className={tdr}><MoneyDisplay amount={book.vatAmount} /></td><td className={tdr}><MoneyDisplay amount={book.total} /></td><td className={td} />
                  </tr>
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}

      {!loading && pph && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Card><CardContent className="p-3 text-xs"><div className="text-muted-foreground">Total PPh Dipotong</div><div className="text-base font-bold"><MoneyDisplay amount={pph.totalGrossPph} /></div></CardContent></Card>
            <Card><CardContent className="p-3 text-xs"><div className="text-muted-foreground">Pengurang Retur PPh</div><div className="text-base font-bold text-amber-700"><MoneyDisplay amount={pph.totalReturnPph} /></div></CardContent></Card>
            <Card><CardContent className="p-3 text-xs"><div className="text-muted-foreground">Total PPh Bersih Terutang</div><div className="text-base font-bold text-brand-primary"><MoneyDisplay amount={pph.totalNetPph} highlight /></div></CardContent></Card>
          </div>
          <div className="flex gap-1.5">
            {([["vendor", "Per Vendor"], ["type", "Per Jenis PPh"], ["detail", "Detail Transaksi"]] as const).map(([v, label]) => (
              <button key={v} onClick={() => setPphView(v)} className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${pphView === v ? "bg-slate-900 text-white" : "bg-slate-100 text-muted-foreground"}`}>{label}</button>
            ))}
          </div>
          <Card className="border-border shadow-2xs">
            <CardContent className="p-0 overflow-x-auto">
              {pphView === "vendor" && (
                <table className="w-full">
                  <thead><tr><th className={th}>Vendor</th><th className={thr}>Jml Dok</th><th className={thr}>PPh 21</th><th className={thr}>PPh 22</th><th className={thr}>PPh 23</th><th className={thr}>Total Bersih</th></tr></thead>
                  <tbody>
                    {pph.byVendor.length === 0 && <tr><td className={td} colSpan={6}>Belum ada transaksi PPh pada periode ini.</td></tr>}
                    {pph.byVendor.map((v) => (
                      <tr key={v.supplierId} className="border-t border-border">
                        <td className={`${td} font-semibold`}>{v.supplierName}</td>
                        <td className={tdr}>{v.docCount}</td>
                        <td className={tdr}><MoneyDisplay amount={v.pph21Amount} /></td>
                        <td className={tdr}><MoneyDisplay amount={v.pph22Amount} /></td>
                        <td className={tdr}><MoneyDisplay amount={v.pph23Amount} /></td>
                        <td className={`${tdr} font-bold`}><MoneyDisplay amount={v.netPph} highlight /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {pphView === "type" && (
                <table className="w-full">
                  <thead><tr><th className={th}>Jenis PPh</th><th className={thr}>Jml Dok</th><th className={thr}>Bruto</th><th className={thr}>Retur</th><th className={thr}>Bersih</th></tr></thead>
                  <tbody>
                    {pph.byType.length === 0 && <tr><td className={td} colSpan={5}>Belum ada transaksi PPh pada periode ini.</td></tr>}
                    {pph.byType.map((t) => (
                      <tr key={t.pphType} className="border-t border-border">
                        <td className={`${td} font-semibold`}>{t.pphLabel}</td>
                        <td className={tdr}>{t.docCount}</td>
                        <td className={tdr}><MoneyDisplay amount={t.grossPph} /></td>
                        <td className={tdr}><MoneyDisplay amount={t.returnPph} /></td>
                        <td className={`${tdr} font-bold`}><MoneyDisplay amount={t.netPph} highlight /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {pphView === "detail" && (
                <table className="w-full">
                  <thead><tr><th className={th}>Tanggal</th><th className={th}>Dokumen</th><th className={th}>Vendor</th><th className={th}>Jenis PPh</th><th className={thr}>Tarif</th><th className={thr}>DPP</th><th className={thr}>PPh (IDR)</th></tr></thead>
                  <tbody>
                    {pph.rows.length === 0 && <tr><td className={td} colSpan={7}>Belum ada transaksi PPh pada periode ini.</td></tr>}
                    {pph.rows.map((r) => (
                      <tr key={`${r.sourceType}:${r.sourceId}`} className="border-t border-border">
                        <td className={td}>{r.date}</td>
                        <td className={`${td} font-mono`}>{r.docNumber}</td>
                        <td className={td}>{r.supplierName}</td>
                        <td className={td}>{r.pphLabel}</td>
                        <td className={tdr}>{r.pphRate}%</td>
                        <td className={tdr}><MoneyDisplay amount={r.taxBase} /></td>
                        <td className={`${tdr} font-semibold ${r.pphAmount < 0 ? "text-amber-700" : ""}`}><MoneyDisplay amount={r.pphAmount} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && vat && (
        <>
          {(vat.total.outputWithoutFaktur > 0 || vat.total.inputWithoutFaktur > 0) && (
            <div role="status" className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Ada PPN pada invoice yang belum memiliki Faktur Pajak terbit (Keluaran <MoneyDisplay amount={vat.total.outputWithoutFaktur} />, Masukan <MoneyDisplay amount={vat.total.inputWithoutFaktur} />). Jumlah tersebut belum masuk perhitungan di bawah.
            </div>
          )}
          <Card className="border-border shadow-2xs">
            <CardContent className="p-0 overflow-x-auto">
              <div className="px-3 py-2 border-b border-border bg-slate-50 text-xs text-muted-foreground">Tahun berjalan: {vat.from} s.d. {vat.to}. Positif = kurang bayar, negatif = lebih bayar. Retur (nota retur) mengurangi PPN pada masa retur.</div>
              <table className="w-full">
                <thead><tr><th className={th}>Masa</th><th className={thr}>PPN Keluaran</th><th className={thr}>Retur Penjualan (-)</th><th className={thr}>PPN Masukan</th><th className={thr}>Retur Pembelian (-)</th><th className={thr}>Kurang / (Lebih) Bayar</th><th className={thr}>Keluaran tanpa Faktur</th><th className={thr}>Masukan tanpa Faktur</th></tr></thead>
                <tbody>
                  {vat.periods.length === 0 && <tr><td className={td} colSpan={8}>Belum ada Faktur Pajak terbit pada periode ini.</td></tr>}
                  {[...vat.periods, ...(vat.periods.length ? [vat.total] : [])].map((p) => (
                    <tr key={p.period} className={`border-t border-border ${p.period === "total" ? "font-bold bg-slate-50 border-t-2" : ""}`}>
                      <td className={td}>{p.period === "total" ? "Total" : p.period}</td>
                      <td className={tdr}><MoneyDisplay amount={p.outputVat} /></td>
                      <td className={tdr}>{p.outputReturnVat ? <MoneyDisplay amount={p.outputReturnVat} /> : "-"}</td>
                      <td className={tdr}><MoneyDisplay amount={p.inputVat} /></td>
                      <td className={tdr}>{p.inputReturnVat ? <MoneyDisplay amount={p.inputReturnVat} /> : "-"}</td>
                      <td className={`${tdr} font-bold ${p.net > 0 ? "text-rose-700" : "text-emerald-700"}`}><MoneyDisplay amount={p.net} /></td>
                      <td className={tdr}>{p.outputWithoutFaktur ? <MoneyDisplay amount={p.outputWithoutFaktur} /> : "-"}</td>
                      <td className={tdr}>{p.inputWithoutFaktur ? <MoneyDisplay amount={p.inputWithoutFaktur} /> : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
