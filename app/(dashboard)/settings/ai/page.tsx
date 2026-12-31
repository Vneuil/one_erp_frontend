"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Copy, KeyRound, Plug, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { useConfirm } from "@/components/shared/global-modal";
import { aiApi, AiAuditLog, AiProviderInfo, AiSettings, AiTelegramConfig, AiWhatsAppConfig, McpToken } from "@/lib/api/ai";
import { API_BASE_URL } from "@/lib/api/client";

// Used until (or if) the server list loads, so the dropdown is never empty.
const FALLBACK_PROVIDERS: AiProviderInfo[] = [
  { id: "openai", name: "OpenAI (ChatGPT)", defaultModel: "gpt-6-luna" },
  { id: "gemini", name: "Google Gemini", defaultModel: "gemini-3.8-flash" },
  { id: "deepseek", name: "DeepSeek", defaultModel: "deepseek-flash" },
  { id: "claude", name: "Anthropic Claude", defaultModel: "claude-sonnet-5-5" },
];

export default function AiSettingsPage() {
  const confirm = useConfirm();
  const [settings, setSettings] = React.useState<AiSettings | null>(null);
  const [provider, setProvider] = React.useState(FALLBACK_PROVIDERS[0].id);
  const [model, setModel] = React.useState(FALLBACK_PROVIDERS[0].defaultModel);
  const [apiKey, setApiKey] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [isTesting, setIsTesting] = React.useState(false);
  const [writeEnabled, setWriteEnabled] = React.useState(false);
  const [budget, setBudget] = React.useState("");
  const [memory, setMemory] = React.useState("8");
  const [usage, setUsage] = React.useState<{ tokensIn: number; tokensOut: number; turns: number } | null>(null);
  const [tokenDays, setTokenDays] = React.useState(90);
  const [tg, setTg] = React.useState<AiTelegramConfig | null>(null);
  const [tgToken, setTgToken] = React.useState("");
  const [tgBusy, setTgBusy] = React.useState(false);
  const [wa, setWa] = React.useState<AiWhatsAppConfig | null>(null);
  const [waBusy, setWaBusy] = React.useState(false);
  const [waMsg, setWaMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [tgMsg, setTgMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [tokens, setTokens] = React.useState<McpToken[]>([]);
  const [tokenName, setTokenName] = React.useState("");
  const [newSecret, setNewSecret] = React.useState<string | null>(null);
  const [tokenError, setTokenError] = React.useState<string | null>(null);
  const [auditLogs, setAuditLogs] = React.useState<AiAuditLog[] | null>(null); // null = not allowed / not loaded
  const [auditTotal, setAuditTotal] = React.useState(0);
  const [auditEvent, setAuditEvent] = React.useState("");
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);

  React.useEffect(() => {
    aiApi
      .getSettings()
      .then((res) => {
        const s = res.data;
        if (!s) return;
        setSettings(s);
        setWriteEnabled(!!s.writeEnabled);
        setBudget(s.dailyTokenBudget ? String(s.dailyTokenBudget) : "");
        setMemory(String(s.memoryMessages ?? 8));
        setProvider(s.provider || s.providers[0]?.id || "");
        setModel(s.model || (s.provider ? "" : s.providers[0]?.defaultModel) || "");
      })
      .catch(() => setMessage({ ok: false, text: "Gagal memuat pengaturan AI dari server." }));
  }, []);

  React.useEffect(() => {
    aiApi
      .auditLogs({ event: auditEvent, limit: "50" })
      .then((res) => {
        setAuditLogs(res.data?.items ?? []);
        setAuditTotal(res.data?.total ?? 0);
      })
      .catch(() => setAuditLogs(null)); // 403 for users who may not view the AI audit
  }, [auditEvent]);

  React.useEffect(() => {
    aiApi.usage().then((res) => setUsage(res.data?.today ?? null)).catch(() => setUsage(null));
  }, [settings]);

  const loadTokens = React.useCallback(() => {
    aiApi
      .listMcpTokens()
      .then((res) => setTokens(res.data ?? []))
      .catch(() => setTokenError("Gagal memuat token MCP (hanya admin yang dapat mengelolanya)."));
  }, []);

  React.useEffect(() => {
    loadTokens();
  }, [loadTokens]);

  const mcpUrl = `${API_BASE_URL}/mcp`;

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenName.trim()) return;
    setTokenError(null);
    try {
      const res = await aiApi.createMcpToken(tokenName.trim(), tokenDays);
      setNewSecret(res.data?.secret ?? null);
      setTokenName("");
      loadTokens();
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : "Gagal membuat token.");
    }
  };

  const handleRevoke = async (t: McpToken) => {
    const ok = await confirm({
      title: "Cabut Token MCP",
      message: `Cabut token "${t.name}"? Aplikasi yang memakainya akan kehilangan akses.`,
      confirmText: "Cabut Token",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await aiApi.revokeMcpToken(t.id);
      loadTokens();
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : "Gagal mencabut token.");
    }
  };

  const copy = (text: string) => navigator.clipboard?.writeText(text);

  const providers = settings?.providers?.length ? settings.providers : FALLBACK_PROVIDERS;
  const selected = providers.find((p) => p.id === provider);

  const handleProviderChange = (id: string) => {
    setProvider(id);
    setModel(providers.find((p) => p.id === id)?.defaultModel ?? "");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);
    try {
      const res = await aiApi.saveSettings(provider, model, apiKey, writeEnabled, Math.max(0, parseInt(budget || "0", 10) || 0), Math.min(30, Math.max(8, parseInt(memory || "8", 10) || 8)));
      if (res.data) setSettings(res.data);
      setApiKey("");
      setMessage({ ok: true, text: "Pengaturan AI tersimpan." });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "Gagal menyimpan pengaturan AI." });
    } finally {
      setIsSaving(false);
    }
  };

  React.useEffect(() => {
    aiApi.getTelegram().then((res) => setTg(res.data ?? null)).catch(() => setTg(null));
  }, []);

  React.useEffect(() => {
    aiApi.getWhatsApp().then((res) => setWa(res.data ?? null)).catch(() => setWa(null));
  }, []);

  const saveWhatsApp = async (body: { enabled?: boolean; writeEnabled?: boolean }, okText: string) => {
    setWaBusy(true);
    setWaMsg(null);
    try {
      const res = await aiApi.saveWhatsApp(body);
      if (res.data) setWa(res.data);
      setWaMsg({ ok: true, text: okText });
    } catch (err) {
      setWaMsg({ ok: false, text: err instanceof Error ? err.message : "Gagal menyimpan pengaturan WhatsApp." });
    } finally {
      setWaBusy(false);
    }
  };

  const saveTelegram = async (body: { botToken?: string; enabled?: boolean; writeEnabled?: boolean }, okText: string) => {
    setTgBusy(true);
    setTgMsg(null);
    try {
      const res = await aiApi.saveTelegram(body);
      if (res.data) setTg(res.data);
      setTgToken("");
      setTgMsg({ ok: true, text: okText });
    } catch (err) {
      setTgMsg({ ok: false, text: err instanceof Error ? err.message : "Gagal menyimpan pengaturan Telegram." });
    } finally {
      setTgBusy(false);
    }
  };

  const handleTest = async () => {
    setIsTesting(true);
    setMessage(null);
    try {
      await aiApi.testConnection();
      setMessage({ ok: true, text: "Koneksi berhasil: penyedia, model, dan API key valid." });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "Tes koneksi gagal." });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Setting AI" description="Pilih model bahasa (LLM) dan API key untuk Asisten AI." />
      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSave} className="space-y-4 max-w-xl text-xs">
            <div className="space-y-1.5">
              <label className="font-semibold">Penyedia LLM</label>
              <SearchSelect
                value={provider}
                onChange={(e) => handleProviderChange(e.target.value)}
                className="h-10 w-full rounded-md border border-border bg-white px-3 text-xs"
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </SearchSelect>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold">Model</label>
              <Input
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder={selected?.defaultModel}
                className="h-10 text-xs"
              />
              <p className="text-[11px] text-muted-foreground">Kosongkan untuk memakai model bawaan penyedia.</p>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold">API Key</label>
              <Input
                type="password"
                autoComplete="off"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={settings?.hasApiKey ? `Tersimpan (${settings.keyHint}) - isi untuk mengganti` : "Tempel API key"}
                className="h-10 text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                Disimpan terenkripsi di server dan tidak pernah ditampilkan kembali.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold">Memori percakapan (jumlah pesan terakhir)</label>
              <Input type="number" min={8} max={30} value={memory} onChange={(e) => setMemory(e.target.value)} className="h-10 text-xs" />
              <p className="text-[11px] text-muted-foreground">
                Jumlah pesan terakhir (pertanyaan dan jawaban) dalam satu percakapan yang dikirim kembali ke AI sebagai konteks. Minimal 8, maksimal 30.
                Semakin besar, semakin boros token.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold">Batas token harian perusahaan</label>
              <Input
                type="number"
                min={0}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="Kosong / 0 = tanpa batas"
                className="h-10 text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                Total token (masuk + keluar) semua pengguna per hari (WIB). Setelah tercapai, AI berhenti menjawab sampai besok.
                {usage && (
                  <>
                    {" "}
                    Hari ini: <span className="font-semibold">{(usage.tokensIn + usage.tokensOut).toLocaleString("id-ID")}</span> token dalam {usage.turns} percakapan.
                  </>
                )}
              </p>
            </div>

            <label className="flex items-start gap-2 rounded-md border border-border bg-slate-50 p-3">
              <input
                type="checkbox"
                checked={writeEnabled}
                onChange={(e) => setWriteEnabled(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <span className="font-semibold block">Izinkan AI mengusulkan perubahan data (buat / ubah / hapus)</span>
                <span className="text-[11px] text-muted-foreground">
                  AI tidak pernah mengubah data sendiri: setiap usulan tampil sebagai kartu dan baru dijalankan setelah pengguna menekan Konfirmasi.
                  Hanya untuk pengguna yang punya izin AI Assistant (buat) dan izin modul terkait. Semua tercatat di Audit AI.
                </span>
              </span>
            </label>

            {message && (
              <p className={message.ok ? "text-emerald-700" : "text-red-600"}>{message.text}</p>
            )}

            <Button type="submit" variant="gradient" size="sm" disabled={isSaving || !provider} className="gap-1.5">
              <Save className="h-4 w-4" />
              <span>{isSaving ? "Menyimpan..." : "Simpan"}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTest}
              disabled={isTesting || !settings?.hasApiKey}
              className="gap-1.5 ml-2"
            >
              <Plug className="h-4 w-4" />
              <span>{isTesting ? "Menguji..." : "Tes Koneksi"}</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-4 text-xs">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <KeyRound className="h-4 w-4" /> Token MCP
            </h2>
            <p className="text-[11px] text-muted-foreground mt-1">
              Hubungkan aplikasi AI lain (Claude, ChatGPT, Cursor, dll.) ke ERP lewat Model Context Protocol. Akses hanya-baca
              melalui laporan ERP, tidak langsung ke database.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold">URL server MCP</label>
            <div className="flex gap-2">
              <Input readOnly value={mcpUrl} className="h-10 text-xs font-mono" />
              <Button type="button" variant="outline" size="sm" onClick={() => copy(mcpUrl)} className="h-10 gap-1.5">
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Kirim token sebagai header <code>Authorization: Bearer &lt;token&gt;</code>.
            </p>
          </div>

          {newSecret && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2">
              <p className="font-semibold text-amber-900">Salin token sekarang. Token tidak akan ditampilkan lagi.</p>
              <div className="flex gap-2">
                <Input readOnly value={newSecret} className="h-10 text-xs font-mono bg-white" />
                <Button type="button" variant="outline" size="sm" onClick={() => copy(newSecret)} className="h-10 gap-1.5">
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setNewSecret(null)}>
                Sudah saya salin
              </Button>
            </div>
          )}

          <form onSubmit={handleCreateToken} className="flex flex-wrap gap-2 max-w-xl">
            <Input
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              placeholder="Nama token, mis. Claude Desktop"
              className="h-10 text-xs"
            />
            <select
              value={tokenDays}
              onChange={(e) => setTokenDays(Number(e.target.value))}
              className="h-10 rounded-md border border-border bg-white px-2 text-xs"
              aria-label="Masa berlaku token"
            >
              <option value={30}>30 hari</option>
              <option value={90}>90 hari</option>
              <option value={180}>180 hari</option>
              <option value={365}>365 hari</option>
            </select>
            <Button type="submit" variant="gradient" size="sm" disabled={!tokenName.trim()} className="h-10">
              Buat token
            </Button>
          </form>

          {tokenError && <p className="text-red-600">{tokenError}</p>}

          <div className="divide-y divide-border rounded-lg border border-border">
            {tokens.length === 0 && <p className="p-3 text-muted-foreground">Belum ada token.</p>}
            {tokens.map((t) => (
              <div key={t.id} className="flex items-center justify-between p-3 gap-3">
                <div>
                  <p className="font-semibold">{t.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    ••••{t.hint} · dibuat {new Date(t.createdAt).toLocaleDateString("id-ID")} ·{" "}
                    {t.lastUsedAt ? `terakhir dipakai ${new Date(t.lastUsedAt).toLocaleString("id-ID")}` : "belum pernah dipakai"} ·{" "}
                    {t.expiresAt ? `berlaku sampai ${new Date(t.expiresAt).toLocaleDateString("id-ID")}` : "tanpa kedaluwarsa (token lama)"}
                    {t.mine === false ? " · milik pengguna lain" : ""}
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => handleRevoke(t)} className="gap-1.5">
                  <Trash2 className="h-4 w-4" /> Cabut
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {tg && settings?.hasApiKey && (
        <Card>
          <CardContent className="p-6 space-y-4 text-xs">
            <div>
              <h2 className="text-sm font-bold">Kanal Telegram</h2>
              <p className="text-muted-foreground">
                Pengguna dapat bertanya ke Asisten AI lewat bot Telegram perusahaan. Buat bot lewat @BotFather, lalu tempel token di sini.
                Setiap pengguna harus menghubungkan akunnya sendiri, dan bot memakai hak akses akun ERP pengguna itu.
              </p>
            </div>
            <div className="space-y-1.5 max-w-xl">
              <label className="font-semibold">Token bot</label>
              <div className="flex gap-2">
                <Input
                  type="password"
                  autoComplete="off"
                  value={tgToken}
                  onChange={(e) => setTgToken(e.target.value)}
                  placeholder={tg.hasToken ? `Tersimpan (@${tg.botUsername}) - isi untuk mengganti` : "123456:ABC..."}
                  className="h-10 text-xs"
                />
                <Button type="button" variant="outline" size="sm" disabled={tgBusy || !tgToken.trim()} onClick={() => saveTelegram({ botToken: tgToken }, "Token bot tersimpan.")} className="h-10">
                  Simpan token
                </Button>
              </div>
            </div>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={tg.enabled}
                disabled={tgBusy || !tg.hasToken}
                onChange={(e) => saveTelegram({ enabled: e.target.checked }, e.target.checked ? "Telegram diaktifkan; webhook terdaftar." : "Telegram dinonaktifkan.")}
                className="mt-0.5"
              />
              <span className="font-semibold">Aktifkan kanal Telegram{tg.botUsername ? ` (@${tg.botUsername})` : ""}</span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={tg.writeEnabled}
                disabled={tgBusy || !tg.enabled}
                onChange={(e) => saveTelegram({ writeEnabled: e.target.checked }, "Pengaturan aksi tulis Telegram tersimpan.")}
                className="mt-0.5"
              />
              <span>
                <span className="font-semibold block">Izinkan usulan buat / ubah / hapus lewat Telegram</span>
                <span className="text-[11px] text-muted-foreground">
                  Berlaku bila &quot;Izinkan AI mengusulkan perubahan data&quot; di atas juga aktif. Konfirmasi lewat tombol di chat; aksi hapus butuh mengetik ulang kode.
                </span>
              </span>
            </label>
            {tg.webhookUrl && <p className="text-[11px] text-muted-foreground break-all">Webhook: {tg.webhookUrl}</p>}
            {tgMsg && <p className={tgMsg.ok ? "text-emerald-700" : "text-red-600"}>{tgMsg.text}</p>}
          </CardContent>
        </Card>
      )}

      {wa && settings?.hasApiKey && (
        <Card>
          <CardContent className="p-6 space-y-4 text-xs">
            <div>
              <h2 className="text-sm font-bold">Kanal WhatsApp</h2>
              <p className="text-muted-foreground">
                Staf dapat bertanya ke Asisten AI lewat nomor WhatsApp Manna ERP{wa.number ? ` (+${wa.number})` : ""}, yang dipakai bersama oleh semua perusahaan.
                Setiap pengguna harus menghubungkan nomornya sendiri, dan satu nomor hanya dapat terhubung ke satu perusahaan.
                Pesan dari nomor yang terhubung dijawab AI dan tidak masuk ke Inbox.
              </p>
            </div>
            {!wa.available && (
              <p className="text-amber-700">
                Nomor WhatsApp platform belum siap di server (butuh WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN, dan WHATSAPP_APP_SECRET).
              </p>
            )}
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={wa.enabled}
                disabled={waBusy || !wa.available}
                onChange={(e) => saveWhatsApp({ enabled: e.target.checked }, e.target.checked ? "WhatsApp diaktifkan." : "WhatsApp dinonaktifkan.")}
                className="mt-0.5"
              />
              <span className="font-semibold">Aktifkan kanal WhatsApp untuk perusahaan ini</span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={wa.writeEnabled}
                disabled={waBusy || !wa.enabled}
                onChange={(e) => saveWhatsApp({ writeEnabled: e.target.checked }, "Pengaturan aksi tulis WhatsApp tersimpan.")}
                className="mt-0.5"
              />
              <span>
                <span className="font-semibold block">Izinkan usulan buat / ubah / hapus lewat WhatsApp</span>
                <span className="text-[11px] text-muted-foreground">
                  Berlaku bila &quot;Izinkan AI mengusulkan perubahan data&quot; di atas juga aktif. Nomor telepon bisa berpindah tangan (SIM swap), jadi aktifkan hanya bila risikonya dapat diterima.
                </span>
              </span>
            </label>
            {waMsg && <p className={waMsg.ok ? "text-emerald-700" : "text-red-600"}>{waMsg.text}</p>}
          </CardContent>
        </Card>
      )}

      {auditLogs && (
        <Card>
          <CardContent className="p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold">Audit AI</h2>
                <p className="text-muted-foreground">
                  Siapa menanyakan data apa lewat AI ({auditTotal} catatan). Hanya metadata yang disimpan, bukan isi hasil data.
                </p>
              </div>
              <select
                value={auditEvent}
                onChange={(e) => setAuditEvent(e.target.value)}
                className="h-9 rounded-md border border-border bg-white px-2 text-xs"
              >
                <option value="">Semua kejadian</option>
                <option value="tool_read">Baca data (tool)</option>
                <option value="permission_denied">Akses ditolak</option>
                <option value="action_proposed">Aksi diusulkan</option>
                <option value="action_confirmed">Aksi dikonfirmasi</option>
                <option value="action_executed">Aksi dijalankan</option>
                <option value="action_failed">Aksi gagal</option>
                <option value="action_cancelled">Aksi dibatalkan</option>
                <option value="action_expired">Aksi kedaluwarsa</option>
                <option value="channel_linked">Akun chat dihubungkan</option>
                <option value="channel_unlinked">Akun chat diputus</option>
                <option value="chat">Chat</option>
                <option value="chat_error">Chat gagal</option>
              </select>
            </div>
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-[11px] text-muted-foreground">
                  <tr>
                    <th className="p-2">Waktu</th>
                    <th className="p-2">Pengguna</th>
                    <th className="p-2">Kanal</th>
                    <th className="p-2">Kejadian</th>
                    <th className="p-2">Tool / Parameter</th>
                    <th className="p-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {auditLogs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-3 text-muted-foreground">Belum ada catatan.</td>
                    </tr>
                  )}
                  {auditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="p-2 whitespace-nowrap">{new Date(l.createdAt).toLocaleString("id-ID")}</td>
                      <td className="p-2">{l.userName || l.userEmail}</td>
                      <td className="p-2">{l.channel}{l.source ? ` (${l.source})` : ""}</td>
                      <td className="p-2">{l.event}</td>
                      <td className="p-2 font-mono text-[11px]">{l.tool}{l.entityLabel ? ` · ${l.entityLabel}` : ""}{l.args ? ` ${l.args}` : ""}</td>
                      <td className={`p-2 ${l.status === "ok" ? "text-emerald-700" : "text-red-600"}`} title={l.error}>{l.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
