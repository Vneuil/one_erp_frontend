"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { MoneyDisplay } from "@/components/shared/money-display";
import {
  BankAccountOptionItem,
  CurrencyImpactItem,
  CurrencyItemRevisionInput,
  CurrencyRevisionAction,
  CurrencyRevisionCategory,
} from "@/lib/api/banking";

const ACTION_LABELS: Record<CurrencyRevisionAction, string> = {
  convert: "Konversi Mata Uang",
  reassign: "Pindahkan ke Rekening Lain",
  void: "Batalkan (Void)",
  delete: "Hapus Baris Statement",
  keep: "Biarkan Tetap",
  clear: "Kosongkan Referensi",
  zero_out: "Nolkan Saldo Awal",
};

const round2 = (v: number) => Math.round(v * 100) / 100;

export function revisionKey(item: { category: CurrencyRevisionCategory; entityId: string }) {
  return `${item.category}:${item.entityId}`;
}

export interface CurrencyRevisionTableProps {
  items: CurrencyImpactItem[];
  targetCurrency: string;
  replacementAccounts: BankAccountOptionItem[];
  revisions: Record<string, CurrencyItemRevisionInput>;
  itemErrors: Record<string, string>;
  onChangeRevision: (key: string, next: CurrencyItemRevisionInput) => void;
}

