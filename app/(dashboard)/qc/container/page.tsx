"use client";

import * as React from "react";
import { SupplierSelect, ListSelect, EmployeeSelect } from "@/components/qc/master-pickers";
import Link from "next/link";
import {
  Truck,
  Plus,
  Download,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldCheck,
  Container,
  Clock,
  Sparkles,
  Lock,
  Eye,
  Droplets,
  Layers,
  Printer,
  FileText,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  qcApi,
  ContainerChecklistItem,
  CreateContainerChecklistInput,
} from "@/lib/api/qc";
import { packingListsApi, PackingList } from "@/lib/api/sales";
import { SearchSelect } from "@/components/ui/search-select";
import { printQcRecord } from "@/lib/utils/print-qc-record";
import { exportCCOExcel } from "@/lib/utils/export-wip-excel";
import { formatActionError } from "@/lib/utils/error-message";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";

// Pilihan checklist. Nilai selain nilai baik (aman / bersih / rapat) dihitung sebagai temuan di backend.
const SECURITY_OPTIONS = [
  { value: "aman", label: "Aman (Bebas temuan)" },
  { value: "mencurigakan", label: "Mencurigakan" },
  { value: "ada_barang_asing", label: "Ada barang asing" },
];
const CLEAN_OPTIONS = [
  { value: "bersih", label: "Bersih" },
  { value: "kotor", label: "Kotor" },
  { value: "basah", label: "Basah / Lembap" },
  { value: "berbau", label: "Berbau" },
  { value: "berkarat", label: "Berkarat" },
  { value: "na", label: "N/A" },
];
const HOLE_OPTIONS = [
  { value: "rapat", label: "Rapat / Kedap" },
  { value: "bocor", label: "Bocor / Celah" },
  { value: "berlubang", label: "Berlubang" },
  { value: "robek", label: "Robek / Sobek" },
  { value: "penyok", label: "Penyok / Rusak" },
];

const defaultContainerForm = (): CreateContainerChecklistInput => ({
  checkDate: new Date().toISOString().slice(0, 10),
  idCardType: "SIM",
  idCardNumber: "",
  driverName: "",
  birthDetails: "",
  gender: "Laki-laki",
  address: "",
  religion: "Islam",
  maritalStatus: "Menikah",
  cardValidity: "",
  transporterCompany: "",
  vehicleLicensePlate: "",
  containerName: "",
  containerNumber: "",
  containerSize: "20ft",
  sealNumber: "",
  shippingInstructionNo: "",
  eirNumber: "",
  erNumber: "",
  cabinAreaStatus: "aman",
  underVehicleStatus: "aman",
  insideContainerStatus: "aman",
  suspiciousNotes: "",
  floorCleanliness: "bersih",
  rightWallCleanliness: "bersih",
  leftWallCleanliness: "bersih",
  roofCleanliness: "bersih",
  doorCleanliness: "bersih",
  tarpCleanliness: "bersih",
  cleanlinessNotes: "",
  floorHoleStatus: "rapat",
  rightWallHoleStatus: "rapat",
  leftWallHoleStatus: "rapat",
  roofHoleStatus: "rapat",
  doorHoleStatus: "rapat",
  holeNotes: "",
  sealTime: "",
  capTime: "",
  departureTime: "",
  palletDetails: "",
  shipmentDestination: "",
  inspectorQc: "",
  verifierQa: "",
  notes: "",
});

const DESTINATION_PORTS = [
  "Rotterdam, Netherlands",
  "Hamburg, Germany",
  "Antwerp, Belgium",
  "Felixstowe, United Kingdom",
  "Los Angeles, USA",
  "Long Beach, USA",
  "New York, USA",
  "Vancouver, Canada",
  "Sydney, Australia",
  "Melbourne, Australia",
  "Tokyo, Japan",
  "Yokohama, Japan",
  "Busan, South Korea",
  "Shanghai, China",
  "Hong Kong",
  "Singapore",
  "Port Klang, Malaysia",
  "Jebel Ali, UAE",
  "Tanjung Priok, Jakarta, Indonesia",
  "Tanjung Perak, Surabaya, Indonesia",
];

