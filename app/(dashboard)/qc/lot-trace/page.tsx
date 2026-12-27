"use client";

import * as React from "react";
import { Search, Download, Printer, ArrowLeftRight, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LotSelect } from "@/components/qc/master-pickers";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { traceabilityApi, QA044LSTReport, QA044TraceDoc, TraceInspection } from "@/lib/api/traceability";
import { exportQA044LSTExcel } from "@/lib/utils/export-qc-excel";
import { printQcRecord } from "@/lib/utils/print-qc-record";

function DocSection({ title, rows }: { title: string; rows: QA044TraceDoc[] }) {
  return (
    <section className="rounded-xl border border-border bg-white p-4 space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        <Badge variant="outline" className="text-[11px]">{rows.length} catatan</Badge>
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">Belum ada catatan pada tahap ini.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b bg-muted/40 text-muted-foreground">
                <th className="py-1.5 px-2">Form</th>
                <th className="py-1.5 px-2">No. Dokumen</th>
                <th className="py-1.5 px-2">Tanggal</th>
                <th className="py-1.5 px-2">Batch</th>
                <th className="py-1.5 px-2">Produk / Pihak</th>
                <th className="py-1.5 px-2">Status / Keputusan</th>
                <th className="py-1.5 px-2">Ringkasan</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((d, idx) => (
                <tr key={`${d.documentNo}-${idx}`}>
                  <td className="py-1.5 px-2 font-mono text-[11px]">{d.documentCode}</td>
                  <td className="py-1.5 px-2 font-mono font-semibold text-primary">{d.documentNo}</td>
                  <td className="py-1.5 px-2">{d.date || "-"}</td>
                  <td className="py-1.5 px-2 font-mono">{d.batchNo || "-"}</td>
                  <td className="py-1.5 px-2">{[d.productName, d.party].filter(Boolean).join(" · ") || "-"}</td>
                  <td className="py-1.5 px-2">{[d.status, d.decision].filter(Boolean).join(" / ") || "-"}</td>
                  <td className="py-1.5 px-2 text-muted-foreground">{d.resultSummary || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Inspections({ rows }: { rows: TraceInspection[] }) {
  if (rows.length === 0) return <p className="text-xs text-muted-foreground">Belum ada inspeksi QCParameter.</p>;
  return (
    <ul className="space-y-1 text-xs">
      {rows.map((r) => (
        <li key={r.inspectionNo} className="flex flex-wrap items-center gap-2">
          <span className="font-mono font-semibold">{r.inspectionNo}</span>
          <span className="text-muted-foreground">batch {r.batchNo} · {r.inspectedAt}</span>
          <Badge variant={r.isVoided ? "secondary" : r.overallStatus === "passed" ? "success" : "destructive"}>{r.isVoided ? "void" : r.overallStatus}</Badge>
        </li>
      ))}
    </ul>
  );
}

export default function LotTracePage() {
  const [lot, setLot] = React.useState("");
  const [direction, setDirection] = React.useState<"both" | "backward" | "forward">("both");
  const [report, setReport] = React.useState<QA044LSTReport | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lot.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await traceabilityApi.getQA044LST(lot.trim(), direction);
      setReport(res.data);
    } catch (err) {
      setReport(null);
      setError(err instanceof Error ? err.message : "Gagal menelusuri lot / batch QA-044-LST");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Penelusuran Kode Barang / Produk End-to-End (QA-044-LST)"
        description="Form QA-044-LST Rev. 00 — Traceability dua arah (Backward Bahan Baku & Forward Ekspor/DO) lintas C.1 s/d C.6."
      >
        {report && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => exportQA044LSTExcel(report)} className="gap-1.5 text-xs">
              <Download className="h-4 w-4 text-emerald-600" />
              Export QA-044-LST Excel
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                printQcRecord({
                  title: "Laporan Traceability Lot / Batch (QA-044-LST)",
                  docCode: "QA-044-LST",
                  revision: report.revisionCode || "00",
                  record: {
                    documentNo: report.lotOrBatch,
                    lotOrBatch: report.lotOrBatch,
                    direction: report.direction,
                    relatedBatches: report.relatedBatches.join(", "),
                    totalRecords: report.summary.totalRecords,
                    passedCount: report.summary.passedCount,
                    issueCount: report.summary.issueCount,
                    generatedAt: report.generatedAt,
                  },
                })
              }
              className="gap-1.5 text-xs"
            >
              <Printer className="h-4 w-4" />
              Cetak Ringkasan PDF
            </Button>
          </div>
        )}
      </PageHeader>

      <form onSubmit={search} className="flex flex-wrap gap-2 items-center max-w-2xl">
        <div className="flex-1 min-w-[260px]"><LotSelect value={lot} onChange={(v) => setLot(v.toUpperCase())} /></div>
        <select
          value={direction}
          onChange={(e) => setDirection(e.target.value as "both" | "backward" | "forward")}
          className="h-9 px-3 rounded-md border border-border bg-white text-xs"
        >
          <option value="both">Backward + Forward (Full C.1–C.6)</option>
          <option value="backward">Backward Only (Hulu Supplier)</option>
          <option value="forward">Forward Only (Hilir DO / Ekspor)</option>
        </select>
        <Button type="submit" variant="gradient" disabled={loading} className="gap-1.5">
          <Search className="h-4 w-4" />
          Telusuri QA-044-LST
        </Button>
      </form>

      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}

      {report && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-xl border bg-white p-3">
              <div className="text-[11px] text-muted-foreground">Kode Barang Terhubung</div>
              <div className="text-sm font-mono font-bold mt-0.5">{report.relatedBatches.join(", ")}</div>
            </div>
            <div className="rounded-xl border bg-white p-3">
              <div className="text-[11px] text-muted-foreground">Total Dokumen Jejak</div>
              <div className="text-xl font-bold mt-0.5">{report.summary.totalRecords}</div>
            </div>
            <div className="rounded-xl border bg-white p-3">
              <div className="text-[11px] text-muted-foreground">Lolos / Terpenuhi</div>
              <div className="text-xl font-bold text-emerald-700 mt-0.5">{report.summary.passedCount}</div>
            </div>
            <div className="rounded-xl border bg-white p-3">
              <div className="text-[11px] text-muted-foreground">Temuan / Ditolak</div>
              <div className="text-xl font-bold text-rose-700 mt-0.5">{report.summary.issueCount}</div>
            </div>
          </div>

          <DocSection title="C.1 Penerimaan Bahan Baku & Kemasan (PBD / CAS / PBK)" rows={report.c1Incoming} />
          <DocSection title="C.2 Proses Produksi & Pemantauan CCP (MNA / MNO / MNC / MPN / LHP)" rows={report.c2Production} />
          <DocSection title="C.3 Packaging, Label & Metal CCP (PLK / PJD / PJC / VMD / Penutupan Drum)" rows={report.c3PackagingMetal} />
          <DocSection title="C.4 Serah Terima ke Gudang (LST)" rows={report.c4Handover} />
          <DocSection title="C.5 Pengiriman Customer & Container Ekspor (DO / CCO)" rows={report.c5Delivery} />
          <DocSection title="C.6 Deviasi, Brontol & Retur Supplier (REP-013-KSB)" rows={report.c6Deviations} />

          {report.lotTrace && (
            <section className="rounded-xl border border-border bg-white p-4 space-y-2">
              <h3 className="text-sm font-bold flex items-center gap-1.5"><ArrowLeftRight className="h-4 w-4 text-primary" /> Rantai Parameter QC & Sertifikat Supplier (Dasar COI)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="font-semibold mb-1">Inspeksi Penerimaan:</div>
                  <Inspections rows={report.lotTrace.receiptQc} />
                  <div className="font-semibold mt-3 mb-1">Inspeksi Batch Jadi:</div>
                  <Inspections rows={report.lotTrace.finishedQc} />
                </div>
                <div>
                  <div className="font-semibold mb-1">Sertifikat Supplier:</div>
                  {report.lotTrace.supplierCertificates.length === 0 ? (
                    <p className="text-muted-foreground">Tidak ada sertifikat supplier terhubung.</p>
                  ) : (
                    <ul className="space-y-1">
                      {report.lotTrace.supplierCertificates.map((c) => (
                        <li key={c.id}>{c.scheme} · #{c.number} · Berlaku s/d {c.validUntil} ({c.effectiveStatus})</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              {report.lotTrace.gaps && report.lotTrace.gaps.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 mt-2">
                  <p className="font-semibold flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5" /> Catatan Kesenjangan Mata Rantai</p>
                  <ul className="list-disc pl-4">{report.lotTrace.gaps.map((g) => <li key={g}>{g}</li>)}</ul>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
