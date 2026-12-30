"use client";

import * as React from "react";
import { ThermometerSnowflake, PackageCheck, Plus, Download, CheckCircle2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { AuditTrailCell, AuditTrailPanel } from "@/components/shared/audit-trail-info";
import { DocumentLockBadge, DocumentRowActions, isDocumentFinal } from "@/components/shared/document-status-actions";
import { EmployeeSelect, ProductSelect } from "@/components/qc/master-pickers";
import {
  qcApi,
  LiquidSugarCoolingItem,
  CreateCoolingInput,
  DrumClosureMonitoringItem,
  CreateDrumClosureInput,
} from "@/lib/api/qc";
import { exportMPNExcel, exportDrumClosureExcel } from "@/lib/utils/export-liquid-sugar-excel";
import { printQcRecord } from "@/lib/utils/print-qc-record";
import { formatActionError } from "@/lib/utils/error-message";
import { useAlert, useConfirm, GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";

interface Props {
  mode: "mpn" | "drum";
  month: string;
  batchNo: string;
  onDataChanged: () => void;
}

const defaultMpnForm = (batchNo: string): CreateCoolingInput => ({
  checkDate: new Date().toISOString().slice(0, 10),
  batchNo: batchNo || "",
  productName: "Nectar Syrup / Gula Cair",
  coolingStartTime: "10:00",
  coolingEndTime: "11:30",
  initialTemp: 88.0,
  finalTemp: 32.0,
  ambientTemp: 27.0,
  targetTempMax: 35.0,
  picName: "",
  qcVerifierName: "",
  notes: "",
});

const defaultDrumForm = (batchNo: string): CreateDrumClosureInput => ({
  checkDate: new Date().toISOString().slice(0, 10),
  batchNo: batchNo || "",
  productName: "Gula Cair",
  drumNo: "DRM-01",
  packagingType: "Drum Food Grade",
  closureTime: "12:00",
  sealNo: "",
  tempAtClosure: 32.0,
  isSealIntact: true,
  isCleanDry: true,
  isLabelMatched: true,
  picName: "",
  qcVerifierName: "",
  notes: "",
});

export function Stage3MpnAndDrumSection({ mode, month, batchNo, onDataChanged }: Props) {
  const alert = useAlert();
  const confirm = useConfirm();

  const [mpnList, setMpnList] = React.useState<LiquidSugarCoolingItem[]>([]);
  const [drumList, setDrumList] = React.useState<DrumClosureMonitoringItem[]>([]);
  const [postingId, setPostingId] = React.useState<string | null>(null);

  const [isMpnOpen, setIsMpnOpen] = React.useState(false);
  const [editMpn, setEditMpn] = React.useState<LiquidSugarCoolingItem | null>(null);
  const [mpnForm, setMpnForm] = React.useState<CreateCoolingInput>(() => defaultMpnForm(batchNo));

  const [isDrumOpen, setIsDrumOpen] = React.useState(false);
  const [editDrum, setEditDrum] = React.useState<DrumClosureMonitoringItem | null>(null);
  const [drumForm, setDrumForm] = React.useState<CreateDrumClosureInput>(() => defaultDrumForm(batchNo));

  React.useEffect(() => {
    if (batchNo) {
      setMpnForm((f) => ({ ...f, batchNo }));
      setDrumForm((f) => ({ ...f, batchNo }));
    }
  }, [batchNo]);

  const fetchData = React.useCallback(async () => {
    if (mode === "mpn") {
      const res = await qcApi.listCoolingLogs({ month, batchNo: batchNo || undefined });
      setMpnList(res.data || []);
    } else {
      const res = await qcApi.listDrumClosureLogs({ month, batchNo: batchNo || undefined });
      setDrumList(res.data || []);
    }
  }, [mode, month, batchNo]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  const saveMpn = async () => {
    try {
      if (editMpn) await qcApi.updateCoolingLog(editMpn.id, mpnForm);
      else await qcApi.createCoolingLog(mpnForm);
      setIsMpnOpen(false);
      setEditMpn(null);
      await fetchData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan monitoring pendinginan MPN", err));
    }
  };

  const postMpn = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postCoolingLog(id);
      await fetchData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal posting MPN", err));
    } finally {
      setPostingId(null);
    }
  };

  const deleteMpn = async (id: string) => {
    if (!(await confirm({ title: "Hapus MPN", message: "Hapus catatan pendinginan ini?", confirmText: "Hapus", variant: "destructive" }))) return;
    await qcApi.deleteCoolingLog(id);
    await fetchData();
    onDataChanged();
  };

  const saveDrum = async () => {
    try {
      if (editDrum) await qcApi.updateDrumClosureLog(editDrum.id, drumForm);
      else await qcApi.createDrumClosureLog(drumForm);
      setIsDrumOpen(false);
      setEditDrum(null);
      await fetchData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan penutupan drum", err));
    }
  };

  const postDrum = async (id: string) => {
    setPostingId(id);
    try {
      await qcApi.postDrumClosureLog(id);
      await fetchData();
      onDataChanged();
    } catch (err) {
      await alert(formatActionError("Gagal posting penutupan drum", err));
    } finally {
      setPostingId(null);
    }
  };

  const deleteDrum = async (id: string) => {
    if (!(await confirm({ title: "Hapus Penutupan Drum", message: "Hapus catatan penutupan drum ini?", confirmText: "Hapus", variant: "destructive" }))) return;
    await qcApi.deleteDrumClosureLog(id);
    await fetchData();
    onDataChanged();
  };

  if (mode === "mpn") {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ThermometerSnowflake className="h-4 w-4 text-sky-600" />
            <span>Form <strong>QC-051-MPN</strong> — Monitoring Pendinginan Nectar Syrup / Gula Cair (Target &le; 35°C).</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="text-xs gap-1.5 text-emerald-700 border-emerald-300" onClick={() => exportMPNExcel(mpnList, month)}>
              <Download className="h-3.5 w-3.5" />
              Export MPN Excel
            </Button>
            <Button size="sm" className="text-xs gap-1.5 bg-sky-600 hover:bg-sky-700 text-white" onClick={() => { setEditMpn(null); setMpnForm(defaultMpnForm(batchNo)); setIsMpnOpen(true); }}>
              <Plus className="h-3.5 w-3.5" />
              Catat MPN Baru
            </Button>
          </div>
        </div>

        <Card className="border shadow-xs">
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/60 text-muted-foreground font-semibold border-b">
                <tr>
                  <th className="p-2.5">No. Dokumen</th>
                  <th className="p-2.5">Tanggal / Kode Barang</th>
                  <th className="p-2.5">Waktu Pendinginan</th>
                  <th className="p-2.5">Suhu Awal / Akhir</th>
                  <th className="p-2.5">PIC / QC</th>
                  <th className="p-2.5 text-center">Status Suhu</th>
                  <th className="p-2.5">Dok</th>
                  <th className="p-2.5">Audit Trail</th>
                  <th className="p-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {mpnList.length === 0 ? (
                  <tr><td colSpan={9} className="p-8 text-center text-muted-foreground">Belum ada data Monitoring Pendinginan (QC-051-MPN).</td></tr>
                ) : mpnList.map((it) => (
                  <tr key={it.id} className="hover:bg-muted/20">
                    <td className="p-2.5 font-mono font-semibold text-primary">{it.documentNo}</td>
                    <td className="p-2.5"><div>{it.checkDate}</div><div className="text-[11px] text-muted-foreground font-mono">{it.batchNo}</div></td>
                    <td className="p-2.5">{it.coolingStartTime} - {it.coolingEndTime}</td>
                    <td className="p-2.5">{it.initialTemp}°C &rarr; <strong>{it.finalTemp}°C</strong> (Maks {it.targetTempMax}°C)</td>
                    <td className="p-2.5"><div>{it.picName}</div><div className="text-[11px] text-muted-foreground">QC: {it.qcVerifierName || "-"}</div></td>
                    <td className="p-2.5 text-center">
                      {it.isTempStandardMet ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800"><CheckCircle2 className="h-3 w-3" /> LOLOS</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800"><AlertTriangle className="h-3 w-3" /> BELUM DINGIN</span>
                      )}
                    </td>
                    <td className="p-2.5"><DocumentLockBadge status={it.documentStatus} postedBy={it.postedBy} postedAt={it.postedAt} /></td>
                    <td className="p-2.5"><AuditTrailCell createdAt={it.createdAt} createdBy={it.createdBy} updatedAt={it.updatedAt} updatedBy={it.updatedBy} /></td>
                    <td className="p-2.5 text-center">
                      <DocumentRowActions
                        status={it.documentStatus}
                        posting={postingId === it.id}
                        onPost={() => postMpn(it.id)}
                        onEdit={() => {
                          setEditMpn(it);
                          setMpnForm({
                            checkDate: it.checkDate, batchNo: it.batchNo, productName: it.productName,
                            coolingStartTime: it.coolingStartTime, coolingEndTime: it.coolingEndTime,
                            initialTemp: it.initialTemp, finalTemp: it.finalTemp, ambientTemp: it.ambientTemp,
                            targetTempMax: it.targetTempMax, picName: it.picName, qcVerifierName: it.qcVerifierName || "",
                            notes: it.notes || "",
                          });
                          setIsMpnOpen(true);
                        }}
                        onPrint={() => printQcRecord({ title: "Monitoring Pendinginan Nectar Syrup (QC-051-MPN)", docCode: "QC-051-MPN", revision: it.revisionCode || "00", record: it })}
                        onDelete={() => deleteMpn(it.id)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <GlobalModal open={isMpnOpen} onOpenChange={setIsMpnOpen} size="xl" title={<span className="text-base">{editMpn ? `Edit MPN (${editMpn.documentNo})` : "Catat Monitoring Pendinginan (QC-051-MPN)"}</span>}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs py-2">
            <div><label className="font-semibold">Tanggal *</label><Input type="date" value={mpnForm.checkDate} onChange={(e) => setMpnForm({ ...mpnForm, checkDate: e.target.value })} className="mt-1 h-8" /></div>
            <div><label className="font-semibold">Kode Barang *</label><Input value={mpnForm.batchNo} onChange={(e) => setMpnForm({ ...mpnForm, batchNo: e.target.value })} className="mt-1 h-8" /></div>
            <div><label className="font-semibold">Produk</label><div className="mt-1"><ProductSelect value={mpnForm.productName || ""} onChange={(v) => setMpnForm((f) => ({ ...f, productName: v }))} placeholder="-- Pilih Produk --" /></div></div>
            <div><label className="font-semibold">Jam Mulai *</label><Input type="time" value={mpnForm.coolingStartTime} onChange={(e) => setMpnForm({ ...mpnForm, coolingStartTime: e.target.value })} className="mt-1 h-8" /></div>
            <div><label className="font-semibold">Jam Selesai *</label><Input type="time" value={mpnForm.coolingEndTime} onChange={(e) => setMpnForm({ ...mpnForm, coolingEndTime: e.target.value })} className="mt-1 h-8" /></div>
            <div><label className="font-semibold">Suhu Ruang (°C)</label><Input type="number" step="0.1" value={mpnForm.ambientTemp} onChange={(e) => setMpnForm({ ...mpnForm, ambientTemp: parseFloat(e.target.value) || 0 })} className="mt-1 h-8" /></div>
            <div><label className="font-semibold">Suhu Awal (°C)</label><Input type="number" step="0.1" value={mpnForm.initialTemp} onChange={(e) => setMpnForm({ ...mpnForm, initialTemp: parseFloat(e.target.value) || 0 })} className="mt-1 h-8" /></div>
            <div><label className="font-semibold">Suhu Akhir (°C)</label><Input type="number" step="0.1" value={mpnForm.finalTemp} onChange={(e) => setMpnForm({ ...mpnForm, finalTemp: parseFloat(e.target.value) || 0 })} className="mt-1 h-8" /></div>
            <div><label className="font-semibold">Target Maks (°C)</label><Input type="number" step="0.1" value={mpnForm.targetTempMax ?? 35} onChange={(e) => setMpnForm({ ...mpnForm, targetTempMax: parseFloat(e.target.value) || 35 })} className="mt-1 h-8" /></div>
            <div><label className="font-semibold">Nama PIC *</label><div className="mt-1"><EmployeeSelect value={mpnForm.picName} onChange={(v) => setMpnForm((f) => ({ ...f, picName: v }))} placeholder="-- Pilih PIC --" required /></div></div>
            <div><label className="font-semibold">Verifikator QC</label><div className="mt-1"><EmployeeSelect value={mpnForm.qcVerifierName || ""} onChange={(v) => setMpnForm((f) => ({ ...f, qcVerifierName: v }))} placeholder="-- Pilih Verifikator QC --" /></div></div>
            <div><label className="font-semibold">Catatan</label><Input value={mpnForm.notes || ""} onChange={(e) => setMpnForm({ ...mpnForm, notes: e.target.value })} className="mt-1 h-8" /></div>
          </div>
          {editMpn && <AuditTrailPanel createdAt={editMpn.createdAt} createdBy={editMpn.createdBy} updatedAt={editMpn.updatedAt} updatedBy={editMpn.updatedBy} documentStatus={editMpn.documentStatus} postedAt={editMpn.postedAt} postedBy={editMpn.postedBy} isOverrideMode={isDocumentFinal(editMpn.documentStatus)} />}
          <GlobalModalFooter>
            <Button variant="outline" onClick={() => setIsMpnOpen(false)}>Batal</Button>
            <Button onClick={saveMpn} className="bg-sky-600 hover:bg-sky-700 text-white">{editMpn ? "Simpan Perubahan" : "Simpan Draft MPN"}</Button>
          </GlobalModalFooter>
        </GlobalModal>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <PackageCheck className="h-4 w-4 text-indigo-600" />
          <span>Form <strong>QC-052-MPD</strong> — Monitoring Penutupan Drum, Segel & Kebersihan Kemasan Gula Cair.</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="text-xs gap-1.5 text-emerald-700 border-emerald-300" onClick={() => exportDrumClosureExcel(drumList, month)}>
            <Download className="h-3.5 w-3.5" />
            Export MPD Excel
          </Button>
          <Button size="sm" className="text-xs gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white" onClick={() => { setEditDrum(null); setDrumForm(defaultDrumForm(batchNo)); setIsDrumOpen(true); }}>
            <Plus className="h-3.5 w-3.5" />
            Catat Penutupan Drum
          </Button>
        </div>
      </div>

      <Card className="border shadow-xs">
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b">
              <tr>
                <th className="p-2.5">No. Dokumen</th>
                <th className="p-2.5">Tanggal / Kode Barang</th>
                <th className="p-2.5">No. Drum & Segel</th>
                <th className="p-2.5">Jam / Suhu Tutup</th>
                <th className="p-2.5">Checklist (Segel/Bersih/Label)</th>
                <th className="p-2.5 text-center">Status</th>
                <th className="p-2.5">Dok</th>
                <th className="p-2.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {drumList.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">Belum ada data Monitoring Penutupan Drum (QC-052-MPD).</td></tr>
              ) : drumList.map((it) => (
                <tr key={it.id} className="hover:bg-muted/20">
                  <td className="p-2.5 font-mono font-semibold text-primary">{it.documentNo}</td>
                  <td className="p-2.5"><div>{it.checkDate}</div><div className="text-[11px] font-mono text-muted-foreground">{it.batchNo}</div></td>
                  <td className="p-2.5"><div><strong>{it.drumNo}</strong> ({it.packagingType})</div><div className="text-[11px] text-muted-foreground">Segel: {it.sealNo || "-"}</div></td>
                  <td className="p-2.5">{it.closureTime} ({it.tempAtClosure}°C)</td>
                  <td className="p-2.5">{it.isSealIntact ? "✓" : "✗"} Segel / {it.isCleanDry ? "✓" : "✗"} Kering / {it.isLabelMatched ? "✓" : "✗"} Label</td>
                  <td className="p-2.5 text-center">
                    {it.overallStatus === "passed" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800"><CheckCircle2 className="h-3 w-3" /> LOLOS</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800"><AlertTriangle className="h-3 w-3" /> TINDAKAN</span>
                    )}
                  </td>
                  <td className="p-2.5"><DocumentLockBadge status={it.documentStatus} postedBy={it.postedBy} postedAt={it.postedAt} /></td>
                  <td className="p-2.5 text-center">
                    <DocumentRowActions
                      status={it.documentStatus}
                      posting={postingId === it.id}
                      onPost={() => postDrum(it.id)}
                      onEdit={() => {
                        setEditDrum(it);
                        setDrumForm({
                          checkDate: it.checkDate, batchNo: it.batchNo, productName: it.productName,
                          drumNo: it.drumNo, packagingType: it.packagingType, closureTime: it.closureTime,
                          sealNo: it.sealNo || "", tempAtClosure: it.tempAtClosure,
                          isSealIntact: it.isSealIntact, isCleanDry: it.isCleanDry, isLabelMatched: it.isLabelMatched,
                          picName: it.picName, qcVerifierName: it.qcVerifierName || "", notes: it.notes || "",
                        });
                        setIsDrumOpen(true);
                      }}
                      onPrint={() => printQcRecord({ title: "Monitoring Penutupan Drum (QC-052-MPD)", docCode: "QC-052-MPD", revision: it.revisionCode || "00", record: it })}
                      onDelete={() => deleteDrum(it.id)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <GlobalModal open={isDrumOpen} onOpenChange={setIsDrumOpen} size="xl" title={<span className="text-base">{editDrum ? `Edit Penutupan Drum (${editDrum.documentNo})` : "Catat Penutupan Drum (QC-052-MPD)"}</span>}>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs py-2">
          <div><label className="font-semibold">Tanggal *</label><Input type="date" value={drumForm.checkDate} onChange={(e) => setDrumForm({ ...drumForm, checkDate: e.target.value })} className="mt-1 h-8" /></div>
          <div><label className="font-semibold">Kode Barang *</label><Input value={drumForm.batchNo} onChange={(e) => setDrumForm({ ...drumForm, batchNo: e.target.value })} className="mt-1 h-8" /></div>
          <div><label className="font-semibold">No. Drum *</label><Input value={drumForm.drumNo} onChange={(e) => setDrumForm({ ...drumForm, drumNo: e.target.value })} className="mt-1 h-8" /></div>
          <div><label className="font-semibold">Jenis Kemasan</label><Input value={drumForm.packagingType || ""} onChange={(e) => setDrumForm({ ...drumForm, packagingType: e.target.value })} className="mt-1 h-8" /></div>
          <div><label className="font-semibold">Jam Penutupan *</label><Input type="time" value={drumForm.closureTime} onChange={(e) => setDrumForm({ ...drumForm, closureTime: e.target.value })} className="mt-1 h-8" /></div>
          <div><label className="font-semibold">No. Segel</label><Input value={drumForm.sealNo || ""} onChange={(e) => setDrumForm({ ...drumForm, sealNo: e.target.value })} className="mt-1 h-8" /></div>
          <div><label className="font-semibold">Suhu Tutup (°C)</label><Input type="number" step="0.1" value={drumForm.tempAtClosure} onChange={(e) => setDrumForm({ ...drumForm, tempAtClosure: parseFloat(e.target.value) || 0 })} className="mt-1 h-8" /></div>
          <div><label className="font-semibold">PIC *</label><div className="mt-1"><EmployeeSelect value={drumForm.picName} onChange={(v) => setDrumForm((f) => ({ ...f, picName: v }))} placeholder="-- Pilih PIC --" required /></div></div>
          <div><label className="font-semibold">Verifikator QC</label><div className="mt-1"><EmployeeSelect value={drumForm.qcVerifierName || ""} onChange={(v) => setDrumForm((f) => ({ ...f, qcVerifierName: v }))} placeholder="-- Pilih Verifikator QC --" /></div></div>
          <div className="col-span-2 sm:col-span-3 flex flex-wrap gap-4 pt-1">
            <label className="flex items-center gap-2"><input type="checkbox" checked={drumForm.isSealIntact ?? true} onChange={(e) => setDrumForm({ ...drumForm, isSealIntact: e.target.checked })} /> Segel Utuh & Rapat</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={drumForm.isCleanDry ?? true} onChange={(e) => setDrumForm({ ...drumForm, isCleanDry: e.target.checked })} /> Tutup Drum Bersih & Kering</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={drumForm.isLabelMatched ?? true} onChange={(e) => setDrumForm({ ...drumForm, isLabelMatched: e.target.checked })} /> Label & Batch Sesuai</label>
          </div>
        </div>
        {editDrum && <AuditTrailPanel createdAt={editDrum.createdAt} createdBy={editDrum.createdBy} updatedAt={editDrum.updatedAt} updatedBy={editDrum.updatedBy} documentStatus={editDrum.documentStatus} postedAt={editDrum.postedAt} postedBy={editDrum.postedBy} isOverrideMode={isDocumentFinal(editDrum.documentStatus)} />}
        <GlobalModalFooter>
          <Button variant="outline" onClick={() => setIsDrumOpen(false)}>Batal</Button>
          <Button onClick={saveDrum} className="bg-indigo-600 hover:bg-indigo-700 text-white">{editDrum ? "Simpan Perubahan" : "Simpan Draft MPD"}</Button>
        </GlobalModalFooter>
      </GlobalModal>
    </div>
  );
}
