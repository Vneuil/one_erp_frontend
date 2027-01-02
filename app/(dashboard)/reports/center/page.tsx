"use client";

import Link from "next/link";
import * as React from "react";
import { FileText, LayoutGrid, List, Rows3, Grid3x3, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { MENU_ICONS } from "@/config/menu-icons";
import { PageHeader } from "@/components/shared/page-header";
import { useNavigationAccess } from "@/providers/navigation-access";

const GROUPS: { title: string; items: { title: string; desc: string; href: string }[] }[] = [
  { title: "Penjualan", items: [
    { title: "Laporan Pesanan Penjualan (SO)", desc: "Daftar SO per bulan + filter status, CSV & PDF.", href: "/reports/sales-orders" },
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
    { title: "Laporan Oven (LHO)", desc: "Hasil proses oven per tanggal.", href: "/manufacturing/oven" },
    { title: "Laporan Hasil Produksi (LHP)", desc: "Hasil produksi per batch.", href: "/manufacturing/lhp" },
    { title: "Laporan Brontol (Reject)", desc: "Brontol dan retur per periode.", href: "/qc/brontol" },
    { title: "Laporan Mutu (QC)", desc: "Rekap pemeriksaan mutu. Setiap form QC punya tombol PDF per baris.", href: "/qc/reports" },
  ] },
  { title: "Perawatan & Perbaikan", items: [
    { title: "Perawatan Alat, Mesin & Gedung (PAM)", desc: "Ceklis perawatan per ruangan dan periode, bisa dicetak / disimpan PDF.", href: "/maintenance/checklists" },
    { title: "Permintaan Perbaikan Mesin (PMP)", desc: "Riwayat permintaan perbaikan per bulan dan status.", href: "/maintenance/requests" },
  ] },
  { title: "Keuangan", items: [
    { title: "Neraca & Laporan", desc: "Laporan keuangan.", href: "/finance/reports" },
    { title: "Laba / Rugi", desc: "Laba rugi periode.", href: "/finance/expense-reports" },
  ] },
  { title: "Audit & Perubahan Data", items: [
    { title: "System Logs & Aktivitas CRUD", desc: "Seluruh aktivitas Create, Read, Update, Delete, Auth & Error server (Admin/Owner).", href: "/settings/system-logs" },
    { title: "Analitik Perubahan Data", desc: "Rekap tambah, baca, ubah, hapus beserta tren harian, CSV, Excel & PDF.", href: "/settings/system-logs?tab=analytics" },
  ] },
];

type ViewMode = "tiles" | "list" | "icons" | "compact";

const VIEW_MODES: { id: ViewMode; label: string; icon: LucideIcon }[] = [
  { id: "tiles", label: "Kartu", icon: LayoutGrid },
  { id: "list", label: "Daftar", icon: List },
  { id: "icons", label: "Ikon Besar", icon: Grid3x3 },
  { id: "compact", label: "Ringkas", icon: Rows3 },
];

const STORAGE_KEY = "report-center-view";

function readStoredMode(): ViewMode {
  try {
    const v = typeof window === "undefined" ? null : window.localStorage.getItem(STORAGE_KEY);
    if (v === "tiles" || v === "list" || v === "icons" || v === "compact") return v;
  } catch {
    /* abaikan */
  }
  return "tiles";
}

type Item = { title: string; desc: string; href: string };

function ReportItem({ it, mode }: { it: Item; mode: ViewMode }) {
  const Icon = MENU_ICONS[it.href] ?? FileText;
  if (mode === "list") {
    return (
      <Link href={it.href} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/60 transition-colors">
        <Icon className="h-4 w-4 text-brand-primary shrink-0" />
        <span className="text-sm font-semibold w-64 shrink-0 truncate">{it.title}</span>
        <span className="text-xs text-muted-foreground truncate">{it.desc}</span>
      </Link>
    );
  }
  if (mode === "icons") {
    return (
      <Link href={it.href} title={it.desc} className="group">
        <div className="flex flex-col items-center text-center gap-2 rounded-xl border border-border p-4 h-full hover:border-brand-primary hover:bg-muted/40 transition-colors">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-primary/10 text-brand-primary">
            <Icon className="h-7 w-7" />
          </span>
          <span className="text-xs font-semibold leading-tight">{it.title}</span>
        </div>
      </Link>
    );
  }
  if (mode === "compact") {
    return (
      <Link
        href={it.href}
        title={it.desc}
        className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:border-brand-primary hover:bg-muted/40 transition-colors"
      >
        <Icon className="h-3.5 w-3.5 text-brand-primary" />
        {it.title}
      </Link>
    );
  }
  return (
    <Link href={it.href}>
      <Card className="border-border shadow-2xs hover:border-brand-primary transition-colors h-full">
        <CardContent className="p-4 flex gap-3">
          <Icon className="h-5 w-5 text-brand-primary shrink-0" />
          <div>
            <div className="text-sm font-semibold">{it.title}</div>
            <div className="text-xs text-muted-foreground">{it.desc}</div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export default function ReportCenterPage() {
  const { isAdminOrOwner } = useNavigationAccess();
  const [mode, setMode] = React.useState<ViewMode>(readStoredMode);
  const visibleGroups = React.useMemo(
    () => (isAdminOrOwner ? GROUPS : GROUPS.filter((g) => g.title !== "Audit & Perubahan Data")),
    [isAdminOrOwner]
  );
  const changeMode = (m: ViewMode) => {
    setMode(m);
    try {
      window.localStorage.setItem(STORAGE_KEY, m);
    } catch {
      /* abaikan */
    }
  };

  const containerClass: Record<ViewMode, string> = {
    tiles: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3",
    list: "rounded-lg border border-border divide-y divide-border overflow-hidden",
    icons: "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3",
    compact: "flex flex-wrap gap-2",
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Pusat Laporan" description="Semua laporan di satu tempat. Pilih laporan untuk dilihat, diekspor, atau dicetak / disimpan PDF." />
      <div data-bg-surface className="ml-auto flex w-fit items-center justify-end gap-1" role="group" aria-label="Tampilan laporan">
        <span className="mr-2 text-[11px] text-muted-foreground">Tampilan</span>
        {VIEW_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => changeMode(m.id)}
            aria-pressed={mode === m.id}
            title={m.label}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
              mode === m.id ? "border-brand-primary bg-brand-primary/10 text-brand-primary" : "border-border text-muted-foreground hover:bg-muted/60"
            )}
          >
            <m.icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{m.label}</span>
          </button>
        ))}
      </div>
      {visibleGroups.map((g) => (
        <section key={g.title} data-bg-surface className="space-y-2">
          <h2 className="text-sm font-bold text-foreground">{g.title}</h2>
          <div className={containerClass[mode]}>
            {g.items.map((it) => (
              <ReportItem key={it.href} it={it} mode={mode} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
