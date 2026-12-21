"use client";

import * as React from "react";
import Image from "next/image";
import { useParams } from "next/navigation";
import { API_BASE_URL } from "@/lib/api/client";
import { getUserFriendlyErrorMessage } from "@/lib/utils/error-message";

interface BookInfo {
  name: string;
  welcomeMessage: string;
  successMessage: string;
  enableCheckout: boolean;
  rules: string;
}

const EMPTY = { name: "", idNumber: "", company: "", meetWho: "", purpose: "", phone: "", notes: "", hasAppointment: "" as "" | "yes" | "no", acknowledged: false, website: "" };

/** Public guest book. No sign-in; the company is resolved from the key on the server. */
export default function PublicGuestBookPage() {
  const { key } = useParams<{ key: string }>();
  const [info, setInfo] = React.useState<BookInfo | null>(null);
  const [state, setState] = React.useState<"loading" | "ready" | "missing" | "sent">("loading");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [values, setValues] = React.useState(EMPTY);
  // Optional check-out: the token returned at check-in is kept on this device only.
  const tokenKey = `guestbook-checkout:${key}`;
  const [token, setToken] = React.useState<string | null>(null);
  const [out, setOut] = React.useState(false);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(window.localStorage.getItem(tokenKey));
  }, [tokenKey]);

  const checkout = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/public/guestbook/${encodeURIComponent(key)}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!res.ok && res.status !== 404) throw new Error("Gagal check-out. Silakan coba lagi.");
      window.localStorage.removeItem(tokenKey);
      setToken(null);
      setOut(true);
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err, "Gagal check-out. Silakan coba lagi."));
    } finally {
      setBusy(false);
    }
  };

  React.useEffect(() => {
    let alive = true;
    fetch(`${API_BASE_URL}/public/guestbook/${encodeURIComponent(key)}`)
      .then(async (res) => {
        const body = await res.json();
        if (!alive) return;
        if (!res.ok || !body.data) return setState("missing");
        setInfo(body.data);
        setState("ready");
      })
      .catch(() => alive && setState("missing"));
    return () => {
      alive = false;
    };
  }, [key]);

  const set = (k: "name" | "idNumber" | "company" | "meetWho" | "purpose" | "phone" | "notes" | "website") => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/public/guestbook/${encodeURIComponent(key)}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, hasAppointment: values.hasAppointment === "yes" }),
      });
      let body: { error?: { message?: string }; data?: { checkoutToken?: string } } | null = null;
      try {
        body = await res.json();
      } catch {
        body = null;
      }
      if (!res.ok) throw new Error(body?.error?.message || "Gagal mengirim. Silakan coba lagi.");
      if (body?.data?.checkoutToken) {
        window.localStorage.setItem(tokenKey, body.data.checkoutToken);
        setToken(body.data.checkoutToken);
      }
      setOut(false);
      setState("sent");
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err, "Gagal mengirim. Silakan coba lagi."));
    } finally {
      setBusy(false);
    }
  };

  const field = "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";
  const label = "block text-sm font-medium text-slate-700";

  return (
    <main className="min-h-screen bg-slate-50 flex items-start justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <Image src="/logo.png" alt="Manna" width={109} height={43} priority className="mb-4 h-10 w-auto object-contain" />
        {state === "loading" && <p className="text-sm text-slate-500">Memuat…</p>}
        {state === "missing" && <p className="text-sm text-slate-700">Buku tamu tidak ditemukan atau sudah tidak aktif.</p>}
        {state === "sent" && (
          <div className="space-y-3">
            <p role="status" className="text-sm text-emerald-700">{out ? "Terima kasih, check-out Anda sudah tercatat." : info?.successMessage}</p>
            {info?.enableCheckout && token && (
              <div className="space-y-2">
                <p className="text-xs text-slate-500">Saat meninggalkan lokasi, tekan tombol ini (opsional).</p>
                <button type="button" disabled={busy} onClick={checkout} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Memproses…" : "Check-out"}</button>
                {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
              </div>
            )}
            <button
              type="button"
              className="text-sm text-slate-600 underline"
              onClick={() => {
                setValues(EMPTY);
                setState("ready");
              }}
            >
              Isi untuk tamu lain
            </button>
          </div>
        )}
        {state === "ready" && info && info.enableCheckout && token && !out && (
          <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 space-y-2">
            <p>Anda masih tercatat berada di lokasi. Sudah selesai?</p>
            <button type="button" disabled={busy} onClick={checkout} className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">Check-out</button>
          </div>
        )}
        {state === "ready" && info && (
          <form onSubmit={submit} className="space-y-3">
            <h1 className="text-lg font-bold text-slate-900">{info.name}</h1>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Form Kedatangan Tamu</p>
            <p className="text-sm text-slate-600">{info.welcomeMessage}</p>
            <label className={label}>Nama Pengunjung / Tamu *<input required className={field} value={values.name} onChange={set("name")} maxLength={255} autoComplete="name" /></label>
            <label className={label}>No KTP / SIM *<input required className={field} value={values.idNumber} onChange={set("idNumber")} maxLength={50} inputMode="text" autoComplete="off" /></label>
            <label className={label}>Nama Perusahaan<input className={field} value={values.company} onChange={set("company")} maxLength={255} autoComplete="organization" /></label>
            <label className={label}>Nama yang ingin dikunjungi *<input required className={field} value={values.meetWho} onChange={set("meetWho")} maxLength={255} /></label>
            <label className={label}>Keperluan *<textarea required rows={2} className={field} value={values.purpose} onChange={set("purpose")} maxLength={500} /></label>
            <label className={label}>No. Telepon / WhatsApp<input type="tel" inputMode="tel" className={field} value={values.phone} onChange={set("phone")} maxLength={30} autoComplete="tel" /></label>
            <label className={label}>Catatan<textarea rows={2} className={field} value={values.notes} onChange={set("notes")} maxLength={2000} /></label>
            <fieldset className="space-y-1">
              <legend className={label}>Sudah ada janji dengan yang dikunjungi? *</legend>
              {([["yes", "Sudah"], ["no", "Belum"]] as const).map(([v, l]) => (
                <label key={v} className="mr-4 inline-flex items-center gap-1.5 text-sm text-slate-700">
                  <input type="radio" name="appt" required checked={values.hasAppointment === v} onChange={() => setValues((x) => ({ ...x, hasAppointment: v }))} />{l}
                </label>
              ))}
            </fieldset>
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-bold text-slate-800 mb-1">Petunjuk dan Peraturan Memasuki Lingkungan</p>
              <div className="max-h-48 overflow-y-auto whitespace-pre-line text-xs text-slate-700">{info.rules}</div>
            </div>
            <label className="flex items-start gap-2 text-sm text-slate-700">
              <input type="checkbox" required className="mt-1" checked={values.acknowledged} onChange={(e) => setValues((x) => ({ ...x, acknowledged: e.target.checked }))} />
              <span>Saya telah membaca dan mengetahui petunjuk dan peraturan di atas. *</span>
            </label>
            {/* Honeypot: hidden from people, tempting to bots. */}
            <div aria-hidden="true" style={{ position: "absolute", left: "-10000px" }}>
              <label>Website<input tabIndex={-1} autoComplete="off" value={values.website} onChange={set("website")} /></label>
            </div>
            {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
            <button type="submit" disabled={busy} className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Mengirim…" : "Kirim"}</button>
          </form>
        )}
      </div>
    </main>
  );
}
