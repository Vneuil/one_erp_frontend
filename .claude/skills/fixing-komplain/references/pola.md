# Katalog pola bug Manna ERP

Format: gejala yang dikeluhkan → penyebab → cara mencari yang mirip → perbaikan standar.
ID sama dengan `scripts/scan_pola.py`; pola tanpa "(skrip)" harus dicari manual.

## P01 Dropdown tidak bisa dicari (skrip)
"perlu search by typing". `<select>` biasa yang isinya dari data. Ganti dengan `SearchSelect` (`components/ui/search-select.tsx`). Daftar tetap (status, enum) boleh tetap `<select>`.

## P02 Tombol Simpan "tidak ada respon" (skrip)
Error disimpan ke state tapi ditampilkan di halaman di belakang popup. Tampilkan error di dalam modal, dekat tombol.

## P03 Semua penyimpanan gagal, error server (skrip, sebagian)
Nama kolom ditulis tangan di SQL tidak sama dengan nama buatan GORM (`NIP` menjadi `n_ip`). Cari `.Where("...")`/`.Order("...")` berisi nama kolom; cocokkan dengan database. Tambah tes nama kolom.

## P04 Default PPN salah (skrip)
Angka tarif ditulis langsung. Pakai `pickDefaultTaxRate` (`lib/api/pricing.ts`). Faktur pajak memang mencetak 12%. Hati-hati: 12% dengan DPP nilai lain 11/12 = efektif 11% dan itu benar; jangan digabung dengan tarif 11%.

## P05 Status approval tanpa nama orang (skrip)
"menunggu siapa / disetujui siapa". Pakai `ApprovalBy` / `withApprovalBy` / `ApprovalTimeline`.

## P06 Dokumen tanpa "Dibuat Oleh" (skrip)
Pakai `createdByColumn()` / `<CreatedBy>`.

## P07 Daftar/rekap tidak bisa dicetak (skrip)
"apakah ada laporan ...". Pakai `TableReportDialog` (Excel + Cetak/PDF).

## P08 Tanggal dokumen kosong, harusnya hari ini (skrip)

## P09 Aksi gagal diam-diam (skrip)
`catch` kosong pada simpan/ubah/hapus. Tampilkan pesannya.

## P10 Data lama terbawa saat sumber diganti
Ganti customer/PO/SO di form tetapi alamat, kontak, atau baris barang sebelumnya tertinggal. Cari handler "pilih sumber" (`setCustomerId`, `applySource`, `onChange` pemilih dokumen) dan pastikan semua field turunan diisi ulang, termasuk menjadi kosong.

## P11 Data sudah ada tapi harus diketik ulang
Kontak, alamat, No. PO, UOM, TOP yang bisa diambil dari master atau dokumen sumber. Bandingkan antar dokumen sejenis: PI, SC, CI, PL, SO, Invoice, Quotation.

## P12 UOM / berat tidak muncul atau nol
Satuan diketik bebas, atau berat dibaca dari nama produk tanpa "kg". Cek dropdown satuan, `lib/net-weight.ts`, dan data master.

## P13 Popup dan navigasi
Isian hilang saat pindah menu; Esc menutup popup padahal hanya ingin menutup daftar. Komponen bersama: `components/ui/dialog.tsx`, `components/layout/workspace-tabs.tsx`.

## P14 Istilah tidak konsisten
Dua menu/kolom bernama beda untuk hal yang sama. Cari label lama di `config/` dan seluruh halaman. Termasuk kebalikannya: dua isian berbeda yang artinya terasa sama bagi client ("Tipe Pelanggan" vs "Jenis Pelanggan"). Tanyakan mana yang dipakai, buang yang lain dari form, daftar, ekspor, import, master, dan izin; data lama jangan dihapus.

## Cara berpikir untuk pola baru
Tanyakan: (1) dokumen saudara mana yang punya form/kolom sama? (Penjualan ↔ Pembelian, PI ↔ SC ↔ CI, list ↔ detail ↔ print); (2) apakah penyebabnya di satu baris kode yang disalin ke banyak file?; (3) apakah muncul juga untuk role non-admin atau data lama?

