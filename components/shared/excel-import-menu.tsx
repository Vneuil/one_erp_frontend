"use client";

import * as React from "react";
import { ChevronDown, Download, FileSpreadsheet, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { useAlert } from "@/components/shared/confirm-modal";
import { classifyRows } from "@/lib/import/classify";
import { downloadTemplate, parseWorkbook, type ParsedRow } from "@/lib/import/excel-template";
import type { ImportContext, ImportSpec } from "@/lib/import/types";
import { createWorkbook, downloadWorkbook } from "@/lib/utils/excel-helpers";

interface Failure {
  rowNumber?: number;
  message: string;
}

interface Session {
  spec: ImportSpec;
  ctx: ImportContext;
  fileName: string;
  ready: ParsedRow[];
  invalid: ParsedRow[];
  skipped: ParsedRow[];
}

interface Result {
  summary: string;
  failures: Failure[];
  secrets: Record<string, string>[];
}

const errText = (e: unknown) => (e instanceof Error ? e.message : "Kesalahan server");

function IssueList({ items }: { items: Failure[] }) {
  return (
    <ul className="max-h-48 overflow-y-auto rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-700 space-y-0.5">
      {items.map((f, i) => (
        <li key={i}>
          {f.rowNumber ? <span className="font-semibold">Baris {f.rowNumber}: </span> : null}
          {f.message}
        </li>
      ))}
    </ul>
  );
}

/**
 * Tombol dropdown "Excel": Download Excel Template dan Import Excel.
 * Beri beberapa `specs` bila satu halaman memuat beberapa jenis master.
 */
export function ExcelImportMenu({ specs, onImported }: { specs: ImportSpec[]; onImported: () => void }) {
  const alert = useAlert();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const pending = React.useRef<ImportSpec | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [session, setSession] = React.useState<Session | null>(null);
  const [progress, setProgress] = React.useState<number | null>(null);
  const [result, setResult] = React.useState<Result | null>(null);

  if (!specs.length) return null;

  const running = progress !== null;

  const fail = (title: string, e: unknown) => alert({ title, message: errText(e), variant: "destructive" });

  const handleTemplate = async (spec: ImportSpec) => {
    setBusy(true);
    try {
      const ctx = await spec.load();
      await downloadTemplate(spec.label, `template-${spec.fileName}`, ctx.columns);
    } catch (e) {
      await fail("Gagal Membuat Template", e);
    } finally {
      setBusy(false);
    }
  };

  const pickFile = (spec: ImportSpec) => {
    pending.current = spec;
    inputRef.current?.click();
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const spec = pending.current;
    if (!file || !spec) return;
    setBusy(true);
    try {
      const ctx = await spec.load();
      const rows = await parseWorkbook(await file.arrayBuffer(), ctx.columns);
      setResult(null);
      setSession({ spec, ctx, fileName: file.name, ...classifyRows(ctx, rows) });
    } catch (err) {
      await fail("Gagal Membaca File", err);
    } finally {
      setBusy(false);
    }
  };

  const runImport = async () => {
    if (!session) return;
    const { ctx, ready } = session;
    setProgress(0);
    const failures: Failure[] = [];
    const secrets: Record<string, string>[] = [];
    let summary = "";
    try {
      if (ctx.bulk) {
        const res = await ctx.bulk(ready.map((r) => r.values));
        summary = res.summary;
        failures.push(...res.errors.map((message) => ({ message })));
      } else if (ctx.create) {
        let ok = 0;
        for (let i = 0; i < ready.length; i++) {
          setProgress(i);
          try {
            const secret = await ctx.create(ready[i].values);
            if (secret) secrets.push(secret);
            ok++;
          } catch (err) {
            failures.push({ rowNumber: ready[i].rowNumber, message: errText(err) });
            const status = (err as { status?: number }).status;
            // Sesi habis atau tidak berizin: baris berikutnya pasti gagal juga.
            if (status === 401 || status === 402 || status === 403) break;
          }
        }
        summary = `${ok} dari ${ready.length} baris berhasil ditambahkan.`;
      }
    } catch (err) {
      summary = "Import gagal.";
      failures.push({ message: errText(err) });
    }
    setProgress(null);
    setResult({ summary, failures, secrets });
    onImported();
  };

  const downloadSecrets = async (rows: Record<string, string>[]) => {
    const wb = createWorkbook();
    const ws = wb.addWorksheet("Akun Login");
    const keys = Object.keys(rows[0]);
    ws.columns = keys.map((k) => ({ header: k, key: k, width: 30 }));
    ws.getRow(1).font = { bold: true };
    rows.forEach((r) => ws.addRow(r));
    await downloadWorkbook(wb, "akun-login-karyawan-baru");
  };

  const close = () => {
    if (running) return;
    setSession(null);
    setResult(null);
  };

  return (
    <>
      <input ref={inputRef} type="file" accept=".xlsx" className="hidden" onChange={handleFile} data-testid="excel-import-input" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 text-xs" disabled={busy}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {busy ? "Memproses..." : "Excel"}
            <ChevronDown className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-96 overflow-y-auto">
          {specs.map((spec, i) => (
            <React.Fragment key={spec.id}>
              {specs.length > 1 && (
                <>
                  {i > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuLabel className="text-[11px] text-muted-foreground">{spec.label}</DropdownMenuLabel>
                </>
              )}
              <DropdownMenuItem className="gap-2 text-xs cursor-pointer" onSelect={() => void handleTemplate(spec)}>
                <Download className="h-3.5 w-3.5" /> Download Excel Template
              </DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-xs cursor-pointer" onSelect={() => pickFile(spec)}>
                <Upload className="h-3.5 w-3.5" /> Import Excel
              </DropdownMenuItem>
            </React.Fragment>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <GlobalModal open={session !== null} onOpenChange={(o) => !o && close()} size="lg" title={`Import ${session?.spec.label ?? ""}`}>
        {session && (
          <div className="space-y-3 text-xs">
            {result ? (
              <>
                <p className="font-semibold" role="status">{result.summary}</p>
                {result.failures.length > 0 && (
                  <>
                    <IssueList items={result.failures} />
                    <p className="text-muted-foreground">Perbaiki baris tersebut lalu import ulang file yang sama; baris yang sudah masuk akan dilewati.</p>
                  </>
                )}
                {result.secrets.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-amber-800 space-y-2">
                    <p>{result.secrets.length} akun login dibuat. Password sementara hanya bisa diunduh sekarang.</p>
                    <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => void downloadSecrets(result.secrets)}>
                      <Download className="h-3.5 w-3.5" /> Unduh Akun Login
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="text-muted-foreground break-all">{session.fileName}</p>
                <p>
                  <span className="font-bold text-emerald-700">{session.ready.length} siap diimport</span>
                  {" · "}
                  <span className="font-semibold">{session.skipped.length} sudah ada (dilewati)</span>
                  {" · "}
                  <span className="font-semibold text-rose-700">{session.invalid.length} bermasalah</span>
                </p>
                {session.spec.hint && <p className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-amber-800">{session.spec.hint}</p>}
                {session.invalid.length > 0 && (
                  <IssueList items={session.invalid.map((r) => ({ rowNumber: r.rowNumber, message: r.errors.join("; ") }))} />
                )}
              </>
            )}
            <GlobalModalFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={close} disabled={running}>
                {result ? "Tutup" : "Batal"}
              </Button>
              {!result && (
                <Button type="button" variant="gradient" size="sm" className="font-semibold" disabled={running || session.ready.length === 0} onClick={() => void runImport()}>
                  {running ? `Mengimport ${(progress ?? 0) + 1}/${session.ready.length}...` : `Import ${session.ready.length} baris`}
                </Button>
              )}
            </GlobalModalFooter>
          </div>
        )}
      </GlobalModal>
    </>
  );
}
