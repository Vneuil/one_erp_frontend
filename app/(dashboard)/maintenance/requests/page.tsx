"use client";

import * as React from "react";
import { Plus, Printer, Pencil, Trash2, Inbox, Hammer, ClipboardCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { GlobalModal, GlobalModalFooter, useAlert, useConfirm } from "@/components/shared/global-modal";
import { Button } from "@/components/ui/button";
import { MachineSelect, LocationSelect, DepartmentSelect } from "@/components/qc/master-pickers";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useAppStore } from "@/stores/app-store";
import { useNavigationAccess } from "@/providers/navigation-access";
import { formatActionError } from "@/lib/utils/error-message";
import {
  maintenanceApi,
  today,
  nowTime,
  type AcceptInput,
  type CompleteInput,
  type MaintenanceRequest,
  type MaintenanceRequestInput,
  type RequestStatus,
  type VerifyInput,
} from "@/lib/api/maintenance";
import { RequestPrint } from "./_components/request-print";
import { VERIFY_POINTS } from "./_components/verify-points";

const STATUS: Record<RequestStatus, { label: string; tone: string }> = {
  submitted: { label: "Diajukan", tone: "bg-amber-100 text-amber-800" },
  accepted: { label: "Diterima MTC", tone: "bg-sky-100 text-sky-800" },
  repaired: { label: "Menunggu Verifikasi", tone: "bg-violet-100 text-violet-800" },
  verified: { label: "Selesai", tone: "bg-emerald-100 text-emerald-800" },
};

type Dialog =
  | { step: "request"; target: MaintenanceRequest | null; form: MaintenanceRequestInput }
  | { step: "accept"; target: MaintenanceRequest; form: AcceptInput }
  | { step: "complete"; target: MaintenanceRequest; form: CompleteInput }
  | { step: "verify"; target: MaintenanceRequest; form: VerifyInput };

const SELECT = "w-full h-8 text-xs border rounded-md px-2 bg-background";
const AREA = "w-full text-xs border rounded-md px-2 py-1.5 bg-background";

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={wide ? "col-span-full block" : "block"}>
      <span className="font-semibold block mb-1">{label}</span>
      {children}
    </div>
  );
}

