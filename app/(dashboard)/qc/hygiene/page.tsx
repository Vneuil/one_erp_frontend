"use client";

import * as React from "react";
import {
  ShieldCheck,
  Plus,
  Printer,
  Calendar,
  Users,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Trash2,
  Filter,
  FileSpreadsheet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { printQcRecord } from "@/lib/utils/print-qc-record";
import { exportCPHExcel } from "@/lib/utils/export-qc-excel";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { errText, useReport } from "@/components/reports/report-ui";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { qcApi, PersonalHygieneCheckItem, CreateHygieneCheckInput } from "@/lib/api/qc";
import { useDocumentCompanyHeader } from "@/lib/utils/document-company-header";
import { useResolvedSignaturesByNames, lookupSignature } from "@/lib/utils/user-signature-resolver";
import { EmployeeSelect } from "@/components/qc/master-pickers";

const selectCls = "w-full h-9 px-3 rounded-lg border border-border bg-white text-xs text-foreground focus:ring-1 focus:ring-primary";

export default function PersonalHygienePage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const { header: companyHeader } = useDocumentCompanyHeader();
  const [reload, setReload] = React.useState(0);
  const [filterDate, setFilterDate] = React.useState("");
  const [filterLine, setFilterLine] = React.useState("");

  const { data: rawChecks, loading, error } = useReport(
    `qc-hygiene|${reload}|${filterDate}|${filterLine}`,
    () => qcApi.listHygieneChecks({ date: filterDate || undefined, line: filterLine || undefined }).then((r) => r.data || [])
  );
  const checks: PersonalHygieneCheckItem[] = rawChecks ?? [];
  const [showSignature, setShowSignature] = React.useState(true);
  const cphSignatures = useResolvedSignaturesByNames(
    [
      checks[0]?.picResponsible,
      checks[0]?.monitorName || checks[0]?.inspectorName,
      checks[0]?.qaVerifiedBy,
    ],
    checks.length > 0
  );

  // Dialog State
  const [isOpen, setIsOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<PersonalHygieneCheckItem | null>(null);
  const [postingId, setPostingId] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const [formData, setFormData] = React.useState<CreateHygieneCheckInput>({
    documentCode: "QC-027-CPH",
    revisionCode: "01",
    checkDate: new Date().toISOString().slice(0, 10),
    shift: "Shift 1 (Pagi)",
    line: "Packing",
    employeeName: "",
    workWearClean: true,
    hairNet: true,
    maskClean: true,
    glovesClean: true,
    nailsClean: true,
    noJewelry: true,
    workShoesClean: true,
    handWashing: true,
    healthFit: true,
    actionTaken: "",
    inspectorName: "",
    picResponsible: "",
    monitorName: "",
    qaVerifiedBy: "",
    notes: "",
  });

  const handleOpenDialog = () => {
    setEditTarget(null);
    setFormData({
      documentCode: "QC-027-CPH",
      revisionCode: "01",
      checkDate: new Date().toISOString().slice(0, 10),
      shift: "Shift 1 (Pagi)",
      line: "Packing",
      employeeName: "",
      workWearClean: true,
      hairNet: true,
      maskClean: true,
      glovesClean: true,
      nailsClean: true,
      noJewelry: true,
      workShoesClean: true,
      handWashing: true,
      healthFit: true,
      actionTaken: "",
      inspectorName: "",
      picResponsible: "",
      monitorName: "",
      qaVerifiedBy: "",
      notes: "",
    });
    setFormError(null);
    setIsOpen(true);
  };

  const handleOpenEdit = (item: PersonalHygieneCheckItem) => {
    setEditTarget(item);
    setFormData({
      documentCode: item.documentCode || "QC-027-CPH",
      revisionCode: item.revisionCode || "01",
      checkDate: item.checkDate,
      shift: item.shift,
      line: item.line,
      employeeName: item.employeeName,
      workWearClean: item.workWearClean,
      hairNet: item.hairNet,
      maskClean: item.maskClean ?? true,
      glovesClean: item.glovesClean ?? true,
      nailsClean: item.nailsClean,
      noJewelry: item.noJewelry,
      workShoesClean: item.workShoesClean,
      handWashing: item.handWashing,
      healthFit: item.healthFit,
      actionTaken: item.actionTaken || "",
      inspectorName: item.inspectorName || "",
      picResponsible: item.picResponsible || "",
      monitorName: item.monitorName || item.inspectorName || "",
      qaVerifiedBy: item.qaVerifiedBy || "",
      notes: item.notes || "",
    });
    setFormError(null);
    setIsOpen(true);
  };

  const isFormCompliant =
    formData.healthFit &&
    formData.workWearClean &&
    formData.workShoesClean &&
    formData.hairNet &&
    (formData.maskClean ?? true) &&
    formData.nailsClean &&
    (formData.glovesClean ?? true) &&
    formData.noJewelry;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.employeeName.trim()) {
      setFormError("Nama karyawan wajib diisi");
      return;
    }
    setIsSubmitting(true);
    setFormError(null);
    try {
      if (editTarget) {
        await qcApi.updateHygieneCheck(editTarget.id, formData);
      } else {
        await qcApi.createHygieneCheck(formData);
      }
      setIsOpen(false);
      setReload((v) => v + 1);
    } catch (err) {
      setFormError(errText(err, "Gagal mencatat pemeriksaan hygiene"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePost = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postHygieneCheck(id);
      setReload((v) => v + 1);
    } catch (err) {
      await alert(errText(err, "Gagal memposting dokumen"));
    } finally {
      setPostingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Pemeriksaan Hygiene",
      message: "Hapus catatan pemeriksaan hygiene ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteHygieneCheck(id);
      setReload((v) => v + 1);
    } catch (err) {
      await alert(errText(err, "Gagal menghapus catatan"));
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const passCount = checks.filter((c) => c.isPassed).length;
  const failCount = checks.length - passCount;

  const columns: Column<PersonalHygieneCheckItem>[] = [
    {
      key: "date",
      header: "Tanggal & Shift",
      render: (r: PersonalHygieneCheckItem) => (
        <div>
          <div className="font-semibold text-foreground text-xs">{r.checkDate}</div>
          <div className="text-[11px] text-muted-foreground">{r.shift}</div>
        </div>
      ),
    },
    {
      key: "employee",
      header: "Karyawan & Lini",
      render: (r: PersonalHygieneCheckItem) => (
        <div>
          <div className="font-semibold text-foreground text-xs flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-primary" />
            {r.employeeName}
          </div>
          <div className="text-[11px] text-muted-foreground">{r.line}</div>
        </div>
      ),
    },
    {
      key: "checklist",
      header: "Checklist 8 Indikator CPH",
      render: (r: PersonalHygieneCheckItem) => (
        <div className="flex flex-wrap gap-1 text-[10px]">
          <span className={`px-1.5 py-0.5 rounded ${r.healthFit ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"}`} title="Kesehatan Karyawan">
            Sehat: {r.healthFit ? "✓" : "✗"}
          </span>
          <span className={`px-1.5 py-0.5 rounded ${r.workWearClean ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"}`} title="Kebersihan Baju">
            Baju: {r.workWearClean ? "✓" : "✗"}
          </span>
          <span className={`px-1.5 py-0.5 rounded ${r.workShoesClean ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"}`} title="Kebersihan Sepatu Kerja">
            Sepatu: {r.workShoesClean ? "✓" : "✗"}
          </span>
          <span className={`px-1.5 py-0.5 rounded ${r.hairNet ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"}`} title="Rambut Tertutup Rapi">
            Rambut: {r.hairNet ? "✓" : "✗"}
          </span>
          <span className={`px-1.5 py-0.5 rounded ${(r.maskClean ?? true) ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"}`} title="Penggunaan Masker">
            Masker: {(r.maskClean ?? true) ? "✓" : "✗"}
          </span>
          <span className={`px-1.5 py-0.5 rounded ${r.nailsClean ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"}`} title="Kebersihan Tangan / Kuku">
            Kuku: {r.nailsClean ? "✓" : "✗"}
          </span>
          <span className={`px-1.5 py-0.5 rounded ${(r.glovesClean ?? true) ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"}`} title="Penggunaan Sarung Tangan">
            Sarung Tangan: {(r.glovesClean ?? true) ? "✓" : "✗"}
          </span>
          <span className={`px-1.5 py-0.5 rounded ${r.noJewelry ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"}`} title="Tidak Memakai Aksesoris">
            Aksesoris: {r.noJewelry ? "✓" : "✗"}
          </span>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status Mutu",
      render: (r: PersonalHygieneCheckItem) =>
        r.isPassed ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Lolos (OK)
          </span>
        ) : (
          <div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-red-100 text-red-800">
              <XCircle className="w-3.5 h-3.5 text-red-600" />
              Tidak Lolos
            </span>
            {r.actionTaken && (
              <div className="text-[10px] text-amber-700 mt-1 italic">
                Tindakan: {r.actionTaken}
              </div>
            )}
          </div>
        ),
    },
    {
      key: "inspector",
      header: "Inspektor QC",
      render: (r: PersonalHygieneCheckItem) => (
        <div className="text-xs">
          <div className="font-medium text-foreground">{r.inspectorName}</div>
          {r.notes && <div className="text-[11px] text-muted-foreground">{r.notes}</div>}
        </div>
      ),
    },
    {
      key: "docStatus",
      header: "Status Dok",
      render: (r: PersonalHygieneCheckItem) => (
        <DocumentLockBadge status={r.documentStatus} postedBy={r.postedBy} postedAt={r.postedAt} />
      ),
    },
    {
      key: "audit",
      header: "Audit Trail",
      render: (r: PersonalHygieneCheckItem) => (
        <AuditTrailCell createdAt={r.createdAt} createdBy={r.createdBy} updatedAt={r.updatedAt} updatedBy={r.updatedBy} />
      ),
    },
    {
      key: "action",
      header: "Aksi",
      align: "right",
      render: (r: PersonalHygieneCheckItem) => (
        <DocumentRowActions
          status={r.documentStatus}
          posting={postingId === r.id}
          onPost={() => handlePost(r.id)}
          onEdit={() => handleOpenEdit(r)}
                          onCopy={() => { handleOpenEdit(r); setEditTarget(null); setFormData((f) => ({ ...f, checkDate: new Date().toISOString().slice(0, 10) })); }}
                          onPrint={() => printQcRecord({ title: "Catatan Personal Hygiene (QC-027-CPH)", docCode: "QC-027-CPH", revision: "01", record: r })}
          onDelete={() => handleDelete(r.id)}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Screen Header */}
      <div className="print:hidden">
        <PageHeader
          title="Catatan Personal Hygiene (QC-027-CPH)"
          description="Pemeriksaan 8 indikator kebersihan personal karyawan produksi sesuai Form QC-027-CPH Revisi 01."
        >
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 select-none print:hidden">
              <input
                type="checkbox"
                checked={showSignature}
                onChange={(e) => setShowSignature(e.target.checked)}
                className="rounded border-slate-300"
              />
              Tampilkan Tanda Tangan
            </label>
            <Button variant="outline" size="sm" onClick={() => exportCPHExcel(checks, filterDate?.slice(0, 7))} className="gap-1.5 text-xs">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              Export Excel
            </Button>
            <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5 text-xs">
              <Printer className="w-4 h-4" />
              Cetak Dokumen CPH
            </Button>
            <Button size="sm" onClick={handleOpenDialog} className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white">
              <Plus className="w-4 h-4" />
              Catat Pemeriksaan Karyawan
            </Button>
          </div>
        </PageHeader>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print:hidden">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Diperiksa</p>
              <p className="text-2xl font-bold text-foreground mt-1">{checks.length} Orang</p>
            </div>
            <Users className="w-8 h-8 text-primary/40" />
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-emerald-500">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Lolos Hygiene (100% Taat)</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{passCount} Orang</p>
            </div>
            <CheckCircle2 className="w-8 h-8 text-emerald-500/40" />
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-red-500">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Penyimpangan / Perlu Koreksi</p>
              <p className="text-2xl font-bold text-red-600 mt-1">{failCount} Kasus</p>
            </div>
            <AlertTriangle className="w-8 h-8 text-red-500/40" />
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card className="print:hidden">
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <Input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="h-9 w-40 text-xs"
              />
            </div>
            <select
              value={filterLine}
              onChange={(e) => setFilterLine(e.target.value)}
              className="h-9 px-3 rounded-lg border border-border bg-white text-xs"
            >
              <option value="">Semua Lini Produksi</option>
              <option value="Gula Semut (Granulated)">Gula Semut (Granulated)</option>
              <option value="Gula Cair (Liquid Sugar)">Gula Cair (Liquid Sugar)</option>
              <option value="Virgin Coconut Oil (VCO)">Virgin Coconut Oil (VCO)</option>
              <option value="Ruang Packing">Ruang Packing</option>
              <option value="Ruang Oven">Ruang Oven</option>
            </select>
            {(filterDate || filterLine) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFilterDate("");
                  setFilterLine("");
                }}
                className="text-xs text-muted-foreground"
              >
                Reset Filter
              </Button>
            )}
          </div>
          <div className="text-xs text-muted-foreground">
            Menampilkan <span className="font-semibold text-foreground">{checks.length}</span> catatan
          </div>
        </CardContent>
      </Card>

      {/* Table in Screen Mode */}
      <div className="print:hidden">
        <DataTable
          columns={columns}
          data={checks}
          isLoading={loading}

        />
      </div>

      {/* Print View: Official CATATAN PERSONAL HYGIENE (QC-027-CPH Rev 01) */}
      <div className="hidden print:block font-serif text-black p-4 text-xs">
        <div className="border border-black p-2.5 mb-3 flex justify-between items-start">
          <div>
            {companyHeader.companyName && (
              <h1 className="text-base font-bold tracking-wider uppercase">{companyHeader.companyName}</h1>
            )}
            {companyHeader.certificationCodes && (
              <p className="text-[10px]">{companyHeader.certificationCodes}</p>
            )}
            <div className="mt-1 font-bold text-sm">CATATAN PERSONAL HYGIENE (CPH)</div>
          </div>
          <div className="text-right text-[10px] font-sans">
            <div><strong>Kode Form:</strong> QC-027-CPH</div>
            <div><strong>Revisi:</strong> 01</div>
            <div><strong>Kolom Hari Mingguan:</strong> M | S | S | R | K | J | S</div>
          </div>
        </div>

        <div className="flex justify-between items-center mb-3 text-[11px]">
          <div>
            <div><strong>Tanggal Pemeriksaan:</strong> {filterDate || new Date().toISOString().slice(0, 10)}</div>
            <div><strong>Lini Produksi / Ruang:</strong> {filterLine || "Seluruh Area Produksi"}</div>
          </div>
          <div className="text-right">
            <div><strong>Penanggung Jawab:</strong> {checks[0]?.picResponsible || "-"}</div>
            <div><strong>Monitoring QC:</strong> {checks[0]?.monitorName || checks[0]?.inspectorName || "Tim QC"}</div>
          </div>
        </div>

        <div className="erp-table-scroll">
        <table className="w-full border-collapse border border-black text-[10px]">
          <thead>
            <tr className="bg-gray-200 text-center">
              <th className="border border-black p-1.5 w-7" rowSpan={2}>No</th>
              <th className="border border-black p-1.5" rowSpan={2}>Nama Karyawan</th>
              <th className="border border-black p-1.5 w-16" rowSpan={2}>Lini / Hari (M-S-S-R-K-J-S)</th>
              <th className="border border-black p-1" colSpan={8}>8 Indikator Kebersihan Personal (✓ / ✗)</th>
              <th className="border border-black p-1.5 w-14" rowSpan={2}>Status</th>
              <th className="border border-black p-1.5" rowSpan={2}>Tindakan Perbaikan</th>
              <th className="border border-black p-1.5 w-16" rowSpan={2}>Paraf Monitoring</th>
            </tr>
            <tr className="bg-gray-100 text-center text-[9px]">
              <th className="border border-black p-1 w-10">Sehat</th>
              <th className="border border-black p-1 w-10">Baju Kerja</th>
              <th className="border border-black p-1 w-10">Sepatu Kerja</th>
              <th className="border border-black p-1 w-10">Tutup Rambut</th>
              <th className="border border-black p-1 w-10">Masker</th>
              <th className="border border-black p-1 w-10">Kuku/Tangan</th>
              <th className="border border-black p-1 w-10">Sarung Tangan</th>
              <th className="border border-black p-1 w-10">Tanpa Aksesoris</th>
            </tr>
          </thead>
          <tbody>
            {checks.length === 0 ? (
              <tr>
                <td colSpan={14} className="border border-black p-4 text-center italic">
                  Nihil data pemeriksaan pada tanggal terpilih
                </td>
              </tr>
            ) : (
              checks.map((c, idx) => (
                <tr key={c.id} className="text-center">
                  <td className="border border-black p-1">{idx + 1}</td>
                  <td className="border border-black p-1 text-left font-medium">{c.employeeName}</td>
                  <td className="border border-black p-1 text-[9px]">{c.line} ({c.checkDate})</td>
                  <td className="border border-black p-1">{c.healthFit ? "✓" : "✗"}</td>
                  <td className="border border-black p-1">{c.workWearClean ? "✓" : "✗"}</td>
                  <td className="border border-black p-1">{c.workShoesClean ? "✓" : "✗"}</td>
                  <td className="border border-black p-1">{c.hairNet ? "✓" : "✗"}</td>
                  <td className="border border-black p-1">{(c.maskClean ?? true) ? "✓" : "✗"}</td>
                  <td className="border border-black p-1">{c.nailsClean ? "✓" : "✗"}</td>
                  <td className="border border-black p-1">{(c.glovesClean ?? true) ? "✓" : "✗"}</td>
                  <td className="border border-black p-1">{c.noJewelry ? "✓" : "✗"}</td>
                  <td className="border border-black p-1 font-bold">
                    {c.isPassed ? "OK" : "TINDAKAN"}
                  </td>
                  <td className="border border-black p-1 text-left text-[9px]">{c.actionTaken || "-"}</td>
                  <td className="border border-black p-1 text-[9px]">✓ {(c.monitorName || c.inspectorName).split(" ")[0]}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>

        <div className="grid grid-cols-3 mt-8 pt-4 text-center text-xs gap-4">
          <div>
            <p>Paraf Pelaksana:</p>
            <div className="h-14 flex flex-col items-center justify-end font-bold underline">
              {showSignature && lookupSignature(cphSignatures, checks[0]?.picResponsible) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={lookupSignature(cphSignatures, checks[0]?.picResponsible) || ""}
                  alt=""
                  className="max-h-9 max-w-[120px] object-contain mb-0.5"
                />
              )}
              <span>( {checks[0]?.picResponsible || "....................."} )</span>
            </div>
            <p className="text-[10px] text-gray-600">Penanggung Jawab Area</p>
          </div>
          <div>
            <p>Paraf Monitoring (QC):</p>
            <div className="h-14 flex flex-col items-center justify-end font-bold underline">
              {showSignature && lookupSignature(cphSignatures, checks[0]?.monitorName || checks[0]?.inspectorName) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={lookupSignature(cphSignatures, checks[0]?.monitorName || checks[0]?.inspectorName) || ""}
                  alt=""
                  className="max-h-9 max-w-[120px] object-contain mb-0.5"
                />
              )}
              <span>( {checks[0]?.monitorName || checks[0]?.inspectorName || "Tim QC"} )</span>
            </div>
            <p className="text-[10px] text-gray-600">QC Inspector</p>
          </div>
          <div>
            <div>Diketahui Oleh (QA):</div>
            <div className="h-14 flex flex-col items-center justify-end font-bold underline">
              {showSignature && lookupSignature(cphSignatures, checks[0]?.qaVerifiedBy) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={lookupSignature(cphSignatures, checks[0]?.qaVerifiedBy) || ""}
                  alt=""
                  className="max-h-9 max-w-[120px] object-contain mb-0.5"
                />
              )}
              <span>( {checks[0]?.qaVerifiedBy || "QA"} )</span>
            </div>
            <p className="text-[10px] text-gray-600">Quality Assurance</p>
          </div>
        </div>
      </div>

      {/* Input Modal */}
      <GlobalModal
        open={isOpen}
        onOpenChange={setIsOpen}
        size="xl"
        title={<span className="flex items-center gap-2 text-base"><ShieldCheck className="w-5 h-5 text-emerald-600" />
              {editTarget ? "Edit Pemeriksaan Personal Hygiene (CPH)" : "Pemeriksaan Personal Hygiene Karyawan"}</span>}
      >

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Tanggal</label>
                <Input
                  type="date"
                  value={formData.checkDate}
                  onChange={(e) => setFormData({ ...formData, checkDate: e.target.value })}
                  className="mt-1 h-9 text-xs"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Shift</label>
                <select
                  value={formData.shift}
                  onChange={(e) => setFormData({ ...formData, shift: e.target.value })}
                  className={`mt-1 ${selectCls}`}
                >
                  <option value="Shift 1 (Pagi)">Shift 1 (Pagi 07:00 - 15:00)</option>
                  <option value="Shift 2 (Siang)">Shift 2 (Siang 15:00 - 23:00)</option>
                  <option value="Shift Lembur">Shift Lembur</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Nama Karyawan</label>
                <div className="mt-1">
                  <EmployeeSelect
                    value={formData.employeeName}
                    onChange={(v) => setFormData({ ...formData, employeeName: v })}
                    placeholder="-- Pilih Karyawan --"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Lini / Area Produksi</label>
                <select
                  value={formData.line}
                  onChange={(e) => setFormData({ ...formData, line: e.target.value })}
                  className={`mt-1 ${selectCls}`}
                >
                  <option value="Gula Semut (Granulated)">Gula Semut (Granulated)</option>
                  <option value="Gula Cair (Liquid Sugar)">Gula Cair (Liquid Sugar)</option>
                  <option value="Virgin Coconut Oil (VCO)">Virgin Coconut Oil (VCO)</option>
                  <option value="Ruang Packing">Ruang Packing</option>
                  <option value="Ruang Oven">Ruang Oven</option>
                  <option value="Gudang Bahan Baku">Gudang Bahan Baku</option>
                </select>
              </div>
            </div>

            {/* Checklist GMP 8 Indikator CPH */}
            <div className="border border-border rounded-lg p-3 bg-muted/20 space-y-2.5">
              <div className="text-xs font-semibold text-foreground mb-1 flex items-center justify-between">
                <span>8 Indikator Resmi QC-027-CPH Rev. 01:</span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${isFormCompliant ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                  {isFormCompliant ? "✓ MEMENUHI STANDAR" : "⚠ ADA PENYIMPANGAN"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="flex items-center gap-2 p-1.5 rounded hover:bg-muted/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.healthFit}
                    onChange={(e) => setFormData({ ...formData, healthFit: e.target.checked })}
                    className="rounded text-primary focus:ring-primary w-4 h-4"
                  />
                  <span>1. Kesehatan Karyawan (Sehat / Fit)</span>
                </label>

                <label className="flex items-center gap-2 p-1.5 rounded hover:bg-muted/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.workWearClean}
                    onChange={(e) => setFormData({ ...formData, workWearClean: e.target.checked })}
                    className="rounded text-primary focus:ring-primary w-4 h-4"
                  />
                  <span>2. Kebersihan Baju Kerja</span>
                </label>

                <label className="flex items-center gap-2 p-1.5 rounded hover:bg-muted/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.workShoesClean}
                    onChange={(e) => setFormData({ ...formData, workShoesClean: e.target.checked })}
                    className="rounded text-primary focus:ring-primary w-4 h-4"
                  />
                  <span>3. Kebersihan Sepatu Kerja</span>
                </label>

                <label className="flex items-center gap-2 p-1.5 rounded hover:bg-muted/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.hairNet}
                    onChange={(e) => setFormData({ ...formData, hairNet: e.target.checked })}
                    className="rounded text-primary focus:ring-primary w-4 h-4"
                  />
                  <span>4. Rambut Tertutup Rapi (Hairnet)</span>
                </label>

                <label className="flex items-center gap-2 p-1.5 rounded hover:bg-muted/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.maskClean ?? true}
                    onChange={(e) => setFormData({ ...formData, maskClean: e.target.checked })}
                    className="rounded text-primary focus:ring-primary w-4 h-4"
                  />
                  <span>5. Penggunaan Masker Bersih</span>
                </label>

                <label className="flex items-center gap-2 p-1.5 rounded hover:bg-muted/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.nailsClean}
                    onChange={(e) => setFormData({ ...formData, nailsClean: e.target.checked })}
                    className="rounded text-primary focus:ring-primary w-4 h-4"
                  />
                  <span>6. Kebersihan Tangan & Kuku</span>
                </label>

                <label className="flex items-center gap-2 p-1.5 rounded hover:bg-muted/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.glovesClean ?? true}
                    onChange={(e) => setFormData({ ...formData, glovesClean: e.target.checked })}
                    className="rounded text-primary focus:ring-primary w-4 h-4"
                  />
                  <span>7. Penggunaan Sarung Tangan</span>
                </label>

                <label className="flex items-center gap-2 p-1.5 rounded hover:bg-muted/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.noJewelry}
                    onChange={(e) => setFormData({ ...formData, noJewelry: e.target.checked })}
                    className="rounded text-primary focus:ring-primary w-4 h-4"
                  />
                  <span>8. Tidak Memakai Aksesoris</span>
                </label>
              </div>
            </div>

            {!isFormCompliant && (
              <div>
                <label className="text-xs font-semibold text-red-600">
                  Tindakan Perbaikan / Catatan Khusus (Wajib diisi jika tidak lolos)
                </label>
                <Input
                  placeholder="Misal: Diberikan masker & hairnet baru / Disuruh ganti sandal produksi"
                  value={formData.actionTaken}
                  onChange={(e) => setFormData({ ...formData, actionTaken: e.target.value })}
                  className="mt-1 h-9 text-xs border-red-300"
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Penanggung Jawab / Pelaksana</label>
                <div className="mt-1">
                  <EmployeeSelect
                    value={formData.picResponsible || ""}
                    onChange={(v) => setFormData({ ...formData, picResponsible: v })}
                    placeholder="-- Pilih PJ Area --"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Petugas Monitoring (QC)</label>
                <div className="mt-1">
                  <EmployeeSelect
                    value={formData.inspectorName || ""}
                    onChange={(v) => setFormData({ ...formData, inspectorName: v, monitorName: v })}
                    placeholder="-- Pilih Petugas QC --"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Diverifikasi QA</label>
                <div className="mt-1">
                  <EmployeeSelect
                    value={formData.qaVerifiedBy || ""}
                    onChange={(v) => setFormData({ ...formData, qaVerifiedBy: v })}
                    placeholder="-- Pilih QA (opsional) --"
                  />
                </div>
              </div>
            </div>

            {editTarget && (
              <AuditTrailPanel
                createdAt={editTarget.createdAt}
                createdBy={editTarget.createdBy}
                updatedAt={editTarget.updatedAt}
                updatedBy={editTarget.updatedBy}
                documentStatus={editTarget.documentStatus}
                postedAt={editTarget.postedAt}
                postedBy={editTarget.postedBy}
                isOverrideMode={isDocumentFinal(editTarget.documentStatus)}
              />
            )}

            <GlobalModalFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)} disabled={isSubmitting}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                {isSubmitting ? "Menyimpan..." : editTarget ? "Simpan Perubahan" : "Simpan Draft"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
