"use client";

import * as React from "react";
import { ProductSelect, EmployeeSelect, BatchSelect } from "@/components/qc/master-pickers";
import {
  Flame,
  Plus,
  Download,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Thermometer,
  Droplets,
  Printer,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { qcApi, OvenMonitoringItem, CreateOvenMonitoringInput } from "@/lib/api/qc";
import { manufacturingApi, OvenProductionLogItem } from "@/lib/api/manufacturing";
import { SearchSelect } from "@/components/ui/search-select";
import { exportMNOExcel, printMNODocument, resolveMnoPicAndQc } from "@/lib/utils/export-qc-excel";
import { formatActionError } from "@/lib/utils/error-message";
import { useAppStore } from "@/stores/app-store";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";

export default function QCOvenPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const currentUser = useAppStore((s) => s.currentUser);
  const creatorName = (currentUser?.name || currentUser?.email || "").trim();

  const [month, setMonth] = React.useState<string>(new Date().toISOString().slice(0, 7));
  const [ovenNo, setOvenNo] = React.useState<string>("");
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [ovenLogs, setOvenLogs] = React.useState<OvenMonitoringItem[]>([]);

  // Dialog state
  const [isOpen, setIsOpen] = React.useState<boolean>(false);
  const [editTarget, setEditTarget] = React.useState<OvenMonitoringItem | null>(null);
  const [postingId, setPostingId] = React.useState<string | null>(null);
  const [lhoLogs, setLhoLogs] = React.useState<OvenProductionLogItem[]>([]);
  const [selectedLhoId, setSelectedLhoId] = React.useState("");

  React.useEffect(() => {
    if (!isOpen || editTarget) return;
    manufacturingApi
      .listOvenLogs()
      .then((res) => setLhoLogs(res.data || []))
      .catch(() => undefined);
  }, [isOpen, editTarget]);

  const applyLhoLog = (lhoId: string) => {
    setSelectedLhoId(lhoId);
    const lho = lhoLogs.find((x) => x.id === lhoId);
    if (!lho) return;
    const cycle = lho.cycles?.[0];
    setFormData((f) => ({
      ...f,
      checkDate: lho.date?.slice(0, 10) || f.checkDate,
      ovenNo: lho.ovenNumber || f.ovenNo,
      batchNo: lho.orderNumber || f.batchNo,
      picName: lho.operatorName || f.picName,
      initialTime: cycle?.timeIn || f.initialTime,
      finalTime: cycle?.timeOut || f.finalTime,
      initialTemperature: cycle?.temperature ?? f.initialTemperature,
      finalTemperature: cycle?.finalTemperature ?? cycle?.temperature ?? f.finalTemperature,
      finalMoisture: cycle?.moistureContent ?? f.finalMoisture,
    }));
  };

  // Form state
  const [formData, setFormData] = React.useState<CreateOvenMonitoringInput>({
    checkDate: new Date().toISOString().slice(0, 10),
    ovenNo: "Oven 01",
    batchNo: "",
    productName: "",
    initialTemperature: 60,
    initialTime: "08:00",
    initialMoisture: 2.8,
    stabilizedTime: "08:45",
    processTemperature: 100,
    processMoisture1: 2.5,
    processMoisture2: 2.2,
    processMoisture3: 1.9,
    finalTemperature: 95,
    finalTime: "11:30",
    finalMoisture: 1.4,
    issues: "",
    actionTaken: "",
    picName: "",
    qcVerifierName: "",
    qcPassed: true,
    notes: "",
  });

  const fetchData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await qcApi.listOvenMonitoringLogs({
        month,
        ovenNo: ovenNo || undefined,
      });
      setOvenLogs(res.data || []);
    } catch (err) {
      console.error("Error fetching oven monitoring logs:", err);
    } finally {
      setIsLoading(false);
    }
  }, [month, ovenNo]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleOpenCreate = () => {
    setEditTarget(null);
    setSelectedLhoId("");
    setFormData({
      checkDate: new Date().toISOString().slice(0, 10),
      ovenNo: "Oven 01",
      batchNo: "",
      productName: "",
      initialTemperature: 60,
      initialTime: "08:00",
      initialMoisture: 2.8,
      stabilizedTime: "08:45",
      processTemperature: 100,
      processMoisture1: 2.5,
      processMoisture2: 2.2,
      processMoisture3: 1.9,
      finalTemperature: 95,
      finalTime: "11:30",
      finalMoisture: 1.4,
      issues: "",
      actionTaken: "",
      picName: "",
      qcVerifierName: "",
      qcPassed: true,
      notes: "",
    });
    setIsOpen(true);
  };

  const handleOpenEdit = (item: OvenMonitoringItem) => {
    setEditTarget(item);
    const { pic, qc } = resolveMnoPicAndQc(item);
    setFormData({
      checkDate: item.checkDate,
      ovenNo: item.ovenNo,
      batchNo: item.batchNo,
      productName: item.productName,
      initialTemperature: item.initialTemperature,
      initialTime: item.initialTime,
      initialMoisture: item.initialMoisture,
      stabilizedTime: item.stabilizedTime || "",
      processTemperature: item.processTemperature,
      processMoisture1: item.processMoisture1,
      processMoisture2: item.processMoisture2,
      processMoisture3: item.processMoisture3,
      finalTemperature: item.finalTemperature,
      finalTime: item.finalTime,
      finalMoisture: item.finalMoisture,
      issues: item.issues || "",
      actionTaken: item.actionTaken || "",
      picName: pic === "-" ? creatorName : pic,
      qcVerifierName: qc,
      qcPassed: item.qcPassed,
      notes: item.notes || "",
    });
    setIsOpen(true);
  };

  const handleSave = async () => {
    const targetMet = formData.finalMoisture <= 1.5 && formData.finalMoisture > 0;
    const payload: CreateOvenMonitoringInput = {
      ...formData,
      picName: formData.picName.trim() || creatorName,
      qcVerifierName: formData.qcVerifierName?.trim() || "",
      qcPassed: targetMet,
    };
    try {
      if (editTarget) {
        await qcApi.updateOvenMonitoringLog(editTarget.id, payload);
      } else {
        await qcApi.createOvenMonitoringLog(payload);
      }
      setIsOpen(false);
      setEditTarget(null);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan monitoring oven", err));
    }
  };

  const handlePost = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postOvenMonitoringLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal memposting monitoring oven", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Monitoring Oven",
      message: "Hapus catatan monitoring proses oven (MNO) ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteOvenMonitoringLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus monitoring oven", err));
    }
  };

  const isMoistureTargetMet = formData.finalMoisture <= 1.5 && formData.finalMoisture > 0;

  const filteredLogs = ovenLogs.filter((item) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.batchNo.toLowerCase().includes(q) ||
      item.productName.toLowerCase().includes(q) ||
      item.documentNo.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Monitoring Proses Oven (MNO)"
        description="Pencatatan siklus pemanasan oven (QC-012-MNO.05): Suhu awal, stabil 100°C, pemantauan berkala, dan verifikasi kadar air akhir ≤ 1.5%"
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void printMNODocument(filteredLogs)}
            disabled={filteredLogs.length === 0}
            className="flex items-center gap-1.5"
          >
            <Printer className="h-4 w-4" />
            Cetak Form MNO
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportMNOExcel(ovenLogs)}
            className="flex items-center gap-1.5"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            Export Excel
          </Button>
          <Button
            size="sm"
            onClick={handleOpenCreate}
            className="flex items-center gap-1.5 bg-primary"
          >
            <Plus className="h-4 w-4" />
            Catat Siklus Oven Baru
          </Button>
        </div>
      </PageHeader>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>Bulan:</span>
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-8 w-36 text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>Nomor Oven:</span>
            <select
              value={ovenNo}
              onChange={(e) => setOvenNo(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="">Semua Oven</option>
              <option value="Oven 01">Oven 01</option>
              <option value="Oven 02">Oven 02</option>
              <option value="Oven 03">Oven 03</option>
            </select>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Cari Kode Barang / Produk / Dokumen..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 pl-8 text-xs w-64"
          />
        </div>
      </div>

      {/* Main Table */}
      <Card className="shadow-sm border">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-muted/60 border-b text-muted-foreground font-semibold">
                  <th className="p-3">No. Dokumen</th>
                  <th className="p-3">Tgl</th>
                  <th className="p-3">Oven</th>
                  <th className="p-3">Kode Barang / Produk</th>
                  <th className="p-3">Awal (Masuk)</th>
                  <th className="p-3">Stabil (100°C)</th>
                  <th className="p-3">Proses (Berkala)</th>
                  <th className="p-3">Akhir (Selesai)</th>
                  <th className="p-3 text-center">Kadar Air Akhir</th>
                  <th className="p-3">PIC / QC</th>
                  <th className="p-3">Status Dok</th>
                  <th className="p-3">Audit Trail</th>
                  <th className="p-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="p-8 text-center text-muted-foreground">
                      Belum ada data monitoring oven (MNO) untuk periode ini.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/30">
                      <td className="p-3 font-mono font-medium text-primary">{item.documentNo}</td>
                      <td className="p-3 whitespace-nowrap">{item.checkDate}</td>
                      <td className="p-3 font-medium flex items-center gap-1.5">
                        <Flame className="h-3.5 w-3.5 text-amber-500" />
                        {item.ovenNo}
                      </td>
                      <td className="p-3">
                        <div className="font-medium text-foreground">{item.productName}</div>
                        <div className="font-mono text-muted-foreground text-[11px]">{item.batchNo}</div>
                      </td>
                      <td className="p-3">
                        <div>{item.initialTime} WIB</div>
                        <div className="text-muted-foreground text-[11px]">
                          {item.initialTemperature}°C | KA: {item.initialMoisture}%
                        </div>
                      </td>
                      <td className="p-3 font-medium text-amber-700">
                        {item.stabilizedTime} WIB (100°C)
                      </td>
                      <td className="p-3">
                        <div>Suhu: {item.processTemperature}°C</div>
                        <div className="text-muted-foreground text-[11px]">
                          KA: {item.processMoisture1 ?? "-"}% &rarr; {item.processMoisture2 ?? "-"}%
                        </div>
                      </td>
                      <td className="p-3">
                        <div>{item.finalTime} WIB</div>
                        <div className="text-muted-foreground text-[11px]">
                          Suhu Akhir: {item.finalTemperature}°C
                        </div>
                      </td>
                      <td className="p-3 text-center">
                        <div className="font-mono font-bold text-sm">
                          {item.finalMoisture}%
                        </div>
                        {(() => {
                          const rowPassed = item.finalMoisture > 0 && item.finalMoisture <= 1.5;
                          return (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                rowPassed
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-rose-100 text-rose-800"
                              }`}
                            >
                              {rowPassed ? (
                                <CheckCircle2 className="h-2.5 w-2.5" />
                              ) : (
                                <AlertTriangle className="h-2.5 w-2.5" />
                              )}
                              {rowPassed ? "LULUS (≤ 1.5%)" : "OVEN ULANG"}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="p-3">
                        {(() => {
                          const { pic, qc } = resolveMnoPicAndQc(item);
                          return (
                            <>
                              <div>PIC: {pic}</div>
                              <div className="text-muted-foreground text-[11px]">QC: {qc || "-"}</div>
                            </>
                          );
                        })()}
                      </td>
                      <td className="p-3">
                        <DocumentLockBadge status={item.documentStatus} postedBy={item.postedBy} postedAt={item.postedAt} />
                      </td>
                      <td className="p-3">
                        <AuditTrailCell
                          createdAt={item.createdAt}
                          createdBy={item.createdBy}
                          updatedAt={item.updatedAt}
                          updatedBy={item.updatedBy}
                        />
                      </td>
                      <td className="p-3 text-right">
                        <DocumentRowActions
                          status={item.documentStatus}
                          posting={postingId === item.id}
                          onPost={() => handlePost(item.id)}
                          onEdit={() => handleOpenEdit(item)}
                          onCopy={() => { handleOpenEdit(item); setEditTarget(null); setFormData((f) => ({ ...f, checkDate: new Date().toISOString().slice(0, 10) })); }}
                          onPrint={() => void printMNODocument(item)}
                          onDelete={() => handleDelete(item.id)}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* DIALOG: Catat Siklus Oven MNO Baru */}
      <GlobalModal
        open={isOpen}
        onOpenChange={setIsOpen}
        size="2xl"
        bodyClassName="space-y-4"
        title={editTarget ? `Edit Form QC-012-MNO.05 (${editTarget.documentNo})` : "Form QC-012-MNO.05: Monitoring Siklus Oven"}
      >
          {!editTarget && lhoLogs.length > 0 && (
            <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3 space-y-1 text-xs">
              <label className="font-semibold text-sky-900 block">Tarik dari Laporan Oven Produksi (LHO) — Opsional</label>
              <SearchSelect
                value={selectedLhoId}
                onChange={(e) => applyLhoLog(e.target.value)}
                className="w-full h-9 rounded-md border border-sky-300 bg-white px-3 text-xs"
              >
                <option value="">— Isi manual atau pilih siklus LHO —</option>
                {lhoLogs.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.logNo} · {l.date?.slice(0, 10)} · {l.ovenNumber} {l.orderNumber ? `(${l.orderNumber})` : ""} — {l.operatorName}
                  </option>
                ))}
              </SearchSelect>
              <p className="text-[10px] text-sky-800">Otomatis mengisi tanggal, nomor oven, jam siklus, suhu, kadar air akhir, dan operator.</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-semibold">Tanggal Operasional</label>
              <Input
                type="date"
                value={formData.checkDate}
                onChange={(e) => setFormData({ ...formData, checkDate: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-semibold">Nomor Oven</label>
              <select
                value={formData.ovenNo}
                onChange={(e) => setFormData({ ...formData, ovenNo: e.target.value })}
                className="w-full mt-1 h-9 rounded-md border border-input bg-background px-3 text-xs"
              >
                <option value="Oven 01">Oven 01</option>
                <option value="Oven 02">Oven 02</option>
                <option value="Oven 03">Oven 03</option>
              </select>
            </div>
            <div>
              <label className="font-semibold">Kode Barang (dari Ayak Mentah)</label>
              <BatchSelect value={formData.batchNo || ""} onChange={(v) => setFormData({ ...formData, batchNo: v })} />
            </div>
            <div>
              <label className="font-semibold">Nama Produk</label>
              <div className="mt-1"><ProductSelect value={formData.productName} onChange={(v) => setFormData((f) => ({ ...f, productName: v }))} /></div>
            </div>

            {/* FASE 1: AWAL */}
            <div className="col-span-2 border-t pt-3 font-semibold text-primary flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              1. Fase AWAL (Bahan mulai masuk oven)
            </div>
            <div>
              <label className="font-medium">Jam Masuk (WIB)</label>
              <Input
                type="time"
                value={formData.initialTime}
                onChange={(e) => setFormData({ ...formData, initialTime: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-medium">Suhu Ruang Oven (°C)</label>
              <Input
                type="number"
                value={formData.initialTemperature}
                onChange={(e) => setFormData({ ...formData, initialTemperature: parseFloat(e.target.value) || 0 })}
                className="mt-1"
              />
            </div>
            <div className="col-span-2">
              <label className="font-medium">Kadar Air Bahan Mentah (%)</label>
              <Input
                type="number"
                step="0.01"
                value={formData.initialMoisture}
                onChange={(e) => setFormData({ ...formData, initialMoisture: parseFloat(e.target.value) || 0 })}
                className="mt-1"
              />
            </div>

            {/* FASE 2: STABIL */}
            <div className="col-span-2 border-t pt-3 font-semibold text-amber-700 flex items-center gap-1.5">
              <Thermometer className="h-4 w-4" />
              2. Fase STABIL (Ketika temperatur oven stabil mencapai 100°C)
            </div>
            <div className="col-span-2">
              <label className="font-medium">Waktu Tercapai Stabil 100°C (WIB)</label>
              <Input
                type="time"
                value={formData.stabilizedTime}
                onChange={(e) => setFormData({ ...formData, stabilizedTime: e.target.value })}
                className="mt-1"
              />
            </div>

            {/* FASE 3: PROSES */}
            <div className="col-span-2 border-t pt-3 font-semibold text-sky-700 flex items-center gap-1.5">
              <Droplets className="h-4 w-4" />
              3. Fase PROSES (Pemantauan berkala ± 1 jam setelah stabil)
            </div>
            <div>
              <label className="font-medium">Suhu Pemanasan (°C)</label>
              <Input
                type="number"
                value={formData.processTemperature}
                onChange={(e) => setFormData({ ...formData, processTemperature: parseFloat(e.target.value) || 0 })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-medium">Kadar Air Pengamatan 1 (%)</label>
              <Input
                type="number"
                step="0.01"
                value={formData.processMoisture1 ?? ""}
                onChange={(e) => setFormData({ ...formData, processMoisture1: parseFloat(e.target.value) || 0 })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-medium">Kadar Air Pengamatan 2 (%)</label>
              <Input
                type="number"
                step="0.01"
                value={formData.processMoisture2 ?? ""}
                onChange={(e) => setFormData({ ...formData, processMoisture2: parseFloat(e.target.value) || 0 })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-medium">Kadar Air Pengamatan 3 (%)</label>
              <Input
                type="number"
                step="0.01"
                value={formData.processMoisture3 ?? ""}
                onChange={(e) => setFormData({ ...formData, processMoisture3: parseFloat(e.target.value) || 0 })}
                className="mt-1"
              />
            </div>

            {/* FASE 4: AKHIR */}
            <div className="col-span-2 border-t pt-3 font-semibold text-emerald-700 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                4. Fase AKHIR (Produk siap diturunkan)
              </span>
              <span className="text-[11px] font-normal text-muted-foreground">Target: ≤ 1.5%</span>
            </div>
            <div>
              <label className="font-medium">Jam Selesai (WIB)</label>
              <Input
                type="time"
                value={formData.finalTime}
                onChange={(e) => setFormData({ ...formData, finalTime: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="font-medium">Suhu Akhir (°C)</label>
              <Input
                type="number"
                value={formData.finalTemperature}
                onChange={(e) => setFormData({ ...formData, finalTemperature: parseFloat(e.target.value) || 0 })}
                className="mt-1"
              />
            </div>
            <div className="col-span-2">
              <label className="font-medium">Kadar Air Akhir Sampling (%)</label>
              <Input
                type="number"
                step="0.01"
                value={formData.finalMoisture}
                onChange={(e) => setFormData({ ...formData, finalMoisture: parseFloat(e.target.value) || 0 })}
                className="mt-1"
              />
            </div>

            <div className="col-span-2">
              {isMoistureTargetMet ? (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong>Parameter Mutu Lulus:</strong> Kadar air {formData.finalMoisture}% memenuhi target standar
                    (≤ 1.5%). Produk kering siap diturunkan ke tahap ayak matang.
                  </span>
                </div>
              ) : (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>
                    <strong>Belum Memenuhi Target:</strong> Kadar air {formData.finalMoisture}% masih di atas 1.5%. Wajib
                    dilakukan pemanasan tambahan sebelum produk diturunkan!
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="font-medium">Nama Operator (PIC)</label>
              <div className="mt-1"><EmployeeSelect value={formData.picName || ""} onChange={(v) => setFormData((f) => ({ ...f, picName: v }))} /></div>
            </div>
            <div>
              <label className="font-medium">Verifikasi QC Sampling</label>
              <div className="mt-1"><EmployeeSelect value={formData.qcVerifierName || ""} onChange={(v) => setFormData((f) => ({ ...f, qcVerifierName: v }))} /></div>
            </div>
            <div className="col-span-2">
              <label className="font-medium">Permasalahan & Tindakan</label>
              <Input
                placeholder="Catatan kendala pemanasan oven..."
                value={formData.issues}
                onChange={(e) => setFormData({ ...formData, issues: e.target.value })}
                className="mt-1"
              />
            </div>
          </div>

          {editTarget && (
            <div className="mt-3">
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
            </div>
          )}

          <GlobalModalFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleSave}>{editTarget ? "Simpan Perubahan" : "Simpan Draft Oven"}</Button>
          </GlobalModalFooter>
        </GlobalModal>
    </div>
  );
}