export default function MaintenanceRequestsPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const { currentUser, currentCompany } = useAppStore();
  const { canCreate, canEdit, canDelete, canApprove } = useNavigationAccess();
  const me = currentUser?.name || currentUser?.email || "";

  const [month, setMonth] = React.useState(today().slice(0, 7));
  const [status, setStatus] = React.useState("");
  const [rows, setRows] = React.useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [dialog, setDialog] = React.useState<Dialog | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [printing, setPrinting] = React.useState<MaintenanceRequest | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await maintenanceApi.listRequests({ month: month || undefined, status: status || undefined });
      setRows(res.data || []);
    } catch (err) {
      await alert(formatActionError("Gagal memuat permintaan perbaikan", err));
    } finally {
      setLoading(false);
    }
  }, [month, status, alert]);

  React.useEffect(() => {
    load();
  }, [load]);

  React.useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(null);
    window.addEventListener("afterprint", done, { once: true });
    const timer = window.setTimeout(() => window.print(), 100);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);

  const openRequest = (target: MaintenanceRequest | null) =>
    setDialog({
      step: "request",
      target,
      form: target
        ? {
            requestDate: target.requestDate,
            requestTime: target.requestTime,
            machineName: target.machineName,
            location: target.location,
            machineNo: target.machineNo,
            department: target.department,
            repairType: target.repairType,
            problem: target.problem,
            requester: target.requester,
          }
        : {
            requestDate: today(),
            requestTime: nowTime(),
            machineName: "",
            location: "",
            machineNo: "",
            department: "Produksi",
            repairType: "breakdown",
            problem: "",
            requester: me,
          },
    });

  const save = async () => {
    if (!dialog) return;
    setSaving(true);
    try {
      if (dialog.step === "request") {
        if (dialog.target) await maintenanceApi.updateRequest(dialog.target.id, dialog.form);
        else await maintenanceApi.createRequest(dialog.form);
      } else if (dialog.step === "accept") {
        await maintenanceApi.acceptRequest(dialog.target.id, dialog.form);
      } else if (dialog.step === "complete") {
        await maintenanceApi.completeRequest(dialog.target.id, dialog.form);
      } else {
        await maintenanceApi.verifyRequest(dialog.target.id, dialog.form);
      }
      setDialog(null);
      await load();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan", err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: MaintenanceRequest) => {
    const ok = await confirm({
      title: "Hapus Permintaan",
      message: `Hapus ${row.documentNo}?`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await maintenanceApi.deleteRequest(row.id);
      await load();
    } catch (err) {
      await alert(formatActionError("Gagal menghapus", err));
    }
  };

  // Patches the open dialog's form; each step only passes its own fields.
  const set = (patch: object) => setDialog((d) => d && ({ ...d, form: { ...d.form, ...patch } } as Dialog));

  const titles = {
    request: "Permintaan Perbaikan Mesin",
    accept: "Terima Permintaan (Maintenance)",
    complete: "Hasil Perbaikan",
    verify: "Verifikasi & Serah Terima (SPV Produksi)",
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Permintaan Perbaikan Mesin (PMP)"
        description="Pengajuan perbaikan, penerimaan oleh maintenance, hasil perbaikan, sampai verifikasi SPV Produksi (Form MNT-001-PMP)"
      >
        {canCreate("maintenance") && (
          <Button size="sm" onClick={() => openRequest(null)} className="gap-1.5">
            <Plus className="h-4 w-4" /> Ajukan Perbaikan
          </Button>
        )}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3 border-b border-border pb-4">
        <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-8 text-xs w-40" aria-label="Bulan" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 text-xs border rounded-md px-2 bg-background w-48" aria-label="Status">
          <option value="">Semua Status</option>
          {Object.entries(STATUS).map(([value, s]) => (
            <option key={value} value={value}>{s.label}</option>
          ))}
        </select>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b bg-muted/40 text-muted-foreground font-semibold">
                {["Dokumen", "Mesin / Lokasi", "Masalah", "Pengaju", "Maintenance", "Status"].map((h) => (
                  <th key={h} className="py-2.5 px-3">{h}</th>
                ))}
                <th className="py-2.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading || rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted-foreground">
                    {loading ? "Memuat data..." : "Belum ada permintaan perbaikan."}
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="border-b hover:bg-muted/20 align-top">
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-semibold text-primary whitespace-nowrap">{r.documentNo}</div>
                      <div className="text-muted-foreground whitespace-nowrap">{r.requestDate} {r.requestTime}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold">{r.machineName}</div>
                      <div className="text-muted-foreground">{r.location}{r.machineNo && ` • ${r.machineNo}`}</div>
                    </td>
                    <td className="py-2.5 px-3 max-w-xs">
                      <div className="line-clamp-2">{r.problem}</div>
                      {r.status === "accepted" && r.verificationNote && (
                        <div className="text-amber-700 line-clamp-2">Dikembalikan SPV: {r.verificationNote}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div>{r.requester}</div>
                      <div className="text-muted-foreground">{r.department}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div>{r.engineer || r.receiver || "-"}</div>
                      {r.target && <div className="text-muted-foreground">Target: {r.target}</div>}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS[r.status].tone}`}>
                        {STATUS[r.status].label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap justify-end gap-1.5 min-w-24">
                        {r.status === "submitted" && canEdit("maintenance") && (
                          <Button size="sm" className="h-7 px-2 text-xs gap-1" onClick={() => setDialog({ step: "accept", target: r, form: { serviceType: "internal", target: "Segera", receiver: me, receivedDate: today(), receivedTime: nowTime() } })}>
                            <Inbox className="h-3.5 w-3.5" /> Terima
                          </Button>
                        )}
                        {(r.status === "accepted" || r.status === "repaired") && canEdit("maintenance") && (
                          <Button size="sm" className="h-7 px-2 text-xs gap-1" variant={r.status === "accepted" ? "default" : "outline"} onClick={() => setDialog({ step: "complete", target: r, form: { repairDetail: r.repairDetail, repairDate: r.repairDate || today(), repairTime: r.repairTime || nowTime(), repairPlace: r.repairPlace || "Bengkel", engineer: r.engineer || me } })}>
                            <Hammer className="h-3.5 w-3.5" /> Hasil
                          </Button>
                        )}
                        {r.status === "repaired" && canApprove("maintenance") && (
                          <Button size="sm" className="h-7 px-2 text-xs gap-1" onClick={() => setDialog({ step: "verify", target: r, form: { verification: { toolsAccounted: false, damageFixed: false, areaClean: false, machineClean: false, noOilSpill: false }, verificationNote: "", verifiedDate: today() } })}>
                            <ClipboardCheck className="h-3.5 w-3.5" /> Verifikasi
                          </Button>
                        )}
                        <Button size="sm" className="h-7 px-2 text-xs gap-1" variant="outline" onClick={() => setPrinting(r)} aria-label={`Cetak ${r.documentNo}`}>
                          <Printer className="h-3.5 w-3.5" />
                        </Button>
                        {r.status === "submitted" && canEdit("maintenance") && (
                          <Button size="sm" className="h-7 px-2 text-xs gap-1" variant="outline" onClick={() => openRequest(r)} aria-label={`Ubah ${r.documentNo}`}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {r.status === "submitted" && canDelete("maintenance") && (
                          <Button size="sm" className="h-7 px-2 text-xs gap-1" variant="outline" onClick={() => remove(r)} aria-label={`Hapus ${r.documentNo}`}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <GlobalModal
        open={dialog !== null}
        onOpenChange={(open) => !open && setDialog(null)}
        size="xl"
        title={dialog ? `${titles[dialog.step]}${dialog.target ? ` — ${dialog.target.documentNo}` : ""}` : ""}
      >
        {dialog && dialog.step !== "request" && (
          <div className="rounded-md border bg-muted/30 p-2.5 text-xs">
            <div className="font-semibold">{dialog.target.machineName} • {dialog.target.location}</div>
            <div className="whitespace-pre-wrap">{dialog.target.problem}</div>
            {dialog.step === "verify" && (
              <div className="mt-1 whitespace-pre-wrap">
                <b>Perbaikan ({dialog.target.engineer}):</b> {dialog.target.repairDetail}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs py-2">
          {dialog?.step === "request" && (
            <>
              <Field label="Nama Mesin Proses Produksi"><MachineSelect byName value={dialog.form.machineName} onChange={(v, a) => set(a ? { machineName: v, machineNo: a.assetCode, ...(a.location ? { location: a.location } : {}) } : { machineName: v })} /></Field>
              <Field label="Lokasi"><LocationSelect value={dialog.form.location} onChange={(v) => set({ location: v })} /></Field>
              <Field label="No. Mesin"><Input value={dialog.form.machineNo} onChange={(e) => set({ machineNo: e.target.value })} className="h-8 text-xs" /></Field>
              <Field label="Diajukan oleh Bagian"><DepartmentSelect extra={["Produksi", "QC", "Gudang", "Maintenance"]} value={dialog.form.department} onChange={(v) => set({ department: v })} /></Field>
              <Field label="Jenis Perbaikan">
                <select value={dialog.form.repairType} onChange={(e) => set({ repairType: e.target.value })} className={SELECT}>
                  <option value="breakdown">Breakdown (kerusakan)</option>
                  <option value="preventive">Preventive</option>
                </select>
              </Field>
              <Field label="Nama Pengaju / Jabatan"><Input value={dialog.form.requester} onChange={(e) => set({ requester: e.target.value })} className="h-8 text-xs" /></Field>
              <Field label="Tanggal"><Input type="date" value={dialog.form.requestDate} onChange={(e) => set({ requestDate: e.target.value })} className="h-8 text-xs" /></Field>
              <Field label="Pukul"><Input type="time" value={dialog.form.requestTime} onChange={(e) => set({ requestTime: e.target.value })} className="h-8 text-xs" /></Field>
              <Field label="Deskripsi Masalah" wide><textarea rows={3} value={dialog.form.problem} onChange={(e) => set({ problem: e.target.value })} className={AREA} /></Field>
            </>
          )}

          {dialog?.step === "accept" && (
            <>
              <Field label="Keputusan">
                <select value={dialog.form.serviceType} onChange={(e) => set({ serviceType: e.target.value })} className={SELECT}>
                  <option value="internal">Service Internal</option>
                  <option value="external">Service Luar</option>
                </select>
              </Field>
              <Field label="Target Penyelesaian"><Input value={dialog.form.target} onChange={(e) => set({ target: e.target.value })} className="h-8 text-xs" /></Field>
              <Field label="Diterima Oleh (Nama / Jabatan)" wide><Input value={dialog.form.receiver} onChange={(e) => set({ receiver: e.target.value })} className="h-8 text-xs" /></Field>
              <Field label="Tanggal Terima"><Input type="date" value={dialog.form.receivedDate} onChange={(e) => set({ receivedDate: e.target.value })} className="h-8 text-xs" /></Field>
              <Field label="Pukul"><Input type="time" value={dialog.form.receivedTime} onChange={(e) => set({ receivedTime: e.target.value })} className="h-8 text-xs" /></Field>
            </>
          )}

          {dialog?.step === "complete" && (
            <>
              <Field label="Detail Perbaikan (alat, bahan, merk, pelumas)" wide><textarea rows={4} value={dialog.form.repairDetail} onChange={(e) => set({ repairDetail: e.target.value })} className={AREA} /></Field>
              <Field label="Tanggal Perbaikan"><Input type="date" value={dialog.form.repairDate} onChange={(e) => set({ repairDate: e.target.value })} className="h-8 text-xs" /></Field>
              <Field label="Jam"><Input type="time" value={dialog.form.repairTime} onChange={(e) => set({ repairTime: e.target.value })} className="h-8 text-xs" /></Field>
              <Field label="Tempat"><Input value={dialog.form.repairPlace} onChange={(e) => set({ repairPlace: e.target.value })} className="h-8 text-xs" /></Field>
              <Field label="Nama Engineer"><Input value={dialog.form.engineer} onChange={(e) => set({ engineer: e.target.value })} className="h-8 text-xs" /></Field>
            </>
          )}

          {dialog?.step === "verify" && (
            <>
              <div className="col-span-full space-y-2">
                <p className="text-muted-foreground">Centang yang sesuai. Jika ada yang tidak dicentang, permintaan dikembalikan ke maintenance.</p>
                {VERIFY_POINTS.map((p) => (
                  <label key={p.key} className="flex items-start gap-2 cursor-pointer">
                    <input type="checkbox" checked={dialog.form.verification[p.key]} onChange={(e) => set({ verification: { ...dialog.form.verification, [p.key]: e.target.checked } })} className="mt-0.5" />
                    <span>{p.label}</span>
                  </label>
                ))}
              </div>
              <Field label="Keterangan" wide><textarea rows={2} value={dialog.form.verificationNote} onChange={(e) => set({ verificationNote: e.target.value })} className={AREA} /></Field>
              <Field label="Tanggal Verifikasi"><Input type="date" value={dialog.form.verifiedDate} onChange={(e) => set({ verifiedDate: e.target.value })} className="h-8 text-xs" /></Field>
              <Field label="Diverifikasi oleh"><Input value={me} disabled className="h-8 text-xs" /></Field>
            </>
          )}
        </div>

        <GlobalModalFooter>
          <Button variant="outline" size="sm" onClick={() => setDialog(null)}>Batal</Button>
          <Button size="sm" onClick={save} disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</Button>
        </GlobalModalFooter>
      </GlobalModal>

      <RequestPrint request={printing} company={currentCompany?.name ?? ""} />
    </div>
  );
}
