"use client";

import * as React from "react";
import { MachineSelect, EmployeeSelect } from "@/components/qc/master-pickers";
import { Sparkles, Plus, Download, CheckCircle2, AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  qcApi,
  EquipmentCleaningItem,
  CreateEquipmentCleaningInput,
} from "@/lib/api/qc";
import { exportCPAExcel } from "@/lib/utils/export-qc-excel";
import { printQcRecord } from "@/lib/utils/print-qc-record";
import { formatActionError } from "@/lib/utils/error-message";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";

const ROOMS = ["Packing", "Ayak Mentah", "Oven", "Ayak Matang", "Gula Cair", "VCO"];
const CLEANING_TYPES = [
  { value: "harian", label: "Harian (Setelah Pakai)" },
  { value: "pergantian_batch", label: "Pergantian Batch / Fairtrade" },
  { value: "mingguan", label: "Mingguan (Deep Clean)" },
  { value: "idle_2_minggu", label: "Idle >= 2 Minggu / Sanitasi Ulang" },
];

export default function QCEquipmentCleaningPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const [month, setMonth] = React.useState(new Date().toISOString().slice(0, 7));
  const [roomFilter, setRoomFilter] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [logs, setLogs] = React.useState<EquipmentCleaningItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);

  const [isOpen, setIsOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<EquipmentCleaningItem | null>(null);
  const [postingId, setPostingId] = React.useState<string | null>(null);

  const [formData, setFormData] = React.useState<CreateEquipmentCleaningInput>({
    checkDate: new Date().toISOString().slice(0, 10),
    room: "Gula Cair",
    equipmentName: "",
    machineNo: "",
    cleaningType: "harian",
    cleaningMethod: "Bilas air panas & sanitasi food-grade",
    sanitizerUsed: "Food-Grade Sanitizer / Hot Water >= 75°C",
    startTime: "15:00",
    endTime: "15:45",
    preCleanCondition: "Sisa residu produksi normal",
    postCleanCondition: "Bersih, kering, bebas residu & kerak",
    isCleanVerified: true,
    operatorName: "",
    qcVerifierName: "",
    qaVerifiedBy: "",
    notes: "",
  });

  const fetchData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await qcApi.listEquipmentCleaningLogs({
        month: month || undefined,
        room: roomFilter || undefined,
      });
      setLogs(res.data || []);
    } catch (err) {
      console.error("Failed loading CPA logs:", err);
    } finally {
      setIsLoading(false);
    }
  }, [month, roomFilter]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleOpenCreate = () => {
    setEditTarget(null);
    setFormData({
      checkDate: new Date().toISOString().slice(0, 10),
      room: roomFilter || "Gula Cair",
      equipmentName: "",
      machineNo: "",
      cleaningType: "harian",
      cleaningMethod: "Bilas air panas & sanitasi food-grade",
      sanitizerUsed: "Food-Grade Sanitizer / Hot Water >= 75°C",
      startTime: "15:00",
      endTime: "15:45",
      preCleanCondition: "Sisa residu produksi normal",
      postCleanCondition: "Bersih, kering, bebas residu & kerak",
      isCleanVerified: true,
      operatorName: "",
      qcVerifierName: "",
      qaVerifiedBy: "",
      notes: "",
    });
    setIsOpen(true);
  };

  const handleOpenEdit = (item: EquipmentCleaningItem) => {
    setEditTarget(item);
    setFormData({
      checkDate: item.checkDate,
      room: item.room,
      equipmentName: item.equipmentName,
      machineNo: item.machineNo || "",
      cleaningType: item.cleaningType,
      cleaningMethod: item.cleaningMethod || "",
      sanitizerUsed: item.sanitizerUsed || "",
      startTime: item.startTime,
      endTime: item.endTime,
      preCleanCondition: item.preCleanCondition || "",
      postCleanCondition: item.postCleanCondition || "",
      isCleanVerified: item.isCleanVerified,
      operatorName: item.operatorName,
      qcVerifierName: item.qcVerifierName || "",
      qaVerifiedBy: item.qaVerifiedBy || "",
      notes: item.notes || "",
    });
    setIsOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editTarget) {
        await qcApi.updateEquipmentCleaningLog(editTarget.id, formData);
      } else {
        await qcApi.createEquipmentCleaningLog(formData);
      }
      setIsOpen(false);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan catatan pembersihan alat (CPA)", err));
    }
  };

  const handlePost = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postEquipmentCleaningLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal memposting dokumen CPA", err));
    } finally {
      setPostingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Catatan CPA",
      message: "Yakin ingin menghapus catatan pembersihan alat ini?",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await qcApi.deleteEquipmentCleaningLog(id);
      fetchData();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus catatan CPA", err));
    }
  };

  const filtered = logs.filter(
    (it) =>
      !searchQuery ||
      it.equipmentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      it.documentNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      it.room.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catatan Pembersihan Alat (PRO-008-CPA)"
        description="Logbook sanitasi dan pembersihan alat/mesin produksi harian, pergantian batch, maupun setelah idle >= 2 minggu (Form PRO-008-CPA Rev. 00)"
      >
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => exportCPAExcel(filtered, month)} className="gap-1.5">
            <Download className="h-4 w-4 text-emerald-600" />
            Export Excel (CPA)
          </Button>
          <Button size="sm" onClick={handleOpenCreate} className="gap-1.5 bg-primary">
            <Plus className="h-4 w-4" />
            Catat Pembersihan Alat
          </Button>
        </div>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3 border-b border-border pb-4">
        <Input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="h-8 text-xs w-40"
        />
        <select
          value={roomFilter}
          onChange={(e) => setRoomFilter(e.target.value)}
          className="h-8 text-xs border rounded-md px-2 bg-background"
        >
          <option value="">Semua Ruangan</option>
          {ROOMS.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <Input
          placeholder="Cari alat, mesin, atau nomor dokumen..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="h-8 text-xs w-64"
        />
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b bg-muted/40 text-muted-foreground font-semibold">
                <th className="py-2.5 px-3">Dokumen / Tanggal</th>
                <th className="py-2.5 px-3">Ruangan / Alat</th>
                <th className="py-2.5 px-3">Jenis & Jam</th>
                <th className="py-2.5 px-3">Kondisi Sesudah</th>
                <th className="py-2.5 px-3">Operator / QC</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3">Dok</th>
                <th className="py-2.5 px-3">Audit Trail</th>
                <th className="py-2.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={9} className="py-8 text-center text-muted-foreground">Memuat data CPA...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={9} className="py-8 text-center text-muted-foreground">Belum ada catatan pembersihan alat.</td></tr>
              ) : (
                filtered.map((it) => (
                  <tr key={it.id} className="border-b hover:bg-muted/20">
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-semibold text-primary">{it.documentNo}</div>
                      <div className="text-[11px] text-muted-foreground">{it.checkDate}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold">{it.equipmentName}</div>
                      <div className="text-[11px] text-muted-foreground">{it.room}{it.machineNo ? ` • ${it.machineNo}` : ""}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="capitalize">{it.cleaningType.replace(/_/g, " ")}</div>
                      <div className="text-[11px] text-muted-foreground">{it.startTime} - {it.endTime}</div>
                    </td>
                    <td className="py-2.5 px-3 max-w-xs truncate">{it.postCleanCondition || "-"}</td>
                    <td className="py-2.5 px-3">
                      <div>{it.operatorName}</div>
                      <div className="text-[11px] text-muted-foreground">QC: {it.qcVerifierName || "-"}</div>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {it.overallStatus === "passed" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" /> LOLOS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          <AlertTriangle className="h-3 w-3" /> CUCI ULANG
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <DocumentLockBadge status={it.documentStatus} postedBy={it.postedBy} postedAt={it.postedAt} />
                    </td>
                    <td className="py-2.5 px-3">
                      <AuditTrailCell createdAt={it.createdAt} createdBy={it.createdBy} updatedAt={it.updatedAt} updatedBy={it.updatedBy} />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <DocumentRowActions
                        status={it.documentStatus}
                        posting={postingId === it.id}
                        onPost={() => handlePost(it.id)}
                        onEdit={() => handleOpenEdit(it)}
                        onCopy={() => { handleOpenEdit(it); setEditTarget(null); setFormData((f) => ({ ...f, checkDate: new Date().toISOString().slice(0, 10) })); }}
                        onPrint={() => printQcRecord({ title: "Catatan Pembersihan Alat (PRO-008-CPA)", docCode: "PRO-008-CPA", revision: it.revisionCode || "00", record: it })}
                        onDelete={() => handleDelete(it.id)}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <GlobalModal
        open={isOpen}
        onOpenChange={setIsOpen}
        size="xl"
        title={<span className="flex items-center gap-2 text-base"><Sparkles className="h-5 w-5 text-primary" />{editTarget ? `Edit CPA (${editTarget.documentNo})` : "Catat Pembersihan Alat (PRO-008-CPA)"}</span>}
      >
        <div className="grid grid-cols-2 gap-3 text-xs py-2">
          <div>
            <label className="font-semibold block mb-1">Tanggal</label>
            <Input type="date" value={formData.checkDate} onChange={(e) => setFormData({ ...formData, checkDate: e.target.value })} className="h-8 text-xs" />
          </div>
          <div>
            <label className="font-semibold block mb-1">Ruangan</label>
            <select value={formData.room} onChange={(e) => setFormData({ ...formData, room: e.target.value })} className="w-full h-8 text-xs border rounded-md px-2 bg-background">
              {ROOMS.map((r) => (<option key={r} value={r}>{r}</option>))}
            </select>
          </div>
          <div>
            <label className="font-semibold block mb-1">Nama Alat / Mesin</label>
            <MachineSelect byName value={formData.equipmentName} onChange={(v, a) => setFormData((f) => ({ ...f, equipmentName: v, machineNo: a?.assetCode || f.machineNo }))} />
          </div>
          <div>
            <label className="font-semibold block mb-1">No. Mesin / Kode</label>
            <Input value={formData.machineNo || ""} onChange={(e) => setFormData({ ...formData, machineNo: e.target.value })} className="h-8 text-xs" />
          </div>
          <div>
            <label className="font-semibold block mb-1">Jenis Pembersihan</label>
            <select value={formData.cleaningType} onChange={(e) => setFormData({ ...formData, cleaningType: e.target.value })} className="w-full h-8 text-xs border rounded-md px-2 bg-background">
              {CLEANING_TYPES.map((ct) => (<option key={ct.value} value={ct.value}>{ct.label}</option>))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold block mb-1">Jam Mulai</label>
              <Input type="time" value={formData.startTime} onChange={(e) => setFormData({ ...formData, startTime: e.target.value })} className="h-8 text-xs" />
            </div>
            <div>
              <label className="font-semibold block mb-1">Jam Selesai</label>
              <Input type="time" value={formData.endTime} onChange={(e) => setFormData({ ...formData, endTime: e.target.value })} className="h-8 text-xs" />
            </div>
          </div>
          <div>
            <label className="font-semibold block mb-1">Metode Pembersihan</label>
            <Input value={formData.cleaningMethod || ""} onChange={(e) => setFormData({ ...formData, cleaningMethod: e.target.value })} className="h-8 text-xs" />
          </div>
          <div>
            <label className="font-semibold block mb-1">Sanitizer / Bahan Pembersih</label>
            <Input value={formData.sanitizerUsed || ""} onChange={(e) => setFormData({ ...formData, sanitizerUsed: e.target.value })} className="h-8 text-xs" />
          </div>
          <div>
            <label className="font-semibold block mb-1">Kondisi Sebelum Dibersihkan</label>
            <Input value={formData.preCleanCondition || ""} onChange={(e) => setFormData({ ...formData, preCleanCondition: e.target.value })} className="h-8 text-xs" />
          </div>
          <div>
            <label className="font-semibold block mb-1">Kondisi Sesudah Dibersihkan</label>
            <Input value={formData.postCleanCondition || ""} onChange={(e) => setFormData({ ...formData, postCleanCondition: e.target.value })} className="h-8 text-xs" />
          </div>
          <div>
            <label className="font-semibold block mb-1">Nama Operator</label>
            <EmployeeSelect value={formData.operatorName} onChange={(v) => setFormData((f) => ({ ...f, operatorName: v }))} />
          </div>
          <div>
            <label className="font-semibold block mb-1">Verifikator QC</label>
            <EmployeeSelect value={formData.qcVerifierName || ""} onChange={(v) => setFormData((f) => ({ ...f, qcVerifierName: v }))} />
          </div>
          <div className="col-span-2">
            <label className="flex items-center gap-2 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={formData.isCleanVerified ?? true}
                onChange={(e) => setFormData({ ...formData, isCleanVerified: e.target.checked })}
                className="rounded text-primary"
              />
              Alat Terverifikasi Bersih & Bebas Kontaminan (Siap Digunakan)
            </label>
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

        <GlobalModalFooter>
          <Button variant="outline" size="sm" onClick={() => setIsOpen(false)}>Batal</Button>
          <Button size="sm" onClick={handleSave} className="bg-primary">
            {editTarget ? "Simpan Perubahan" : "Simpan Draft CPA"}
          </Button>
        </GlobalModalFooter>
      </GlobalModal>
    </div>
  );
}