/** Old records may hold free text, which a date input would blank out. */
const isDateValue = (v?: string) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v);

export default function QCContainerPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const [reports, setReports] = React.useState<ContainerChecklistItem[]>([]);
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [decisionFilter, setDecisionFilter] = React.useState<string>("");
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);

  // Dialog state
  const [isOpen, setIsOpen] = React.useState<boolean>(false);
  const [editTarget, setEditTarget] = React.useState<ContainerChecklistItem | null>(null);
  const [postingId, setPostingId] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState<"driver" | "container" | "security" | "cleanliness" | "leak" | "time">("driver");

  // Form State
  const [formData, setFormData] = React.useState<CreateContainerChecklistInput>(defaultContainerForm());
  const [packingLists, setPackingLists] = React.useState<PackingList[]>([]);
  const [selectedPlId, setSelectedPlId] = React.useState("");

  React.useEffect(() => {
    if (!isOpen || editTarget) return;
    packingListsApi
      .list({ perPage: 100 })
      .then((res) => setPackingLists((res.data || []).filter((pl) => pl.status !== "cancelled")))
      .catch(() => undefined);
  }, [isOpen, editTarget]);

  const applyPackingList = (plId: string) => {
    setSelectedPlId(plId);
    const pl = packingLists.find((x) => x.id === plId);
    if (!pl) return;
    setFormData((f) => ({
      ...f,
      containerNumber: pl.containerNumber || f.containerNumber,
      sealNumber: pl.sealNumber || f.sealNumber,
      shipmentDestination: pl.destination || pl.unloadingPort || f.shipmentDestination,
      checkDate: f.checkDate || pl.issueDate?.slice(0, 10) || f.checkDate,
    }));
  };

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await qcApi.listContainerChecklists({
        containerNo: searchQuery || undefined,
        decision: decisionFilter || undefined,
      });
      if (res.data) {
        setReports(res.data);
      }
    } catch (err) {
      console.error("Gagal memuat data CCO:", err);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, decisionFilter]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleChange = (field: keyof CreateContainerChecklistInput, val: any) => {
    setFormData((prev) => ({ ...prev, [field]: val }));
  };

  const handleOpenCreate = () => {
    setEditTarget(null);
    setSelectedPlId("");
    setFormData(defaultContainerForm());
    setActiveTab("driver");
    setIsOpen(true);
  };

  const handleOpenEdit = (r: ContainerChecklistItem) => {
    setEditTarget(r);
    setFormData({
      checkDate: r.checkDate,
      idCardType: r.idCardType || "SIM",
      idCardNumber: r.idCardNumber || "",
      driverName: r.driverName,
      birthDetails: r.birthDetails || "",
      gender: r.gender || "Laki-laki",
      address: r.address || "",
      religion: r.religion || "",
      maritalStatus: r.maritalStatus || "",
      cardValidity: r.cardValidity || "",
      transporterCompany: r.transporterCompany || "",
      vehicleLicensePlate: r.vehicleLicensePlate || "",
      containerName: r.containerName,
      containerNumber: r.containerNumber,
      containerSize: r.containerSize,
      sealNumber: r.sealNumber,
      shippingInstructionNo: r.shippingInstructionNo || "",
      eirNumber: r.eirNumber || "",
      erNumber: r.erNumber || "",
      cabinAreaStatus: r.cabinAreaStatus,
      underVehicleStatus: r.underVehicleStatus,
      insideContainerStatus: r.insideContainerStatus,
      suspiciousNotes: r.suspiciousNotes || "",
      floorCleanliness: r.floorCleanliness,
      rightWallCleanliness: r.rightWallCleanliness,
      leftWallCleanliness: r.leftWallCleanliness,
      roofCleanliness: r.roofCleanliness,
      doorCleanliness: r.doorCleanliness,
      tarpCleanliness: r.tarpCleanliness || "na",
      cleanlinessNotes: r.cleanlinessNotes || "",
      floorHoleStatus: r.floorHoleStatus,
      rightWallHoleStatus: r.rightWallHoleStatus,
      leftWallHoleStatus: r.leftWallHoleStatus,
      roofHoleStatus: r.roofHoleStatus,
      doorHoleStatus: r.doorHoleStatus,
      holeNotes: r.holeNotes || "",
      sealTime: r.sealTime || "",
      capTime: r.capTime || "",
      departureTime: r.departureTime || "",
      palletDetails: r.palletDetails || "",
      shipmentDestination: r.shipmentDestination || "",
      inspectorQc: r.inspectorQc,
      verifierQa: r.verifierQa,
      notes: r.notes || "",
    });
    setActiveTab("driver");
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (editTarget) {
        await qcApi.updateContainerChecklist(editTarget.id, formData);
      } else {
        await qcApi.createContainerChecklist(formData);
      }
      setIsOpen(false);
      setEditTarget(null);
      await loadData();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan Checklist Container CCO", err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePost = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postContainerChecklist(id);
      await loadData();
    } catch (err) {
      await alert(formatActionError("Gagal memposting Checklist Container CCO", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Checklist Container",
      message: "Hapus catatan Checklist Container (CCO) ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteContainerChecklist(id);
      await loadData();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus Checklist Container CCO", err));
    }
  };

  // Metrics
  const passedCount = reports.filter((r) => r.overallDecision === "lolos").length;
  const rejectedCount = reports.filter((r) => r.overallDecision === "ditolak").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Checklist Container (CCO)"
        description="Formulir resmi QC-008-CCO.02 verifikasi kelayakan armada kontainer ekspor: identitas sopir, kebersihan 5 sisi, uji kedap lubang cahaya, dan penguncian segel resmi"
      >
        <div className="flex gap-2">
          <Button onClick={handleOpenCreate} className="gap-2 bg-blue-700 hover:bg-blue-800 text-white">
            <Plus className="h-4 w-4" />
            Checklist Kontainer Baru
          </Button>
        </div>
      </PageHeader>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-blue-600">
          <CardContent className="pt-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Total Kontainer Diperiksa</p>
              <h3 className="text-2xl font-bold mt-1 text-blue-800">{reports.length} <span className="text-sm font-normal">Kontainer</span></h3>
            </div>
            <div className="p-3 bg-blue-50 rounded-full text-blue-700">
              <Container className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-emerald-500">
          <CardContent className="pt-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Lolos & Layak Muat (Stuffing)</p>
              <h3 className="text-2xl font-bold mt-1 text-emerald-700">{passedCount} <span className="text-sm font-normal">Lolos</span></h3>
            </div>
            <div className="p-3 bg-emerald-50 rounded-full text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-red-500">
          <CardContent className="pt-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Ditolak (Bocor / Kotor)</p>
              <h3 className="text-2xl font-bold mt-1 text-red-700">{rejectedCount} <span className="text-sm font-normal">Reject</span></h3>
            </div>
            <div className="p-3 bg-red-50 rounded-full text-red-600">
              <XCircle className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-purple-500">
          <CardContent className="pt-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Tingkat Kelayakan Armada</p>
              <h3 className="text-2xl font-bold mt-1 text-purple-700">
                {reports.length > 0 ? Math.round((passedCount / reports.length) * 100) : 100}%
              </h3>
            </div>
            <div className="p-3 bg-purple-50 rounded-full text-purple-600">
              <ShieldCheck className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
            <div className="flex flex-1 gap-2 w-full md:w-auto">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cari nomor kontainer atau dokumen CCO..."
                  className="pl-8"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <select
                className="border rounded-md px-3 text-sm bg-background"
                value={decisionFilter}
                onChange={(e) => setDecisionFilter(e.target.value)}
              >
                <option value="">Semua Keputusan</option>
                <option value="lolos">Lolos (Layak Stuffing)</option>
                <option value="ditolak">Ditolak (Reject Armada)</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b text-xs text-muted-foreground uppercase">
                <tr>
                  <th className="py-3 px-4 text-left">No. CCO</th>
                  <th className="py-3 px-4 text-left">Tgl Periksa</th>
                  <th className="py-3 px-4 text-left">Kontainer & Ukuran</th>
                  <th className="py-3 px-4 text-left">Nomor Seal / CAP</th>
                  <th className="py-3 px-4 text-left">Pengemudi & Nopol</th>
                  <th className="py-3 px-4 text-left">Tujuan Pengiriman</th>
                  <th className="py-3 px-4 text-center">Hasil Inspeksi</th>
                  <th className="py-3 px-4 text-center">Keputusan</th>
                  <th className="py-3 px-4 text-left">Status Dok</th>
                  <th className="py-3 px-4 text-left">Audit Trail</th>
                  <th className="py-3 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {isLoading ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-muted-foreground">
                      Memuat checklist container...
                    </td>
                  </tr>
                ) : reports.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-muted-foreground">
                      Belum ada dokumen Checklist Container (QC-008-CCO.02) yang dicatat.
                    </td>
                  </tr>
                ) : (
                  reports.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/30">
                      <td className="py-3 px-4 font-mono font-medium text-blue-700">
                        {r.documentNo}
                      </td>
                      <td className="py-3 px-4 font-medium">{r.checkDate}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold">{r.containerNumber}</div>
                        <div className="text-xs text-muted-foreground">{r.containerName} ({r.containerSize})</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-xs">
                        {r.sealNumber}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-xs">{r.driverName}</div>
                        <div className="text-xs text-muted-foreground">{r.vehicleLicensePlate} - {r.transporterCompany}</div>
                      </td>
                      <td className="py-3 px-4 text-xs max-w-[180px] truncate">
                        {r.shipmentDestination}
                      </td>
                      <td className="py-3 px-4 text-center text-xs">
                        <span className={r.insideContainerStatus === "aman" ? "text-emerald-600 font-medium" : "text-red-500 font-bold"}>
                          Keamanan: {r.insideContainerStatus === "aman" ? "✓" : "✗"}
                        </span>
                        <br />
                        {(() => {
                          const holes = [r.floorHoleStatus, r.rightWallHoleStatus, r.leftWallHoleStatus, r.roofHoleStatus, r.doorHoleStatus];
                          const bad = holes.filter((h) => h && h !== "rapat");
                          return (
                            <span className={bad.length === 0 ? "text-emerald-600 font-medium" : "text-red-500 font-bold"}>
                              Kedap: {bad.length === 0 ? "✓" : `✗ ${bad[0]}`}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {r.overallDecision === "lolos" ? (
                          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                            <CheckCircle2 className="h-3 w-3" /> LAYAK MUAT
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-red-50 text-red-700 font-bold">
                            <XCircle className="h-3 w-3" /> DITOLAK
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <DocumentLockBadge status={r.documentStatus} postedBy={r.postedBy} postedAt={r.postedAt} />
                      </td>
                      <td className="py-3 px-4">
                        <AuditTrailCell
                          createdAt={r.createdAt}
                          createdBy={r.createdBy}
                          updatedAt={r.updatedAt}
                          updatedBy={r.updatedBy}
                        />
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 text-xs"
                            onClick={() => exportCCOExcel(r)}
                          >
                            <Download className="h-3.5 w-3.5" />
                            Excel
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 text-xs"
                            title="Cetak / simpan sebagai PDF"
                            onClick={() => printQcRecord({ title: "Checklist Container (QC-008-CCO)", docCode: "QC-008-CCO", revision: "02", record: r })}
                          >
                            <Printer className="h-3.5 w-3.5" />
                            PDF
                          </Button>
                          {r.overallDecision === "lolos" && (
                            <Button
                              asChild
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1 text-xs border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                              title="Buat Surat Jalan dari CCO ini"
                            >
                              <Link href={`/sales/deliveries?ccoId=${r.id}`}>
                                <FileText className="h-3.5 w-3.5" />
                                Surat Jalan
                              </Link>
                            </Button>
                          )}
                          <DocumentRowActions
                            status={r.documentStatus}
                            posting={postingId === r.id}
                            onPost={() => handlePost(r.id)}
                            onEdit={() => handleOpenEdit(r)}
                            onDelete={() => handleDelete(r.id)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Dialog Input CCO */}
      <GlobalModal
        open={isOpen}
        onOpenChange={setIsOpen}
        size="4xl"
        bodyClassName="space-y-4"
        title={<span className="flex items-center gap-2"><Truck className="h-5 w-5 text-blue-700" />
              {editTarget ? `Edit Checklist Container (${editTarget.documentNo})` : "Checklist Container (QC-008-CCO. 02)"}</span>}
      >

          {/* Navigation Tabs */}
          {!editTarget && packingLists.length > 0 && (
            <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3 space-y-1 text-xs">
              <label className="font-semibold text-sky-900 block">Tarik dari Packing List (PL) — Opsional</label>
              <SearchSelect
                value={selectedPlId}
                onChange={(e) => applyPackingList(e.target.value)}
                className="w-full h-9 rounded-md border border-sky-300 bg-white px-3 text-xs"
              >
                <option value="">— Isi manual atau pilih Packing List —</option>
                {packingLists.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.number} · {pl.customerName} {pl.containerNumber ? `(${pl.containerNumber})` : ""}
                  </option>
                ))}
              </SearchSelect>
              <p className="text-[10px] text-sky-800">Otomatis mengisi nomor kontainer, nomor seal, dan tujuan pengiriman.</p>
            </div>
          )}

          <div className="flex border-b text-xs font-medium space-x-1 overflow-x-auto pb-1">
            <button
              type="button"
              className={`px-3 py-1.5 rounded-t-md transition-colors ${
                activeTab === "driver" ? "bg-primary text-primary-foreground font-bold" : "hover:bg-muted text-muted-foreground"
              }`}
              onClick={() => setActiveTab("driver")}
            >
              1. Pengemudi & Truk
            </button>
            <button
              type="button"
              className={`px-3 py-1.5 rounded-t-md transition-colors ${
                activeTab === "container" ? "bg-primary text-primary-foreground font-bold" : "hover:bg-muted text-muted-foreground"
              }`}
              onClick={() => setActiveTab("container")}
            >
              2. Data Kontainer
            </button>
            <button
              type="button"
              className={`px-3 py-1.5 rounded-t-md transition-colors ${
                activeTab === "security" ? "bg-primary text-primary-foreground font-bold" : "hover:bg-muted text-muted-foreground"
              }`}
              onClick={() => setActiveTab("security")}
            >
              3. Barang Mencurigakan
            </button>
            <button
              type="button"
              className={`px-3 py-1.5 rounded-t-md transition-colors ${
                activeTab === "cleanliness" ? "bg-primary text-primary-foreground font-bold" : "hover:bg-muted text-muted-foreground"
              }`}
              onClick={() => setActiveTab("cleanliness")}
            >
              4. Kebersihan 5 Sisi
            </button>
            <button
              type="button"
              className={`px-3 py-1.5 rounded-t-md transition-colors ${
                activeTab === "leak" ? "bg-primary text-primary-foreground font-bold" : "hover:bg-muted text-muted-foreground"
              }`}
              onClick={() => setActiveTab("leak")}
            >
              5. Uji Lubang / Celah
            </button>
            <button
              type="button"
              className={`px-3 py-1.5 rounded-t-md transition-colors ${
                activeTab === "time" ? "bg-primary text-primary-foreground font-bold" : "hover:bg-muted text-muted-foreground"
              }`}
              onClick={() => setActiveTab("time")}
            >
              6. Waktu & Verifikasi
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {/* Tab 1: Driver */}
            {activeTab === "driver" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-medium">Tgl Periksa</label>
                    <Input
                      type="date"
                      className="mt-1"
                      value={formData.checkDate}
                      onChange={(e) => handleChange("checkDate", e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Jenis Identitas</label>
                    <select
                      className="w-full mt-1 border rounded px-3 py-1.5 text-sm bg-background"
                      value={formData.idCardType}
                      onChange={(e) => handleChange("idCardType", e.target.value)}
                    >
                      <option value="SIM">SIM</option>
                      <option value="KTP">KTP</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium">Nomor Identitas</label>
                    <Input
                      className="mt-1"
                      value={formData.idCardNumber}
                      onChange={(e) => handleChange("idCardNumber", e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-medium">Nama Lengkap Pengemudi</label>
                    <Input
                      className="mt-1"
                      value={formData.driverName}
                      onChange={(e) => handleChange("driverName", e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">TTL (Tempat, Tgl Lahir)</label>
                    <Input
                      className="mt-1"
                      value={formData.birthDetails}
                      onChange={(e) => handleChange("birthDetails", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Nomor Polisi Truk</label>
                    <Input
                      className="mt-1 font-mono font-bold"
                      value={formData.vehicleLicensePlate}
                      onChange={(e) => handleChange("vehicleLicensePlate", e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium">Asal Perusahaan (Transporter)</label>
                    <div className="mt-1"><SupplierSelect value={formData.transporterCompany} onChange={(v) => handleChange("transporterCompany", v)} placeholder="-- Pilih Vendor (Master Vendor) --" required /></div>
                  </div>
                  <div>
                    <label className="text-xs font-medium">Masa Berlaku SIM / KTP</label>
                    <Input
                      type={isDateValue(formData.cardValidity) ? "date" : "text"}
                      className="mt-1"
                      value={formData.cardValidity}
                      onChange={(e) => handleChange("cardValidity", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Container */}
            {activeTab === "container" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-medium">Nama Kontainer / Pelayaran</label>
                    <Input
                      placeholder="Maersk Line / MSC..."
                      className="mt-1"
                      value={formData.containerName}
                      onChange={(e) => handleChange("containerName", e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Nomor Kontainer</label>
                    <Input
                      placeholder="MSKU9182391"
                      className="mt-1 font-mono font-bold"
                      value={formData.containerNumber}
                      onChange={(e) => handleChange("containerNumber", e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Ukuran Kontainer</label>
                    <select
                      className="w-full mt-1 border rounded px-3 py-1.5 text-sm bg-background"
                      value={formData.containerSize}
                      onChange={(e) => handleChange("containerSize", e.target.value)}
                    >
                      <option value="20ft">20 Feet</option>
                      <option value="40ft">40 Feet</option>
                      <option value="40ft HC">40 Feet High Cube (HC)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-medium">Nomor Seal / CAP</label>
                    <Input
                      placeholder="ML-ID-918201"
                      className="mt-1 font-mono font-bold"
                      value={formData.sealNumber}
                      onChange={(e) => handleChange("sealNumber", e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Shipping Instruction (SI)</label>
                    <Input
                      className="mt-1"
                      value={formData.shippingInstructionNo}
                      onChange={(e) => handleChange("shippingInstructionNo", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">EIR / No. E/R</label>
                    <Input
                      className="mt-1"
                      value={formData.eirNumber}
                      onChange={(e) => handleChange("eirNumber", e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium">Tujuan Pengiriman</label>
                    <div className="mt-1"><ListSelect values={DESTINATION_PORTS} value={formData.shipmentDestination} onChange={(v) => handleChange("shipmentDestination", v)} placeholder="-- Pilih Pelabuhan Tujuan --" required /></div>
                  </div>
                  <div>
                    <label className="text-xs font-medium">Rincian Pallet</label>
                    <Input
                      placeholder="10 Pallet Kayu Fumigasi ISPM 15..."
                      className="mt-1"
                      value={formData.palletDetails}
                      onChange={(e) => handleChange("palletDetails", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Tab 3: Security */}
            {activeTab === "security" && (
              <div className="space-y-4">
                <div className="p-3 bg-amber-50 rounded border border-amber-200 text-xs text-amber-800">
                  <strong>Catatan Keamanan:</strong> Barang mencurigakan adalah barang/komoditas yang tidak mendukung kedatangan bahan baku (bahan kimia berbahaya, narkotika, dan barang yang tidak tertera dalam surat pengantar).
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3 border rounded-lg">
                    <label className="text-xs font-bold">Ruang Kemudi</label>
                    <select
                      className="w-full mt-1 border rounded px-3 py-1.5 text-sm bg-background font-medium"
                      value={formData.cabinAreaStatus}
                      onChange={(e) => handleChange("cabinAreaStatus", e.target.value)}
                    >
                      {SECURITY_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="p-3 border rounded-lg">
                    <label className="text-xs font-bold">Bagian Bawah Kendaraan</label>
                    <select
                      className="w-full mt-1 border rounded px-3 py-1.5 text-sm bg-background font-medium"
                      value={formData.underVehicleStatus}
                      onChange={(e) => handleChange("underVehicleStatus", e.target.value)}
                    >
                      {SECURITY_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="p-3 border rounded-lg">
                    <label className="text-xs font-bold">Bagian Dalam Kontainer</label>
                    <select
                      className="w-full mt-1 border rounded px-3 py-1.5 text-sm bg-background font-medium"
                      value={formData.insideContainerStatus}
                      onChange={(e) => handleChange("insideContainerStatus", e.target.value)}
                    >
                      {SECURITY_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium">Catatan Temuan Keamanan</label>
                  <Input
                    className="mt-1"
                    placeholder="Bebas temuan..."
                    value={formData.suspiciousNotes}
                    onChange={(e) => handleChange("suspiciousNotes", e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* Tab 4: Cleanliness */}
            {activeTab === "cleanliness" && (
              <div className="space-y-4">
                <div className="p-3 bg-blue-50 rounded border border-blue-200 text-xs text-blue-800">
                  <strong>Standar Kebersihan Kontainer:</strong> Kondisi kendaraan tidak terdapat kotoran berupa cairan, noda oli, atau padatan yang dapat mengontaminasi produk pangan.
                </div>

                <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
                  <div className="p-2 border rounded">
                    <label className="text-xs font-bold">Lantai</label>
                    <select
                      className="w-full mt-1 border rounded px-2 py-1 text-xs bg-background"
                      value={formData.floorCleanliness}
                      onChange={(e) => handleChange("floorCleanliness", e.target.value)}
                    >
                      {CLEAN_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="p-2 border rounded">
                    <label className="text-xs font-bold">Dinding Kanan</label>
                    <select
                      className="w-full mt-1 border rounded px-2 py-1 text-xs bg-background"
                      value={formData.rightWallCleanliness}
                      onChange={(e) => handleChange("rightWallCleanliness", e.target.value)}
                    >
                      {CLEAN_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="p-2 border rounded">
                    <label className="text-xs font-bold">Dinding Kiri</label>
                    <select
                      className="w-full mt-1 border rounded px-2 py-1 text-xs bg-background"
                      value={formData.leftWallCleanliness}
                      onChange={(e) => handleChange("leftWallCleanliness", e.target.value)}
                    >
                      {CLEAN_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="p-2 border rounded">
                    <label className="text-xs font-bold">Atap</label>
                    <select
                      className="w-full mt-1 border rounded px-2 py-1 text-xs bg-background"
                      value={formData.roofCleanliness}
                      onChange={(e) => handleChange("roofCleanliness", e.target.value)}
                    >
                      {CLEAN_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="p-2 border rounded">
                    <label className="text-xs font-bold">Pintu</label>
                    <select
                      className="w-full mt-1 border rounded px-2 py-1 text-xs bg-background"
                      value={formData.doorCleanliness}
                      onChange={(e) => handleChange("doorCleanliness", e.target.value)}
                    >
                      {CLEAN_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="p-2 border rounded">
                    <label className="text-xs font-bold">Terpal</label>
                    <select
                      className="w-full mt-1 border rounded px-2 py-1 text-xs bg-background"
                      value={formData.tarpCleanliness || "na"}
                      onChange={(e) => handleChange("tarpCleanliness", e.target.value)}
                    >
                      {CLEAN_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium">Catatan Kebersihan</label>
                  <Input
                    className="mt-1"
                    placeholder="Bebas bau dan kotoran..."
                    value={formData.cleanlinessNotes}
                    onChange={(e) => handleChange("cleanlinessNotes", e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* Tab 5: Leak Test */}
            {activeTab === "leak" && (
              <div className="space-y-4">
                <div className="p-3 bg-purple-50 rounded border border-purple-200 text-xs text-purple-800">
                  <strong>Uji Lubang (Celah Cahaya & Air):</strong> Dilakukan saat posisi DUA PINTU TERTUTUP RAPAT dari dalam kontainer. Tidak boleh ada celah atau titik sinar tembus.
                </div>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                  <div className="p-2 border rounded">
                    <label className="text-xs font-bold">Lantai</label>
                    <select
                      className="w-full mt-1 border rounded px-2 py-1 text-xs bg-background"
                      value={formData.floorHoleStatus}
                      onChange={(e) => handleChange("floorHoleStatus", e.target.value)}
                    >
                      {HOLE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="p-2 border rounded">
                    <label className="text-xs font-bold">Dinding Kanan</label>
                    <select
                      className="w-full mt-1 border rounded px-2 py-1 text-xs bg-background"
                      value={formData.rightWallHoleStatus}
                      onChange={(e) => handleChange("rightWallHoleStatus", e.target.value)}
                    >
                      {HOLE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="p-2 border rounded">
                    <label className="text-xs font-bold">Dinding Kiri</label>
                    <select
                      className="w-full mt-1 border rounded px-2 py-1 text-xs bg-background"
                      value={formData.leftWallHoleStatus}
                      onChange={(e) => handleChange("leftWallHoleStatus", e.target.value)}
                    >
                      {HOLE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="p-2 border rounded">
                    <label className="text-xs font-bold">Atap</label>
                    <select
                      className="w-full mt-1 border rounded px-2 py-1 text-xs bg-background"
                      value={formData.roofHoleStatus}
                      onChange={(e) => handleChange("roofHoleStatus", e.target.value)}
                    >
                      {HOLE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="p-2 border rounded">
                    <label className="text-xs font-bold">Pintu</label>
                    <select
                      className="w-full mt-1 border rounded px-2 py-1 text-xs bg-background"
                      value={formData.doorHoleStatus}
                      onChange={(e) => handleChange("doorHoleStatus", e.target.value)}
                    >
                      {HOLE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium">Catatan Uji Lubang</label>
                  <Input
                    className="mt-1"
                    placeholder="Semua sisi kedap..."
                    value={formData.holeNotes}
                    onChange={(e) => handleChange("holeNotes", e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* Tab 6: Timestamps & Verification */}
            {activeTab === "time" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-medium">Jam Disegel</label>
                    <Input
                      type="time"
                      className="mt-1"
                      value={formData.sealTime}
                      onChange={(e) => handleChange("sealTime", e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium">Jam Dipasang CAP</label>
                    <Input
                      type="time"
                      className="mt-1"
                      value={formData.capTime}
                      onChange={(e) => handleChange("capTime", e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium">Jam Berangkat Truk</label>
                    <Input
                      type="time"
                      className="mt-1"
                      value={formData.departureTime}
                      onChange={(e) => handleChange("departureTime", e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium">Pemeriksa QC (Dibuat Oleh)</label>
                    <div className="mt-1"><EmployeeSelect value={formData.inspectorQc} onChange={(v) => handleChange("inspectorQc", v)} required /></div>
                  </div>

                  <div>
                    <label className="text-xs font-medium">Verifikator QA (Diverifikasi Oleh)</label>
                    <div className="mt-1"><EmployeeSelect value={formData.verifierQa} onChange={(v) => handleChange("verifierQa", v)} required /></div>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium">Catatan Akhir</label>
                  <Input
                    className="mt-1"
                    placeholder="Kontainer siap berangkat..."
                    value={formData.notes}
                    onChange={(e) => handleChange("notes", e.target.value)}
                  />
                </div>
              </div>
            )}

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

            <GlobalModalFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting} className="bg-blue-700 hover:bg-blue-800 text-white">
                {isSubmitting ? "Menyimpan..." : editTarget ? "Simpan Perubahan" : "Simpan Draft CCO"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
