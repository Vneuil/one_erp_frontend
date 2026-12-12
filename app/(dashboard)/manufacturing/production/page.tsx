"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Pause, Play, Factory, ShieldAlert, SlidersHorizontal, GitFork, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { errText } from "@/components/reports/report-ui";
import { manufacturingApi, ProductionOrderItem, ProductionStepLogItem } from "@/lib/api/manufacturing";
import { usePrompt } from "@/components/shared/confirm-modal";

type Notice = { kind: "success" | "error"; text: string } | null;

/** Units of this order that have passed every active (non-skipped) step and can be completed now. */
function completable(o: ProductionOrderItem): number {
  if (!o.steps?.length) return o.remainingQuantity;
  const activeSteps = o.steps.filter((s) => !s.isSkipped && s.status !== "skipped");
  if (!activeSteps.length) return o.remainingQuantity;
  const lastActive = activeSteps[activeSteps.length - 1];
  return Math.max(0, Math.min(lastActive.quantityDone - o.quantityCompleted, o.remainingQuantity));
}

export default function ProductionRunPage() {
  const prompt = usePrompt();
  const [orders, setOrders] = React.useState<ProductionOrderItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<Notice>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [drafts, setDrafts] = React.useState<Record<string, string>>({});
  const [logsOpen, setLogsOpen] = React.useState<string | null>(null);
  const [logs, setLogs] = React.useState<ProductionStepLogItem[]>([]);

  const toggleLogs = async (order: ProductionOrderItem) => {
    if (logsOpen === order.id) {
      setLogsOpen(null);
      return;
    }
    try {
      const res = await manufacturingApi.listStepLogs(order.id);
      setLogs(res.data || []);
      setLogsOpen(order.id);
    } catch (err) {
      setNotice({ kind: "error", text: errText(err, "Gagal memuat riwayat log.") });
    }
  };

  const voidLog = async (order: ProductionOrderItem, log: ProductionStepLogItem, stepName: string) => {
    const reason = await prompt({
      title: "Batalkan Log Proses",
      message: `Alasan membatalkan log ${stepName} ${log.quantity} unit (${log.date})? Jumlah di proses itu akan dikurangi dan biaya tenaga kerja/overhead-nya dibalik.`,
      placeholder: "Tuliskan alasan pembatalan...",
      confirmText: "Batalkan Log",
      cancelText: "Batal",
      variant: "destructive",
      inputType: "textarea",
      required: true,
    });
    if (reason === null) return;
    if (!reason.trim()) {
      setNotice({ kind: "error", text: "Alasan pembatalan wajib diisi." });
      return;
    }
    await run(`${order.id}:void:${log.id}`, () => manufacturingApi.voidStepLog(order.id, log.id, reason.trim()), `Log ${stepName} dibatalkan.`, order);
    try {
      setLogs((await manufacturingApi.listStepLogs(order.id)).data || []);
    } catch {
      /* the list refreshes the next time it is opened */
    }
  };

  React.useEffect(() => {
    manufacturingApi
      .listProductionOrders({ perPage: 100 })
      .then((res) => {
        setOrders((res.data || []).filter((o) => o.status === "released" || o.status === "in_progress" || o.status === "paused"));
        setLoadError(null);
      })
      .catch((err) => setLoadError(errText(err, "Gagal memuat order produksi dari server.")))
      .finally(() => setIsLoading(false));
  }, []);

  // Only the server's response changes an order: a failed call must never look like production progressed.
  const run = async (key: string, call: () => Promise<{ data: ProductionOrderItem }>, success: string, order: ProductionOrderItem) => {
    if (busyId) return;
    setBusyId(key);
    setNotice(null);
    try {
      const res = await call();
      setOrders((prev) => prev.flatMap((o) => (o.id !== order.id ? [o] : res.data.status === "completed" || res.data.status === "cancelled" ? [] : [res.data])));
      setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith(order.id))));
      setNotice({ kind: "success", text: success });
    } catch (err) {
      setNotice({ kind: "error", text: errText(err, "Gagal memperbarui order produksi.") });
    } finally {
      setBusyId(null);
    }
  };

  const qtyOf = (key: string, fallback: number) => {
    const raw = drafts[key];
    return raw === undefined || raw === "" ? fallback : Math.floor(Number(raw));
  };

  const handleEvaluateMoisture = async (order: ProductionOrderItem) => {
    const input = await prompt({
      title: "Evaluasi Routing Kondisional (Kadar Air)",
      message: `Order: ${order.orderNumber}\n\nAturan BRL-01:\n- Kadar Air <= 2.0% -> Melewati Ayak 1, Oven, Pendinginan (Langsung Ayak 2)\n- Kadar Air > 2.0% -> Rute Standar Lengkap (Wajib Ayak 1, Oven, Pendinginan)\n\nMasukkan hasil uji Kadar Air (%):`,
      defaultValue: "1.8",
      placeholder: "Contoh: 1.8",
      confirmText: "Evaluasi",
      cancelText: "Batal",
      inputType: "text",
      required: true,
    });
    if (input === null) return;
    const val = parseFloat(input);
    if (isNaN(val) || val < 0) {
      setNotice({ kind: "error", text: "Nilai kadar air tidak valid. Masukkan angka positif (contoh: 1.8)." });
      return;
    }
    await run(
      `${order.id}:evaluate`,
      () => manufacturingApi.evaluateConditions(order.id, "moisture_content", val),
      `Evaluasi kondisi berhasil! Kadar air: ${val}%. Routing proses telah diperbarui.`,
      order
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Live Production Floor Execution" description="Catat output tiap proses, selesaikan unit yang sudah melewati seluruh rute, dan jeda atau lanjutkan order." />

      {/* Production & QC Flow Navigation Bar */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="font-semibold text-muted-foreground whitespace-nowrap">Alur Gula Semut:</span>
          <Link href="/manufacturing/requisitions" className="px-2.5 py-1 rounded bg-muted/60 hover:bg-muted text-foreground font-medium whitespace-nowrap">
            1. Permintaan Bahan (BPB/LBB)
          </Link>
          <Link href="/qc/sieving" className="px-2.5 py-1 rounded bg-muted/60 hover:bg-muted text-foreground font-medium whitespace-nowrap">
            2. Ayak Mentah (MNA/CMT/MNM)
          </Link>
          <Link href="/qc/oven" className="px-2.5 py-1 rounded bg-muted/60 hover:bg-muted text-foreground font-medium whitespace-nowrap">
            3. Pengeringan Oven (MNO)
          </Link>
          <Link href="/qc/brontol" className="px-2.5 py-1 rounded bg-amber-50 text-amber-800 hover:bg-amber-100 font-medium border border-amber-200 whitespace-nowrap">
            4. Mesin Brontol (MBB/MPB) & Reject
          </Link>
          <Link href="/qc/sieving" className="px-2.5 py-1 rounded bg-muted/60 hover:bg-muted text-foreground font-medium whitespace-nowrap">
            5. Ayak Matang (MNA/CMT/MNM)
          </Link>
          <Link href="/qc/packing" className="px-2.5 py-1 rounded bg-muted/60 hover:bg-muted text-foreground font-medium whitespace-nowrap">
            6. Ruang Packing (MNJ/MNG)
          </Link>
          <Link href="/qc/metal-detector" className="px-2.5 py-1 rounded bg-muted/60 hover:bg-muted text-foreground font-medium whitespace-nowrap">
            7. Metal Detector CCP (CPP/VMD)
          </Link>
          <Link href="/qc/finished-goods" className="px-2.5 py-1 rounded bg-muted/60 hover:bg-muted text-foreground font-medium whitespace-nowrap">
            8. Produk Jadi (PJD)
          </Link>
          <Link href="/manufacturing/lhp" className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold border border-emerald-200 whitespace-nowrap">
            9. Hasil Produksi (LHP)
          </Link>
          <Link href="/inventory/lst" className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold border border-blue-200 whitespace-nowrap">
            10. Serah Terima WIP (LST)
          </Link>
          <Link href="/qc/label-inspection" className="px-2.5 py-1 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold border border-indigo-200 whitespace-nowrap">
            11. Label Kemasan (PLK)
          </Link>
          <Link href="/qc/container" className="px-2.5 py-1 rounded bg-purple-50 text-purple-700 hover:bg-purple-100 font-bold border border-purple-200 whitespace-nowrap">
            12. Kontainer Ekspor (CCO)
          </Link>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="font-semibold text-muted-foreground whitespace-nowrap">Flow Gula Cair (dari Gula Semut):</span>
          <Link href="/qc/liquid-sugar?stage=1" className="px-2.5 py-1 rounded bg-amber-50 text-amber-900 hover:bg-amber-100 font-medium border border-amber-300 whitespace-nowrap">
            1. Persiapan (MSS, PVK, VMD, CPP)
          </Link>
          <Link href="/qc/liquid-sugar?stage=2" className="px-2.5 py-1 rounded bg-amber-50 text-amber-900 hover:bg-amber-100 font-medium border border-amber-300 whitespace-nowrap">
            2. Pra-Masak (MSS, QC-011 MNP/MNB)
          </Link>
          <Link href="/qc/liquid-sugar?stage=3" className="px-2.5 py-1 rounded bg-amber-50 text-amber-900 hover:bg-amber-100 font-medium border border-amber-300 whitespace-nowrap">
            3. Pengolahan (MNC)
          </Link>
          <Link href="/qc/liquid-sugar?stage=4" className="px-2.5 py-1 rounded bg-amber-50 text-amber-900 hover:bg-amber-100 font-medium border border-amber-300 whitespace-nowrap">
            4. Produk Jadi (PJC)
          </Link>
          <Link href="/qc/liquid-sugar?stage=5" className="px-2.5 py-1 rounded bg-amber-50 text-amber-900 hover:bg-amber-100 font-medium border border-amber-300 whitespace-nowrap">
            5. Verifikasi Cuci (VHC)
          </Link>
          <Link href="/qc/vco" className="px-2.5 py-1 rounded bg-cyan-50 text-cyan-900 hover:bg-cyan-100 font-medium border border-cyan-300 whitespace-nowrap">
            🥥 Flow VCO: Saringan Mesh Minyak Kelapa (MMV)
          </Link>
        </div>
      </div>

      {loadError && <div role="alert" className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{loadError}</div>}
      {notice && (
        <div role={notice.kind === "error" ? "alert" : "status"} className={`px-3 py-2 rounded-lg border text-xs font-medium ${notice.kind === "error" ? "bg-rose-50 border-rose-200 text-rose-700" : "bg-emerald-50 border-emerald-200 text-emerald-800"}`}>{notice.text}</div>
      )}
      {isLoading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : orders.length === 0 && !loadError ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Belum ada order produksi yang sedang berjalan. Rilis order di menu Work Orders.</div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {orders.map((o) => {
          const progress = o.quantityToProduce > 0 ? Math.round((o.quantityCompleted / o.quantityToProduce) * 100) : 0;
          const ready = completable(o);
          const paused = o.status === "paused";
          const doneKey = `${o.id}:done`;
          return (
            <Card key={o.id} className="hover:border-brand-primary/40 transition-all">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Factory className="h-4 w-4 text-brand-primary" />
                    <CardTitle className="text-sm font-bold">{o.productName || o.bomName}</CardTitle>
                  </div>
                  <StatusBadge status={paused ? "paused" : "processing"} />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <CardDescription className="font-mono text-xs text-brand-indigo font-bold">{o.orderNumber} · {o.warehouseName}</CardDescription>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-6 text-[10px] px-2 gap-1 text-brand-primary border-brand-primary/30 hover:bg-brand-primary/5"
                      onClick={() => handleEvaluateMoisture(o)}
                      title="Evaluasi rute otomatis berdasarkan hasil uji kadar air (BRL-01)"
                    >
                      <SlidersHorizontal className="h-3 w-3" /> Uji Kadar Air
                    </Button>
                    <Link
                      href="/qc/inspections"
                      className="text-[10px] font-semibold text-muted-foreground hover:text-brand-primary flex items-center gap-0.5 border border-border px-1.5 py-0.5 rounded"
                      title="Buka form input inspeksi QC"
                    >
                      <ShieldAlert className="h-3 w-3 text-amber-600" /> QC
                    </Link>
                    <Link
                      href={`/manufacturing/traceability?batch=${encodeURIComponent(o.orderNumber)}`}
                      className="text-[10px] font-semibold text-muted-foreground hover:text-brand-indigo flex items-center gap-0.5 border border-border px-1.5 py-0.5 rounded"
                      title="Lihat ketertelusuran batch ini"
                    >
                      <GitFork className="h-3 w-3 text-brand-indigo" /> Silsilah
                    </Link>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-muted-foreground">Selesai:</span>
                    <span className="text-brand-dark">{o.quantityCompleted} / {o.quantityToProduce} unit ({progress}%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-r from-brand-primary to-brand-indigo" style={{ width: `${progress}%` }} />
                  </div>
                </div>

                {o.steps?.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold">Proses & Gerbang Mutu (QC Gate)</div>
                    {o.steps.map((s) => {
                      const key = `${o.id}:${s.id}`;
                      const isSkipped = s.isSkipped || s.status === "skipped";
                      const pct = o.quantityToProduce > 0 ? Math.round((s.quantityDone / o.quantityToProduce) * 100) : 0;
                      return (
                        <div
                          key={s.id}
                          className={`grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs p-2 sm:p-1.5 rounded-lg border transition-colors ${
                            isSkipped
                              ? "bg-amber-50/40 border-amber-200/50 opacity-80"
                              : "bg-card border-border/60 hover:border-brand-primary/30"
                          }`}
                        >
                          <span className="hidden sm:inline sm:col-span-1 text-muted-foreground font-mono text-[11px]">{s.sequence}</span>
                          <div className="sm:col-span-5 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`font-semibold ${isSkipped ? "line-through text-muted-foreground" : ""}`}>{s.name}</span>
                              {isSkipped && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-amber-100 text-amber-800" title={s.skipReason || "Dilewati otomatis"}>
                                  Dilewati (Kadar Air &le; 2%)
                                </span>
                              )}
                              {s.requiresQcPass && (
                                s.qcPassed ? (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-semibold bg-emerald-100 text-emerald-800">
                                    <CheckCircle2 className="h-2.5 w-2.5" /> Lulus QC
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-semibold bg-rose-100 text-rose-800 animate-pulse" title="Tahap ini wajib lulus QC sebelum penyelesaian batch">
                                    <ShieldAlert className="h-2.5 w-2.5" /> Wajib QC Gate
                                  </span>
                                )
                              )}
                              {s.name.toLowerCase().includes("ayak") && (
                                <Link
                                  href="/qc/sieving"
                                  className="inline-flex items-center gap-1 text-[9px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-1.5 py-0.5 rounded"
                                  title="Form MNA (Proses Ayak), CMT (Magnet Trap), MNM (Mur & Baut)"
                                >
                                  QC Ayak (MNA/CMT/MNM)
                                </Link>
                              )}
                              {s.name.toLowerCase().includes("oven") && (
                                <Link
                                  href="/qc/oven"
                                  className="inline-flex items-center gap-1 text-[9px] font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-1.5 py-0.5 rounded"
                                  title="Form MNO (Monitoring Suhu & Kadar Air Oven)"
                                >
                                  QC Oven (MNO)
                                </Link>
                              )}
                              {(s.name.toLowerCase().includes("pack") || s.name.toLowerCase().includes("kemas")) && (
                                <>
                                  <Link
                                    href="/qc/packing"
                                    className="inline-flex items-center gap-1 text-[9px] font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-1.5 py-0.5 rounded"
                                    title="Form MNJ (Jarum Jahit) & MNG (Gunting)"
                                  >
                                    QC Packing (MNJ/MNG)
                                  </Link>
                                  <Link
                                    href="/qc/metal-detector"
                                    className="inline-flex items-center gap-1 text-[9px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-1.5 py-0.5 rounded"
                                    title="Form PRO-007-CPP (Pemakaian & Pembersihan) & VMD (Verifikasi CCP Fe/Non-Fe/SS)"
                                  >
                                    Metal Detector (CPP/VMD)
                                  </Link>
                                </>
                              )}
                              {(s.name.toLowerCase().includes("qc") || s.name.toLowerCase().includes("jadi") || s.name.toLowerCase().includes("final")) && (
                                <Link
                                  href="/qc/finished-goods"
                                  className="inline-flex items-center gap-1 text-[9px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 rounded"
                                  title="Form QC-004-PJD.05 Pemeriksaan Kualitas Produk Jadi"
                                >
                                  QC Produk Jadi (PJD)
                                </Link>
                              )}
                            </div>
                            {!isSkipped && (
                              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                <div className="h-full bg-brand-primary/70 transition-all" style={{ width: `${pct}%` }} />
                              </div>
                            )}
                          </div>

                          {isSkipped ? (
                            <div className="sm:col-span-6 sm:text-right">
                              <span className="text-[11px] text-amber-700 italic font-medium">Bypass rute (BRL-01)</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 sm:contents">
                              <span className="sm:col-span-2 text-right tabular-nums font-mono shrink-0">{s.quantityDone}/{o.quantityToProduce}</span>
                              <Input
                                type="number"
                                min={1}
                                max={s.waitingQuantity}
                                value={drafts[key] ?? ""}
                                placeholder={String(s.waitingQuantity)}
                                disabled={paused || s.waitingQuantity === 0}
                                onChange={(e) => setDrafts((d) => ({ ...d, [key]: e.target.value }))}
                                className="flex-1 sm:col-span-2 h-8 text-xs font-mono"
                                aria-label={`Output ${s.name}`}
                              />
                              <Button
                                size="sm"
                                variant="outline"
                                className="sm:col-span-2 h-8 px-2.5 sm:px-1 text-[11px] shrink-0"
                                disabled={paused || s.waitingQuantity === 0 || busyId !== null}
                                onClick={() => run(key, () => manufacturingApi.logStep(o.id, s.id, { quantity: qtyOf(key, s.waitingQuantity) }), `Output ${s.name} dicatat.`, o)}
                              >
                                <Play className="h-3 w-3 mr-0.5" /> Catat
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <p className="text-[11px] text-muted-foreground">Kolom angka = unit yang selesai di proses itu (kosong = semua yang menunggu).</p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
                  <Button variant="outline" size="sm" className="h-8 gap-1 text-xs" disabled={busyId !== null}
                    onClick={() => run(`${o.id}:pause`, () => (paused ? manufacturingApi.resumeProductionOrder(o.id) : manufacturingApi.pauseProductionOrder(o.id)), paused ? "Order produksi dilanjutkan." : "Order produksi dijeda.", o)}>
                    <Pause className="h-3 w-3" /> {paused ? "Resume" : "Pause"}
                  </Button>
                  <Input type="number" min={1} max={ready} value={drafts[doneKey] ?? ""} placeholder={String(ready)} disabled={paused || ready === 0} onChange={(e) => setDrafts((d) => ({ ...d, [doneKey]: e.target.value }))} className="h-8 w-20 text-xs" aria-label="Unit diselesaikan" />
                  <Button variant="gradient" size="sm" className="h-8 gap-1 text-xs font-semibold" disabled={paused || ready === 0 || busyId !== null}
                    onClick={() => run(doneKey, () => manufacturingApi.completeBatch(o.id, { quantityCompleted: qtyOf(doneKey, ready) }), `${qtyOf(doneKey, ready)} unit selesai dicatat.`, o)}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Selesaikan unit
                  </Button>
                </div>
                {o.steps?.length > 0 && (
                  <div className="space-y-1.5">
                    <button type="button" className="text-[11px] font-semibold text-brand-indigo underline cursor-pointer" onClick={() => toggleLogs(o)}>{logsOpen === o.id ? "Sembunyikan riwayat log" : "Riwayat log proses"}</button>
                    {logsOpen === o.id && (
                      logs.length === 0 ? <p className="text-[11px] text-muted-foreground">Belum ada log.</p> : (
                        <table className="w-full text-[11px]"><tbody>
                          {logs.map((l) => {
                            const stepName = o.steps.find((s) => s.id === l.stepId)?.name ?? "Proses";
                            return (
                              <tr key={l.id} className={`border-t border-border ${l.voided ? "text-muted-foreground line-through" : ""}`}>
                                <td className="py-1">{l.date}</td><td>{stepName}</td><td className="text-right tabular-nums">{l.quantity} unit</td>
                                <td className="pl-2 no-underline">{l.voided ? <span title={l.voidReason}>batal</span> : <Button size="sm" variant="outline" className="h-6 px-2 text-[10px] text-rose-700" disabled={busyId !== null} onClick={() => voidLog(o, l, stepName)}>Batalkan</Button>}</td>
                              </tr>
                            );
                          })}
                        </tbody></table>
                      )
                    )}
                  </div>
                )}
                {ready === 0 && o.steps?.length > 0 && !paused && <p className="text-[11px] text-muted-foreground text-right">Belum ada unit yang melewati seluruh proses.</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
