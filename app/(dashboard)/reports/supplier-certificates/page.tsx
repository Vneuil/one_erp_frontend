"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { Note, ReportState, Stat, Tabs, selectCls, td, th, today, useReport } from "@/components/reports/report-ui";
import { isCertificateValid, supplierCertificatesApi } from "@/lib/api/suppliers";
import { downloadCsv } from "@/lib/utils/csv";
import { CERT_STATUS_CLASS, CERT_STATUS_LABEL, formatCertDate, formatDaysLeft } from "@/lib/utils/certificate-status";

type View = "valid" | "all";
const TABS = [["valid", "Valid"], ["all", "Semua"]] as const;

export default function SupplierCertificateReportPage() {
  const [view, setView] = React.useState<View>("valid");
  const [search, setSearch] = React.useState("");
  const [scheme, setScheme] = React.useState("");
  const all = useReport("supplier-certificates", async () => (await supplierCertificatesApi.list()).data ?? []);

  const schemes = React.useMemo(() => [...new Set((all.data ?? []).map((c) => c.scheme))].sort(), [all.data]);
  const rows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return (all.data ?? [])
      .filter((c) => view === "all" || isCertificateValid(c))
      .filter((c) => !scheme || c.scheme === scheme)
      .filter((c) => !q || `${c.supplierName ?? ""} ${c.supplierCode ?? ""} ${c.scheme} ${c.number}`.toLowerCase().includes(q))
      .sort((a, b) => (a.supplierName ?? "").localeCompare(b.supplierName ?? "") || a.scheme.localeCompare(b.scheme));
  }, [all.data, view, scheme, search]);

  const validAll = (all.data ?? []).filter(isCertificateValid);
  const vendorsWithValid = new Set(validAll.map((c) => c.supplierId)).size;
  const vendorsWithAny = new Set((all.data ?? []).map((c) => c.supplierId)).size;

  const exportCsv = () =>
    downloadCsv(`sertifikat-vendor-${view}`, ["Kode Vendor", "Vendor", "Jenis", "No. Sertifikat", "Penerbit", "Berlaku Mulai", "Berlaku Sampai", "Sisa Hari", "Status", "Alasan"],
      rows.map((c) => [c.supplierCode ?? "", c.supplierName ?? "", c.scheme, c.number, c.issuer ?? "", c.validFrom ?? "", c.validUntil ?? "", c.daysLeft ?? "", CERT_STATUS_LABEL[c.effectiveStatus], c.statusReason ?? ""]));

  return (
    <div className="space-y-6">
      <PageHeader title="Laporan Sertifikat per Vendor" description="Sertifikat yang masih valid untuk tiap vendor. Sertifikat yang ditangguhkan, dicabut, kedaluwarsa, atau belum berlaku tidak dihitung valid.">
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={exportCsv}><Download className="h-3.5 w-3.5" /> Export CSV</Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Cetak / PDF</Button>
      </PageHeader>
      <Tabs value={view} onChange={setView} tabs={TABS} />
      <Card className="border-border shadow-2xs print:hidden">
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <label className="space-y-1 text-xs font-semibold">Cari<Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Vendor, jenis, atau nomor..." /></label>
          <label className="space-y-1 text-xs font-semibold">Jenis sertifikat
            <SearchSelect className={selectCls} value={scheme} onChange={(e) => setScheme(e.target.value)}>
              <option value="">Semua jenis</option>
              {schemes.map((s) => <option key={s} value={s}>{s}</option>)}
            </SearchSelect>
          </label>
        </CardContent>
      </Card>
      <ReportState loading={all.loading} error={all.error} empty={!all.loading && rows.length === 0 && (view === "valid" ? "Belum ada sertifikat vendor yang valid. Daftarkan di Master Data › Sertifikat Vendor." : "Belum ada sertifikat vendor.")} />
      {rows.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Stat label="Sertifikat valid">{validAll.length}</Stat>
            <Stat label="Vendor dengan sertifikat valid">{vendorsWithValid}</Stat>
            <Stat label="Vendor tercatat punya sertifikat">{vendorsWithAny}</Stat>
          </div>
          <p className="hidden print:block text-xs">Per tanggal {formatCertDate(today())}</p>
          <Card><CardContent className="p-0 erp-table-scroll">
            <table className="erp-table erp-table-cards">
              <thead><tr><th className={th}>Vendor</th><th className={th}>Jenis</th><th className={th}>No. Sertifikat</th><th className={th}>Penerbit</th><th className={th}>Berlaku Sampai</th><th className={th}>Sisa</th><th className={th}>Status</th></tr></thead>
              <tbody>{rows.map((c) => (
                <tr key={c.id} className="border-t border-border">
                  <td data-label="Vendor" className={td}>{c.supplierName || "-"}{c.supplierCode && <span className="ml-1 font-mono text-[10px] text-muted-foreground">{c.supplierCode}</span>}</td>
                  <td data-label="Jenis" className={td}>{c.scheme}</td>
                  <td data-label="No." className={`${td} font-mono`}>{c.number}</td>
                  <td data-label="Penerbit" className={td}>{c.issuer || "-"}</td>
                  <td data-label="Sampai" className={td}>{formatCertDate(c.validUntil)}</td>
                  <td data-label="Sisa" className={td}>{formatDaysLeft(c.daysLeft)}</td>
                  <td data-label="Status" className={td}><span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${CERT_STATUS_CLASS[c.effectiveStatus]}`}>{CERT_STATUS_LABEL[c.effectiveStatus]}</span>{c.statusReason && <div className="text-[10px] text-muted-foreground">{c.statusReason}</div>}</td>
                </tr>
              ))}</tbody>
            </table>
          </CardContent></Card>
          <Note>Batas &quot;segera berakhir&quot;: 1 bulan sebelum tanggal berakhir. Vendor yang belum punya sertifikat tercatat tidak muncul di daftar ini.</Note>
        </>
      )}
    </div>
  );
}
