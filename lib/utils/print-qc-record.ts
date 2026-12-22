/**
 * Generic "Cetak / Simpan PDF" for any QC form record. Opens a print-ready A4
 * page; in the browser print dialog choose "Save as PDF".
 */
import { alertModal } from "@/components/shared/global-modal";
import { getDocumentCompanyHeader } from "@/lib/utils/document-company-header";

const LABELS: Record<string, string> = {
  documentNo: "No. Dokumen",
  documentCode: "Kode Form",
  checkDate: "Tanggal Pemeriksaan",
  checkMonth: "Periode",
  machineNo: "No. Mesin",
  sewingMachineNo: "No. Mesin Jahit",
  productName: "Nama Produk",
  batchNo: "Kode Barang / Produk",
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
  qaVerifiedDate: "Tgl. Verifikasi QA",
  inspectorQc: "Pemeriksa QC",
  verifierQa: "Verifikator QA",
  overallDecision: "Keputusan",
  overallStatus: "Status",
  documentStatus: "Status Dokumen",
  revisionCode: "Revisi",
  fairtradeStatus: "Status Fairtrade",
  certifications: "Sertifikasi",
  ovenNo: "No. Oven",
  initialTemperature: "Suhu Awal (°C)",
  initialTime: "Waktu Awal (WIB)",
  initialMoisture: "Kadar Air Awal (%)",
  stabilizedTime: "Waktu Stabil 100°C (WIB)",
  processTemperature: "Suhu Proses (°C)",
  processMoisture1: "Kadar Air Proses 1 (%)",
  processMoisture2: "Kadar Air Proses 2 (%)",
  processMoisture3: "Kadar Air Proses 3 (%)",
  processMoisture4: "Kadar Air Proses 4 (%)",
  finalTemperature: "Suhu Akhir (°C)",
  finalTime: "Waktu Akhir (WIB)",
  finalMoisture: "Kadar Air Akhir (%)",
  isTargetMoistureReached: "Target Kadar Air Tercapai",
  issues: "Permasalahan",
  actionTaken: "Tindakan",
  qcVerifierName: "Verifikator QC",
  qcPassed: "Lulus QC",
  room: "Ruangan",
  location: "Lokasi",
  boltLocationNotes: "Keterangan Lokasi Baut",
  initialBoltCount: "Jumlah Baut Awal",
  finalBoltCount: "Jumlah Baut Akhir",
  initialCondition: "Kondisi Awal",
  finalCondition: "Kondisi Akhir",
  initialFindings: "Temuan Awal",
  initialAction: "Tindakan Awal",
  finalFindings: "Temuan Akhir",
  finalAction: "Tindakan Akhir",
  feTestPieceSize: "Ukuran Test Piece Fe",
  nonFeTestPieceSize: "Ukuran Test Piece Non-Fe",
  ssTestPieceSize: "Ukuran Test Piece SS",
  fePassed: "Uji Fe",
  nonFePassed: "Uji Non-Fe",
  ssPassed: "Uji SS",
  packageCategory: "Kategori Kemasan",
  monitoringRound: "Monitoring Ke-",
  checkTime: "Jam Cek (WIB)",
  equipmentName: "Nama Alat",
  startTime: "Jam Mulai (WIB)",
  endTime: "Jam Selesai (WIB)",
  cleaningStartTime: "Mulai Pembersihan (WIB)",
  cleaningEndTime: "Selesai Pembersihan (WIB)",
  finding: "Temuan",
  analysisResult: "Hasil Analisa",
  correctiveAction: "Tindakan Perbaikan",
  operatorName: "Operator / PIC",
  qcInspectorName: "Pemeriksa QC / QA",
  packagingType: "Jenis Kemasan",
  quantity: "Jumlah",
  buyerName: "Buyer / Customer",
  sterilizationInfo: "Info Sterilisasi",
  packagingCondition: "Kondisi Kemasan",
  moistureContent: "Kadar Air (%)",
  colorScore: "Skor Warna",
  colorDescription: "Deskripsi Warna",
  netWeight: "Berat Netto (kg)",
  grossWeight: "Berat Bruto (kg)",
  inspectionDecision: "Keputusan Inspeksi",
  qcPersonnelName: "Petugas QC",
  gaussMin: "Gauss Minimum",
  gaussAvg: "Gauss Rata-rata",
  isClean: "Kondisi Bersih",
  category: "Kategori",
  stageCategory: "Tahap Proses",
  formType: "Jenis Form",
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

const SKIP = /^(id|.*Id|companyId|tenantId|createdAt|updatedAt|createdBy|updatedBy|postedAt|postedBy|deletedAt|items|lines|documentCode|revisionCode)$/;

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
  docCode?: string;
  revision?: string;
  fairtradeStatus?: string;
  certifications?: string;
  subtitle?: string;
  companyName?: string;
  isCcp?: boolean;
  signatures?: Array<{ role: string; name?: string }>;
  notes?: string;
}

