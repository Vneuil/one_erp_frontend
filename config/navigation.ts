import {
  LayoutDashboard,
  ListTodo,
  Database,
  ShoppingCart,
  Receipt,
  Boxes,
  Factory,
  Wallet,
  Landmark,
  BookOpen,
  BookUser,
  Settings,
  UserCheck,
  Building2,
  Sparkles,
  ShieldCheck,
  DollarSign,
  UserCircle,
  ClipboardCheck,
  Wrench,
  LucideIcon,
} from "lucide-react";

export interface NavSubItem {
  title: string;
  href: string;
  badge?: string;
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
        title: "Todo List",
        href: "/todos",
        icon: ListTodo,
      },
      {
        title: "Pusat Laporan",
        href: "/reports/center",
        icon: BookOpen,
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
          { title: "Lembaga Sertifikasi", href: "/master-data/certification-bodies" },
          { title: "Sertifikat Vendor", href: "/master-data/supplier-certificates" },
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
          { title: "PI / Sales Contract / CI", href: "/sales/trade-invoices" },
          { title: "Packing List (PL)", href: "/sales/packing-lists" },
          { title: "Pesanan Penjualan", href: "/sales/sales-orders" },
          { title: "Jadwal Termin Penagihan", href: "/sales/billing-terms" },
          { title: "Nota / Invoice", href: "/sales/invoices" },
          { title: "Retur Penjualan", href: "/sales/returns" },
          { title: "Pelunasan Piutang", href: "/sales/down-payments" },
          { title: "Daftar Sales Order", href: "/reports/sales-orders" },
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
          { title: "Daftar Stok BB / BJ / Kemasan", href: "/reports/stock" },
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
        title: "Maintenance",
        icon: Wrench,
        items: [
          { title: "Permintaan Perbaikan Mesin (PMP)", href: "/maintenance/requests" },
          { title: "Perawatan Alat & Gedung (PAM)", href: "/maintenance/checklists" },
        ],
      },
      {
        title: "Quality Control (QC)",
        icon: ShieldCheck,
        items: [
          { title: "Inspeksi Mutu", href: "/qc/inspections" },
          { title: "Laporan Brontol & Retur", href: "/qc/brontol" },
          { title: "Pemeriksaan Barang Datang (PBD)", href: "/qc/incoming" },
          { title: "Pemeriksaan Bahan Kemas (PBK)", href: "/qc/packaging" },
          { title: "Checklist Armada Supplier (CAS)", href: "/qc/armada" },
          { title: "Personal Hygiene (CPH)", href: "/qc/hygiene" },
          { title: "Sarana Pra-Operasi (SSO)", href: "/qc/preop" },
          { title: "Pembersihan Alat (CPA)", href: "/qc/equipment-cleaning" },
          { title: "Monitoring Ayak (MNA/CMT/MNM)", href: "/qc/sieving" },
          { title: "Monitoring Oven (MNO)", href: "/qc/oven" },
          { title: "Ruang Packing (MNJ/MNG)", href: "/qc/packing" },
          { title: "Flow Gula Cair (MSS/PVK/MNC/MPN/PJC/VHC)", href: "/qc/liquid-sugar" },
          { title: "QC VCO (MMV)", href: "/qc/vco" },
          { title: "Metal Detector CCP (CPP/VMD)", href: "/qc/metal-detector" },
          { title: "Pemeriksaan Produk Jadi (PJD)", href: "/qc/finished-goods" },
          { title: "Pemeriksaan Label Kemasan (PLK)", href: "/qc/label-inspection" },
          { title: "Checklist Container (CCO)", href: "/qc/container" },
        ],
      },
      {
        title: "Quality Assurance (QA)",
        icon: ShieldCheck,
        items: [
          { title: "Parameter Mutu (QA Spec)", href: "/qc/parameters" },
          { title: "Certificate of Analysis (COA)", href: "/qc/coa" },
          { title: "Penelusuran Lot & QA-044-LST", href: "/qc/lot-trace" },
          { title: "Laporan Analitik & Ringkasan Mutu", href: "/qc/reports" },
          { title: "Sertifikasi Produk", href: "/master-data/certifications" },
          { title: "Sertifikat Supplier", href: "/master-data/supplier-certificates" },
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
        title: "Dashboard Keuangan",
        href: "/finance/dashboard",
        icon: LayoutDashboard,
      },
      {
        title: "Kas & Bank",
        icon: Landmark,
        items: [
          { title: "Master Bank", href: "/finance/banks" },
          { title: "Master Rekening", href: "/finance/cash-bank-accounts" },
          { title: "Kas & Bank (Masuk/Keluar)", href: "/finance/cash-bank" },
          { title: "Transfer Antar Rekening", href: "/finance/cash-bank/transfer" },
          { title: "Rekap Kas & Bank", href: "/finance/cash-bank-summary" },
          { title: "Laporan Kas / Bank Harian", href: "/finance/cash-book" },
          { title: "Kas Bon Sementara (KBS)", href: "/finance/petty-cash" },
        ],
      },
      {
        title: "Akuntansi & Buku Besar",
        icon: BookOpen,
        items: [
          { title: "Daftar Akun (COA)", href: "/finance/accounts" },
          { title: "Saldo Awal 2027 (COA)", href: "/finance/opening-balances" },
          { title: "Jurnal Umum", href: "/finance/journal-entries" },
          { title: "Jurnal Memorial", href: "/finance/journal-entries?type=JM" },
          { title: "Buku Besar", href: "/finance/general-ledger" },
          { title: "Neraca Saldo", href: "/finance/trial-balance" },
          { title: "Nota Debit & Kredit", href: "/finance/notes" },
          { title: "Tutup Buku (Lock Period)", href: "/finance/periods" },
          { title: "Neraca & Laporan", href: "/finance/reports" },
          { title: "Laba / Rugi", href: "/finance/expense-reports" },
        ],
      },
      {
        title: "Piutang, Hutang & Pajak",
        icon: Wallet,
        items: [
          { title: "Pelunasan Piutang (AR)", href: "/finance/receivables" },
          { title: "Kartu & Saldo Piutang", href: "/finance/receivable-card" },
          { title: "Pelunasan Hutang (AP)", href: "/finance/payables" },
          { title: "Kartu & Saldo Hutang", href: "/finance/payable-card" },
          { title: "Master Pihak Lain", href: "/finance/other-parties" },
          { title: "Kartu Pihak", href: "/finance/party-ledger" },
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
          { title: "Penilaian Ulang Aktiva", href: "/assets/reassessments" },
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // SDM & PERSONALIA (HRIS GENERAL, PAYROLL PRIVATE, PORTAL KARYAWAN)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    group: "SDM & Personalia",
    items: [
      {
        title: "Dashboard SDM",
        href: "/hrm/dashboard",
        icon: LayoutDashboard,
      },
      {
        title: "HRIS General",
        icon: UserCheck,
        items: [
          { title: "Data Karyawan", href: "/hrm/employees" },
          { title: "Evaluasi Kompetensi", href: "/hrm/competency-evaluations" },
          { title: "Jadwal Training Tahunan", href: "/hrm/training-schedules" },
          { title: "Evaluasi Training Karyawan", href: "/hrm/training-evaluations" },
          { title: "Laporan Evaluasi Training", href: "/hrm/training-reports" },
          { title: "Permohonan Karyawan Baru", href: "/hrm/requisitions" },
          { title: "Absensi (Fingerprint)", href: "/hrm/fingerprint" },
          { title: "Mutasi & Surat HR", href: "/hrm/letters" },
        ],
      },
      {
        title: "HRIS Private & Payroll",
        icon: DollarSign,
        items: [
          { title: "Rekap & Kalkulator Payroll", href: "/payroll/runs" },
          { title: "Gaji Pokok & Tunjangan", href: "/payroll/compensation" },
          { title: "Bonus Pengiriman Sales", href: "/payroll/shipment-bonuses" },
          { title: "Reward Karyawan Teladan", href: "/payroll/teladan-rewards" },
          { title: "Konfigurasi Rumus & Tarif", href: "/payroll/configs" },
          { title: "Peraturan Perusahaan (PP)", href: "/payroll/company-regulations" },
        ],
      },
      {
        title: "Portal Karyawan",
        icon: UserCircle,
        items: [
          { title: "Profil & Jobdesc Saya", href: "/hr-self/profile" },
          { title: "Training & Evaluasi Saya", href: "/hr-self/trainings" },
          { title: "Slip Gaji Saya", href: "/hrm/my-payslips" },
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
        title: "Buku Tamu",
        href: "/guestbook",
        icon: BookUser,
      },
      {
        title: "Higiene Tamu",
        href: "/guesthygiene",
        icon: ClipboardCheck,
      },
      {
        title: "Pengaturan",
        icon: Settings,
        items: [
          { title: "Profil Perusahaan", href: "/settings/company" },
          { title: "Pengguna", href: "/settings/users" },
          { title: "Role & Hak Akses", href: "/settings/roles" },
          { title: "Permissions", href: "/settings/permissions" },
          { title: "Log Aktivitas", href: "/settings/activity-log" },
          { title: "Laporan Perubahan Data", href: "/reports/data-changes" },
          { title: "System Logs", href: "/settings/system-logs" },
          { title: "Backup & Restore (R2)", href: "/settings/backup" },
          { title: "Setting AI", href: "/settings/ai" },
        ],
      },
    ],
  },
];
