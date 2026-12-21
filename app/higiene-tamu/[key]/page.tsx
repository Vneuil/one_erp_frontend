"use client";

import * as React from "react";
import Image from "next/image";
import { useParams } from "next/navigation";
import { API_BASE_URL } from "@/lib/api/client";
import { getUserFriendlyErrorMessage } from "@/lib/utils/error-message";
import { SignaturePad, SignaturePadHandle } from "@/components/shared/signature-pad";

interface Question {
  key: string;
  id: string;
  en: string;
}

interface FormInfo {
  name: string;
  welcomeMessage: string;
  successMessage: string;
  rules: string;
  rulesEn: string;
  questions: Question[];
}

type Answer = "" | "yes" | "no";

/** Public visitor hygiene declaration (QC-024-HKT). No sign-in; the company is resolved from the key on the server. */
export default function PublicGuestHygienePage() {
  const { key } = useParams<{ key: string }>();
  const [info, setInfo] = React.useState<FormInfo | null>(null);
  const [state, setState] = React.useState<"loading" | "ready" | "missing" | "sent">("loading");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [name, setName] = React.useState("");
  const [company, setCompany] = React.useState("");
  const [website, setWebsite] = React.useState("");
  const [answers, setAnswers] = React.useState<Record<string, Answer>>({});
  const [declared, setDeclared] = React.useState(false);
  const [hasInk, setHasInk] = React.useState(false);
  const pad = React.useRef<SignaturePadHandle>(null);

  React.useEffect(() => {
    let alive = true;
    fetch(`${API_BASE_URL}/public/guesthygiene/${encodeURIComponent(key)}`)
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

  const reset = () => {
    setName("");
    setCompany("");
    setAnswers({});
    setDeclared(false);
    setHasInk(false);
    setError(null);
    setState("ready");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!info) return;
    if (info.questions.some((q) => !answers[q.key])) {
      setError("Please answer every question. / Mohon jawab semua pertanyaan.");
      return;
    }
    const signature = pad.current?.toDataURL();
    if (!signature) {
      setError("Please sign in the box. / Mohon tanda tangan pada kotak yang tersedia.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/public/guesthygiene/${encodeURIComponent(key)}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          company,
          answers: Object.fromEntries(info.questions.map((q) => [q.key, answers[q.key] === "yes"])),
          declared,
          signature,
          website,
        }),
      });
      let body: { error?: { message?: string } } | null = null;
      try {
        body = await res.json();
      } catch {
        body = null;
      }
      if (!res.ok) throw new Error(body?.error?.message || "Submission failed, please try again. / Gagal mengirim. Silakan coba lagi.");
      setState("sent");
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err, "Submission failed, please try again. / Gagal mengirim. Silakan coba lagi."));
    } finally {
      setBusy(false);
    }
  };

  const field = "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";
  const label = "block text-sm font-medium text-slate-700";
  const today = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

  return (
    <main className="min-h-screen bg-slate-50 flex items-start justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <Image src="/logo.png" alt="Manna" width={109} height={43} priority className="mb-4 h-10 w-auto object-contain" />
        {state === "loading" && <p className="text-sm text-slate-500">Loading… / Memuat…</p>}
        {state === "missing" && <p className="text-sm text-slate-700">Form not found or no longer active. / Formulir tidak ditemukan atau sudah tidak aktif.</p>}
        {state === "sent" && (
          <div className="space-y-3">
            <p role="status" className="text-sm text-emerald-700">{info?.successMessage}</p>
            <button type="button" className="text-sm text-slate-600 underline" onClick={reset}>Register another visitor / Isi untuk pengunjung lain</button>
          </div>
        )}
        {state === "ready" && info && (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <h1 className="text-lg font-bold text-slate-900">Visitor Hygiene / Higiene Tamu</h1>
              <p className="text-xs text-slate-500">{info.name}</p>
            </div>
            <p className="text-sm text-slate-600">{info.welcomeMessage}</p>

            <label className={label}>Dear Mr./Mrs. / Kepada Yth. Bapak/Ibu *<input required className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={255} autoComplete="name" /></label>
            <label className={label}>Company / Nama Perusahaan<input className={field} value={company} onChange={(e) => setCompany(e.target.value)} maxLength={255} autoComplete="organization" /></label>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-bold text-slate-800 mb-1">1. Rules to know / Perlu diketahui</p>
              <div className="max-h-56 overflow-y-auto text-xs text-slate-700 space-y-3">
                <div>
                  <p className="font-bold text-slate-800">English</p>
                  <div className="whitespace-pre-line">{info.rulesEn}</div>
                </div>
                <div>
                  <p className="font-bold text-slate-800">Bahasa Indonesia</p>
                  <div className="whitespace-pre-line">{info.rules}</div>
                </div>
              </div>
            </div>

            <div>
              <p className="text-sm font-bold text-slate-800">2. Health statement / Pernyataan kesehatan *</p>
              <p className="text-xs text-slate-500 mb-2">Please choose Yes or No for each question. / Mohon pilih Ya atau Tidak pada tiap pertanyaan.</p>
              <ol className="space-y-3">
                {info.questions.map((q, i) => (
                  <li key={q.key} className="rounded-md border border-slate-200 p-3">
                    <p className="text-sm text-slate-800">{i + 1}. {q.en}</p>
                    <p className="text-xs text-slate-500">{q.id}</p>
                    <div className="mt-2 flex gap-5">
                      {([["yes", "Yes / Ya"], ["no", "No / Tidak"]] as const).map(([v, l]) => (
                        <label key={v} className="inline-flex items-center gap-1.5 text-sm text-slate-700">
                          <input type="radio" name={q.key} required checked={answers[q.key] === v} onChange={() => setAnswers((a) => ({ ...a, [q.key]: v }))} />{l}
                        </label>
                      ))}
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <label className="flex items-start gap-2 text-sm text-slate-700">
              <input type="checkbox" required className="mt-1" checked={declared} onChange={(e) => setDeclared(e.target.checked)} />
              <span>I declare that the information above is true and I have read the rules. / Saya menyatakan bahwa informasi di atas benar dan saya telah membaca peraturan. *</span>
            </label>

            <div>
              <p className={label}>Signature / Tanda tangan *</p>
              <p className="text-xs text-slate-500 mb-1">Semarang, {today}</p>
              <SignaturePad ref={pad} onChange={setHasInk} />
              {!hasInk && <p className="text-xs text-slate-400">Draw your signature with your finger or mouse. / Gambar tanda tangan Anda dengan jari atau mouse.</p>}
            </div>

            {/* Honeypot: hidden from people, tempting to bots. */}
            <div aria-hidden="true" style={{ position: "absolute", left: "-10000px" }}>
              <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
            </div>
            {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
            <button type="submit" disabled={busy} className="w-full rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">{busy ? "Sending… / Mengirim…" : "Submit / Kirim"}</button>
          </form>
        )}
      </div>
    </main>
  );
}
