"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { ClipboardCheck, Download, Printer } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { guestHygieneApi, HygieneEntryItem, HygieneFormItem, HygieneQuestion } from "@/lib/api/guesthygiene";
import { useAppStore } from "@/stores/app-store";
import { usePermission } from "@/lib/hooks/use-permission";
import { useConfirm } from "@/components/shared/confirm-modal";

const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const PER_PAGE = 20;
const td = "px-3 py-2 text-xs align-top";
const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "-");

export default function GuestHygienePage() {
  const confirm = useConfirm();
  const currentUser = useAppStore((s) => s.currentUser);
  const { canCreate, canEdit, canDelete } = usePermission("guesthygiene");
  const [tab, setTab] = React.useState<"entries" | "qr">("entries");
  const [forms, setForms] = React.useState<HygieneFormItem[]>([]);
  const [questions, setQuestions] = React.useState<HygieneQuestion[]>([]);
  const [entries, setEntries] = React.useState<HygieneEntryItem[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [formId, setFormId] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [riskOnly, setRiskOnly] = React.useState(false);
  const [open, setOpen] = React.useState<string | null>(null);
  const [name, setName] = React.useState("");
  const [notifyEmail, setNotifyEmail] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [tick, setTick] = React.useState(0);
  const reload = () => setTick((t) => t + 1);

  React.useEffect(() => {
    guestHygieneApi.questions().then((r) => setQuestions(r.data || [])).catch(() => undefined);
  }, []);

  React.useEffect(() => {
    guestHygieneApi.forms().then((r) => setForms(r.data || [])).catch((e) => setError(errText(e, "Gagal memuat formulir.")));
  }, [tick]);

  React.useEffect(() => {
    guestHygieneApi
      .entries({ formId: formId || undefined, from: from || undefined, to: to || undefined, search: search || undefined, risk: riskOnly ? "1" : undefined, page, perPage: PER_PAGE })
      .then((res) => {
        setEntries(res.data || []);
        setTotal(res.meta?.totalItems ?? 0);
      })
      .catch((e) => setError(errText(e, "Gagal memuat data higiene tamu.")));
  }, [formId, from, to, search, riskOnly, page, tick]);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      if (ok) setNotice(ok);
      reload();
    } catch (e) {
      setError(errText(e, "Terjadi kesalahan."));
    } finally {
      setBusy(false);
    }
  };

  const url = (key: string) => `${typeof window !== "undefined" ? window.location.origin : ""}/higiene-tamu/${key}`;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));

  const exportCsv = () => {
    const esc = (v: string) => `"${(v || "").replace(/"/g, '""')}"`;
    const head = ["No", "Tanggal", "Lokasi", "Nama", "Perusahaan", ...questions.map((q, i) => `${i + 1}. ${q.id}`), "Perlu perhatian", "Diverifikasi oleh", "Waktu verifikasi"];
    const rows = [head.map(esc).join(",")].concat(
      entries.map((e) => [String(e.number), fmt(e.visitedAt), e.formName, e.name, e.company, ...questions.map((q) => (e.answers[q.key] ? "Ya" : "Tidak")), e.hasRisk ? "Ya" : "Tidak", e.verifiedBy, e.verifiedAt ? fmt(e.verifiedAt) : ""].map(esc).join(","))
    );
    const blob = new Blob(["\uFEFF" + rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "higiene-tamu.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const printQr = (f: HygieneFormItem) => {
    const svg = document.getElementById(`qr-${f.id}`)?.outerHTML ?? "";
    const w = window.open("", "_blank", "width=500,height=650");
    if (!w) return;
    const logo = `${window.location.origin}/logo.png`;
    const css = "@page{margin:0}body{margin:0;padding:12mm 15mm;font-family:sans-serif;text-align:center}img{height:28mm;margin-bottom:8mm}h1{font-size:34pt;margin:0 0 4mm}h2{font-size:22pt;margin:0 0 4mm}p{font-size:18pt;margin:0 0 10mm}.qr{width:150mm;margin:0 auto}.qr svg{width:100%;height:auto;display:block}";
    w.document.write(`<html><head><title>QR Higiene Tamu</title><style>${css}</style></head><body><img src="${logo}" alt="Manna"><h1>Visitor Hygiene / Higiene Tamu</h1><h2>${f.name.replace(/</g, "&lt;")}</h2><p>Scan to fill in the form / Scan untuk mengisi formulir</p><div class="qr">${svg}</div><script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
          <ClipboardCheck className="h-6 w-6 text-brand-primary" />
          <span>Higiene Tamu (HKT)</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">Tamu scan QR, mengisi pernyataan kesehatan dan tanda tangan tanpa login. Datanya masuk ke sini untuk diverifikasi manajemen.</p>
      </div>

      {error && <div role="alert" className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}
      {notice && <div role="status" className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">{notice}</div>}

      <div className="flex gap-2">
        {([["entries", "Data Higiene Tamu"], ["qr", "QR & Lokasi"]] as const).map(([k, l]) => (
          <Button key={k} size="sm" variant={tab === k ? "gradient" : "outline"} onClick={() => setTab(k)} className="h-8 text-xs font-bold">{l}</Button>
        ))}
      </div>

      {tab === "entries" ? (
        <div className="space-y-3">
          <Card className="border-border shadow-2xs">
            <CardContent className="p-3 grid grid-cols-1 sm:grid-cols-5 gap-2 items-end">
              <label className="space-y-1 text-xs font-semibold sm:col-span-2">Cari<Input value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} placeholder="Nama atau perusahaan…" /></label>
              <label className="space-y-1 text-xs font-semibold">Lokasi
                <SearchSelect value={formId} onChange={(e) => { setPage(1); setFormId(e.target.value); }} className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-xs">
                  <option value="">Semua</option>
                  {forms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </SearchSelect>
              </label>
              <label className="space-y-1 text-xs font-semibold">Dari<Input type="date" value={from} onChange={(e) => { setPage(1); setFrom(e.target.value); }} /></label>
              <label className="space-y-1 text-xs font-semibold">Sampai<Input type="date" value={to} onChange={(e) => { setPage(1); setTo(e.target.value); }} /></label>
            </CardContent>
          </Card>
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" checked={riskOnly} onChange={(e) => { setPage(1); setRiskOnly(e.target.checked); }} />Hanya yang menjawab &quot;Ya&quot; (perlu perhatian)</label>
            <span className="text-xs text-muted-foreground">{total} data</span>
            <Button size="sm" variant="outline" onClick={exportCsv} disabled={entries.length === 0} className="h-8 gap-1.5 text-xs"><Download className="h-3.5 w-3.5" />Ekspor CSV (halaman ini)</Button>
          </div>
          <Card className="border-border shadow-2xs overflow-x-auto">
            <CardContent className="p-0">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-[11px] uppercase text-muted-foreground">
                  <tr>{["No", "Tanggal", "Nama", "Perusahaan", "Kesehatan", "Verifikasi", "Lokasi", ""].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {entries.length === 0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-xs text-muted-foreground">Belum ada data.</td></tr>}
                  {entries.map((e) => (
                    <React.Fragment key={e.id}>
                      <tr className="border-t border-border">
                        <td className={td}>{e.number}</td>
                        <td className={td}>{fmt(e.visitedAt)}</td>
                        <td className={`${td} font-semibold`}>{e.name}</td>
                        <td className={td}>{e.company || "-"}</td>
                        <td className={td}>
                          {e.hasRisk ? <span className="font-semibold text-rose-600">Ada jawaban &quot;Ya&quot;</span> : <span className="text-emerald-700">Semua &quot;Tidak&quot;</span>}
                          <div><button className="text-[11px] underline text-muted-foreground" onClick={() => setOpen(open === e.id ? null : e.id)}>{open === e.id ? "Tutup detail" : "Lihat detail & tanda tangan"}</button></div>
                        </td>
                        <td className={td}>
                          {e.verifiedAt ? (
                            <div>
                              <span className="font-semibold text-emerald-700">Terverifikasi</span>
                              <div className="text-[11px] text-muted-foreground">oleh {e.verifiedBy}</div>
                              {canEdit && <button className="text-[11px] underline text-muted-foreground" onClick={() => run(() => guestHygieneApi.verify(e.id, false, ""))}>Batalkan</button>}
                            </div>
                          ) : canEdit ? (
                            <Button size="sm" variant="outline" disabled={busy} className="h-7 px-2 text-[11px]" onClick={() => run(() => guestHygieneApi.verify(e.id, true, currentUser.name), "Data diverifikasi.")}>Verifikasi</Button>
                          ) : "Menunggu"}
                        </td>
                        <td className={td}>{e.formName}</td>
                        <td className={td}>
                          {canDelete && (
                            <Button size="sm" variant="outline" disabled={busy} className="h-7 px-2 text-[11px] text-rose-600 border-rose-200" onClick={async () => {
                              const ok = await confirm({ title: "Hapus Data", message: `Hapus data higiene ${e.name}?`, variant: "destructive", confirmText: "Hapus" });
                              if (ok) run(() => guestHygieneApi.deleteEntry(e.id), "Data dihapus.");
                            }}>Hapus</Button>
                          )}
                        </td>
                      </tr>
                      {open === e.id && (
                        <tr className="bg-slate-50/60">
                          <td colSpan={8} className="px-3 py-3">
                            <div className="grid gap-4 sm:grid-cols-2">
                              <ol className="space-y-1 text-xs">
                                {questions.map((q, i) => (
                                  <li key={q.key} className="flex justify-between gap-3">
                                    <span>{i + 1}. {q.id}</span>
                                    <span className={e.answers[q.key] ? "font-bold text-rose-600" : "text-emerald-700"}>{e.answers[q.key] ? "Ya" : "Tidak"}</span>
                                  </li>
                                ))}
                              </ol>
                              <div className="text-xs">
                                <p className="mb-1 font-semibold">Tanda tangan pengunjung</p>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={e.signature} alt={`Tanda tangan ${e.name}`} className="h-24 rounded border border-border bg-white" />
                                <p className="mt-1 text-muted-foreground">Dinyatakan {fmt(e.declaredAt)}</p>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
          <div className="flex items-center justify-end gap-2 text-xs">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)} className="h-7 text-[11px]">Sebelumnya</Button>
            <span>{page} / {pages}</span>
            <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)} className="h-7 text-[11px]">Berikutnya</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {canCreate && (
            <Card className="border-border shadow-2xs">
              <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <label className="space-y-1 text-xs font-semibold sm:col-span-2">Nama lokasi<Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Gerbang Pabrik" /></label>
                <label className="space-y-1 text-xs font-semibold">Email notifikasi (opsional)<Input type="email" value={notifyEmail} onChange={(e) => setNotifyEmail(e.target.value)} /></label>
                <Button size="sm" disabled={busy || !name.trim()} onClick={() => run(async () => { await guestHygieneApi.createForm({ name, notifyEmail: notifyEmail || undefined }); setName(""); setNotifyEmail(""); }, "Formulir dibuat.")} className="h-9 text-xs font-bold">Buat Formulir</Button>
              </CardContent>
            </Card>
          )}
          {forms.length === 0 && <p className="text-xs text-muted-foreground">Belum ada formulir. Buat satu untuk mendapatkan QR code.</p>}
          {forms.map((f) => (
            <Card key={f.id} className="border-border shadow-2xs">
              <CardContent className="p-4 flex flex-col sm:flex-row gap-4">
                <div className="shrink-0 rounded-lg border border-border bg-white p-2 w-fit">
                  <QRCodeSVG id={`qr-${f.id}`} value={url(f.key)} size={140} marginSize={1} />
                </div>
                <div className="flex-1 space-y-2 min-w-0">
                  <div className="text-sm font-bold">{f.name} <span className={`ml-1 text-[10px] font-bold ${f.isActive ? "text-emerald-700" : "text-slate-500"}`}>{f.isActive ? "Aktif" : "Nonaktif"}</span></div>
                  <div className="text-[11px] text-muted-foreground">{f.entries} data{f.notifyEmail ? ` · notifikasi ke ${f.notifyEmail}` : ""}</div>
                  <div className="flex items-center gap-2">
                    <input readOnly value={url(f.key)} onFocus={(e) => e.currentTarget.select()} className="flex-1 min-w-0 rounded border border-input bg-slate-50 px-2 py-1 text-[11px] font-mono" aria-label="Tautan formulir higiene tamu" />
                    <Button size="sm" variant="outline" onClick={() => navigator.clipboard?.writeText(url(f.key)).then(() => setNotice("Tautan disalin."))} className="h-7 px-2 text-[11px]">Salin</Button>
                  </div>
                  {canEdit && (
                    <details className="text-[11px]">
                      <summary className="cursor-pointer font-semibold text-muted-foreground">Ubah sambutan, pesan sukses &amp; peraturan</summary>
                      <p className="mt-1 font-semibold">Pesan sambutan (tampil di atas form)</p>
                      <textarea key={f.id + f.welcomeMessage} defaultValue={f.welcomeMessage} rows={2} maxLength={500} id={`welcome-${f.id}`} className="w-full rounded border border-input bg-white p-2 text-[11px]" />
                      <p className="mt-1 font-semibold">Pesan sukses (tampil setelah tamu mengirim)</p>
                      <textarea key={f.id + f.successMessage} defaultValue={f.successMessage} rows={2} maxLength={500} id={`success-${f.id}`} className="w-full rounded border border-input bg-white p-2 text-[11px]" />
                      <p className="mt-1 font-semibold">Peraturan - English</p>
                      <textarea key={f.id + f.rulesEn} defaultValue={f.rulesEn} rows={7} id={`rules-en-${f.id}`} className="w-full rounded border border-input bg-white p-2 text-[11px]" />
                      <p className="mt-1 font-semibold">Peraturan - Bahasa Indonesia</p>
                      <textarea key={f.id + f.rules} defaultValue={f.rules} rows={7} id={`rules-${f.id}`} className="w-full rounded border border-input bg-white p-2 text-[11px]" />
                      <Button size="sm" variant="outline" disabled={busy} className="mt-1 h-7 px-2 text-[11px]" onClick={() => {
                        const v = (id: string) => (document.getElementById(`${id}-${f.id}`) as HTMLTextAreaElement).value;
                        run(() => guestHygieneApi.updateForm(f.id, { welcomeMessage: v("welcome"), successMessage: v("success"), rules: v("rules"), rulesEn: v("rules-en") }), "Pengaturan disimpan.");
                      }}>Simpan</Button>
                    </details>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => printQr(f)} className="h-7 px-2 text-[11px] gap-1"><Printer className="h-3 w-3" />Cetak QR</Button>
                    {canEdit && <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => guestHygieneApi.updateForm(f.id, { isActive: !f.isActive }))} className="h-7 px-2 text-[11px]">{f.isActive ? "Nonaktifkan" : "Aktifkan"}</Button>}
                    {canDelete && <Button size="sm" variant="outline" disabled={busy} onClick={async () => {
                      const ok = await confirm({ title: "Hapus Formulir", message: `Hapus formulir ${f.name}?`, description: "QR yang sudah tercetak akan berhenti berfungsi. Data yang sudah masuk tetap tersimpan.", variant: "destructive", confirmText: "Hapus" });
                      if (ok) run(() => guestHygieneApi.deleteForm(f.id), "Formulir dihapus.");
                    }} className="h-7 px-2 text-[11px] text-rose-600 border-rose-200">Hapus</Button>}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
