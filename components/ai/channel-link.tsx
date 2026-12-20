"use client";

import * as React from "react";
import { Link2, Loader2, Send, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { aiApi, AiChannelIdentity, AiTelegramConfig, AiWhatsAppConfig } from "@/lib/api/ai";

interface LinkInfo {
  channel: "telegram" | "whatsapp";
  message: string; // exactly what the user must send
  target: string; // where to send it
  deepLink?: string;
  expiresAt: string;
}

/** Lets a user connect (or disconnect) their own Telegram / WhatsApp account to the AI assistant. */
export function ChannelLink() {
  const [tg, setTg] = React.useState<AiTelegramConfig | null>(null);
  const [wa, setWa] = React.useState<AiWhatsAppConfig | null>(null);
  const [identities, setIdentities] = React.useState<AiChannelIdentity[]>([]);
  const [link, setLink] = React.useState<LinkInfo | null>(null);
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(() => {
    aiApi
      .listChannels()
      .then((res) => {
        setTg(res.data?.telegram ?? null);
        setWa(res.data?.whatsapp ?? null);
        setIdentities(res.data?.identities ?? []);
      })
      .catch(() => {
        setTg(null);
        setWa(null);
      });
  }, []);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  const tgOn = !!tg?.enabled;
  const waOn = !!wa?.enabled && !!wa?.available;
  if (!tgOn && !waOn) return null;

  const createCode = async (channel: "telegram" | "whatsapp") => {
    setBusy(channel);
    setError(null);
    try {
      if (channel === "telegram") {
        const res = await aiApi.createTelegramLinkCode();
        if (res.data) {
          setLink({ channel, message: `LINK ${res.data.code}`, target: `@${res.data.botUsername} di Telegram`, deepLink: res.data.deepLink, expiresAt: res.data.expiresAt });
        }
      } else {
        const res = await aiApi.createWhatsAppLinkCode();
        if (res.data) {
          setLink({
            channel,
            message: res.data.message,
            target: res.data.number ? `nomor WhatsApp +${res.data.number}` : "nomor WhatsApp Manna ERP",
            deepLink: res.data.deepLink,
            expiresAt: res.data.expiresAt,
          });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat kode.");
    } finally {
      setBusy(null);
    }
  };

  const unlink = async (id: string) => {
    try {
      await aiApi.revokeChannel(id);
      setLink(null);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memutuskan tautan.");
    }
  };

  const label = (c: string) => (c === "whatsapp" ? "WhatsApp" : "Telegram");
  const channels: { id: "telegram" | "whatsapp"; on: boolean }[] = [
    { id: "telegram", on: tgOn },
    { id: "whatsapp", on: waOn },
  ];

  return (
    <div className="relative">
      <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setOpen((v) => !v)}>
        <Link2 className="h-3.5 w-3.5" />
        <span>{identities.length ? "Kanal terhubung" : "Hubungkan chat"}</span>
      </Button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-80 rounded-xl border border-border bg-white p-3 shadow-lg text-xs space-y-3">
          {identities.map((i) => (
            <div key={i.id} className="flex items-center justify-between gap-2">
              <span>
                {label(i.channel)}: <span className="font-semibold">{i.externalName || i.externalId}</span>
              </span>
              <Button type="button" variant="outline" size="sm" className="h-7 gap-1" onClick={() => unlink(i.id)}>
                <Unlink className="h-3 w-3" /> Putuskan
              </Button>
            </div>
          ))}

          {link ? (
            <div className="space-y-1.5">
              <p>
                Kirim pesan ini ke <span className="font-semibold">{link.target}</span>:
              </p>
              <p className="rounded-md bg-slate-100 p-2 font-mono text-sm tracking-widest text-center select-all">{link.message}</p>
              <p className="text-muted-foreground">
                {link.deepLink && (
                  <>
                    <a href={link.deepLink} target="_blank" rel="noreferrer" className="underline text-brand-indigo">
                      Buka {label(link.channel)} langsung
                    </a>
                    .{" "}
                  </>
                )}
                Berlaku sampai {new Date(link.expiresAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}, sekali pakai.
              </p>
              <Button type="button" variant="outline" size="sm" className="h-7" onClick={() => setLink(null)}>
                Selesai
              </Button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {channels
                .filter((c) => c.on)
                .map((c) => (
                  <Button key={c.id} type="button" size="sm" variant="gradient" className="h-8 w-full gap-1.5" disabled={busy !== null} onClick={() => createCode(c.id)}>
                    {busy === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    Hubungkan {label(c.id)}
                  </Button>
                ))}
            </div>
          )}
          {error && <p className="text-red-600">{error}</p>}
          <p className="text-[11px] text-muted-foreground">
            Asisten di chat memakai hak akses akun ERP Anda. Jangan bagikan kode. Pesan dari nomor WhatsApp yang terhubung tidak masuk ke Inbox.
          </p>
        </div>
      )}
    </div>
  );
}
