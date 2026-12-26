import type { MaintenanceRequest } from "@/lib/api/maintenance";
import { PrintPortal } from "@/components/shared/print-portal";
import { VERIFY_POINTS } from "./verify-points";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", gap: 6 }}>
      <span style={{ width: 190 }}>{label}</span>
      <span>: {children}</span>
    </div>
  );
}

const box: React.CSSProperties = { border: "1px solid #000", padding: 6, marginTop: 4 };
const heading: React.CSSProperties = { fontWeight: 700, marginTop: 10 };

function Sign({ title, name, date, time }: { title: string; name: string; date: string; time?: string }) {
  return (
    <div style={{ flex: 1 }}>
      <div>{title}</div>
      <div style={{ height: 44 }} />
      <div>Nama/Jabatan : {name}</div>
      <div>Tanggal : {date}</div>
      {time !== undefined && <div>Pukul : {time}</div>}
    </div>
  );
}

export function RequestPrint({ request: r, company }: { request: MaintenanceRequest | null; company: string }) {
  const verified = r?.status === "verified" || Boolean(r?.verifier);
  return (
    <PrintPortal open={r !== null}>
      {r && (
        <div style={{ fontSize: 11, color: "#000" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{company}</span>
            <span>MNT-001-PMP</span>
          </div>
          <h2 style={{ textAlign: "center", fontSize: 14, fontWeight: 700, margin: "8px 0" }}>
            Permintaan Perbaikan Mesin Produksi (PMP)
          </h2>
          <div style={{ border: "1px solid #000", padding: 12 }}>
            <Row label="No. Dokumen">{r.documentNo}</Row>
            <Row label="Nama Mesin Proses Produksi">{r.machineName}</Row>
            <Row label="Lokasi">{r.location}</Row>
            <Row label="No Mesin">{r.machineNo || "-"}</Row>
            <Row label="Diajukan oleh Bagian">{r.department}</Row>
            <Row label="Jenis Perbaikan">{r.repairType === "preventive" ? "Preventive" : "Breakdown"}</Row>
            <div style={heading}>Deskripsi Masalah</div>
            <div style={{ ...box, minHeight: 60, whiteSpace: "pre-wrap" }}>{r.problem}</div>
            <div style={{ marginTop: 8 }}>
              <Row label="Keputusan">
                {r.serviceType === "internal" ? "Service Internal" : r.serviceType === "external" ? "Service Luar" : ""}
              </Row>
              <Row label="Target Penyelesaian">{r.target}</Row>
            </div>
            <div style={{ display: "flex", gap: 16, marginTop: 6 }}>
              <Sign title="Diajukan Oleh," name={r.requester} date={r.requestDate} time={r.requestTime} />
              <Sign title="Diterima Oleh," name={r.receiver} date={r.receivedDate} time={r.receivedTime} />
            </div>
            <div style={heading}>Detail Perbaikan yang Dilakukan</div>
            <div style={{ ...box, minHeight: 60, whiteSpace: "pre-wrap" }}>{r.repairDetail}</div>
            <div style={box}>
              <Row label="Tgl. Perbaikan">{`${r.repairDate} ${r.repairTime}`}</Row>
              <Row label="Tempat">{r.repairPlace}</Row>
              <Row label="Nama Engineer">{r.engineer}</Row>
            </div>
            <div style={heading}>Verifikasi</div>
            <div style={box}>
              {VERIFY_POINTS.map((p) => (
                <div key={p.key} style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{p.label}</span>
                  <span style={{ border: "1px solid #000", width: 16, textAlign: "center" }}>
                    {verified ? (r.verification[p.key] ? "✓" : "✗") : "\u00a0"}
                  </span>
                </div>
              ))}
              <div>Keterangan : {r.verificationNote}</div>
            </div>
            <div style={{ marginTop: 10 }}>
              Diverifikasi oleh Spv Produksi : {r.verifier} {r.verifiedDate && `(${r.verifiedDate})`}
            </div>
            <div style={{ display: "flex", gap: 16, marginTop: 10 }}>
              <Sign title="Diserahkan oleh" name={r.engineer} date={r.repairDate} />
              <Sign title="Diterima oleh" name={r.verifier} date={r.verifiedDate} />
            </div>
          </div>
        </div>
      )}
    </PrintPortal>
  );
}
