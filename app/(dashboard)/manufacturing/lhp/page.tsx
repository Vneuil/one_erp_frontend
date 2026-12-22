"use client";

import * as React from "react";
import {
  PackageCheck,
  Plus,
  Download,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  ArrowRight,
  Boxes,
  Weight,
  Sparkles,
  Trash2,
  FileSpreadsheet,
  Printer,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  manufacturingApi,
  ProductionOutputReportItem,
  CreateLHPInput,
  CreateLHPItemInput,
} from "@/lib/api/manufacturing";
import { qcApi, FinishedGoodsInspectionItem } from "@/lib/api/qc";
import { exportLHPExcel, printLHPDocument } from "@/lib/utils/export-wip-excel";
import { formatActionError } from "@/lib/utils/error-message";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";

export default function ManufacturingLHPPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const [reports, setReports] = React.useState<ProductionOutputReportItem[]>([]);
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [statusFilter, setStatusFilter] = React.useState<string>("");
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);
  const [pjdLogs, setPjdLogs] = React.useState<FinishedGoodsInspectionItem[]>([]);

  React.useEffect(() => {
    qcApi.listFinishedGoodsLogs?.({}).then((res) => setPjdLogs(res.data || [])).catch(() => {});
  }, []);

  // Dialog state
  const [isOpen, setIsOpen] = React.useState<boolean>(false);
  const [editTarget, setEditTarget] = React.useState<ProductionOutputReportItem | null>(null);
  const [postingId, setPostingId] = React.useState<string | null>(null);

  // Form State
  const [fairtradeStatus, setFairtradeStatus] = React.useState<string>("NON FAIRTRADE");
  const [certifications, setCertifications] = React.useState<string>("ORGANIC EU, USDA, JAS");
  const [packingDate, setPackingDate] = React.useState<string>(new Date().toISOString().slice(0, 10));
  const [packingStartTime, setPackingStartTime] = React.useState<string>("08:00");
  const [packingEndTime, setPackingEndTime] = React.useState<string>("16:30");
  const [productionPic, setProductionPic] = React.useState<string>("");
  const [adminPic, setAdminPic] = React.useState<string>("");
  const [evaluationNotes, setEvaluationNotes] = React.useState<string>("");
  const [notes, setNotes] = React.useState<string>("");

  const [items, setItems] = React.useState<CreateLHPItemInput[]>([
    {
      itemNo: 1,
      rawMaterialCode: "RM-GSO-01",
      productName: "Organic Coconut Sugar 25kg",
      batchNo: "BATCH-202611-001",
      unitPcs: 40,
      primaryPackagingType: "Plastik PE Food Grade",
      primaryPackagingCode: "PE-25KG",
      secondaryPackagingType: "Sak Kertas Kraft",
      secondaryPackagingCode: "SAK-KRAFT-01",
      weightPerPackKg: 25.0,
      totalWeightKg: 1000.0,
      stickerNo: "STK-001 s/d STK-040",
      remainingStockKg: 12.5,
      buyerName: "Eco Organic BV",
      notes: "Kualitas baik, kadar air 1.8%",
    },
  ]);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await manufacturingApi.listLHP({
        batchNo: searchQuery || undefined,
        status: statusFilter || undefined,
      });
      if (res.data) {
        setReports(res.data);
      }
    } catch (err) {
      console.error("Gagal memuat daftar LHP:", err);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, statusFilter]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenCreate = () => {
    setEditTarget(null);
    setFairtradeStatus("NON FAIRTRADE");
    setCertifications("ORGANIC EU, USDA, JAS");
    setPackingDate(new Date().toISOString().slice(0, 10));
    setPackingStartTime("08:00");
    setPackingEndTime("16:30");
    setProductionPic("");
    setAdminPic("");
    setEvaluationNotes("");
    setNotes("");
    setItems([
      {
        itemNo: 1,
        rawMaterialCode: "",
        productName: "",
        batchNo: "",
        unitPcs: 1,
        primaryPackagingType: "Plastik PE Food Grade",
        primaryPackagingCode: "",
        secondaryPackagingType: "Sak Kertas Kraft",
        secondaryPackagingCode: "",
        weightPerPackKg: 25.0,
        totalWeightKg: 25.0,
        stickerNo: "",
        remainingStockKg: 0,
        buyerName: "",
        notes: "",
      },
    ]);
    setIsOpen(true);
  };

  const handleOpenEdit = (r: ProductionOutputReportItem) => {
    setEditTarget(r);
    setFairtradeStatus(r.fairtradeStatus || "NON FAIRTRADE");
    setCertifications(r.certifications || "ORGANIC EU, USDA, JAS");
    setPackingDate(r.packingDate?.slice(0, 10) || new Date().toISOString().slice(0, 10));
    setPackingStartTime(r.packingStartTime || "");
    setPackingEndTime(r.packingEndTime || "");
    setProductionPic(r.productionPic || "");
    setAdminPic(r.adminPic || "");
    setEvaluationNotes(r.evaluationNotes || "");
    setNotes(r.notes || "");
    const mappedItems: CreateLHPItemInput[] = (r.items || []).map((it, idx) => ({
      itemNo: it.itemNo || idx + 1,
      rawMaterialCode: it.rawMaterialCode || "",
      productName: it.productName || "",
      batchNo: it.batchNo || "",
      unitPcs: it.unitPcs || 1,
      primaryPackagingType: it.primaryPackagingType || "",
      primaryPackagingCode: it.primaryPackagingCode || "",
      secondaryPackagingType: it.secondaryPackagingType || "",
      secondaryPackagingCode: it.secondaryPackagingCode || "",
      weightPerPackKg: it.weightPerPackKg || 0,
      totalWeightKg: it.totalWeightKg || 0,
      stickerNo: it.stickerNo || "",
      remainingStockKg: it.remainingStockKg || 0,
      buyerName: it.buyerName || "",
      notes: it.notes || "",
    }));
    setItems(
      mappedItems.length > 0
        ? mappedItems
        : [
            {
              itemNo: 1,
              rawMaterialCode: "",
              productName: "Organic Coconut Sugar 25kg",
              batchNo: "",
              unitPcs: 1,
              primaryPackagingType: "Plastik PE",
              secondaryPackagingType: "Sak Kertas",
              weightPerPackKg: 25.0,
              totalWeightKg: 25.0,
              stickerNo: "",
              remainingStockKg: 0,
              buyerName: "",
              notes: "",
            },
          ]
    );
    setIsOpen(true);
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        itemNo: prev.length + 1,
        rawMaterialCode: "",
        productName: "Organic Coconut Sugar 25kg",
        batchNo: "",
        unitPcs: 1,
        primaryPackagingType: "Plastik PE",
        secondaryPackagingType: "Sak Kertas",
        weightPerPackKg: 25.0,
        totalWeightKg: 25.0,
        stickerNo: "",
        remainingStockKg: 0,
        buyerName: "",
        notes: "",
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof CreateLHPItemInput, val: string | number) => {
    setItems((prev) => {
      const updated = [...prev];
      const current = updated[index];
      let nextVal: string | number = val;
      if (field === "unitPcs" || field === "weightPerPackKg" || field === "remainingStockKg" || field === "totalWeightKg" || field === "itemNo") {
        const parsed = val === "" ? 0 : Number(val);
        nextVal = Number.isFinite(parsed) ? parsed : 0;
      }
      const target = { ...current, [field]: nextVal } as CreateLHPItemInput;
      if (field === "unitPcs" || field === "weightPerPackKg") {
        const pcs = Number(target.unitPcs) || 0;
        const weight = Number(target.weightPerPackKg) || 0;
        target.totalWeightKg = pcs * weight;
      }
      updated[index] = target;
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (items.length === 0) {
      await alert("Gagal menyimpan. Minimal harus ada 1 item produk.");
      return;
    }

    const sanitizedItems: CreateLHPItemInput[] = [];
    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      const suffix = items.length > 1 ? ` pada Item #${idx + 1}` : "";
      const pcs = Number(it.unitPcs);
      if (!Number.isFinite(pcs) || pcs <= 0) {
        await alert(`Gagal menyimpan. Unit (Pcs)${suffix} masih 0. Masukkan jumlah minimal 1 Pcs.`);
        return;
      }
      if (!Number.isInteger(pcs)) {
        await alert(`Gagal menyimpan. Jumlah Unit (Pcs)${suffix} harus berupa bilangan bulat.`);
        return;
      }
      const weight = Number(it.weightPerPackKg);
      if (!Number.isFinite(weight) || weight <= 0) {
        await alert(`Gagal menyimpan. Berat per kemasan (Kg)${suffix} harus lebih dari 0.`);
        return;
      }
      const rem = Number(it.remainingStockKg || 0);
      if (!Number.isFinite(rem) || rem < 0) {
        await alert(`Gagal menyimpan. Sisa bahan (Kg)${suffix} tidak boleh bernilai negatif.`);
        return;
      }
      sanitizedItems.push({
        ...it,
        itemNo: Number(it.itemNo) || idx + 1,
        unitPcs: pcs,
        weightPerPackKg: weight,
        totalWeightKg: pcs * weight,
        remainingStockKg: rem,
      });
    }

    setIsSubmitting(true);
    try {
      const payload: CreateLHPInput = {
        fairtradeStatus,
        certifications,
        packingDate,
        packingStartTime,
        packingEndTime,
        productionPic,
        adminPic,
        evaluationNotes,
        notes,
        items: sanitizedItems,
      };
      if (editTarget) {
        await manufacturingApi.updateLHP(editTarget.id, payload);
      } else {
        await manufacturingApi.createLHP(payload);
      }
      setEditTarget(null);
      setIsOpen(false);
      await loadData();
    } catch (err) {
      console.error("Gagal membuat LHP:", err);
      await alert(formatActionError("Gagal menyimpan Laporan Hasil Produksi", err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateLST = async (reportId: string) => {
    const ok = await confirm({
      title: "Buat Laporan Serah Terima",
      message: "Buat Laporan Serah Terima (LST) ke Gudang berdasarkan LHP ini?",
      confirmText: "Buat LST",
    });
    if (!ok) return;
    try {
      await manufacturingApi.generateLSTFromLHP(reportId);
      await alert({
        title: "LST Berhasil Dibuat",
        message: "LST berhasil dibuat! Silakan cek menu Laporan Serah Terima (LST) untuk serah terima ke Gudang.",
        variant: "success",
      });
      await loadData();
    } catch (err) {
      await alert(formatActionError("Gagal membuat LST", err));
    }
  };

  const handlePost = async (id: string) => {
    setPostingId(id);
    try {
      await manufacturingApi.postLHP(id);
      await loadData();
    } catch (err) {
      await alert(formatActionError("Gagal memposting LHP", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Hapus LHP",
      message: "Hapus Laporan Hasil Produksi (LHP) ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await manufacturingApi.deleteLHP(id);
      await loadData();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus LHP", err));
    }
  };

  // Metrics
  const totalWeight = reports.reduce((acc, r) => acc + (r.totalWeightKg || 0), 0);
  const totalPcs = reports.reduce((acc, r) => acc + (r.totalQuantityPcs || 0), 0);
  const transferredCount = reports.filter((r) => r.status === "transferred").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan Hasil Produksi (LHP)"
        description="Formulir resmi PRO-002-LHP pencatatan output riil proses packing dan persiapan serah terima ke Gudang WIP"
      >
        <div className="flex gap-2">
          <Button onClick={handleOpenCreate} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
            <Plus className="h-4 w-4" />
            Catat LHP Baru
          </Button>
        </div>
      </PageHeader>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-emerald-500">
          <CardContent className="pt-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Total Output Riil</p>
              <h3 className="text-2xl font-bold mt-1 text-emerald-700">{totalWeight.toLocaleString()} <span className="text-sm font-normal">Kg</span></h3>
            </div>
            <div className="p-3 bg-emerald-50 rounded-full text-emerald-600">
              <Weight className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="pt-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Total Kemasan Selesai</p>
              <h3 className="text-2xl font-bold mt-1 text-blue-700">{totalPcs.toLocaleString()} <span className="text-sm font-normal">Pcs</span></h3>
            </div>
            <div className="p-3 bg-blue-50 rounded-full text-blue-600">
              <Boxes className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-purple-500">
          <CardContent className="pt-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Telah Diserahterimakan (LST)</p>
              <h3 className="text-2xl font-bold mt-1 text-purple-700">{transferredCount} <span className="text-sm font-normal">LHP</span></h3>
            </div>
            <div className="p-3 bg-purple-50 rounded-full text-purple-600">
              <ArrowRight className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="pt-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Total Dokumen LHP</p>
              <h3 className="text-2xl font-bold mt-1 text-amber-700">{reports.length} <span className="text-sm font-normal">Dokumen</span></h3>
            </div>
            <div className="p-3 bg-amber-50 rounded-full text-amber-600">
              <PackageCheck className="h-6 w-6" />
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
                  placeholder="Cari nomor batch atau produk..."
                  className="pl-8"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <select
                className="border rounded-md px-3 text-sm bg-background"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Semua Status</option>
                <option value="draft">Draft</option>
                <option value="posted">Posted (Final)</option>
                <option value="completed">Completed (Siap LST)</option>
                <option value="transferred">Transferred ke LST</option>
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
                  <th className="py-3 px-4 text-left">No. LHP</th>
                  <th className="py-3 px-4 text-left">Tgl Packing</th>
                  <th className="py-3 px-4 text-left">Fairtrade / Sertifikasi</th>
                  <th className="py-3 px-4 text-left">Rincian Produk & Batch</th>
                  <th className="py-3 px-4 text-right">Kemasan</th>
                  <th className="py-3 px-4 text-right">Total Berat</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-left">Audit Trail</th>
                  <th className="py-3 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {isLoading ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-muted-foreground">
                      Memuat data LHP...
                    </td>
                  </tr>
                ) : reports.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-muted-foreground">
                      Belum ada Laporan Hasil Produksi (PRO-002-LHP) yang dicatat.
                    </td>
                  </tr>
                ) : (
                  reports.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/30">
                      <td className="py-3 px-4 font-mono font-medium text-emerald-700">
                        {r.reportNo}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{r.packingDate}</div>
                        <div className="text-xs text-muted-foreground">
                          {r.packingStartTime || "-"} s/d {r.packingEndTime || "-"}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-xs px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                          {r.fairtradeStatus}
                        </span>
                        <div className="text-xs text-muted-foreground mt-0.5 truncate max-w-[180px]">
                          {r.certifications}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {(r.items || []).map((it, idx) => (
                          <div key={idx} className="text-xs">
                            <span className="font-medium">{it.productName}</span>{" "}
                            <span className="font-mono text-muted-foreground">({it.batchNo})</span>
                          </div>
                        ))}
                      </td>
                      <td className="py-3 px-4 text-right font-medium">
                        {r.totalQuantityPcs} Pcs
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        {r.totalWeightKg.toLocaleString()} Kg
                      </td>
                      <td className="py-3 px-4 text-center">
                        <DocumentLockBadge
                          status={r.status}
                          postedBy={r.postedBy}
                          postedAt={r.postedAt}
                          postedLabel={
                            r.status === "transferred"
                              ? "Transferred (LST)"
                              : r.status === "completed"
                                ? "Completed"
                                : "Posted"
                          }
                        />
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
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1 text-xs"
                            onClick={() => exportLHPExcel(r)}
                          >
                            <Download className="h-3.5 w-3.5" />
                            Excel
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1 text-xs"
                            onClick={() => void printLHPDocument(r)}
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Print
                          </Button>
                          {r.status !== "transferred" && (
                            <Button
                              size="sm"
                              className="h-8 gap-1 text-xs bg-purple-600 hover:bg-purple-700 text-white"
                              onClick={() => handleGenerateLST(r.id)}
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                              Serah Terima (LST)
                            </Button>
                          )}
                          <DocumentRowActions
                            status={r.status}
                            posting={postingId === r.id}
                            onEdit={() => handleOpenEdit(r)}
                            onPost={() => handlePost(r.id)}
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

      {/* Dialog Input LHP */}
      <GlobalModal
        open={isOpen}
        onOpenChange={setIsOpen}
        size="4xl"
        title={<span className="flex items-center gap-2"><PackageCheck className="h-5 w-5 text-emerald-600" />
              {editTarget
                ? `Edit Laporan Hasil Produksi — ${editTarget.reportNo}`
                : "Laporan Hasil Produksi (PRO-002-LHP)"}</span>}
      >

          <form onSubmit={handleSubmit} className="space-y-4">
            {editTarget && (
              <AuditTrailPanel
                createdAt={editTarget.createdAt}
                createdBy={editTarget.createdBy}
                updatedAt={editTarget.updatedAt}
                updatedBy={editTarget.updatedBy}
                documentStatus={editTarget.status}
                postedAt={editTarget.postedAt}
                postedBy={editTarget.postedBy}
                isOverrideMode={isDocumentFinal(editTarget.status)}
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 bg-muted/20 p-3 rounded-lg border items-end">
              <div className="space-y-1">
                <label className="text-xs font-medium block">Status Fairtrade</label>
                <select
                  className="h-10 w-full rounded-lg border border-border px-3 text-sm bg-white"
                  value={fairtradeStatus}
                  onChange={(e) => setFairtradeStatus(e.target.value)}
                >
                  <option value="NON FAIRTRADE">NON FAIRTRADE</option>
                  <option value="FAIRTRADE">FAIRTRADE</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium block">Sertifikasi Produk</label>
                <select
                  className="h-10 w-full rounded-lg border border-border px-3 text-sm bg-white"
                  value={certifications}
                  onChange={(e) => setCertifications(e.target.value)}
                >
                  <option value="NATURAL">NATURAL</option>
                  <option value="ORGANIC EU">ORGANIC EU</option>
                  <option value="ORGANIC USDA / COR-NOP">ORGANIC USDA / COR-NOP</option>
                  <option value="ORGANIC JAS">ORGANIC JAS</option>
                  <option value="ORGANIC EU, USDA, JAS">ORGANIC EU, USDA, JAS (Multi)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium block">Tanggal Packing</label>
                <Input
                  type="date"
                  value={packingDate}
                  onChange={(e) => setPackingDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium block">Jam Mulai</label>
                <Input
                  type="time"
                  value={packingStartTime}
                  onChange={(e) => setPackingStartTime(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium block">Jam Selesai</label>
                <Input
                  type="time"
                  value={packingEndTime}
                  onChange={(e) => setPackingEndTime(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium block">Admin Produksi</label>
                <Input
                  value={adminPic}
                  onChange={(e) => setAdminPic(e.target.value)}
                />
              </div>
            </div>

            {/* Dynamic Items Table */}
            <div className="space-y-2">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <h4 className="text-sm font-semibold">Daftar Hasil Packing Barang Jadi</h4>
                <div className="flex items-center gap-2">
                  {pjdLogs.length > 0 && (
                    <select
                      className="h-8 rounded-md border border-input bg-white px-2 text-xs"
                      defaultValue=""
                      onChange={(e) => {
                        const found = pjdLogs.find((p) => p.id === e.target.value);
                        if (!found) return;
                        setItems((prev) => [
                          ...prev.filter((x) => x.productName || x.batchNo),
                          {
                            itemNo: prev.length + 1,
                            rawMaterialCode: found.productName || "",
                            productName: found.productName || "",
                            batchNo: found.batchNo || "",
                            unitPcs: 1,
                            primaryPackagingType: "Plastik PE",
                            weightPerPackKg: 25,
                            totalWeightKg: 25,
                            buyerName: "",
                            pjdId: found.id,
                            pjdDocumentNo: found.documentNo,
                            notes: `Tarik dari PJD ${found.documentNo}`,
                          },
                        ]);
                        e.target.value = "";
                      }}
                    >
                      <option value="">+ Tarik dari PJD (Opsional)...</option>
                      {pjdLogs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.documentNo} — {p.productName} ({p.batchNo}) [{p.inspectionDecision}]
                        </option>
                      ))}
                    </select>
                  )}
                  <Button type="button" variant="outline" size="sm" onClick={handleAddItem} className="gap-1 text-xs">
                    <Plus className="h-3.5 w-3.5" /> Tambah Baris
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                {items.map((it, idx) => (
                  <div key={idx} className="p-3 border rounded-lg bg-card space-y-3 relative">
                    <div className="flex justify-between items-center border-b pb-1">
                      <span className="text-xs font-bold text-muted-foreground">Item #{idx + 1}</span>
                      {items.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 text-red-500 hover:text-red-700"
                          onClick={() => handleRemoveItem(idx)}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Hapus
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                      <div className="space-y-1">
                        <label className="text-xs block">Kode Bahan Baku</label>
                        <Input
                          placeholder="RM-GSO-01"
                          value={it.rawMaterialCode}
                          onChange={(e) => handleItemChange(idx, "rawMaterialCode", e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs block">Nama Produk Jadi</label>
                        <Input
                          placeholder="Organic Coconut Sugar 25kg"
                          value={it.productName}
                          onChange={(e) => handleItemChange(idx, "productName", e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs block">Nomor Batch</label>
                        <Input
                          placeholder="BATCH-202611-001"
                          value={it.batchNo}
                          onChange={(e) => handleItemChange(idx, "batchNo", e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs block">Nama Buyer</label>
                        <Input
                          placeholder="Eco Organic BV"
                          value={it.buyerName}
                          onChange={(e) => handleItemChange(idx, "buyerName", e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                      <div className="space-y-1">
                        <label className="text-xs block">Kemasan Primer</label>
                        <Input
                          placeholder="Plastik PE 25kg"
                          value={it.primaryPackagingType}
                          onChange={(e) => handleItemChange(idx, "primaryPackagingType", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs block">Kemasan Sekunder</label>
                        <Input
                          placeholder="Sak Kertas Kraft"
                          value={it.secondaryPackagingType}
                          onChange={(e) => handleItemChange(idx, "secondaryPackagingType", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs block">Unit (Pcs)</label>
                        <Input
                          type="number"
                          value={it.unitPcs}
                          onChange={(e) => handleItemChange(idx, "unitPcs", e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs block">Berat/Kemasan (Kg)</label>
                        <Input
                          type="number"
                          step="0.01"
                          value={it.weightPerPackKg}
                          onChange={(e) => handleItemChange(idx, "weightPerPackKg", e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                      <div className="space-y-1">
                        <label className="text-xs block">Nomor Stiker / Roll</label>
                        <Input
                          placeholder="STK-001 s/d 040"
                          value={it.stickerNo}
                          onChange={(e) => handleItemChange(idx, "stickerNo", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs block">Sisa Bahan (Kg)</label>
                        <Input
                          type="number"
                          step="0.01"
                          value={it.remainingStockKg}
                          onChange={(e) => handleItemChange(idx, "remainingStockKg", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-emerald-700 block">Total Berat: {it.totalWeightKg} Kg</label>
                        <Input
                          placeholder="Keterangan..."
                          value={it.notes}
                          onChange={(e) => handleItemChange(idx, "notes", e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium">Evaluasi Realisasi Packing</label>
                <Input
                  placeholder="Bila hasil realisasi kurang dari batas minimal maka catat evaluasinya..."
                  value={evaluationNotes}
                  onChange={(e) => setEvaluationNotes(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Catatan Tambahan</label>
                <Input
                  placeholder="Catatan tambahan LHP..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            <GlobalModalFooter>
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                {isSubmitting
                  ? "Menyimpan..."
                  : editTarget
                    ? "Simpan Perubahan LHP"
                    : "Simpan LHP (PRO-002-LHP)"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
