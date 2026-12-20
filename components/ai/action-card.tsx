"use client";

import * as React from "react";
import { AlertTriangle, Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { aiApi, AiAction } from "@/lib/api/ai";

const STATUS_LABEL: Record<AiAction["status"], string> = {
  pending: "Menunggu konfirmasi",
  executing: "Sedang diproses",
  executed: "Sudah dijalankan",
  failed: "Gagal",
  cancelled: "Dibatalkan",
  expired: "Kedaluwarsa",
};

const ACTION_LABEL: Record<AiAction["action"], string> = { create: "Buat data", edit: "Ubah data", delete: "Hapus data" };

/** Confirmation card for an action the AI proposed. Nothing has changed until the user presses Konfirmasi. */
export function ActionCard({ action, onChanged }: { action: AiAction; onChanged: (a: AiAction) => void }) {
  const [phrase, setPhrase] = React.useState("");
  const [busy, setBusy] = React.useState<"confirm" | "cancel" | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);
  const expired = action.status === "pending" && new Date(action.expiresAt).getTime() < now;
  const status = expired ? "expired" : action.status;
  const pending = status === "pending";
  const high = action.risk === "high";
  const phraseOk = !action.needsPhrase || phrase.trim().toLowerCase() === (action.phraseHint ?? "").trim().toLowerCase();

  const confirm = async () => {
    setBusy("confirm");
    setError(null);
    try {
      const res = await aiApi.confirmAction(action.id, phrase);
      onChanged({ ...action, status: "executed", resultMessage: res.data?.message });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal menjalankan aksi.";
      setError(msg);
      // The server may have recorded a failure; refresh the card state on the next list load.
      if (/sudah|kedaluwarsa|ditolak|gagal/i.test(msg)) onChanged({ ...action, status: /kedaluwarsa/i.test(msg) ? "expired" : "failed", resultMessage: msg });
    } finally {
      setBusy(null);
    }
  };

  const cancel = async () => {
    setBusy("cancel");
    setError(null);
    try {
      await aiApi.cancelAction(action.id);
      onChanged({ ...action, status: "cancelled" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membatalkan.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={`rounded-xl border p-3 space-y-2 text-xs ${high ? "border-red-300 bg-red-50/50" : "border-brand-indigo/30 bg-white"}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold flex items-center gap-1.5">
          {high && <AlertTriangle className="h-3.5 w-3.5 text-red-600" />}
          {ACTION_LABEL[action.action]} · {action.summary}
        </span>
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100">{STATUS_LABEL[status]}</span>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {action.lines.map((l, i) => (
          <React.Fragment key={i}>
            <dt className="text-muted-foreground">{l.label}</dt>
            <dd>
              {l.before ? (
                <>
                  <span className="line-through text-muted-foreground">{l.before}</span> → <span className="font-semibold">{l.after}</span>
                </>
              ) : (
                <span className="font-semibold">{l.after}</span>
              )}
            </dd>
          </React.Fragment>
        ))}
      </dl>

      {pending && action.needsPhrase && (
        <div className="space-y-1">
          <p className="text-red-700">
            Aksi berisiko tinggi. Ketik ulang <span className="font-mono font-bold">{action.phraseHint}</span> untuk mengonfirmasi.
          </p>
          <Input value={phrase} onChange={(e) => setPhrase(e.target.value)} className="h-8 text-xs" autoComplete="off" />
        </div>
      )}

      {pending && (
        <div className="flex gap-2 pt-1">
          <Button type="button" size="sm" variant={high ? "destructive" : "gradient"} disabled={busy !== null || !phraseOk} onClick={confirm} className="h-8 gap-1.5">
            {busy === "confirm" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Konfirmasi
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={busy !== null} onClick={cancel} className="h-8 gap-1.5">
            <X className="h-3.5 w-3.5" /> Batal
          </Button>
        </div>
      )}
      {!pending && action.resultMessage && <p className="text-muted-foreground">{action.resultMessage}</p>}
      {error && <p className="text-red-600">{error}</p>}
    </div>
  );
}
