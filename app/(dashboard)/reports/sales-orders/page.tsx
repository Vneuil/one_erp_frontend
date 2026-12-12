"use client";

import * as React from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { Input } from "@/components/ui/input";
import { ReportState, Stat, selectCls, td, tdr, th, thr, today, useReport } from "@/components/reports/report-ui";
import { salesApi } from "@/lib/api/sales";
import { fetchAllPages } from "@/lib/api/pagination";
import { downloadCsv } from "@/lib/utils/csv";

const money = (n: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(n || 0);

export default function SalesOrderListReportPage() {
  const [month, setMonth] = React.useState(today().slice(0, 7));
  const [status, setStatus] = React.useState("");
  const all = useReport("so-list", () => fetchAllPages((p) => salesApi.listOrders(p)));

  const rows = React.useMemo(
    () =>
      (all.data ?? [])
        .filter((o) => !month || (o.orderDate || "").slice(0, 7) === month)
        .filter((o) => !status || o.status === status)
        .sort((a, b) => (a.orderDate || "").localeCompare(b.orderDate || "")),
    [all.data, month, status]
  );
  const statuses = React.useMemo(() => [...new Set((all.data ?? []).map((o) => o.status))].sort(), [all.data]);
  const total = rows.reduce((a, o) => a + (o.baseAmount ?? o.totalAmount ?? 0), 0);

  const exportCsv = () =>
    downloadCsv(`daftar-so-${month || "semua"}`, ["No. SO", "Tanggal", "Customer", "No. PO Customer", "Termin", "Mata Uang", "Total", "Status", "Pembayaran"],
      rows.map((o) => [o.orderNumber, o.orderDate, o.customerName, o.customerPoNumber ?? "", o.paymentTerm ?? "", o.currency ?? "IDR", o.totalAmount, o.status, o.paymentStatus]));

  return (
    <div className="space-y-6">
      <PageHeader title="Daftar Sales Order" description="Daftar pesanan penjualan per bulan dengan filter status. Bisa diekspor CSV atau dicetak / disimpan PDF.">
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={exportCsv}><Download className="h-3.5 w-3.5" /> Export CSV</Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Cetak / PDF</Button>
      </PageHeader>
      <Card className="border-border shadow-2xs print:hidden">
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <label className="space-y-1 text-xs font-semibold">Bulan<Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label>
          <label className="space-y-1 text-xs font-semibold">Status
            <select className={selectCls} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Semua status</option>
              {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </CardContent>
      </Card>
      <ReportState loading={all.loading} error={all.error} empty={!all.loading && rows.length === 0 && "Tidak ada Sales Order pada periode ini."} />
      {rows.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-4"><Stat label="Jumlah SO">{rows.length}</Stat><Stat label="Total nilai (IDR dasar)">{money(total)}</Stat></div>
          <Card><CardContent className="p-0 erp-table-scroll">
            <table className="erp-table erp-table-cards"><thead><tr><th className={th}>No. SO</th><th className={th}>Tanggal</th><th className={th}>Customer</th><th className={th}>PO Customer</th><th className={th}>Termin</th><th className={thr}>Total</th><th className={th}>Status</th></tr></thead>
              <tbody>{rows.map((o) => (
                <tr key={o.id} className="border-t border-border"><td data-label="No. SO" className={`${td} font-mono`}>{o.orderNumber}</td><td data-label="Tanggal" className={td}>{o.orderDate}</td><td data-label="Customer" className={td}>{o.customerName}</td><td data-label="PO Customer" className={td}>{o.customerPoNumber || "-"}</td><td data-label="Termin" className={td}>{o.paymentTerm || "-"}</td><td data-label="Total" className={tdr}>{o.currency || "IDR"} {money(o.totalAmount)}</td><td data-label="Status" className={td}>{o.status}</td></tr>
              ))}</tbody></table>
          </CardContent></Card>
        </>
      )}
    </div>
  );
}
