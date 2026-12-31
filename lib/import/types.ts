import type { ImportColumn, ImportRow } from "./excel-template";

export interface ImportContext {
  columns: ImportColumn[];
  /** Kunci unik data yang sudah ada; baris dengan kunci sama dilewati. */
  existing?: string[];
  keyOf?: (row: ImportRow) => string | string[];
  /** Aturan antar kolom; `earlier` = baris valid sebelumnya di file yang sama. */
  check?: (row: ImportRow, earlier: ImportRow[]) => string | undefined;
  /** Simpan satu baris. Nilai balik (bila ada) dikumpulkan untuk diunduh, mis. password sementara. */
  create?: (row: ImportRow) => Promise<Record<string, string> | void>;
  /** Alternatif `create` untuk server yang punya endpoint import sekaligus. */
  bulk?: (rows: ImportRow[]) => Promise<{ summary: string; errors: string[] }>;
}

export interface ImportSpec {
  id: string;
  label: string;
  fileName: string;
  /** Peringatan yang ditampilkan sebelum import dijalankan. */
  hint?: string;
  /** Dipanggil setiap kali, supaya daftar pilihan dan data pembanding selalu terbaru. */
  load: () => Promise<ImportContext>;
}
