"use client";

import * as React from "react";
import { Plus, Wallet, Download, FileSpreadsheet, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { financeApi, ImportAccountRow } from "@/lib/api/finance";
import { currencyApi } from "@/lib/api/currency";
import { downloadCsv } from "@/lib/utils/csv";
import { exportChartOfAccountsToExcel } from "@/lib/utils/export-finance-excel";

const ACCOUNT_TYPES = ["asset", "liability", "equity", "revenue", "expense"] as const;

// Report category for revenue/expense accounts; drives the expense reports.
const CATEGORY_LABELS: Record<string, string> = {
  marketing: "Biaya Pemasaran",
  admin_general: "Biaya Administrasi & Umum",
  non_operating: "Di Luar Usaha",
  cogs: "Harga Pokok Penjualan",
};

interface Account {
  id: string;
  code: string;
  name: string;
  type: string;
  category?: string;
  isCashBank?: boolean;
  isHeader?: boolean;
  balance: number;
  currency: string;
  status: string;
}

export default function AccountsPage() {
  const [accounts, setAccounts] = React.useState<Account[]>([]);
  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [type, setType] = React.useState<(typeof ACCOUNT_TYPES)[number]>("asset");
  const [category, setCategory] = React.useState("");
  const [currency, setCurrency] = React.useState("IDR");
  const [isCashBank, setIsCashBank] = React.useState(false);
  const [isHeader, setIsHeader] = React.useState(false);

  React.useEffect(() => {
    financeApi
      .listAccounts()
      .then((res) => {
        setAccounts(
          (res.data || []).map((a) => ({
            id: a.id,
            code: a.code,
            name: a.name,
            type: a.type,
            category: a.category,
            isCashBank: a.isCashBank,
            isHeader: a.isHeader,
            balance: a.balance,
            currency: a.currency,
            status: a.status,
          }))
        );
      })
      .catch((err) => {
        console.error("Failed to load chart of accounts", err);
        setLoadError("Gagal memuat daftar akun dari server.");
      });
  }, []);

  const [currencies, setCurrencies] = React.useState<{ code: string; name: string }[]>([]);
  React.useEffect(() => {
    currencyApi
      .list()
      .then((res) => setCurrencies((res.data || []).filter((c) => c.isActive)))
      .catch((err) => console.error("Failed to load currencies", err));
  }, []);

  // IDR (mata uang dasar) selalu tersedia, sisanya dari Master Data Mata Uang.
  const currencyOptions = new Map<string, string>([
    ["IDR", "Rupiah"],
    ...currencies.map((c) => [c.code, c.name] as [string, string]),
  ]);

  const handleExport = () => {
    downloadCsv(
      "chart-of-accounts.csv",
      ["Code", "Name", "Type", "Balance", "Currency", "Status"],
      accounts.map((a) => [a.code, a.name, a.type, a.balance, a.currency, a.status])
    );
  };

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [importing, setImporting] = React.useState(false);
  const [importMode, setImportMode] = React.useState<"skip" | "upsert">("skip");
  const importInputRef = React.useRef<HTMLInputElement>(null);

  const reloadAccounts = React.useCallback(async () => {
    const res = await financeApi.listAccounts({ perPage: 500 });
    setAccounts(
      (res.data || []).map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
        type: a.type,
        category: a.category,
        isCashBank: a.isCashBank,
        isHeader: a.isHeader,
        balance: a.balance,
        currency: a.currency,
        status: a.status,
      }))
    );
  }, []);

  const handleDownloadTemplate = async () => {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Template COA");
    ws.addRow(["Code", "Name", "Type", "Category", "ParentCode", "Currency", "IsHeader", "IsCashBank", "IsActive"]);
    ws.addRow(["1100", "Kas & Bank", "asset", "", "", "IDR", "true", "false", "true"]);
    ws.addRow(["1101", "Kas Besar", "asset", "", "1100", "IDR", "false", "true", "true"]);
    ws.addRow(["4100", "Penjualan Ekspor", "revenue", "", "", "USD", "false", "false", "true"]);
    ws.addRow(["5310", "Biaya EMKL & Kepabeanan", "expense", "admin_general", "", "IDR", "false", "false", "true"]);
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-import-coa.xlsx";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImporting(true);
    setLoadError(null);
    setNotice(null);
    try {
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const ws = wb.worksheets[0];
      if (!ws) throw new Error("Sheet Excel kosong.");
      const rows: ImportAccountRow[] = [];
      const toBool = (v: unknown, def: boolean) => {
        const s = String(v ?? "").trim().toLowerCase();
        if (!s) return def;
        return s === "true" || s === "1" || s === "ya" || s === "yes";
      };
      ws.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const code = String(row.getCell(1).value ?? "").trim();
        const name = String(row.getCell(2).value ?? "").trim();
        const type = String(row.getCell(3).value ?? "").trim();
        if (!code && !name) return;
        rows.push({
          code,
          name,
          type,
          category: String(row.getCell(4).value ?? "").trim() || undefined,
          parentCode: String(row.getCell(5).value ?? "").trim() || undefined,
          currency: String(row.getCell(6).value ?? "").trim() || "IDR",
          isHeader: toBool(row.getCell(7).value, false),
          isCashBank: toBool(row.getCell(8).value, false),
          isActive: toBool(row.getCell(9).value, true),
        });
      });
      if (rows.length === 0) throw new Error("Tidak ada baris COA yang dapat diimpor.");
      const res = await financeApi.importAccounts({ mode: importMode, rows });
      const d = res.data;
      setNotice(
        `Import COA selesai: ${d.created} ditambahkan, ${d.updated} diperbarui, ${d.skipped} dilewati${d.errors?.length ? `, ${d.errors.length} error` : ""}.`
      );
      await reloadAccounts();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Gagal mengimpor file COA Excel.");
    } finally {
      setImporting(false);
    }
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !name || isSubmitting) return;

    setIsSubmitting(true);
    setFormError(null);
    try {
      const res = await financeApi.createAccount({
        code,
        name,
        type,
        isActive: true,
        currency,
        isCashBank,
        isHeader,
        ...(type === "revenue" || type === "expense" ? { category } : {}),
      });
      if (!res.success || !res.data) {
        throw new Error(res.message || "Gagal membuat akun.");
      }
      const a = res.data;
      setAccounts([
        {
          id: a.id,
          code: a.code,
          name: a.name,
          type: a.type,
          category: a.category,
          isCashBank: a.isCashBank,
          isHeader: a.isHeader,
          balance: a.balance,
          currency: a.currency,
          status: a.status,
        },
        ...accounts,
      ]);
      setIsAddOpen(false);
      setCode("");
      setName("");
      setType("asset");
      setCategory("");
      setCurrency("IDR");
      setIsCashBank(false);
      setIsHeader(false);
      setNotice("Akun baru berhasil ditambahkan.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menambahkan akun. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns: Column<Account>[] = [
    {
      key: "code",
      header: "Account Code",
      sortable: true,
      render: (a) => <span className="font-mono text-xs font-bold text-brand-primary">{a.code}</span>,
    },
    {
      key: "name",
      header: "Account Name",
      sortable: true,
      render: (a) => (
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-foreground">{a.name}</span>
          {a.isHeader && (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">Header</span>
          )}
          {a.isCashBank && (
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">Kas/Bank</span>
          )}
        </div>
      ),
    },
    {
      key: "type",
      header: "Account Classification",
      sortable: true,
      render: (a) => <span className="text-xs text-muted-foreground">{a.type}</span>,
    },
    {
      key: "category",
      header: "Report Category",
      render: (a) => <span className="text-xs text-muted-foreground">{a.category ? CATEGORY_LABELS[a.category] ?? a.category : "-"}</span>,
    },
    {
      key: "currency",
      header: "Currency",
      render: (a) => <span className="font-mono text-xs font-bold text-muted-foreground">{a.currency || "IDR"}</span>,
    },
    {
      key: "balance",
      header: "Current Ledger Balance",
      align: "right",
      sortable: true,
      render: (a) => <MoneyDisplay amount={a.balance} currency={a.currency} highlight className="text-xs font-bold" />,
    },
    {
      key: "status",
      header: "Status",
      render: (a) => <StatusBadge status={a.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Chart of Accounts (COA)"
        description="Master ledger classifications, balance sheet accounts, and profit & loss structure."
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs"
          onClick={handleDownloadTemplate}
        >
          <Download className="h-3.5 w-3.5" /> Template Excel
        </Button>
        <select
          value={importMode}
          onChange={(e) => setImportMode(e.target.value as "skip" | "upsert")}
          className="h-9 rounded-md border border-border bg-white px-2 text-xs"
          aria-label="Mode import COA"
        >
          <option value="skip">Import: Skip duplikat</option>
          <option value="upsert">Import: Update duplikat</option>
        </select>
        <input
          ref={importInputRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={handleImportFile}
        />
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-blue-700 border-blue-300 hover:bg-blue-50"
          disabled={importing}
          onClick={() => importInputRef.current?.click()}
        >
          <Upload className="h-3.5 w-3.5" /> {importing ? "Mengimpor..." : "Import Excel (.xlsx)"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          disabled={accounts.length === 0}
          onClick={() =>
            exportChartOfAccountsToExcel(
              accounts.map((a) => ({
                ...a,
                isActive: a.status === "active",
              }))
            )
          }
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel (.xlsx)
        </Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleExport}>
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
        <Button
          variant="gradient"
          size="sm"
          className="h-9 gap-1.5 text-xs font-semibold"
          onClick={() => {
            setFormError(null);
            setIsAddOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" /> Add Account
        </Button>
      </PageHeader>

      {loadError && (
        <div role="alert" className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      {notice && (
        <div role="status" className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          {notice}
        </div>
      )}

      <DataTable
        columns={columns}
        data={accounts}
        searchKey="name"
        searchPlaceholder="Search account code or name..."
      />

      <GlobalModal
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        size="md"
        title={<span className="text-base font-bold flex items-center gap-2"><Plus className="h-4 w-4 text-brand-primary" />
              <span>Add Chart of Accounts Entry</span></span>}
      >

          <form onSubmit={handleAddAccount} className="space-y-3.5 text-xs text-left">
            {formError && (
              <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                {formError}
              </div>
            )}
            <div className="space-y-1">
              <label className="font-bold text-foreground">Account Code *</label>
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. 1104" className="h-9 text-xs" required />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-foreground">Account Name *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kas Kecil Cabang Bandung" className="h-9 text-xs" required />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-foreground">Account Type *</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as (typeof ACCOUNT_TYPES)[number])}
                className="w-full h-9 px-2 rounded-lg border border-border bg-white text-xs"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            {(type === "revenue" || type === "expense") && (
              <div className="space-y-1">
                <label className="font-bold text-foreground">Report Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-9 px-2 rounded-lg border border-border bg-white text-xs"
                >
                  <option value="">Default (by account code)</option>
                  {Object.entries(CATEGORY_LABELS)
                    .filter(([k]) => type === "expense" || k === "non_operating")
                    .map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-foreground">Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full h-9 px-2 rounded-lg border border-border bg-white text-xs"
                >
                  {[...currencyOptions].map(([code, label]) => (
                    <option key={code} value={code}>
                      {code} - {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col justify-end gap-1.5 pb-1">
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={isCashBank} onChange={(e) => setIsCashBank(e.target.checked)} />
                  Akun Kas / Bank
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={isHeader} onChange={(e) => setIsHeader(e.target.checked)} />
                  Akun Header (Induk)
                </label>
              </div>
            </div>

            <GlobalModalFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gradient" size="sm">
                Save Account
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
