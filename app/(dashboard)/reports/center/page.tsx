"use client";

import Link from "next/link";
import { FileText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";

const GROUPS: { title: string; items: { title: string; desc: string; href: string }[] }[] = [
  { title: "Penjualan", items: [
    { title: "Daftar Sales Order", desc: "Daftar SO per bulan + filter status, CSV & PDF.", href: "/reports/sales-orders" },
    { title: "Laporan Penjualan", desc: "Omzet per bulan/hari, per produk, per customer, margin.", href: "/reports/sales" },
    { title: "Nota / Invoice (cetak PDF)", desc: "Tombol PDF di setiap baris invoice.", href: "/sales/invoices" },
  ] },
  { title: "Stok & Persediaan", items: [
    { title: "Daftar Stok BB / BJ / Kemasan", desc: "Stok per jenis dari kategori produk.", href: "/reports/stock" },
    { title: "Stok Gudang Bahan Baku (SBB)", desc: "Stok bahan baku per batch.", href: "/inventory/raw-material-stock" },
    { title: "Laporan Persediaan", desc: "Nilai dan jumlah persediaan.", href: "/inventory/stock" },
    { title: "Analisa Umur Stock", desc: "Aging persediaan.", href: "/inventory/reports" },
  ] },
  { title: "Sertifikasi", items: [
    { title: "Sertifikat Manna yang Valid", desc: "Sertifikat milik Manna yang masih berlaku, dari Master Sertifikasi.", href: "/reports/certifications" },
    { title: "Sertifikat per Vendor yang Valid", desc: "Sertifikat yang masih valid untuk tiap vendor.", href: "/reports/supplier-certificates" },
  ] },
  { title: "Pembelian", items: [{ title: "Laporan Pembelian", desc: "PO, penerimaan, dan hutang pembelian.", href: "/reports/purchases" }] },
  { title: "Produksi & Mutu", items: [
    { title: "Laporan Produksi", desc: "Hasil dan efisiensi produksi.", href: "/manufacturing/reports" },
    { title: "Laporan Mutu (QC)", desc: "Rekap pemeriksaan mutu. Setiap form QC punya tombol PDF per baris.", href: "/qc/reports" },
  ] },
  { title: "Keuangan", items: [
    { title: "Neraca & Laporan", desc: "Laporan keuangan.", href: "/finance/reports" },
    { title: "Laba / Rugi", desc: "Laba rugi periode.", href: "/finance/expense-reports" },
  ] },
];

export default function ReportCenterPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Pusat Laporan" description="Semua laporan di satu tempat. Pilih laporan untuk dilihat, diekspor, atau dicetak / disimpan PDF." />
      {GROUPS.map((g) => (
        <section key={g.title} className="space-y-2">
          <h2 className="text-sm font-bold text-foreground">{g.title}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {g.items.map((it) => (
              <Link key={it.href} href={it.href}>
                <Card className="border-border shadow-2xs hover:border-brand-primary transition-colors h-full"><CardContent className="p-4 flex gap-3">
                  <FileText className="h-5 w-5 text-brand-primary shrink-0" />
                  <div><div className="text-sm font-semibold">{it.title}</div><div className="text-xs text-muted-foreground">{it.desc}</div></div>
                </CardContent></Card>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
