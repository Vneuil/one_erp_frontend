"use client";

import * as React from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { ReportState, Stat, Tabs, td, tdr, th, thr, useReport } from "@/components/reports/report-ui";
import { productsApi, ProductItem } from "@/lib/api/products";
import { fetchAllPages } from "@/lib/api/pagination";
import { downloadCsv } from "@/lib/utils/csv";

type Kind = "all" | "bb" | "bj" | "kemas";
const TABS = [["all", "Semua"], ["bb", "Bahan Baku (BB)"], ["bj", "Barang Jadi (BJ)"], ["kemas", "Kemasan"]] as const;

/** Klasifikasi dari nama kategori produk (Master Kategori). */
function stockKind(p: Pick<ProductItem, "category" | "packagingType">): Exclude<Kind, "all"> | "other" {
  const c = (p.category || "").toLowerCase();
  if (/kemas|packag|pack|karung|kardus|botol|pouch|label/.test(c)) return "kemas";
  if (/jadi|finished|\bfg\b|\bbj\b/.test(c)) return "bj";
  if (/baku|raw|bahan|\bbb\b/.test(c)) return "bb";
  return "other";
}

const num = (n: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 }).format(n || 0);

export default function StockByTypeReportPage() {
  const [kind, setKind] = React.useState<Kind>("all");
  const all = useReport("stock-by-type", () => fetchAllPages((p) => productsApi.list(p)));
  const rows = React.useMemo(
    () => (all.data ?? []).filter((p) => kind === "all" || stockKind(p) === kind).sort((a, b) => a.sku.localeCompare(b.sku)),
    [all.data, kind]
  );
  const label = TABS.find((t) => t[0] === kind)?.[1] ?? "";
  const exportCsv = () =>
    downloadCsv(`daftar-stok-${kind}`, ["SKU", "Nama", "Kategori", "Satuan", "Stok", "Stok Minimum"], rows.map((p) => [p.sku, p.name, p.category, p.unit, p.stock, p.safetyStock ?? 0]));

  return (
    <div className="space-y-6">
      <PageHeader title="Daftar Stok per Jenis" description="Stok Bahan Baku (BB), Barang Jadi (BJ), dan Kemasan, dikelompokkan dari kategori produk di Master Data.">
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={exportCsv}><Download className="h-3.5 w-3.5" /> Export CSV</Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Cetak / PDF</Button>
      </PageHeader>
      <Tabs value={kind} onChange={setKind} tabs={TABS} />
      <ReportState loading={all.loading} error={all.error} empty={!all.loading && rows.length === 0 && `Tidak ada produk untuk ${label}. Pastikan kategori produk memuat kata "bahan baku", "barang jadi", atau "kemasan".`} />
      {rows.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-4"><Stat label="Jumlah item">{rows.length}</Stat><Stat label="Item di bawah stok minimum">{rows.filter((p) => p.isBelowSafetyStock).length}</Stat></div>
          <Card><CardContent className="p-0 erp-table-scroll">
            <table className="erp-table erp-table-cards"><thead><tr><th className={th}>SKU</th><th className={th}>Nama</th><th className={th}>Kategori</th><th className={th}>Satuan</th><th className={thr}>Stok</th><th className={thr}>Minimum</th></tr></thead>
              <tbody>{rows.map((p) => (
                <tr key={p.id} className="border-t border-border"><td data-label="SKU" className={`${td} font-mono`}>{p.sku}</td><td data-label="Nama" className={td}>{p.name}</td><td data-label="Kategori" className={td}>{p.category || "-"}</td><td data-label="Satuan" className={td}>{p.unit}</td><td data-label="Stok" className={`${tdr} ${p.isBelowSafetyStock ? "text-rose-700 font-bold" : ""}`}>{num(p.stock)}</td><td data-label="Minimum" className={tdr}>{num(p.safetyStock ?? 0)}</td></tr>
              ))}</tbody></table>
          </CardContent></Card>
        </>
      )}
    </div>
  );
}
