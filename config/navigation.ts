import {
  LayoutDashboard,
  Database,
  ShoppingCart,
  Receipt,
  Boxes,
  Factory,
  Wallet,
  Settings,
  UserCheck,
  Building2,
  Sparkles,
  ShieldCheck,
  ClipboardCheck,
  LucideIcon,
} from "lucide-react";

export interface NavSubItem {
  title: string;
  href: string;
  badge?: string;
  /** Only visible to superadmin, admin and accountants (PI/CI). */
  superAdminOnly?: boolean;
}

export interface NavItem {
  title: string;
  icon: LucideIcon;
  href?: string;
  badge?: string;
  items?: NavSubItem[];
}

export interface NavGroup {
  group: string;
  items: NavItem[];
}

export const navigationConfig: NavGroup[] = [
  // ─────────────────────────────────────────────────────────────────────────────
  // OVERVIEW
  // ─────────────────────────────────────────────────────────────────────────────
  {
    group: "Overview",
    items: [
      {
        title: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
      },
      {
        title: "Pusat Persetujuan",
        href: "/approvals",
        icon: ClipboardCheck,
      },
      {
        title: "AI Assistant",
        href: "/ai/assistant",
        icon: Sparkles,
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // SUPPLY CHAIN
  // ─────────────────────────────────────────────────────────────────────────────
  {
    group: "Supply Chain",
    items: [
      {
        title: "Master Data",
        icon: Database,
        items: [
          { title: "Master Produk", href: "/master-data/products" },
          { title: "Kategori & Satuan", href: "/master-data/categories-units" },
          { title: "Master Sertifikasi", href: "/master-data/certifications" },
          { title: "Master Mata Uang", href: "/master-data/currencies" },
          { title: "Master Pelanggan", href: "/master-data/customers" },
          { title: "Master Vendor", href: "/master-data/suppliers" },
          { title: "Kode Vendor", href: "/master-data/supplier-codes" },
          { title: "Master Gudang", href: "/master-data/warehouses" },
          { title: "Term of Payment (TOP)", href: "/master-data/pricing-terms" },
          { title: "Hierarki Approval", href: "/settings/approval-workflows" },
        ],
      },
      {
        title: "Pembelian",
        icon: Receipt,
        items: [
          { title: "Permintaan Pembelian", href: "/procurement/purchase-requests" },
          { title: "Pesanan Pembelian", href: "/procurement/purchase-orders" },
          { title: "Penerimaan Barang", href: "/procurement/receipts" },
          { title: "Tanda Terima Nota", href: "/procurement/invoice-receipts" },
          { title: "Retur Pembelian", href: "/procurement/purchase-returns" },
          { title: "Pelunasan Hutang", href: "/procurement/down-payments" },
          { title: "Laporan Pembelian", href: "/reports/purchases" },
        ],
      },
      {
        title: "Penjualan",
        icon: ShoppingCart,
        items: [
          { title: "PO Masuk", href: "/sales/customer-pos" },
          { title: "Penawaran Harga (Quotation)", href: "/sales/quotations" },
          { title: "Proforma / Commercial Invoice (PI/CI)", href: "/sales/trade-invoices", superAdminOnly: true },
          { title: "Pesanan Penjualan", href: "/sales/sales-orders" },
          { title: "Jadwal Termin Penagihan", href: "/sales/billing-terms" },
          { title: "Nota / Invoice", href: "/sales/invoices" },
          { title: "Retur Penjualan", href: "/sales/returns" },
          { title: "Pelunasan Piutang", href: "/sales/down-payments" },
          { title: "Laporan Penjualan", href: "/reports/sales" },
        ],
      },
      {
        title: "Stock & Inventory",
        icon: Boxes,
        items: [
          { title: "Stok Gudang Bahan Baku (SBB)", href: "/inventory/raw-material-stock" },
          { title: "Kartu Stock / Mutasi", href: "/inventory/stock-movements" },
          { title: "Laporan Persediaan", href: "/inventory/stock" },
          { title: "Transaksi Stock", href: "/inventory/stock-documents" },
          { title: "Stock Opname", href: "/inventory/stock-opname" },
          { title: "Analisa Umur Stock", href: "/inventory/reports" },
          { title: "Laporan Serah Terima (LST)", href: "/inventory/lst" },
          { title: "Penerimaan Barang Jadi", href: "/inventory/transfers" },
        ],
      },
      {
        title: "Produksi",
        icon: Factory,
        items: [
          { title: "Inventory & Production End to End", href: "/manufacturing/inventory-production-flow" },
          { title: "Bill of Material", href: "/manufacturing/bom" },
          { title: "Order Produksi", href: "/manufacturing/production-orders" },
          { title: "Layar Produksi", href: "/manufacturing/production" },
          { title: "Ketertelusuran Batch", href: "/manufacturing/traceability" },
          { title: "Permintaan Bahan (BPB/BPK/LPC)", href: "/manufacturing/requisitions" },
          { title: "Laporan Oven (LHO)", href: "/manufacturing/oven" },
          { title: "Laporan Hasil Produksi (LHP)", href: "/manufacturing/lhp" },
          { title: "Laporan Brontol (Reject)", href: "/qc/brontol" },
          { title: "Laporan Produksi", href: "/manufacturing/reports" },
        ],
      },
      {
        title: "Kontrol Mutu (QC)",
        icon: ShieldCheck,
        items: [
          { title: "Inspeksi Mutu", href: "/qc/inspections" },
          { title: "Laporan Brontol & Retur", href: "/qc/brontol" },
          { title: "Parameter Mutu", href: "/qc/parameters" },
          { title: "Pemeriksaan Barang Datang (PBD)", href: "/qc/incoming" },
          { title: "Pemeriksaan Bahan Kemas (PBK)", href: "/qc/packaging" },
          { title: "Checklist Armada Supplier (CAS)", href: "/qc/armada" },
          { title: "Penelusuran Lot", href: "/qc/lot-trace" },
          { title: "Personal Hygiene (CPH)", href: "/qc/hygiene" },
          { title: "Sarana Pra-Operasi (SSO)", href: "/qc/preop" },
          { title: "Monitoring Ayak (MNA/CMT/MNM)", href: "/qc/sieving" },
          { title: "Monitoring Oven (MNO)", href: "/qc/oven" },
          { title: "Ruang Packing (MNJ/MNG)", href: "/qc/packing" },
          { title: "Flow Gula Cair (MSS/PVK/MNC/PJC/VHC)", href: "/qc/liquid-sugar" },
          { title: "QC VCO (MMV)", href: "/qc/vco" },
          { title: "Metal Detector CCP (CPP/VMD)", href: "/qc/metal-detector" },
          { title: "Pemeriksaan Produk Jadi (PJD)", href: "/qc/finished-goods" },
          { title: "Pemeriksaan Label Kemasan (PLK)", href: "/qc/label-inspection" },
          { title: "Checklist Container (CCO)", href: "/qc/container" },
          { title: "Laporan Mutu (QC)", href: "/qc/reports" },
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // KEUANGAN & AKUNTANSI
  // ─────────────────────────────────────────────────────────────────────────────
  {
    group: "Keuangan & Akuntansi",
    items: [
      {
        title: "Akuntansi",
        icon: Wallet,
        items: [
          { title: "Daftar Akun", href: "/finance/accounts" },
          { title: "Memorial / Adjustment", href: "/finance/journal-entries" },
          { title: "Kas & Bank", href: "/finance/cash-vouchers" },
          { title: "Kas Bon Sementara (KBS)", href: "/finance/petty-cash" },
          { title: "Buku Besar", href: "/finance/general-ledger" },
          { title: "Laporan Kas / Bank Harian", href: "/finance/cash-book" },
          { title: "Neraca", href: "/finance/reports" },
          { title: "Laba / Rugi", href: "/finance/expense-reports" },
          { title: "Kartu & Saldo Piutang", href: "/finance/receivable-card" },
          { title: "Pelunasan Piutang (AR)", href: "/finance/receivables" },
          { title: "Kartu & Saldo Hutang", href: "/finance/payable-card" },
          { title: "Pelunasan Hutang (AP)", href: "/finance/payables" },
          { title: "Faktur Pajak", href: "/finance/tax-invoices" },
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // AKTIVA / FIXED ASSET
  // ─────────────────────────────────────────────────────────────────────────────
  {
    group: "Aktiva",
    items: [
      {
        title: "Fixed Asset",
        icon: Building2,
        items: [
          { title: "Daftar Aktiva", href: "/assets" },
          { title: "Pembelian & Penjualan Aktiva", href: "/assets/purchase" },
          { title: "Laporan Penyusutan", href: "/assets/depreciation" },
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // SDM & PERSONALIA
  // ─────────────────────────────────────────────────────────────────────────────
  {
    group: "SDM & Personalia",
    items: [
      {
        title: "Absensi & Personalia",
        icon: UserCheck,
        items: [
          { title: "Karyawan", href: "/hrm/employees" },
          { title: "Absensi (Fingerprint)", href: "/hrm/fingerprint" },
          { title: "Mutasi Karyawan", href: "/hrm/letters" },
          { title: "Surat Perintah Lembur", href: "/hrm/schedule" },
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // ADMINISTRASI & SISTEM
  // ─────────────────────────────────────────────────────────────────────────────
  {
    group: "Administrasi",
    items: [
      {
        title: "Pengaturan",
        icon: Settings,
        items: [
          { title: "Profil Perusahaan", href: "/settings/company" },
          { title: "Pengguna", href: "/settings/users" },
          { title: "Role & Hak Akses", href: "/settings/roles" },
          { title: "Permissions", href: "/settings/permissions" },
          { title: "Log Aktivitas", href: "/settings/activity-log" },
          { title: "System Logs", href: "/settings/system-logs" },
          { title: "Setting AI", href: "/settings/ai" },
        ],
      },
    ],
  },
];
