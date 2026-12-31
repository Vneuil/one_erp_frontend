"use client";

import { CurrencyOptions } from "@/components/shared/currency-options";
import * as React from "react";
import { ExcelImportMenu } from "@/components/shared/excel-import-menu";
import { bankAccountImport } from "@/lib/import/master-imports";
import { usePermission } from "@/lib/hooks/use-permission";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Wallet, Landmark, CreditCard, Plus, Pencil, BarChart3, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { CurrencyRevisionWarningModal } from "@/components/finance/currency-revision-warning-modal";
import {
  bankingApi,
  BankAccountItem,
  BankItem,
  CashBankAccountType,
  CreateBankAccountInput,
  CurrencyChangeImpact,
  ReplaceCurrencyAccountResult,
} from "@/lib/api/banking";

const TYPE_LABELS: Record<CashBankAccountType, string> = {
  cash: "Kas (Operasional / Kecil)",
  bank: "Rekening Bank",
  credit_card: "Kartu Kredit / Bank Kecil",
};

const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function MasterCashBankAccountsInner() {
  const { canCreate: canImport } = usePermission("finance");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [accounts, setAccounts] = React.useState<BankAccountItem[]>([]);
  const [banks, setBanks] = React.useState<BankItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [typeFilter, setTypeFilter] = React.useState<"" | CashBankAccountType>("");
  const [currencyFilter, setCurrencyFilter] = React.useState("");

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<BankAccountItem | null>(null);
  const [type, setType] = React.useState<CashBankAccountType>("bank");
  const [bankId, setBankId] = React.useState("");
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [accountNumber, setAccountNumber] = React.useState("");
  const [accountHolder, setAccountHolder] = React.useState("");
  const [branch, setBranch] = React.useState("");
  const [currency, setCurrency] = React.useState("IDR");
  const [voucherPrefix, setVoucherPrefix] = React.useState("");
  const [creditLimit, setCreditLimit] = React.useState(0);
  const [openingAmount, setOpeningAmount] = React.useState(0);
  const [openingRate, setOpeningRate] = React.useState(1);
  const [openingDate, setOpeningDate] = React.useState("2026-12-01");
  const [isActive, setIsActive] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Currency change warning / Option 2 modal state
  const [warningOpen, setWarningOpen] = React.useState(false);
  const [impactData, setImpactData] = React.useState<CurrencyChangeImpact | null>(null);
  const [pendingPayload, setPendingPayload] = React.useState<CreateBankAccountInput | null>(null);

  React.useEffect(() => {
    if (searchParams.get("currencyRevised") === "1") {
      const cnt = searchParams.get("count") || "0";
      setNotice(`Perubahan mata uang berhasil diterapkan beserta revisi ${cnt} data terkait.`);
    }
  }, [searchParams]);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [acctRes, bankRes] = await Promise.all([
        bankingApi.listBankAccounts({ perPage: 200 }),
        bankingApi.listBanks({ activeOnly: false }),
      ]);
      setAccounts(acctRes.data || []);
      setBanks(bankRes.data || []);
      setError(null);
    } catch (e) {
      setError(errText(e, "Gagal memuat Master Rekening."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setType("bank");
    setBankId("");
    setCode("");
    setName("");
    setAccountNumber("");
    setAccountHolder("");
    setBranch("");
    setCurrency("IDR");
    setVoucherPrefix("");
    setCreditLimit(0);
    setOpeningAmount(0);
    setOpeningRate(1);
    setOpeningDate("2026-12-01");
    setIsActive(true);
    setFormError(null);
    setOpen(true);
  };

  const openEdit = (a: BankAccountItem) => {
    setEditing(a);
    setType(a.type || "bank");
    setBankId(a.bankId || "");
    setCode(a.code || "");
    setName(a.name || a.bankName || "");
    setAccountNumber(a.accountNumber || "");
    setAccountHolder(a.accountHolder || "");
    setBranch(a.branch || "");
    setCurrency(a.currency || "IDR");
    setVoucherPrefix(a.voucherPrefix || "");
    setCreditLimit(a.creditLimit || 0);
    setOpeningAmount((a.currency || "IDR") === "IDR" ? a.openingBalance || 0 : a.openingBalanceFc || 0);
    setOpeningRate(a.openingRate || 1);
    setOpeningDate(a.openingDate || "2026-12-01");
    setIsActive(a.isActive);
    setFormError(null);
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError("Nama Rekening / Akun Kas wajib diisi.");
      return;
    }
    if (type !== "cash" && !bankId) {
      setFormError("Bank wajib dipilih untuk tipe Rekening Bank / Kartu Kredit.");
      return;
    }
    // Saldo awal terkunci setelah ada transaksi, jadi tidak divalidasi lagi.
    if (!editing?.hasTransactions && currency !== "IDR" && openingAmount > 0 && openingRate <= 1) {
      setFormError("Kurs Saldo Awal wajib diisi untuk mata uang asing.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const selectedBank = banks.find((b) => b.id === bankId);
      const isIDR = currency === "IDR";
      const payload: CreateBankAccountInput = {
        type,
        bankId: type === "cash" ? null : bankId || null,
        bankName: type === "cash" ? "Kas" : selectedBank?.name || "",
        code: code.trim().toUpperCase(),
        name: name.trim(),
        accountNumber: accountNumber.trim(),
        accountHolder: accountHolder.trim(),
        branch: branch.trim(),
        currency,
        voucherPrefix: voucherPrefix.trim().toUpperCase(),
        creditLimit: type === "credit_card" ? creditLimit : 0,
        isActive,
        status: isActive ? "active" : "inactive",
      };

      if (!editing || !editing.hasTransactions) {
        payload.openingDate = openingDate || "2026-12-01";
        if (isIDR) {
          payload.openingBalance = openingAmount;
          payload.openingBalanceFc = openingAmount;
          payload.openingRate = 1;
        } else {
          payload.openingBalanceFc = openingAmount;
          payload.openingRate = openingRate;
          payload.openingBalance = Math.round(openingAmount * openingRate * 100) / 100;
        }
      }

      if (editing) {
        const oldCurr = (editing.currency || "IDR").toUpperCase();
        const nextCurr = currency.toUpperCase();
        if (nextCurr !== oldCurr) {
          const impactRes = await bankingApi.getCurrencyChangeImpact(editing.id, nextCurr);
          const impact = impactRes.data;
          if (impact && impact.totalCount > 0) {
            setPendingPayload(payload);
            setImpactData(impact);
            setWarningOpen(true);
            return;
          }
        }
        await bankingApi.updateBankAccount(editing.id, payload);
        setNotice(`Rekening ${payload.name} berhasil diperbarui.`);
      } else {
        await bankingApi.createBankAccount(payload);
        setNotice(`Rekening ${payload.name} berhasil dibuat beserta sub-akun Buku Besar & penomorannya.`);
      }
      setOpen(false);
      await load();
    } catch (e) {
      setFormError(errText(e, "Gagal menyimpan rekening."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleContinueCurrencyRevision = () => {
    if (!editing || !impactData) return;
    if (typeof window !== "undefined" && pendingPayload) {
      try {
        window.sessionStorage.setItem(
          `currency-rev-draft:${editing.id}`,
          JSON.stringify(pendingPayload)
        );
      } catch {
        // ignore storage quota errors
      }
    }
    setWarningOpen(false);
    setOpen(false);
    router.push(
      `/finance/cash-bank-accounts/${editing.id}/currency-revision?to=${encodeURIComponent(
        impactData.targetCurrency
      )}`
    );
  };

  const handleAccountReplaced = async (res: ReplaceCurrencyAccountResult) => {
    setWarningOpen(false);
    setOpen(false);
    setNotice(
      `Rekening lama "${res.oldAccount.name}" dinonaktifkan dan rekening baru "${res.newAccount.name}" (${res.newAccount.currency}) berhasil dibuat.`
    );
    await load();
  };

  const filtered = accounts.filter((a) => {
    if (typeFilter && a.type !== typeFilter) return false;
    if (currencyFilter && (a.currency || "IDR") !== currencyFilter) return false;
    return true;
  });

  const sumByType = (t: CashBankAccountType) =>
    accounts.filter((a) => a.type === t && a.isActive).reduce((s, a) => s + (a.currentBalance || 0), 0);

  const previewVoucherNo = `${(voucherPrefix || code || "REK").toUpperCase()}-${type === "cash" ? "KM" : "BM"}-001-1226`;

  const columns: Column<BankAccountItem>[] = [
    {
      key: "name",
      header: "Rekening / Kas",
      sortable: true,
      render: (a) => (
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <span>{a.name || a.bankName}</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
              {a.voucherPrefix || a.code}
            </span>
          </div>
          <div className="text-[11px] text-muted-foreground">
            {TYPE_LABELS[a.type] || a.type}
            {a.accountNumber ? ` • No: ${a.accountNumber}` : ""}
            {a.glAccountCode ? ` • COA: ${a.glAccountCode}` : ""}
          </div>
        </div>
      ),
    },
    {
      key: "currency",
      header: "Valas",
      render: (a) => <span className="font-mono text-xs font-bold">{a.currency || "IDR"}</span>,
    },
    {
      key: "currentBalance",
      header: "Saldo Buku Besar",
      align: "right",
      sortable: true,
      render: (a) => (
        <div className="text-right">
          {a.currency && a.currency !== "IDR" ? (
            <>
              <div className="text-xs font-bold">
                <MoneyDisplay amount={a.currentBalanceFc} currency={a.currency} />
              </div>
              <div className="text-[11px] text-muted-foreground">
                ≈ <MoneyDisplay amount={a.currentBalance} currency="IDR" />
              </div>
            </>
          ) : (
            <MoneyDisplay amount={a.currentBalance} currency="IDR" highlight className="text-xs font-bold" />
          )}
          {a.type === "credit_card" && a.creditLimit > 0 && (
            <div className="text-[11px] text-muted-foreground">
              Limit: <MoneyDisplay amount={a.creditLimit} currency={a.currency || "IDR"} />
            </div>
          )}
        </div>
      ),
    },
    {
      key: "isActive",
      header: "Status",
      render: (a) => <StatusBadge status={a.isActive ? "active" : "inactive"} label={a.isActive ? "Aktif" : "Nonaktif"} />,
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (a) => (
        <div className="flex justify-end gap-1.5">
          <Link href={`/finance/cash-bank-summary?accountId=${a.id}`}>
            <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs">
              <BarChart3 className="h-3.5 w-3.5" /> Rekap
            </Button>
          </Link>
          <Link href={`/finance/general-ledger?cashBankAccountId=${a.id}`}>
            <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs">
              <BookOpen className="h-3.5 w-3.5" /> GL
            </Button>
          </Link>
          <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => openEdit(a)}>
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Rekening Kas, Bank & Kartu Kredit"
        description="Kelola semua sumber dana (Kas Operasional/Kecil, Rekening Bank IDR & USD, dan Kartu Kredit). Setiap rekening terhubung otomatis ke sub-akun COA & penomoran bukti per rekening."
      >
        {canImport && <ExcelImportMenu specs={[bankAccountImport]} onImported={load} />}
        <Link href="/finance/banks">
          <Button variant="outline" size="sm" className="h-9 text-xs">
            Master Bank
          </Button>
        </Link>
        <Link href="/finance/cash-bank-summary">
          <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs">
            <BarChart3 className="h-3.5 w-3.5" /> Rekap Semua Rekening
          </Button>
        </Link>
        <Button variant="gradient" size="sm" className="h-9 gap-1.5 text-xs font-semibold" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" /> Tambah Rekening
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Total Kas Operasional / Kecil</p>
              <p className="mt-1 text-lg font-bold">
                <MoneyDisplay amount={sumByType("cash")} currency="IDR" />
              </p>
            </div>
            <Wallet className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Total Rekening Bank (Eq. IDR)</p>
              <p className="mt-1 text-lg font-bold">
                <MoneyDisplay amount={sumByType("bank")} currency="IDR" />
              </p>
            </div>
            <Landmark className="h-7 w-7 text-brand-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Kartu Kredit / Bank Kecil (Net)</p>
              <p className="mt-1 text-lg font-bold">
                <MoneyDisplay amount={sumByType("credit_card")} currency="IDR" />
              </p>
            </div>
            <CreditCard className="h-7 w-7 text-amber-600" />
          </CardContent>
        </Card>
      </div>

      {!loading && accounts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Landmark className="mb-3 h-10 w-10 text-muted-foreground/60" />
            <h3 className="text-sm font-semibold text-foreground">Belum ada Rekening Kas / Bank</h3>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Tambahkan rekening secara manual di sini (mis. Kas Operasional IDR, Mandiri IDR, Mandiri USD, CIMB Niaga USD, BRI USD, atau Kartu Kredit). Sistem akan otomatis membuat sub-akun Buku Besar dan prefix penomoran bukti per rekening.
            </p>
            <Button variant="gradient" size="sm" className="mt-4 gap-1.5 text-xs" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> Tambah Rekening Pertama
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["", "Semua Tipe"],
                  ["cash", "Kas"],
                  ["bank", "Bank"],
                  ["credit_card", "Kartu Kredit"],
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
            </div>
            <div className="flex gap-1.5">
              {["", ...new Set(accounts.map((a) => a.currency || "IDR"))].map((c) => (
                <Button
                  key={c || "allc"}
                  type="button"
                  variant={currencyFilter === c ? "default" : "outline"}
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setCurrencyFilter(c)}
                >
                  {c || "Semua Valas"}
                </Button>
              ))}
            </div>
          </div>

          <DataTable columns={columns} data={filtered} searchKey="name" searchPlaceholder="Cari nama, prefix, atau no rekening..." />
        </>
      )}

      <GlobalModal
        open={open}
        onOpenChange={setOpen}
        size="lg"
        title={<span className="text-base font-bold">{editing ? "Edit Master Rekening" : "Tambah Rekening Kas / Bank / Kartu Kredit"}</span>}
      >
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            {formError && (
              <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-2.5 text-rose-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold">Tipe Rekening *</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as CashBankAccountType)}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs"
                >
                  <option value="cash">Kas (Operasional / Kecil)</option>
                  <option value="bank">Rekening Bank</option>
                  <option value="credit_card">Kartu Kredit / Perkiraan Bank Kecil</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Mata Uang *</label>
                <select
                  value={currency}
                  onChange={(e) => {
                    const nextC = e.target.value;
                    setCurrency(nextC);
                    setOpeningRate(nextC === "IDR" ? 1 : nextC === "USD" ? 16000 : 0);
                  }}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs"
                >
                  <CurrencyOptions value={currency} />
                </select>
              </div>
            </div>
            {editing?.hasTransactions && (
              <p role={currency !== (editing.currency || "IDR") ? "alert" : undefined} className="text-[11px] text-amber-700">
                {currency !== (editing.currency || "IDR")
                  ? `Rekening ini sudah punya transaksi. Mengubah mata uang ke ${currency} akan memeriksa seluruh data terkait terlebih dahulu agar jurnal/dokumen lama dapat direvisi atau dibuat rekening baru.`
                  : "Rekening ini sudah punya transaksi. Mengubah Mata Uang akan memeriksa seluruh data yang memakai rekening ini terlebih dahulu."}
              </p>
            )}

            {type !== "cash" && (
              <div>
                <label className="mb-1 block font-semibold">Institusi Bank *</label>
                <select
                  value={bankId}
                  onChange={(e) => setBankId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs"
                  required
                >
                  <option value="">-- Pilih Bank dari Master Bank --</option>
                  {banks
                    .filter((b) => b.isActive || b.id === bankId)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        [{b.code}] {b.name}
                      </option>
                    ))}
                </select>
                {banks.length === 0 && (
                  <p className="mt-1 text-[11px] text-amber-700">
                    Master Bank masih kosong.{" "}
                    <Link href="/finance/banks" className="underline">
                      Tambah bank dulu di Master Bank
                    </Link>
                    .
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold">Nama Rekening *</label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={type === "cash" ? "Mis. Kas Operasional" : "Mis. Mandiri USD Ekspor"}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Kode Singkat</label>
                <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Mis. MDR-USD" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold">Prefix Penomoran Bukti</label>
                <Input
                  value={voucherPrefix}
                  onChange={(e) => setVoucherPrefix(e.target.value.toUpperCase())}
                  placeholder="Mis. MDRUSD / KASOPS"
                />
                <p className="mt-0.5 text-[11px] text-muted-foreground">Contoh nomor: {previewVoucherNo}</p>
              </div>
              <div>
                <label className="mb-1 block font-semibold">
                  {type === "credit_card" ? "Nomor Kartu (4 digit terakhir)" : "Nomor Rekening"}
                </label>
                <Input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} placeholder="123-00-..." />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold">Atas Nama</label>
                <Input value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} placeholder="PT ..." />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Cabang</label>
                <Input value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="Cabang ..." />
              </div>
            </div>

            {type === "credit_card" && (
              <div>
                <label className="mb-1 block font-semibold">Limit Kartu Kredit ({currency})</label>
                <Input
                  type="number"
                  min={0}
                  value={creditLimit || ""}
                  onChange={(e) => setCreditLimit(parseFloat(e.target.value) || 0)}
                />
              </div>
            )}

            <div className="rounded-lg border border-border bg-slate-50 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Saldo Awal Cut-Off ({currency})</span>
                {editing?.hasTransactions && (
                  <span className="text-[11px] text-amber-700">Terkunci (sudah ada transaksi)</span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-muted-foreground">Nominal ({currency})</label>
                  <Input
                    type="number"
                    step={currency === "IDR" ? "1" : "0.01"}
                    value={openingAmount || ""}
                    onChange={(e) => setOpeningAmount(parseFloat(e.target.value) || 0)}
                  />
                </div>
                {currency !== "IDR" && (
                  <div>
                    <label className="mb-1 block text-[11px] text-muted-foreground">Kurs Awal</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={openingRate || ""}
                      onChange={(e) => setOpeningRate(parseFloat(e.target.value) || 0)}
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-[11px] text-muted-foreground">Tgl Cut-Off</label>
                  <Input
                    type="date"
                    value={openingDate}
                    onChange={(e) => setOpeningDate(e.target.value)}
                  />
                </div>
              </div>
              {editing?.hasTransactions && (
                <p className="mt-1.5 text-[11px] text-amber-700">
                  Catatan: Rekening sudah memiliki transaksi. Mengubah saldo awal akan otomatis menyesuaikan jurnal Saldo Awal (OB).
                </p>
              )}
            </div>

            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Status Rekening Aktif
            </label>

            <GlobalModalFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={submitting}>
                {submitting ? "Menyimpan..." : "Simpan Rekening"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      <CurrencyRevisionWarningModal
        open={warningOpen}
        onOpenChange={setWarningOpen}
        account={editing}
        impact={impactData}
        onContinueRevision={handleContinueCurrencyRevision}
        onReplaced={handleAccountReplaced}
      />
    </div>
  );
}

export default function MasterCashBankAccountsPage() {
  return (
    <React.Suspense fallback={<div className="p-6 text-xs text-muted-foreground">Memuat Master Rekening...</div>}>
      <MasterCashBankAccountsInner />
    </React.Suspense>
  );
}
