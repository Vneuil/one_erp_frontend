"use client";

import * as React from "react";
import { Download, Wallet, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { CashBankAccountSelect } from "@/components/finance/cash-bank-account-select";
import { PeriodLockBanner } from "@/components/finance/period-lock-banner";
import { financeApi, ReceivableItem, AgingReport } from "@/lib/api/finance";
import { downloadCsv } from "@/lib/utils/csv";
import { exportReceivablesToExcel } from "@/lib/utils/export-finance-excel";
import { describeSource } from "@/lib/utils/finance-source";

export default function ReceivablesPage() {
  const [receivables, setReceivables] = React.useState<ReceivableItem[]>([]);
  const [agingReport, setAgingReport] = React.useState<AgingReport | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [payTarget, setPayTarget] = React.useState<ReceivableItem | null>(null);
  const [cashBankAccountId, setCashBankAccountId] = React.useState("");
  const [payDate, setPayDate] = React.useState(() => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date()));
  const [payAmount, setPayAmount] = React.useState(0);
  const [payMethod, setPayMethod] = React.useState("Transfer");
  const [payRefNo, setPayRefNo] = React.useState("");
  const [payError, setPayError] = React.useState<string | null>(null);
  const [isPaying, setIsPaying] = React.useState(false);

  const loadData = React.useCallback(() => {
    setIsLoading(true);
    Promise.all([financeApi.listReceivables(), financeApi.arAging()])
      .then(([listRes, agingRes]) => {
        setReceivables(listRes.data || []);
        setAgingReport(agingRes.data || null);
      })
      .catch((err) => {
        console.error("Failed to load receivables", err);
        setLoadError("Gagal memuat data piutang dari server.");
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const openPayModal = (r: ReceivableItem) => {
    setPayTarget(r);
    setCashBankAccountId("");
    setPayDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date()));
    setPayAmount(r.outstanding);
    setPayMethod("Transfer");
    setPayRefNo("");
    setPayError(null);
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || payAmount <= 0) return;
    if (!cashBankAccountId) {
      setPayError("Rekening Kas / Bank wajib dipilih.");
      return;
    }
    setIsPaying(true);
    setPayError(null);
    try {
      await financeApi.recordReceivablePayment(payTarget.id, {
        amount: payAmount,
        cashBankAccountId,
        date: payDate,
        paymentMethod: payMethod,
        referenceNo: payRefNo,
      });
      setPayTarget(null);
      loadData();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Gagal mencatat pelunasan piutang.");
    } finally {
      setIsPaying(false);
    }
  };

  const handleExportAging = () => {
    downloadCsv(
      "ar-aging-report.csv",
      ["Customer", "Invoice No", "Source", "Due Date", "Aging Bucket", "Outstanding", "Status"],
      receivables.map((r) => [r.customerName, r.invoiceNo, describeSource(r.sourceDoc).label, r.dueDate, r.aging, r.outstanding, r.status])
    );
  };

  const columns: Column<ReceivableItem>[] = [
    {
      key: "customerName",
      header: "Customer Debtor",
      sortable: true,
      render: (r) => <span className="text-xs font-semibold text-foreground">{r.customerName}</span>,
    },
    {
      key: "invoiceNo",
      header: "Invoice Reference",
      render: (r) => <span className="font-mono text-xs font-bold text-brand-primary">{r.invoiceNo}</span>,
    },
    {
      key: "sourceDoc",
      header: "Source",
      render: (r) => {
        const src = describeSource(r.sourceDoc);
        return (
          <span className={`text-xs ${src.auto ? "font-medium text-foreground" : "text-muted-foreground"}`}>
            {src.label}
          </span>
        );
      },
    },
    {
      key: "dueDate",
      header: "Payment Due Date",
      render: (r) => <span className="text-xs text-muted-foreground">{r.dueDate}</span>,
    },
    {
      key: "aging",
      header: "Aging Bracket",
      render: (r) => (
        <span className={`text-xs font-medium ${r.aging.includes("Past Due") ? "text-rose-600 font-bold" : "text-foreground"}`}>
          {r.aging}
        </span>
      ),
    },
    {
      key: "outstanding",
      header: "Outstanding Balance",
      align: "right",
      sortable: true,
      render: (r) => <MoneyDisplay amount={r.outstanding} highlight className="text-xs font-bold" />,
    },
    {
      key: "status",
      header: "Collection Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "id",
      header: "Aksi",
      align: "right",
      render: (r) =>
        r.outstanding > 0 ? (
          <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => openPayModal(r)}>
            <Wallet className="h-3 w-3" /> Terima
          </Button>
        ) : (
          <span className="text-[11px] font-semibold text-emerald-600">Lunas</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts Receivable (AR) Aging"
        description="Monitor outstanding customer balances, payment aging buckets, and collection actions."
      >
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          disabled={receivables.length === 0 && !agingReport}
          onClick={() => exportReceivablesToExcel(receivables, agingReport)}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel (.xlsx)
        </Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleExportAging}>
          <Download className="h-3.5 w-3.5" /> Aging Report
        </Button>
      </PageHeader>

      {agingReport && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {agingReport.buckets.map((b) => (
            <Card key={b.bucket} className="border-border shadow-2xs">
              <CardContent className="p-4 space-y-1">
                <span className="text-xs text-muted-foreground font-semibold">{b.bucket}</span>
                <div className={`text-lg font-black ${b.bucket.includes("+") || b.bucket.includes("Over") ? "text-rose-600" : "text-brand-dark"}`}>
                  <MoneyDisplay amount={b.amount} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {loadError && (
        <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      {isLoading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : (
        <DataTable
          columns={columns}
          data={receivables}
          searchKey="customerName"
          searchPlaceholder="Search by customer name..."
        />
      )}

      <Dialog open={!!payTarget} onOpenChange={(o) => !o && setPayTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Pelunasan Piutang (AR)</DialogTitle>
          </DialogHeader>
          {payTarget && (
            <form onSubmit={submitPayment} className="space-y-3 text-xs">
              <PeriodLockBanner date={payDate} />
              <div className="text-muted-foreground">
                <span className="font-mono font-bold text-brand-primary">{payTarget.invoiceNo}</span> · {payTarget.customerName}
              </div>
              <div className="flex justify-between rounded bg-slate-50 p-2">
                <span>Sisa Piutang</span>
                <MoneyDisplay amount={payTarget.outstanding} className="font-bold text-rose-600" />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Rekening Kas / Bank Tujuan *</label>
                <CashBankAccountSelect value={cashBankAccountId} onChange={(id) => setCashBankAccountId(id)} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-semibold">Tanggal Terima *</label>
                  <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold">Nominal (IDR) *</label>
                  <Input type="number" min={1} max={payTarget.outstanding} value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-semibold">Metode</label>
                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="h-9 w-full rounded-md border border-input bg-white px-2 text-xs">
                    <option value="Transfer">Transfer</option>
                    <option value="Tunai">Tunai</option>
                    <option value="Giro">Cek / Giro</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold">No. Referensi</label>
                  <Input value={payRefNo} onChange={(e) => setPayRefNo(e.target.value)} placeholder="Opsional" />
                </div>
              </div>
              {payError && <p className="font-semibold text-rose-600">{payError}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" size="sm" onClick={() => setPayTarget(null)}>Batal</Button>
                <Button type="submit" variant="gradient" size="sm" disabled={isPaying}>
                  {isPaying ? "Memproses..." : "Simpan Pelunasan"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
