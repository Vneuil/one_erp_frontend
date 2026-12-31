"use client";

import { SearchSelect } from "@/components/ui/search-select";
import { CurrencyOptions } from "@/components/shared/currency-options";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { FilePlus2, Plus, Trash2, CheckCircle2, Ban, Pencil, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { StatusBadge } from "@/components/shared/status-badge";
import { usePrompt, useConfirm } from "@/components/shared/confirm-modal";
import { PartySelect, PartySelection } from "@/components/finance/party-select";
import { PeriodLockBanner } from "@/components/finance/period-lock-banner";
import { currencyApi, CurrencyItem } from "@/lib/api/currency";
import { financeApi, AccountItem, DebitCreditNoteItem } from "@/lib/api/finance";
import { exportDebitCreditNotesToExcel } from "@/lib/utils/export-finance-excel";
import { salesApi, InvoiceItem } from "@/lib/api/sales";
import { procurementApi, PurchaseInvoiceItem } from "@/lib/api/procurement";

interface DraftNoteLine {
  accountCode: string;
  description: string;
  amount: number;
}

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const emptyLine = (): DraftNoteLine => ({ accountCode: "", description: "", amount: 0 });

const defaultControlCode = (partyType: string) => {
  switch (partyType) {
    case "customer":
      return "1100";
    case "supplier":
      return "2000";
    case "employee":
      return "1250";
    default:
      return "2600";
  }
};

function NotesInner() {
  const searchParams = useSearchParams();
  const prompt = usePrompt();
  const confirm = useConfirm();

  const [typeFilter, setTypeFilter] = React.useState<"" | "debit" | "credit">(
    searchParams.get("type") === "debit"
      ? "debit"
      : searchParams.get("type") === "credit"
        ? "credit"
        : ""
  );
  const [statusFilter, setStatusFilter] = React.useState("");
  const [partyTypeFilter, setPartyTypeFilter] = React.useState("");

  const [notes, setNotes] = React.useState<DebitCreditNoteItem[]>([]);
  const [accounts, setAccounts] = React.useState<AccountItem[]>([]);
  const [salesInvoices, setSalesInvoices] = React.useState<InvoiceItem[]>([]);
  const [purchaseInvoices, setPurchaseInvoices] = React.useState<PurchaseInvoiceItem[]>([]);
  const [currencies, setCurrencies] = React.useState<CurrencyItem[]>([]);
  const baseCurrencyCode = React.useMemo(() => currencies.find((c) => c.isBase)?.code || "IDR", [currencies]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  // Modal state
  const [open, setOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [type, setType] = React.useState<"debit" | "credit">("credit");
  const [date, setDate] = React.useState(today());
  const [dueDate, setDueDate] = React.useState("");
  const [party, setParty] = React.useState<PartySelection>({ partyType: "customer", partyId: "", partyName: "" });
  const [controlAccountCode, setControlAccountCode] = React.useState("1100");
  const [refInvoiceId, setRefInvoiceId] = React.useState("");
  const [currency, setCurrency] = React.useState("IDR");
  const [exchangeRate, setExchangeRate] = React.useState(1);
  const [referenceNo, setReferenceNo] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [lines, setLines] = React.useState<DraftNoteLine[]>([emptyLine()]);
  const [busy, setBusy] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeApi.listNotes({
        type: typeFilter || undefined,
        status: statusFilter || undefined,
        partyType: partyTypeFilter || undefined,
      });
      setNotes(res.data || []);
      setError(null);
    } catch (e) {
      setError(errText(e, "Gagal memuat daftar Nota Debit / Kredit."));
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter, partyTypeFilter]);

  React.useEffect(() => {
    load();
  }, [load]);

  React.useEffect(() => {
    Promise.allSettled([
      financeApi.listAccounts({ perPage: 500 }),
      salesApi.listInvoices({ perPage: 200 }),
      procurementApi.listPurchaseInvoices({ perPage: 200 }),
      currencyApi.list(),
    ]).then(([a, si, pi, cur]) => {
      if (a.status === "fulfilled") setAccounts((a.value.data || []).filter((x) => x.isActive && !x.isHeader));
      if (si.status === "fulfilled") setSalesInvoices(si.value.data || []);
      if (pi.status === "fulfilled") setPurchaseInvoices(pi.value.data || []);
      if (cur.status === "fulfilled") setCurrencies((cur.value.data || []).filter((x) => x.isActive !== false));
    });
  }, []);

  const canLinkSalesInv = type === "credit" && party.partyType === "customer";
  const canLinkPurchaseInv = type === "debit" && party.partyType === "supplier";
  const refInvoiceType = canLinkSalesInv && refInvoiceId ? "sales_invoice" : canLinkPurchaseInv && refInvoiceId ? "purchase_invoice" : "";

  const availableInvoices = React.useMemo(() => {
    if (canLinkSalesInv) {
      return salesInvoices.filter((inv) => (!party.partyId || inv.customerId === party.partyId) && inv.outstanding > 0);
    }
    if (canLinkPurchaseInv) {
      return purchaseInvoices.filter((inv) => (!party.partyId || inv.supplierId === party.partyId) && inv.outstanding > 0);
    }
    return [];
  }, [canLinkSalesInv, canLinkPurchaseInv, salesInvoices, purchaseInvoices, party.partyId]);

  const handleSelectInvoice = async (id: string) => {
    setRefInvoiceId(id);
    if (!id) return;
    if (canLinkSalesInv) {
      const inv = salesInvoices.find((x) => x.id === id);
      if (inv) {
        const curr = inv.currency || "IDR";
        setCurrency(curr);
        setExchangeRate(curr === "IDR" ? 1 : inv.exchangeRate || 16000);
        if (inv.customerId && !party.partyId) {
          setParty({ partyType: "customer", partyId: inv.customerId, partyName: inv.customerName });
        }
      }
    } else if (canLinkPurchaseInv) {
      const inv = purchaseInvoices.find((x) => x.id === id);
      if (inv) {
        const curr = inv.currency || "IDR";
        setCurrency(curr);
        setExchangeRate(curr === "IDR" ? 1 : inv.exchangeRate || 16000);
        if (inv.supplierId && !party.partyId) {
          setParty({ partyType: "supplier", partyId: inv.supplierId, partyName: inv.supplierName });
        }
      }
    }
  };

  const handleCurrencyChange = async (nextCurr: string) => {
    setCurrency(nextCurr);
    if (nextCurr === "IDR") {
      setExchangeRate(1);
    } else {
      try {
        const r = await currencyApi.convert(1, nextCurr, date);
        setExchangeRate(r.data?.rateToBase || 16000);
      } catch {
        setExchangeRate(16000);
      }
    }
  };

  const openCreate = (defaultType: "debit" | "credit") => {
    setEditingId(null);
    setType(defaultType);
    setDate(today());
    setDueDate("");
    const defPartyType = defaultType === "credit" ? "customer" : "supplier";
    setParty({ partyType: defPartyType, partyId: "", partyName: "" });
    setControlAccountCode(defaultControlCode(defPartyType));
    setRefInvoiceId("");
    setCurrency("IDR");
    setExchangeRate(1);
    setReferenceNo("");
    setDescription("");
    setLines([emptyLine()]);
    setFormError(null);
    setOpen(true);
  };

  const openEditDraft = (n: DebitCreditNoteItem) => {
    setEditingId(n.id);
    setType(n.type);
    setDate(n.date);
    setDueDate(n.dueDate || "");
    setParty({ partyType: n.partyType, partyId: n.partyId || "", partyName: n.partyName });
    setControlAccountCode(n.controlAccountCode);
    setRefInvoiceId(n.refInvoiceId || "");
    setCurrency(n.currency || "IDR");
    setExchangeRate(n.exchangeRate || 1);
    setReferenceNo(n.referenceNo || "");
    setDescription(n.description || "");
    setLines(
      (n.lines || []).length > 0
        ? n.lines!.map((l) => ({
            accountCode: l.accountCode,
            description: l.description || "",
            amount: (n.currency && n.currency !== "IDR" ? l.amountFc : l.amount) || l.amount,
          }))
        : [emptyLine()]
    );
    setFormError(null);
    setOpen(true);
  };

  const updateLine = (i: number, patch: Partial<DraftNoteLine>) =>
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const totalFC = lines.reduce((s, l) => s + (l.amount > 0 ? l.amount : 0), 0);
  const totalIDR = currency === "IDR" ? totalFC : totalFC * exchangeRate;

  const handleSave = async (saveAsDraft: boolean) => {
    if (!party.partyType || !party.partyName.trim()) {
      setFormError("Jenis pihak dan nama pihak wajib diisi.");
      return;
    }
    if (lines.length === 0 || lines.some((l) => !l.accountCode || l.amount <= 0)) {
      setFormError("Setiap baris nota wajib memiliki Akun Lawan dan Nominal > 0.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const payload = {
        type,
        date,
        dueDate: dueDate || undefined,
        partyType: party.partyType,
        partyId: party.partyId || null,
        partyName: party.partyName.trim(),
        controlAccountCode: controlAccountCode || undefined,
        refInvoiceType: refInvoiceType as "" | "sales_invoice" | "purchase_invoice",
        refInvoiceId: refInvoiceId || null,
        currency,
        exchangeRate: currency === "IDR" ? 1 : exchangeRate,
        description,
        referenceNo,
        saveAsDraft,
        lines,
      };
      let res;
      if (editingId) {
        res = await financeApi.updateNote(editingId, payload);
        if (!saveAsDraft) {
          res = await financeApi.postNote(editingId);
        }
      } else {
        res = await financeApi.createNote(payload);
      }
      setOpen(false);
      setNotice(
        saveAsDraft
          ? `Draft ${res.data.number} disimpan.`
          : `${res.data.number} berhasil diposting ke Jurnal Umum & Buku Besar.`
      );
      await load();
    } catch (e) {
      setFormError(errText(e, "Gagal menyimpan nota."));
    } finally {
      setBusy(false);
    }
  };

  const handlePost = async (n: DebitCreditNoteItem) => {
    try {
      await financeApi.postNote(n.id);
      setNotice(`${n.number} berhasil diposting ke Jurnal Umum.`);
      await load();
    } catch (e) {
      setError(errText(e, "Gagal memposting nota."));
    }
  };

  const handleDeleteDraft = async (n: DebitCreditNoteItem) => {
    const ok = await confirm({
      title: "Hapus Draft Nota",
      message: `Yakin ingin menghapus draft nota "${n.number}"? Data yang dihapus tidak bisa dikembalikan.`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await financeApi.deleteNote(n.id);
      setNotice(`Draft nota ${n.number} berhasil dihapus.`);
      await load();
    } catch (e) {
      setError(errText(e, "Gagal menghapus draft nota."));
    }
  };

  const handleVoid = async (n: DebitCreditNoteItem) => {
    const reason = await prompt({
      title: `Void ${n.number}`,
      message: "Masukkan alasan pembatalan nota (akan membalik jurnal & memulihkan sisa invoice jika terhubung):",
      variant: "destructive",
      confirmText: "Void Nota",
    });
    if (!reason || !reason.trim()) return;
    try {
      await financeApi.voidNote(n.id, reason.trim());
      setNotice(`${n.number} berhasil di-void.`);
      await load();
    } catch (e) {
      setError(errText(e, "Gagal void nota."));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nota Debit & Nota Kredit"
        description="Input transaksi manual di luar alur kas/invoice standar — bisa berdiri sendiri (Customer/Supplier/Karyawan/Pihak Lain) atau dikaitkan untuk memotong sisa tagihan Invoice."
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          disabled={notes.length === 0}
          onClick={() => exportDebitCreditNotesToExcel(notes)}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel (.xlsx)
        </Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={() => openCreate("debit")}>
          <Plus className="h-3.5 w-3.5" /> Buat Nota Debit (ND)
        </Button>
        <Button variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-semibold" onClick={() => openCreate("credit")}>
          <Plus className="h-3.5 w-3.5" /> Buat Nota Kredit (NK)
        </Button>
      </PageHeader>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 p-4">
          {(
            [
              ["", "Semua Nota"],
              ["debit", "Nota Debit (ND)"],
              ["credit", "Nota Kredit (NK)"],
            ] as const
          ).map(([k, lbl]) => (
            <Button
              key={k || "all"}
              type="button"
              variant={typeFilter === k ? "default" : "outline"}
              size="sm"
              className="h-8 text-xs"
              onClick={() => setTypeFilter(k)}
            >
              {lbl}
            </Button>
          ))}
          <select
            value={partyTypeFilter}
            onChange={(e) => setPartyTypeFilter(e.target.value)}
            className="h-8 rounded-md border border-input bg-white px-2.5 text-xs"
          >
            <option value="">Semua Pihak</option>
            <option value="customer">Customer</option>
            <option value="supplier">Supplier</option>
            <option value="employee">Karyawan</option>
            <option value="other">Pihak Lain</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-md border border-input bg-white px-2.5 text-xs"
          >
            <option value="">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="posted">Posted</option>
            <option value="void">Void</option>
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b bg-slate-50 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">No. Nota</th>
                <th className="px-4 py-3 font-semibold">Tanggal</th>
                <th className="px-4 py-3 font-semibold">Pihak Terkait</th>
                <th className="px-4 py-3 font-semibold">Referensi Invoice</th>
                <th className="px-4 py-3 font-semibold text-right">Nominal</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    Memuat data Nota Debit / Kredit...
                  </td>
                </tr>
              ) : notes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    Belum ada Nota Debit maupun Nota Kredit.
                  </td>
                </tr>
              ) : (
                notes.map((n) => (
                  <tr key={n.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono font-bold text-brand-primary">
                      {n.number}
                      <div className="text-[10px] font-normal text-muted-foreground">
                        {n.type === "debit" ? "Nota Debit" : "Nota Kredit"} • Kontrol {n.controlAccountCode}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{n.date}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{n.partyName}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {n.partyType} {n.description ? `• ${n.description}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {n.refInvoiceNo ? (
                        <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] text-blue-700">
                          {n.refInvoiceNo}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Berdiri Sendiri</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {n.currency && n.currency !== "IDR" ? (
                        <div>
                          <div className="font-semibold">
                            <MoneyDisplay amount={n.totalFc} currency={n.currency} />
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            <MoneyDisplay amount={n.total} currency="IDR" />
                          </div>
                        </div>
                      ) : (
                        <MoneyDisplay amount={n.total} currency="IDR" />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={n.status === "void" ? "cancelled" : n.status === "posted" ? "completed" : "draft"}
                        label={n.status.toUpperCase()}
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex justify-end gap-1">
                        {n.status === "draft" && (
                          <>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              title="Hapus Draft Nota"
                              className="h-7 w-7 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                              onClick={() => handleDeleteDraft(n)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => openEditDraft(n)}>
                              <Pencil className="h-3 w-3" /> Edit
                            </Button>
                            <Button type="button" variant="gradient" size="sm" className="h-7 gap-1 text-xs" onClick={() => handlePost(n)}>
                              <CheckCircle2 className="h-3 w-3" /> Posting
                            </Button>
                          </>
                        )}
                        {n.status === "posted" && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 text-xs text-rose-600"
                            onClick={() => handleVoid(n)}
                          >
                            <Ban className="h-3 w-3" /> Void
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <GlobalModal
        open={open}
        onOpenChange={setOpen}
        size="3xl"
        bodyClassName="space-y-4"
        title={<span className="flex items-center gap-2 text-base font-bold"><FilePlus2 className="h-4 w-4 text-brand-primary" />
              {editingId ? "Edit Draft Nota" : type === "debit" ? "Buat Nota Debit (ND)" : "Buat Nota Kredit (NK)"}</span>}
      >
          <div className="space-y-3.5 text-xs">
            <PeriodLockBanner date={date} />
            {formError && (
              <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-2.5 text-rose-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block font-semibold">Jenis Nota *</label>
                <select
                  value={type}
                  disabled={!!editingId}
                  onChange={(e) => {
                    const nextT = e.target.value as "debit" | "credit";
                    setType(nextT);
                    setRefInvoiceId("");
                  }}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs"
                >
                  <option value="debit">Nota Debit (ND — Debit Kontrol)</option>
                  <option value="credit">Nota Kredit (NK — Kredit Kontrol)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Tanggal *</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Mata Uang</label>
                <select
                  value={currency}
                  disabled={!!refInvoiceId}
                  onChange={(e) => handleCurrencyChange(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs"
                >
                  <CurrencyOptions value={currency} />
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Kurs ke IDR</label>
                <Input
                  type="number"
                  step="0.01"
                  disabled={currency === "IDR"}
                  value={exchangeRate || ""}
                  onChange={(e) => setExchangeRate(parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold">Pihak Terkait *</label>
              <PartySelect
                partyType={party.partyType}
                partyId={party.partyId}
                partyName={party.partyName}
                allowEmpty={false}
                onChange={(next) => {
                  setParty(next);
                  setControlAccountCode(defaultControlCode(next.partyType));
                  setRefInvoiceId("");
                  if (next.partyType === "customer" && next.partyId) {
                    void handleCurrencyChange(next.currencyCode || baseCurrencyCode);
                  }
                }}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold">Akun Kontrol Pihak *</label>
                <select
                  value={controlAccountCode}
                  onChange={(e) => setControlAccountCode(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs"
                >
                  <option value="1100">1100 - Piutang Usaha</option>
                  <option value="2000">2000 - Hutang Usaha</option>
                  <option value="1250">1250 - Piutang Karyawan / Kasbon</option>
                  <option value="2600">2600 - Hutang Pihak Terkait / Internal</option>
                  {accounts
                    .filter((a) => !["1100", "2000", "1250", "2600"].includes(a.code))
                    .map((a) => (
                      <option key={a.id} value={a.code}>
                        {a.code} - {a.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Referensi Invoice (Opsional)</label>
                {canLinkSalesInv || canLinkPurchaseInv ? (
                  <SearchSelect
                    value={refInvoiceId}
                    onChange={(e) => handleSelectInvoice(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs"
                  >
                    <option value="">-- Berdiri Sendiri (Tanpa Referensi Invoice) --</option>
                    {availableInvoices.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} — Sisa {inv.currency || "IDR"} {inv.outstanding.toLocaleString("id-ID")}
                      </option>
                    ))}
                  </SearchSelect>
                ) : (
                  <Input
                    disabled
                    value=""
                    placeholder="Kaitkan invoice tersedia untuk NK Customer atau ND Supplier"
                  />
                )}
                {refInvoiceId && (
                  <p className="mt-1 text-[11px] text-blue-700">
                    Saat diposting, nominal nota otomatis memotong sisa tagihan invoice terkait.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold">No. Referensi Eksternal</label>
                <Input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="Mis. No. Retur / Surat" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Keterangan</label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Mis. Potongan tontoh barang / biaya susulan" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Rincian Akun Lawan ({currency})</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 text-xs"
                  onClick={() => setLines((prev) => [...prev, emptyLine()])}
                >
                  <Plus className="h-3 w-3" /> Tambah Baris
                </Button>
              </div>
              {lines.map((l, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2 sm:p-0 rounded-lg border sm:border-0 border-border/60 bg-slate-50/40 sm:bg-transparent">
                  <div className="sm:col-span-5">
                    <SearchSelect
                      value={l.accountCode}
                      onChange={(e) => updateLine(idx, { accountCode: e.target.value })}
                      className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs"
                    >
                      <option value="">-- Pilih Akun Lawan --</option>
                      {accounts.map((a) => (
                        <option key={a.id} value={a.code}>
                          {a.code} - {a.name}
                        </option>
                      ))}
                    </SearchSelect>
                  </div>
                  <div className="sm:col-span-4">
                    <Input
                      value={l.description}
                      onChange={(e) => updateLine(idx, { description: e.target.value })}
                      placeholder="Keterangan baris"
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-2 sm:contents">
                    <div className="flex-1 sm:col-span-2">
                      <Input
                        type="number"
                        min={0}
                        step={currency === "IDR" ? "1" : "0.01"}
                        value={l.amount || ""}
                        onChange={(e) => updateLine(idx, { amount: parseFloat(e.target.value) || 0 })}
                        className="h-9 text-xs text-right"
                      />
                    </div>
                    <div className="sm:col-span-1 text-right shrink-0">
                      {lines.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-rose-600"
                          onClick={() => setLines((prev) => prev.filter((_, j) => j !== idx))}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              <div className="flex justify-end border-t pt-2 text-xs font-semibold">
                Total: <span className="ml-2"><MoneyDisplay amount={totalFC} currency={currency} /></span>
                {currency !== "IDR" && (
                  <span className="ml-2 text-muted-foreground">(≈ <MoneyDisplay amount={totalIDR} currency="IDR" />)</span>
                )}
              </div>
            </div>
          </div>

          <GlobalModalFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => handleSave(true)}>
              Simpan Draft
            </Button>
            <Button type="button" variant="gradient" size="sm" disabled={busy} onClick={() => handleSave(false)}>
              {busy ? "Memproses..." : "Simpan & Posting"}
            </Button>
          </GlobalModalFooter>
        </GlobalModal>
    </div>
  );
}

export default function NotesPage() {
  return (
    <React.Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Memuat Nota Debit & Kredit...</div>}>
      <NotesInner />
    </React.Suspense>
  );
}