export async function printQcRecord({
  title,
  record,
  labels = {},
  omit = [],
  docCode,
  revision,
  fairtradeStatus,
  certifications,
  subtitle,
  companyName,
  isCcp,
  signatures,
  notes,
}: PrintQcRecordOptions): Promise<void> {
  const w = window.open("", "_blank");
  if (!w) {
    void alertModal("Gagal membuka jendela cetak. Izinkan popup browser.");
    return;
  }
  const comp = await getDocumentCompanyHeader().catch(() => null);
  const resolvedCompanyName = companyName || comp?.companyName || "";
  const logoDataUrl = comp?.logoDataUrl || "";
  const rec = record as Record<string, unknown>;
  const resolvedDocCode = docCode || String(rec.documentCode || "-");
  const resolvedRev = revision || String(rec.revisionCode || "00");
  const resolvedFt = fairtradeStatus || String(rec.fairtradeStatus || "FAIRTRADE / NON FAIRTRADE*");
  const rawCertCodes = certifications || String(rec.certifications || comp?.certificationCodes || comp?.certificationLine || "");
  const certLinesHtml = rawCertCodes
    ? rawCertCodes
        .split(/\r?\n+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map(esc)
        .join("<br/>")
    : "";
  const resolvedCertInline = rawCertCodes
    ? rawCertCodes
        .split(/\r?\n+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .join(" / ")
    : "";
  const ccpRowHtml = isCcp
    ? `<tr><th>Kontrol</th><td><span style="display:inline-block;background:#dc2626;color:#fff;font-weight:800;padding:1px 8px;border:1px solid #b91c1c;letter-spacing:.5px;">CCP</span></td></tr>`
    : "";
  const rows = Object.entries(rec)
    .filter(([k, v]) => !SKIP.test(k) && !omit.includes(k) && v !== null && v !== undefined && v !== "" && typeof v !== "object")
    .map(
      ([k, v]) =>
        `<tr><th>${esc(labels[k] || LABELS[k] || humanize(k))}</th><td>${esc(fmt(v))}</td></tr>`
    )
    .join("");
  const docNo = rec.documentNo ? ` — ${esc(rec.documentNo)}` : "";
  const creator = String(rec.picName || rec.picResponsible || rec.initialPicName || rec.operatorName || rec.qcPersonnelName || ".....................");
  const qcSigner = String(rec.inspectorName || rec.qcName || rec.qcVerifierName || rec.monitorName || ".....................");
  const qaSigner = String(rec.qaVerifiedBy || rec.qaName || rec.supervisorName || ".....................");
  const sigBlocks =
    signatures && signatures.length > 0
      ? signatures
          .map((s) => `<div><div>${esc(s.role)}</div><div class="line">${esc(s.name || ".....................")}</div></div>`)
          .join("")
      : `<div><div>Dibuat / Pelaksana</div><div class="line">${esc(creator)}</div></div>
  <div><div>Diperiksa QC</div><div class="line">${esc(qcSigner)}</div></div>
  <div><div>Diketahui / Diverifikasi QA</div><div class="line">${esc(qaSigner)}</div></div>`;
  const noteBlock = notes ? `<div style="margin-top:10px; font-size:10px; border:1px solid #000; padding:6px;"><strong>Catatan:</strong> ${esc(notes)}</div>` : "";
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}${docNo}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #111; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  .kop { display: flex; justify-content: space-between; border: 1.5px solid #000; margin-bottom: 10px; }
  .kop-left { flex: 1; padding: 8px 10px; display: flex; align-items: center; gap: 10px; }
  .kop-logo { max-height: 52px; max-width: 110px; object-fit: contain; flex-shrink: 0; }
  .kop-company { font-size: 13px; font-weight: 700; letter-spacing: .3px; }
  .kop-codes { font-size: 9.5px; font-weight: 600; color: #333; margin: 2px 0 4px; line-height: 1.25; }
  .kop-addr { font-size: 9px; color: #555; margin-bottom: 3px; }
  .kop-title { font-size: 14px; font-weight: 700; margin-top: 2px; }
  .kop-sub { font-size: 10px; color: #444; margin-top: 2px; }
  .kop-meta { width: 250px; border-left: 1.5px solid #000; border-collapse: separate; border-spacing: 0; }
  .kop-meta th, .kop-meta td { border-bottom: 1px solid #000; padding: 3px 6px; font-size: 10px; }
  .kop-meta tr:last-child th, .kop-meta tr:last-child td { border-bottom: none; }
  .kop-meta th { width: 92px; background: #f1f1f1; border-right: 1px solid #000; text-align: left; }
  .meta-line { color: #555; margin-bottom: 8px; font-size: 10px; }
  table.data { width: 100%; border-collapse: separate; border-spacing: 0; border-top: 1px solid #000; border-left: 1px solid #000; }
  table.data th, table.data td { border-right: 1px solid #000; border-bottom: 1px solid #000; padding: 4px 6px; text-align: left; vertical-align: top; }
  table.data th { width: 34%; background: #f1f1f1; font-weight: 600; }
  .sign { display: flex; gap: 12px; margin-top: 28px; }
  .sign div { flex: 1; text-align: center; border: 1px solid #000; padding: 6px; }
  .sign .line { margin-top: 34px; border-top: 1px solid #000; padding-top: 3px; font-weight: 600; }
  .rev-footer { text-align: center; margin-top: 14px; font-size: 10px; font-style: italic; color: #333; }
</style></head><body>
<div class="kop">
  <div class="kop-left">
    ${logoDataUrl ? `<img class="kop-logo" src="${logoDataUrl}" alt="" />` : ""}
    <div>
      ${resolvedCompanyName ? `<div class="kop-company">${esc(resolvedCompanyName)}</div>` : ""}
      ${certLinesHtml ? `<div class="kop-codes">${certLinesHtml}</div>` : ""}
      ${comp?.address ? `<div class="kop-addr">${esc(comp.address)}</div>` : ""}
      <div class="kop-title">${esc(title)}</div>
      ${subtitle ? `<div class="kop-sub">${esc(subtitle)}</div>` : ""}
    </div>
  </div>
  <table class="kop-meta">
    <tr><th>Kode Dok</th><td>${esc(resolvedDocCode)}</td></tr>
    <tr><th>Revisi</th><td>${esc(resolvedRev)}</td></tr>
    <tr><th>No. Dokumen</th><td>${esc(rec.documentNo || "-")}</td></tr>
    <tr><th>Status</th><td>${esc(resolvedFt)}</td></tr>
    ${resolvedCertInline ? `<tr><th>Sertifikasi</th><td>${esc(resolvedCertInline)}</td></tr>` : ""}
    ${ccpRowHtml}
  </table>
</div>
<div class="meta-line">Dicetak: ${new Date().toLocaleString("id-ID")}</div>
<table class="data">${rows}</table>
${noteBlock}
<div class="sign">
  ${sigBlocks}
</div>
<div class="rev-footer">Revisi ${esc(resolvedRev)}</div>
<script>window.onload = function () { window.focus(); window.print(); };</script>
</body></html>`);
  w.document.close();
}
