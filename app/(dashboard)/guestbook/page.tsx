"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { BookUser, Download, Printer } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { guestbookApi, GuestBookItem, GuestEntryItem } from "@/lib/api/guestbook";
import { useAppStore } from "@/stores/app-store";
import { usePermission } from "@/lib/hooks/use-permission";
import { useConfirm } from "@/components/shared/confirm-modal";

const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const PER_PAGE = 20;
const td = "px-3 py-2 text-xs align-top";

export default function GuestBookPage() {
  const confirm = useConfirm();
  const currentUser = useAppStore((s) => s.currentUser);
  const { canCreate, canEdit, canDelete } = usePermission("guestbook");
  const [tab, setTab] = React.useState<"entries" | "qr">("entries");
  const [books, setBooks] = React.useState<GuestBookItem[]>([]);
  const [entries, setEntries] = React.useState<GuestEntryItem[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [bookId, setBookId] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [name, setName] = React.useState("");
  const [notifyEmail, setNotifyEmail] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [tick, setTick] = React.useState(0);
  const reload = () => setTick((t) => t + 1);

  React.useEffect(() => {
    guestbookApi.books().then((r) => setBooks(r.data || [])).catch((e) => setError(errText(e, "Gagal memuat buku tamu.")));
  }, [tick]);

  React.useEffect(() => {
    guestbookApi
      .entries({ bookId: bookId || undefined, from: from || undefined, to: to || undefined, search: search || undefined, page, perPage: PER_PAGE })
      .then((res) => {
        setEntries(res.data || []);
        setTotal(res.meta?.totalItems ?? 0);
      })
      .catch((e) => setError(errText(e, "Gagal memuat daftar tamu.")));
  }, [bookId, from, to, search, page, tick]);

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

  const url = (key: string) => `${typeof window !== "undefined" ? window.location.origin : ""}/buku-tamu/${key}`;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));

  const exportCsv = () => {
    const esc = (v: string) => `"${(v || "").replace(/"/g, '""')}"`;
    const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("id-ID") : "");
    const appr = { pending: "Menunggu", approved: "Disetujui", rejected: "Tidak setuju" } as const;
    const rows = [["No", "Masuk", "Keluar", "Lokasi", "Nama", "No KTP/SIM", "Telepon", "Email", "Instansi", "Dikunjungi", "Keperluan", "Catatan", "Janji", "Persetujuan", "Disetujui oleh"].join(",")].concat(
      entries.map((e) => [String(e.number), fmt(e.visitedAt), fmt(e.checkedOutAt), e.bookName, e.name, e.idNumber ? `'${e.idNumber}` : "", e.phone, e.email || "", e.company, e.meetWho, e.purpose, e.notes, e.hasAppointment ? "Sudah" : "Belum", appr[e.approval], e.approvedBy].map(esc).join(","))
    );
    const blob = new Blob(["\uFEFF" + rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "buku-tamu.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const printQr = (b: GuestBookItem) => {
    const svg = document.getElementById(`qr-${b.id}`)?.outerHTML ?? "";
    const w = window.open("", "_blank", "width=500,height=650");
    if (!w) return;
    const logo = `${window.location.origin}/logo.png`;
    // The on-screen SVG has a fixed 140px size; stretch it to fill the page (it is a vector, so it stays sharp).
    const css = "@page{margin:0}body{margin:0;padding:12mm 15mm;font-family:sans-serif;text-align:center}img{height:28mm;margin-bottom:8mm}h1{font-size:34pt;margin:0 0 4mm}p{font-size:20pt;margin:0 0 10mm}.qr{width:150mm;margin:0 auto}.qr svg{width:100%;height:auto;display:block}";
    w.document.write(`<html><head><title>QR Buku Tamu</title><style>${css}</style></head><body><img src="${logo}" alt="Manna"><h1>${b.name.replace(/</g, "&lt;")}</h1><p>Scan untuk mengisi buku tamu</p><div class="qr">${svg}</div><script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
          <BookUser className="h-6 w-6 text-brand-primary" />
          <span>Buku Tamu</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">1 QR utama Factory untuk tamu tanpa login (terpisah dari form pemeriksaan kesehatan tamu / HKT). Nama &amp; No. Telepon wajib; instansi &amp; email opsional.</p>
      </div>

      {error && <div role="alert" className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}
      {notice && <div role="status" className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">{notice}</div>}

      <div className="flex gap-2">
        {([["entries", "Daftar Tamu"], ["qr", "QR Utama (Factory)"]] as const).map(([k, l]) => (
          <Button key={k} size="sm" variant={tab === k ? "gradient" : "outline"} onClick={() => setTab(k)} className="h-8 text-xs font-bold">{l}</Button>
        ))}
      </div>

      {tab === "entries" ? (
        <div className="space-y-3">
          <Card className="border-border shadow-2xs">
            <CardContent className="p-3 grid grid-cols-1 sm:grid-cols-5 gap-2 items-end">
              <label className="space-y-1 text-xs font-semibold sm:col-span-2">Cari<Input value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} placeholder="Nama, KTP/SIM, perusahaan, telepon, dikunjungi…" /></label>
              <label className="space-y-1 text-xs font-semibold">Lokasi
                <SearchSelect value={bookId} onChange={(e) => { setPage(1); setBookId(e.target.value); }} className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-xs">
                  <option value="">Semua</option>
                  {books.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </SearchSelect>
              </label>
              <label className="space-y-1 text-xs font-semibold">Dari<Input type="date" value={from} onChange={(e) => { setPage(1); setFrom(e.target.value); }} /></label>
              <label className="space-y-1 text-xs font-semibold">Sampai<Input type="date" value={to} onChange={(e) => { setPage(1); setTo(e.target.value); }} /></label>
            </CardContent>
          </Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">{total} tamu</span>
            <Button size="sm" variant="outline" onClick={exportCsv} disabled={entries.length === 0} className="h-8 gap-1.5 text-xs"><Download className="h-3.5 w-3.5" />Ekspor CSV (halaman ini)</Button>
          </div>
          <Card className="border-border shadow-2xs overflow-x-auto">
            <CardContent className="p-0">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-[11px] uppercase text-muted-foreground">
                  <tr>{["No", "Masuk", "Keluar", "Nama / KTP-SIM", "Perusahaan", "Keperluan", "Dikunjungi", "Janji", "Persetujuan", "Lokasi", ""].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {entries.length === 0 && <tr><td colSpan={11} className="px-3 py-8 text-center text-xs text-muted-foreground">Belum ada tamu.</td></tr>}
                  {entries.map((e) => (
                    <tr key={e.id} className="border-t border-border">
                      <td className={td}>{e.number}</td>
                      <td className={td}>{new Date(e.visitedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}</td>
                      <td className={td}>
                        {e.checkedOutAt ? new Date(e.checkedOutAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : canEdit ? (
                          <Button size="sm" variant="outline" disabled={busy} className="h-7 px-2 text-[11px]" onClick={() => run(() => guestbookApi.checkoutEntry(e.id), "Tamu di-check-out.")}>Check-out</Button>
                        ) : "-"}
                      </td>
                      <td className={`${td} font-semibold`}>{e.name}{e.phone && <div className="font-normal text-[11px] text-foreground">{e.phone}</div>}{e.email && <div className="font-normal text-[11px] text-muted-foreground">{e.email}</div>}{e.idNumber && <div className="font-normal text-[11px] text-muted-foreground">KTP/SIM: {e.idNumber}</div>}</td>
                      <td className={td}>{e.company || "-"}</td>
                      <td className={td}>{e.purpose}{e.notes && <div className="text-[11px] text-muted-foreground">Catatan: {e.notes}</div>}</td>
                      <td className={td}>{e.meetWho}</td>
                      <td className={td}>{e.hasAppointment ? "Sudah" : "Belum"}</td>
                      <td className={td}>
                        {e.approval === "pending" ? (
                          canEdit ? (
                            <div className="flex gap-1">
                              <Button size="sm" variant="outline" disabled={busy} className="h-7 px-2 text-[11px] text-emerald-700 border-emerald-200" onClick={() => run(() => guestbookApi.decide(e.id, "approved", currentUser.name), "Tamu disetujui.")}>Setuju</Button>
                              <Button size="sm" variant="outline" disabled={busy} className="h-7 px-2 text-[11px] text-rose-600 border-rose-200" onClick={() => run(() => guestbookApi.decide(e.id, "rejected", currentUser.name), "Tamu ditolak.")}>Tidak</Button>
                            </div>
                          ) : "Menunggu"
                        ) : (
                          <div>
                            <span className={e.approval === "approved" ? "font-semibold text-emerald-700" : "font-semibold text-rose-600"}>{e.approval === "approved" ? "Disetujui" : "Tidak setuju"}</span>
                            {e.approvedBy && <div className="text-[11px] text-muted-foreground">oleh {e.approvedBy}</div>}
                            {canEdit && <button className="text-[11px] underline text-muted-foreground" onClick={() => run(() => guestbookApi.decide(e.id, "pending", ""))}>Reset</button>}
                          </div>
                        )}
                      </td>
                      <td className={td}>{e.bookName}</td>
                      <td className={td}>
                        {canDelete && (
                          <Button size="sm" variant="outline" disabled={busy} className="h-7 px-2 text-[11px] text-rose-600 border-rose-200" onClick={async () => {
                            const ok = await confirm({ title: "Hapus Data Tamu", message: `Hapus data tamu ${e.name}?`, variant: "destructive", confirmText: "Hapus" });
                            if (ok) run(() => guestbookApi.deleteEntry(e.id), "Data tamu dihapus.");
                          }}>Hapus</Button>
                        )}
                      </td>
                    </tr>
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
          {canCreate && books.length === 0 && (
            <Card className="border-border shadow-2xs">
              <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <label className="space-y-1 text-xs font-semibold sm:col-span-2">Nama QR Utama<Input value={name || "Factory"} onChange={(e) => setName(e.target.value)} placeholder="Factory" /></label>
                <label className="space-y-1 text-xs font-semibold">Email notifikasi (opsional)<Input type="email" value={notifyEmail} onChange={(e) => setNotifyEmail(e.target.value)} /></label>
                <Button size="sm" disabled={busy} onClick={() => run(async () => { await guestbookApi.createBook({ name: (name || "Factory").trim(), notifyEmail: notifyEmail || undefined }); setName(""); setNotifyEmail(""); }, "QR Utama Factory dibuat.")} className="h-9 text-xs font-bold">Buat QR Factory</Button>
              </CardContent>
            </Card>
          )}
          {books.length === 0 && <p className="text-xs text-muted-foreground">Belum ada QR utama buku tamu. Klik Buat QR Factory untuk membuat.</p>}
          {books.map((b) => (
            <Card key={b.id} className="border-border shadow-2xs">
              <CardContent className="p-4 flex flex-col sm:flex-row gap-4">
                <div className="shrink-0 rounded-lg border border-border bg-white p-2 w-fit">
                  <QRCodeSVG id={`qr-${b.id}`} value={url(b.key)} size={140} marginSize={1} />
                </div>
                <div className="flex-1 space-y-2 min-w-0">
                  <div className="text-sm font-bold">{b.name} <span className={`ml-1 text-[10px] font-bold ${b.isActive ? "text-emerald-700" : "text-slate-500"}`}>{b.isActive ? "Aktif" : "Nonaktif"}</span></div>
                  <div className="text-[11px] text-muted-foreground">{b.entries} tamu · check-out {b.enableCheckout ? "oleh tamu aktif" : "hanya oleh petugas"}{b.notifyEmail ? ` · notifikasi ke ${b.notifyEmail}` : ""}</div>
                  <div className="flex items-center gap-2">
                    <input readOnly value={url(b.key)} onFocus={(e) => e.currentTarget.select()} className="flex-1 min-w-0 rounded border border-input bg-slate-50 px-2 py-1 text-[11px] font-mono" aria-label="Tautan buku tamu" />
                    <Button size="sm" variant="outline" onClick={() => navigator.clipboard?.writeText(url(b.key)).then(() => setNotice("Tautan disalin."))} className="h-7 px-2 text-[11px]">Salin</Button>
                  </div>
                  {canEdit && (
                    <details className="text-[11px]">
                      <summary className="cursor-pointer font-semibold text-muted-foreground">Ubah sambutan, pesan sukses &amp; peraturan</summary>
                      <p className="mt-1 font-semibold">Pesan sambutan (tampil di atas form)</p>
                      <textarea key={b.id + b.welcomeMessage} defaultValue={b.welcomeMessage} rows={2} maxLength={500} id={`welcome-${b.id}`} className="w-full rounded border border-input bg-white p-2 text-[11px]" />
                      <p className="mt-1 font-semibold">Pesan sukses (tampil setelah tamu mengirim)</p>
                      <textarea key={b.id + b.successMessage} defaultValue={b.successMessage} rows={2} maxLength={500} id={`success-${b.id}`} className="w-full rounded border border-input bg-white p-2 text-[11px]" />
                      <p className="mt-1 font-semibold">English</p>
                      <textarea key={b.id + b.rulesEn} defaultValue={b.rulesEn} rows={7} id={`rules-en-${b.id}`} className="w-full rounded border border-input bg-white p-2 text-[11px]" />
                      <p className="mt-1 font-semibold">Bahasa Indonesia</p>
                      <textarea key={b.id + b.rules} defaultValue={b.rules} rows={7} id={`rules-${b.id}`} className="w-full rounded border border-input bg-white p-2 text-[11px]" />
                      <Button size="sm" variant="outline" disabled={busy} className="mt-1 h-7 px-2 text-[11px]" onClick={() => run(() => guestbookApi.updateBook(b.id, { welcomeMessage: (document.getElementById(`welcome-${b.id}`) as HTMLTextAreaElement).value, successMessage: (document.getElementById(`success-${b.id}`) as HTMLTextAreaElement).value, rules: (document.getElementById(`rules-${b.id}`) as HTMLTextAreaElement).value, rulesEn: (document.getElementById(`rules-en-${b.id}`) as HTMLTextAreaElement).value }), "Pengaturan disimpan.")}>Simpan</Button>
                    </details>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => printQr(b)} className="h-7 px-2 text-[11px] gap-1"><Printer className="h-3 w-3" />Cetak QR</Button>
                    {canEdit && <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => guestbookApi.updateBook(b.id, { enableCheckout: !b.enableCheckout }))} className="h-7 px-2 text-[11px]">{b.enableCheckout ? "Matikan check-out tamu" : "Aktifkan check-out tamu"}</Button>}
                    {canEdit && <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => guestbookApi.updateBook(b.id, { isActive: !b.isActive }))} className="h-7 px-2 text-[11px]">{b.isActive ? "Nonaktifkan" : "Aktifkan"}</Button>}
                    {canDelete && <Button size="sm" variant="outline" disabled={busy} onClick={async () => {
                      const ok = await confirm({ title: "Hapus Buku Tamu", message: `Hapus buku tamu ${b.name}?`, description: "QR yang sudah tercetak akan berhenti berfungsi. Data tamu yang sudah masuk tetap tersimpan.", variant: "destructive", confirmText: "Hapus" });
                      if (ok) run(() => guestbookApi.deleteBook(b.id), "Buku tamu dihapus.");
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