export function CurrencyRevisionTable({
  items,
  targetCurrency,
  replacementAccounts,
  revisions,
  itemErrors,
  onChangeRevision,
}: CurrencyRevisionTableProps) {
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});
  const isTargetIDR = targetCurrency === "IDR";

  const toggleExpand = (key: string) =>
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        Tidak ada data pada kategori ini.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-white">
      <table className="w-full min-w-[960px] text-left text-xs">
        <thead className="border-b border-border bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
          <tr>
            <th className="w-8 px-2 py-2.5"></th>
            <th className="px-3 py-2.5">Dokumen & Tanggal</th>
            <th className="px-3 py-2.5">Keterangan / Pihak</th>
            <th className="px-3 py-2.5 text-right">Nilai Sebelum</th>
            <th className="px-3 py-2.5">Aksi Revisi</th>
            <th className="px-3 py-2.5">Detail Revisi</th>
            <th className="px-3 py-2.5 text-right">Preview Sesudah</th>
            <th className="px-3 py-2.5 text-center">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((item) => {
            const key = revisionKey(item);
            const rev = revisions[key];
            const err = itemErrors[key];
            const hasLines = (item.lines?.length || 0) > 1 && rev?.action === "convert";
            const isOpen = !!expanded[key];

            const action = rev?.action || item.recommendedAction;
            const rate = isTargetIDR ? 1 : rev?.exchangeRate ?? item.suggestedRate ?? 1;
            const amtFc = rev?.amountFc ?? 0;
            const previewIdr = round2(amtFc * rate);

            // Check local quick validity for row badge
            let localInvalid = "";
            if (err) {
              localInvalid = err;
            } else if (action === "convert") {
              if (!isTargetIDR && (!rate || rate <= 0)) {
                localInvalid = `Kurs ${targetCurrency} wajib > 0`;
              } else if (item.category !== "statement_line" && item.amountIdr !== 0 && (!amtFc || amtFc <= 0)) {
                localInvalid = `Nominal ${targetCurrency} wajib > 0`;
              }
            } else if (action === "reassign") {
              if (!rev?.targetBankAccountId) {
                localInvalid = "Pilih rekening pengganti";
              } else if (item.category === "invoice_payment" && item.counterCurrency) {
                const targetAcc = replacementAccounts.find((a) => a.id === rev.targetBankAccountId);
                if (targetAcc && targetAcc.currency !== "IDR" && targetAcc.currency !== item.counterCurrency) {
                  localInvalid = `Rekening ${targetAcc.currency} tidak cocok dengan ${item.counterCurrency}`;
                }
              }
            }

            const chosenRepl = replacementAccounts.find((a) => a.id === rev?.targetBankAccountId);

            return (
              <React.Fragment key={key}>
                <tr className={localInvalid ? "bg-rose-50/40" : item.isClosedPeriod ? "bg-rose-50/60" : "hover:bg-slate-50/60"}>
                  <td className="px-2 py-2.5 align-top">
                    {hasLines && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(key)}
                        className="rounded p-0.5 text-slate-500 hover:bg-slate-200"
                        title="Lihat / ubah nominal per baris"
                      >
                        {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </button>
                    )}
                  </td>

                  <td className="px-3 py-2.5 align-top">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono font-semibold text-foreground">
                      <span>{item.documentNo}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-normal uppercase text-slate-600">
                        {item.status}
                      </span>
                      {item.isClosedPeriod && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                          <Lock className="h-2.5 w-2.5" /> Tutup Buku
                        </span>
                      )}
                      {item.isReconciled && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                          Reconciled (akan reset)
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      {item.date || "-"}
                      {item.side ? ` • Sisi: ${item.side === "from" ? "Asal (Keluar)" : item.side === "to" ? "Tujuan (Masuk)" : "Keduanya"}` : ""}
                      {item.sourceNo ? ` • Sumber: ${item.sourceNo}` : ""}
                    </div>
                  </td>

                  <td className="max-w-[220px] px-3 py-2.5 align-top">
                    <div className="truncate font-medium text-foreground" title={item.title}>
                      {item.title}
                    </div>
                    {item.counterparty && (
                      <div className="truncate text-[11px] text-muted-foreground">{item.counterparty}</div>
                    )}
                    {!item.compatibleForConvert && item.incompatibilityReason && (
                      <div className="mt-1 flex items-start gap-1 text-[10px] text-amber-800">
                        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                        <span>{item.incompatibilityReason}</span>
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-2.5 text-right align-top">
                    <div className="font-semibold">
                      <MoneyDisplay amount={item.amountFc} currency={item.currentCurrency} />
                    </div>
                    {item.currentCurrency !== "IDR" && (
                      <div className="text-[11px] text-muted-foreground">
                        ≈ <MoneyDisplay amount={item.amountIdr} currency="IDR" />
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-2.5 align-top">
                    <SearchSelect
                      value={action}
                      onChange={(e) => {
                        const nextAction = e.target.value as CurrencyRevisionAction;
                        const nextRev: CurrencyItemRevisionInput = {
                          category: item.category,
                          entityId: item.entityId,
                          action: nextAction,
                        };
                        if (nextAction === "convert") {
                          const sugRate = isTargetIDR ? 1 : item.suggestedRate || 16000;
                          nextRev.exchangeRate = sugRate;
                          nextRev.amountFc = isTargetIDR
                            ? item.amountIdr
                            : round2(item.amountIdr / sugRate);
                        } else if (nextAction === "reassign") {
                          const compat = replacementAccounts.find(
                            (a) =>
                              !item.counterCurrency ||
                              a.currency === "IDR" ||
                              a.currency === item.counterCurrency
                          );
                          nextRev.targetBankAccountId = compat?.id || replacementAccounts[0]?.id || "";
                        }
                        onChangeRevision(key, nextRev);
                      }}
                      className="h-8 w-full min-w-[165px] rounded-md border border-input bg-white px-2 text-[11px]"
                    >
                      {item.allowedActions.map((act) => (
                        <option key={act} value={act}>
                          {act === "convert" ? `Konversi ke ${targetCurrency}` : ACTION_LABELS[act]}
                        </option>
                      ))}
                    </SearchSelect>
                  </td>

                  <td className="px-3 py-2.5 align-top">
                    {action === "convert" && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!isTargetIDR && (
                          <div className="w-24">
                            <span className="mb-0.5 block text-[10px] text-muted-foreground">Kurs</span>
                            <Input
                              type="number"
                              step="0.01"
                              value={rate || ""}
                              onChange={(e) => {
                                const newRate = parseFloat(e.target.value) || 0;
                                onChangeRevision(key, {
                                  ...rev,
                                  category: item.category,
                                  entityId: item.entityId,
                                  action,
                                  exchangeRate: newRate,
                                });
                              }}
                              className="h-7 text-[11px]"
                            />
                          </div>
                        )}
                        <div className="w-28">
                          <span className="mb-0.5 block text-[10px] text-muted-foreground">
                            Nominal ({targetCurrency})
                          </span>
                          <Input
                            type="number"
                            step={isTargetIDR ? "1" : "0.01"}
                            value={amtFc || ""}
                            onChange={(e) => {
                              const newFc = parseFloat(e.target.value) || 0;
                              onChangeRevision(key, {
                                ...rev,
                                category: item.category,
                                entityId: item.entityId,
                                action,
                                exchangeRate: rate,
                                amountFc: newFc,
                              });
                            }}
                            className="h-7 text-[11px]"
                          />
                        </div>
                      </div>
                    )}

                    {action === "reassign" && (
                      <SearchSelect
                        value={rev?.targetBankAccountId || ""}
                        onChange={(e) =>
                          onChangeRevision(key, {
                            ...rev,
                            category: item.category,
                            entityId: item.entityId,
                            action,
                            targetBankAccountId: e.target.value || null,
                          })
                        }
                        className="h-8 w-full min-w-[200px] rounded-md border border-input bg-white px-2 text-[11px]"
                      >
                        <option value="">-- Pilih Rekening Pengganti --</option>
                        {replacementAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            [{acc.currency}] {acc.name} {acc.accountNumber ? `(${acc.accountNumber})` : ""}
                          </option>
                        ))}
                      </SearchSelect>
                    )}

                    {action === "void" && (
                      <Input
                        placeholder="Alasan void (opsional)..."
                        value={rev?.voidReason || ""}
                        onChange={(e) =>
                          onChangeRevision(key, {
                            ...rev,
                            category: item.category,
                            entityId: item.entityId,
                            action,
                            voidReason: e.target.value,
                          })
                        }
                        className="h-7 min-w-[180px] text-[11px]"
                      />
                    )}

                    {action === "delete" && (
                      <span className="text-[11px] text-rose-700">Baris statement lama akan dihapus (soft-delete)</span>
                    )}
                    {action === "zero_out" && (
                      <span className="text-[11px] text-amber-700">Saldo awal & jurnal OB dinolkan</span>
                    )}
                    {action === "keep" && (
                      <span className="text-[11px] text-muted-foreground">Tetap menunjuk rekening ini</span>
                    )}
                    {action === "clear" && (
                      <span className="text-[11px] text-muted-foreground">Referensi rekening dikosongkan</span>
                    )}
                  </td>

                  <td className="px-3 py-2.5 text-right align-top">
                    {action === "convert" && (
                      <div>
                        <div className="font-semibold text-emerald-700">
                          <MoneyDisplay amount={amtFc} currency={targetCurrency} />
                        </div>
                        {!isTargetIDR && (
                          <div className="text-[10px] text-muted-foreground">
                            ≈ <MoneyDisplay amount={previewIdr} currency="IDR" />
                          </div>
                        )}
                      </div>
                    )}
                    {action === "reassign" && (
                      <div className="text-[11px] font-medium text-sky-700">
                        {chosenRepl ? `→ ${chosenRepl.name} (${chosenRepl.currency})` : "-"}
                      </div>
                    )}
                    {action === "void" && <span className="text-[11px] font-semibold text-rose-600">Dibatalkan</span>}
                    {action === "delete" && <span className="text-[11px] font-semibold text-rose-600">Dihapus</span>}
                    {action === "zero_out" && <span className="text-[11px] font-semibold text-amber-700">0</span>}
                    {action === "keep" && <span className="text-[11px] text-slate-600">Tetap</span>}
                    {action === "clear" && <span className="text-[11px] text-slate-500">Kosong</span>}
                  </td>

                  <td className="px-3 py-2.5 text-center align-top">
                    {localInvalid ? (
                      <div className="inline-flex flex-col items-center gap-0.5 text-[10px] text-rose-700" title={localInvalid}>
                        <AlertTriangle className="h-4 w-4" />
                        <span className="max-w-[110px] leading-tight">{localInvalid}</span>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Siap
                      </span>
                    )}
                  </td>
                </tr>

                {/* Expandable detail lines for multi-line vouchers/journals */}
                {hasLines && isOpen && (
                  <tr className="bg-slate-50/70">
                    <td></td>
                    <td colSpan={7} className="px-4 py-2.5">
                      <p className="mb-1.5 text-[10px] font-semibold uppercase text-slate-500">
                        Rincian Baris ({item.lines?.length})
                      </p>
                      <div className="space-y-1">
                        {item.lines?.map((l) => {
                          const existingOv = rev?.lineAmountsFc?.find((x) => x.lineId === l.lineId)?.amountFc;
                          const displayVal =
                            existingOv !== undefined
                              ? existingOv
                              : isTargetIDR
                              ? l.amountIdr
                              : round2(l.amountIdr / (rate || 1));
                          return (
                            <div
                              key={l.lineId}
                              className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-white px-2.5 py-1.5 text-[11px]"
                            >
                              <div>
                                <span className="font-mono font-semibold">{l.accountCode}</span>{" "}
                                <span className="text-muted-foreground">{l.accountName || l.description}</span>
                                {l.isCashBank && (
                                  <span className="ml-1.5 rounded bg-sky-100 px-1 py-0.5 text-[9px] font-semibold text-sky-700">
                                    Akun Rekening
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="text-muted-foreground">
                                  Lama: <MoneyDisplay amount={l.amountIdr} currency="IDR" />
                                </span>
                                <div className="flex items-center gap-1">
                                  <span className="text-[10px] text-muted-foreground">{targetCurrency}:</span>
                                  <Input
                                    type="number"
                                    step={isTargetIDR ? "1" : "0.01"}
                                    value={displayVal || ""}
                                    onChange={(e) => {
                                      const val = parseFloat(e.target.value) || 0;
                                      const prevLines = [...(rev?.lineAmountsFc || [])];
                                      const idx = prevLines.findIndex((x) => x.lineId === l.lineId);
                                      if (idx >= 0) prevLines[idx] = { lineId: l.lineId, amountFc: val };
                                      else prevLines.push({ lineId: l.lineId, amountFc: val });
                                      const sumFc = round2(
                                        (item.lines || [])
                                          .filter((ln) => (item.category === "other_journal" ? ln.isCashBank : true))
                                          .reduce((acc, ln) => {
                                            const ov = prevLines.find((x) => x.lineId === ln.lineId);
                                            return acc + (ov ? ov.amountFc : round2(ln.amountIdr / (rate || 1)));
                                          }, 0)
                                      );
                                      onChangeRevision(key, {
                                        ...rev,
                                        category: item.category,
                                        entityId: item.entityId,
                                        action,
                                        exchangeRate: rate,
                                        amountFc: sumFc,
                                        lineAmountsFc: prevLines,
                                      });
                                    }}
                                    className="h-6 w-24 text-[11px]"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