## P15 Enter di kotak cari mengirim form
Pemilih buatan sendiri dengan `<input>` cari di dalam `<form>`. Pakai `SearchSelect`, atau pasang `onKeyDown={pickFirstOnEnter}` (`lib/picker-keys.ts`).

## P16 Nama, mesin, lokasi, bagian masih diketik
Cari label (Operator, PIC, Petugas, Verifikator, Mesin, Lokasi, Divisi, Jabatan, Kode Barang, Kemasan) yang diikuti `<Input>`. Pakai pemilih di `components/qc/master-pickers.tsx` (tetap ada "Lainnya (ketik manual)").

## P17 ID internal tampil di cetakan
`id.slice(0, 8)` sebagai nomor dokumen. Tampilkan nomor dokumen aslinya.

## P18 Backup gagal karena versi alat
`postgresql<N>-client` di `one_erp_backend/Dockerfile` tidak boleh lebih lama dari server. Setelah upgrade database, cek halaman Backup: status terakhir harus "Berhasil".

## P19 Daftar pilihan lebih lebar dari dialog
Dropdown di kolom kanan dialog terbuka lalu langsung tertutup (terlihat seperti refresh terus). Daftar melewati tepi dialog, fokus menggeser dialog, dan geseran itu menutup daftar. Popover di dalam dialog harus dijepit ke tepi dialog, dan diberi fokus dengan `preventScroll` (`components/ui/search-select.tsx`).

## P20 Data tercatat tapi tidak tampil karena filter cabang
Baris tanpa `tenant_id` (login, aksi tingkat perusahaan, data lama) disembunyikan `tenantctx.Scope` bagi akun bercabang. Sebelum menyimpulkan "tidak tercatat", cek databasenya. Log aktivitas memakai `logScope` (baris tanpa cabang ikut tampil). Database lokal tanpa cabang tidak memunculkan gejala ini.

## P21 Cetak dari iframe/popup tidak tercatat
`beforeprint` hanya terpicu di jendela yang dicetak. Tiap `iframeWin.print()` / `popup.print()` wajib didahului `notifyPrint()` (`lib/utils/print-tracking.ts`).
Cari: `grep -rn "\.print()" app components lib | grep -v "window.print()"`

## P22 Dropdown Produk & Kode Produk ganda / salah ikat batchNo
Form QC/Inventory memakai `ProductCodeSelect` terpisah di sebelah `ProductSelect` (menyebabkan pilih produk dua kali), atau `ProductCodeSelect` dipasang pada field `batchNo` (seharusnya `LotSelect`).
Cari: `git grep -n "ProductCodeSelect" app/ components/`
Perbaikan: Ganti `ProductCodeSelect` pada `batchNo` menjadi `LotSelect`. Pada form yang sudah memiliki `ProductSelect`, ganti `ProductCodeSelect` menjadi `<Input>` read-only/editable yang terisi otomatis dari `prod.sku` saat produk dipilih.

## P23 Dokumen hilir memutus aliran data hulu (ketik / upload ulang)
Form hilir (SO, Faktur Pembelian, Nota/Invoice AR, TTN, Registrasi Aset, Bonus Pengiriman, QC Packaging/Armada/Oven/COA/Container, Traceability Generator) mengharuskan user mengetik atau meng-upload ulang data yang sudah ada di dokumen sumber.
Cari: Bandingkan kolom form antar tahapan alur (`PO Masuk/PI → SO`, `CI → Invoice AR`, `PO → TTN → Faktur Pembelian`, `PO → Aset Tetap`, `PL → QC Container / Bonus Pengiriman`, `LBM/LBK → QC Packaging/Armada`, `LHO → QC Oven`, `PJD → COA`, `SBB → Traceability`).
Perbaikan: Tambahkan pemilih opsional `Tarik dari <Dokumen Sumber>` (`SearchSelect` / `GoodsReceiptSelect`) yang mengisi otomatis seluruh field terkait (dengan opsi tetap bisa diedit manual) serta tombol aksi lanjut (`Buat ...`) dengan query param prefill bila relevan.
