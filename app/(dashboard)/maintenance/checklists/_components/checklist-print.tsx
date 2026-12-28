import * as React from "react";
import type { MaintenanceChecklist } from "@/lib/api/maintenance";
import { PrintPortal } from "@/components/shared/print-portal";

const cell: React.CSSProperties = { border: "1px solid #000", padding: "2px 4px", verticalAlign: "top" };

export function ChecklistPrint({ sheet, company }: { sheet: MaintenanceChecklist | null; company: string }) {
  return (
    <PrintPortal open={sheet !== null} padding="8mm 10mm">
      {sheet && (
        <div style={{ fontSize: 9, color: "#000" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{company}</span>
            <span>MNT-003-{sheet.templateCode} • {sheet.documentNo}</span>
          </div>
          <h2 style={{ textAlign: "center", fontSize: 13, fontWeight: 700, margin: "6px 0" }}>
            PERAWATAN ALAT, MESIN, DAN GEDUNG (PAM)
          </h2>
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
            <span>Ruang : {sheet.room}</span>
            <span>Penanggung Jawab : {sheet.pic}</span>
            <span>Bulan/Tahun : {sheet.period.slice(5)}/{sheet.period.slice(0, 4)}</span>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 4 }}>
            <thead>
              <tr>
                <th style={cell}>Poin Periksa</th>
                <th style={cell}>Kondisi</th>
                {sheet.weeks.map((_, i) => (
                  <th key={i} style={{ ...cell, width: "12%" }}>Minggu {i + 1}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sheet.points.map((p, i) => (
                <React.Fragment key={p.key}>
                  {p.group !== sheet.points[i - 1]?.group && (
                    <tr><td style={{ ...cell, fontWeight: 700 }} colSpan={2 + sheet.weeks.length}>{p.group}</td></tr>
                  )}
                  <tr>
                    <td style={cell}>{p.name}</td>
                    <td style={cell}>{p.condition}</td>
                    {sheet.weeks.map((w, wi) => (
                      <td key={wi} style={{ ...cell, textAlign: "center" }}>
                        {w.cells[p.key]?.ok ? "✓" : w.cells[p.key]?.note}
                      </td>
                    ))}
                  </tr>
                </React.Fragment>
              ))}
              <tr>
                <td style={{ ...cell, fontWeight: 700 }} colSpan={2}>Tanggal & Paraf Pelaksana</td>
                {sheet.weeks.map((w, i) => (
                  <td key={i} style={{ ...cell, textAlign: "center", height: 30 }}>
                    {w.date}
                    <br />
                    {w.performer}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
          <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
            <div style={{ border: "1px solid #000", padding: 6, flex: 1, whiteSpace: "pre-wrap" }}>
              Catatan : {sheet.notes}
            </div>
            <div style={{ border: "1px solid #000", padding: 6, width: 160 }}>
              <div>Diperiksa Oleh :</div>
              <div>Tgl : {sheet.checkedDate}</div>
              <div style={{ height: 36 }} />
              <div>{sheet.supervisor}</div>
              <div>Supervisor Produksi</div>
            </div>
          </div>
        </div>
      )}
    </PrintPortal>
  );
}
