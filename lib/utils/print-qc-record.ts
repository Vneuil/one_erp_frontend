/**
 * Generic "Cetak / Simpan PDF" for any QC form record. Opens a print-ready A4
 * page; in the browser print dialog choose "Save as PDF".
 */
import { alertModal } from "@/components/shared/global-modal";

const LABELS: Record<string, string> = {
  documentNo: "No. Dokumen",
  documentCode: "Kode Form",
  checkDate: "Tanggal Pemeriksaan",
  checkMonth: "Periode",
  machineNo: "No. Mesin",
  sewingMachineNo: "No. Mesin Jahit",
  productName: "Nama Produk",
  batchNo: "No. Batch / Lot",
  supplierName: "Supplier",
  itemName: "Nama Barang",
  materialType: "Jenis Bahan",
  meshSize: "Ukuran Mesh",
  picResponsible: "Penanggung Jawab",
  initialPicName: "PIC Awal",
  finalPicName: "PIC Akhir",
  picName: "PIC",
  initialQcName: "QC Awal",
  finalQcName: "QC Akhir",
  qaVerifiedBy: "Verifikasi QA",
  inspectorQc: "Pemeriksa QC",
  verifierQa: "Verifikator QA",
  overallDecision: "Keputusan",
  overallStatus: "Status",
  documentStatus: "Status Dokumen",
  notes: "Catatan",
  floorHoleStatus: "Uji Lubang — Lantai",
  rightWallHoleStatus: "Uji Lubang — Dinding Kanan",
  leftWallHoleStatus: "Uji Lubang — Dinding Kiri",
  roofHoleStatus: "Uji Lubang — Atap",
  doorHoleStatus: "Uji Lubang — Pintu",
  floorCleanliness: "Kebersihan — Lantai",
  rightWallCleanliness: "Kebersihan — Dinding Kanan",
  leftWallCleanliness: "Kebersihan — Dinding Kiri",
  roofCleanliness: "Kebersihan — Atap",
  doorCleanliness: "Kebersihan — Pintu",
  tarpCleanliness: "Kebersihan — Terpal",
  cabinAreaStatus: "Area Kabin",
  underVehicleStatus: "Kolong Kendaraan",
  insideContainerStatus: "Dalam Kontainer",
};

const SKIP = /^(id|.*Id|companyId|tenantId|createdAt|updatedAt|createdBy|updatedBy|postedAt|postedBy|deletedAt|items|lines)$/;

const humanize = (k: string) =>
  k
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());

const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const fmt = (v: unknown): string => {
  if (v === true) return "Ya";
  if (v === false) return "Tidak";
  return String(v);
};

export interface PrintQcRecordOptions {
  title: string;
  record: object;
  /** Extra / overriding field labels. */
  labels?: Record<string, string>;
  /** Field names to leave out. */
  omit?: string[];
}

export function printQcRecord({ title, record, labels = {}, omit = [] }: PrintQcRecordOptions): void {
  const w = window.open("", "_blank");
  if (!w) {
    void alertModal("Gagal membuka jendela cetak. Izinkan popup browser.");
    return;
  }
  const rec = record as Record<string, unknown>;
  const rows = Object.entries(rec)
    .filter(([k, v]) => !SKIP.test(k) && !omit.includes(k) && v !== null && v !== undefined && v !== "" && typeof v !== "object")
    .map(
      ([k, v]) =>
        `<tr><th>${esc(labels[k] || LABELS[k] || humanize(k))}</th><td>${esc(fmt(v))}</td></tr>`
    )
    .join("");
  const docNo = rec.documentNo ? ` — ${esc(rec.documentNo)}` : "";
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}${docNo}</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #111; }
  h1 { font-size: 15px; margin: 0 0 2px; } .sub { color: #555; margin-bottom: 10px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #000; padding: 4px 6px; text-align: left; vertical-align: top; }
  th { width: 34%; background: #f1f1f1; font-weight: 600; }
  .sign { display: flex; gap: 12px; margin-top: 28px; } .sign div { flex: 1; text-align: center; border-top: 1px solid #000; padding-top: 4px; }
</style></head><body>
<h1>${esc(title)}</h1><div class="sub">${docNo.replace(" — ", "")} · Dicetak ${new Date().toLocaleString("id-ID")}</div>
<table>${rows}</table>
<div class="sign"><div>Dibuat oleh</div><div>Diperiksa QC</div><div>Diverifikasi QA</div></div>
<script>window.onload = function () { window.focus(); window.print(); };</script>
</body></html>`);
  w.document.close();
}
