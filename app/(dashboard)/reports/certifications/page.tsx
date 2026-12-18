"use client";

import * as React from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { ReportState, Stat, Tabs, td, th, today, useReport } from "@/components/reports/report-ui";
import { certificationsApi, CertificationItem, CertificationEffectiveStatus } from "@/lib/api/products";
import { downloadCsv } from "@/lib/utils/csv";
import { formatCertDate, formatDaysLeft } from "@/lib/utils/certificate-status";

type View = "valid" | "all";
const TABS = [["valid", "Valid"], ["all", "Semua"]] as const;

const LABEL: Record<CertificationEffectiveStatus, string> = {
  active: "Valid",
  expiring_soon: "Segera berakhir",
  expired: "Kedaluwarsa",
  not_yet_valid: "Belum berlaku",
  inactive: "Nonaktif",
};
const isValid = (c: CertificationItem) => c.effectiveStatus === "active" || c.effectiveStatus === "expiring_soon";

function daysLeft(c: CertificationItem): number | undefined {
  if (!c.validUntil) return undefined;
  const end = new Date(`${c.validUntil}T00:00:00`);
  const now = new Date(`${today()}T00:00:00`);
  if (Number.isNaN(end.getTime())) return undefined;
  return Math.round((end.getTime() - now.getTime()) / 86400000);
}

export default function ManualCertificationReportPage() {
  const [view, setView] = React.useState<View>("valid");
  const [search, setSearch] = React.useState("");
  const all = useReport("manna-certifications", async () => (await certificationsApi.list()).data ?? []);

  const rows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return (all.data ?? [])
      .filter((c) => view === "all" || isValid(c))
      .filter((c) => !q || `${c.code} ${c.name} ${c.description ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => (a.validUntil || "9999").localeCompare(b.validUntil || "9999") || a.name.localeCompare(b.name));
  }, [all.data, view, search]);
  const validCount = (all.data ?? []).filter(isValid).length;
  const expiring = (all.data ?? []).filter((c) => c.effectiveStatus === "expiring_soon").length;

  const exportCsv = () =>
    downloadCsv(`sertifikat-manna-${view}`, ["Kode", "Nama", "Keterangan", "Berlaku Mulai", "Berlaku Sampai", "Sisa Hari", "Status"],
      rows.map((c) => [c.code, c.name, c.description ?? "", c.validFrom ?? "", c.validUntil ?? "", daysLeft(c) ?? "", LABEL[c.effectiveStatus ?? "active"]]));

  return (
    <div className="space-y-6">
      <PageHeader title="Laporan Sertifikat Manna" description="Daftar sertifikat milik Manna yang masih valid (aktif dan belum kedaluwarsa), dari Master Sertifikasi. Bisa diekspor CSV atau dicetak / disimpan PDF.">
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={exportCsv}><Download className="h-3.5 w-3.5" /> Export CSV</Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Cetak / PDF</Button>
      </PageHeader>
      <Tabs value={view} onChange={setView} tabs={TABS} />
      <div className="print:hidden max-w-sm">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari kode atau nama sertifikat..." aria-label="Cari sertifikat" />
      </div>
      <ReportState loading={all.loading} error={all.error} empty={!all.loading && rows.length === 0 && (view === "valid" ? "Belum ada sertifikat yang valid." : "Belum ada sertifikat.")} />
      {rows.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-4"><Stat label="Sertifikat valid">{validCount}</Stat><Stat label="Segera berakhir (≤ 30 hari)">{expiring}</Stat></div>
          <p className="hidden print:block text-xs">Per tanggal {formatCertDate(today())}</p>
          <Card><CardContent className="p-0 erp-table-scroll">
            <table className="erp-table erp-table-cards">
              <thead><tr><th className={th}>Kode</th><th className={th}>Nama Sertifikat</th><th className={th}>Berlaku Mulai</th><th className={th}>Berlaku Sampai</th><th className={th}>Sisa</th><th className={th}>Status</th></tr></thead>
              <tbody>{rows.map((c) => (
                <tr key={c.id} className="border-t border-border">
                  <td data-label="Kode" className={`${td} font-mono`}>{c.code}</td>
                  <td data-label="Nama" className={td}>{c.name}{c.description && <div className="text-[10px] text-muted-foreground">{c.description}</div>}</td>
                  <td data-label="Mulai" className={td}>{formatCertDate(c.validFrom)}</td>
                  <td data-label="Sampai" className={td}>{formatCertDate(c.validUntil)}</td>
                  <td data-label="Sisa" className={td}>{formatDaysLeft(daysLeft(c))}</td>
                  <td data-label="Status" className={td}>{LABEL[c.effectiveStatus ?? "active"]}</td>
                </tr>
              ))}</tbody>
            </table>
          </CardContent></Card>
        </>
      )}
    </div>
  );
}
