"use client";

import * as React from "react";
import { UserPlus, Plus, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DepartmentSelect, ListSelect, PositionSelect } from "@/components/qc/master-pickers";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { hrisApi, type EmployeeRequisition } from "@/lib/api/hris";
import { useNavigationAccess } from "@/providers/navigation-access";

const EDUCATION_LEVELS = ["SD", "SMP", "SMA / SMK", "D1", "D2", "D3", "D4 / S1", "S2"] as const;

export default function EmployeeRequisitionsPage() {
  const { canApprove } = useNavigationAccess();
  const mayApprove = canApprove("hrm");

  const [items, setItems] = React.useState<EmployeeRequisition[]>([]);
  const [statusFilter, setStatusFilter] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [openNew, setOpenNew] = React.useState(false);
  const [form, setForm] = React.useState({
    department: "",
    positionTitle: "",
    headcountNeeded: 1,
    contractStatusRequested: "PROBATION_3M",
    reasonType: "NEW_POSITION",
    reasonDetail: "",
    minEducation: "D4 / S1",
    requiredSkills: "",
    proposedJobdesc: "",
    targetJoinDate: "",
    priority: "NORMAL",
  });

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await hrisApi.listRequisitions(statusFilter || undefined);
      if (res.success) setItems(res.data || []);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await hrisApi.createRequisition(form);
      setOpenNew(false);
      setNotice({ kind: "ok", text: "Permohonan karyawan baru berhasil diajukan." });
      await load();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal mengajukan permohonan." });
    }
  };

  const handleReview = async (id: string, decision: "APPROVED" | "REJECTED" | "FULFILLED") => {
    try {
      await hrisApi.reviewRequisition(id, decision);
      setNotice({ kind: "ok", text: `Permohonan berhasil diubah ke status ${decision}.` });
      await load();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal memproses permohonan." });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
            <UserPlus className="h-6 w-6 text-brand-primary" />
            <span>Permohonan Karyawan Baru (Employee Requisition)</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Pengajuan kebutuhan tenaga kerja baru per divisi beserta kualifikasi, draf Jobdesc, dan persetujuan HR/Manajemen.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
          >
            <option value="">Semua Status</option>
            <option value="SUBMITTED">SUBMITTED</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="FULFILLED">FULFILLED</option>
          </select>
          <Button variant="gradient" size="sm" className="gap-1.5 font-bold" onClick={() => setOpenNew(true)}>
            <Plus className="h-4 w-4" />
            Ajukan Permohonan
          </Button>
        </div>
      </div>

      {notice && (
        <div
          role={notice.kind === "err" ? "alert" : "status"}
          className={`px-3 py-2 rounded-lg border text-xs font-medium ${
            notice.kind === "err" ? "bg-rose-50 border-rose-200 text-rose-700" : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="space-y-3">
        {loading ? (
          <Card>
            <CardContent className="p-8 text-center text-xs text-muted-foreground">Memuat permohonan karyawan...</CardContent>
          </Card>
        ) : items.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-xs text-muted-foreground">Belum ada permohonan karyawan baru.</CardContent>
          </Card>
        ) : (
          items.map((r) => (
            <Card key={r.id} className="border-border shadow-2xs">
              <CardContent className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{r.requisitionNumber}</span>
                      <span className="font-bold text-sm text-foreground">
                        {r.positionTitle} ({r.headcountNeeded} Orang)
                      </span>
                      <Badge variant="outline">{r.priority}</Badge>
                      <Badge variant={r.status === "APPROVED" || r.status === "FULFILLED" ? "default" : "secondary"}>
                        {r.status}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Divisi: {r.department} · Pemohon: {r.requesterName || "-"} · Kontrak: {r.contractStatusRequested} · Target Masuk: {r.targetJoinDate || "-"}
                    </div>
                  </div>
                  {mayApprove && r.status === "SUBMITTED" && (
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="gradient" className="h-7 text-xs gap-1" onClick={() => handleReview(r.id, "APPROVED")}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Setujui
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-xs text-rose-600 gap-1" onClick={() => handleReview(r.id, "REJECTED")}>
                        <XCircle className="h-3.5 w-3.5" />
                        Tolak
                      </Button>
                    </div>
                  )}
                  {mayApprove && r.status === "APPROVED" && (
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleReview(r.id, "FULFILLED")}>
                      Tandai Terpenuhi
                    </Button>
                  )}
                </div>
                {r.proposedJobdesc && (
                  <div className="rounded-lg bg-slate-50 border border-border p-2.5 text-xs text-muted-foreground">
                    <strong>Draf Jobdesc:</strong> {r.proposedJobdesc}
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <GlobalModal open={openNew} onOpenChange={setOpenNew} size="xl" title="Form Permohonan Karyawan Baru">
          <form onSubmit={handleCreate} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1 font-semibold">
                Divisi / Departemen *
                <DepartmentSelect value={form.department} onChange={(v) => setForm((f) => ({ ...f, department: v }))} required />
              </div>
              <label className="space-y-1 font-semibold">
                Jabatan yang Dibutuhkan *
                <PositionSelect value={form.positionTitle || ""} onChange={(v) => setForm({ ...form, positionTitle: v })} />
              </label>
              <label className="space-y-1 font-semibold">
                Jumlah Kebutuhan (Orang)
                <Input type="number" min={1} value={form.headcountNeeded} onChange={(e) => setForm({ ...form, headcountNeeded: Number(e.target.value) })} />
              </label>
              <label className="space-y-1 font-semibold">
                Status Kontrak Diajukan
                <select
                  value={form.contractStatusRequested}
                  onChange={(e) => setForm({ ...form, contractStatusRequested: e.target.value })}
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="PROBATION_3M">Probation 3 Bulan</option>
                  <option value="CONTRACT_1Y">Kontrak 1 Tahun</option>
                  <option value="PERMANENT">Tetap</option>
                  <option value="FREELANCE">Freelance</option>
                </select>
              </label>
              <label className="space-y-1 font-semibold">
                Alasan Permohonan
                <select
                  value={form.reasonType}
                  onChange={(e) => setForm({ ...form, reasonType: e.target.value })}
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="NEW_POSITION">Posisi Baru</option>
                  <option value="EXPANSION">Ekspansi Tim</option>
                  <option value="REPLACEMENT">Penggantian Karyawan</option>
                </select>
              </label>
              <label className="space-y-1 font-semibold">
                Prioritas
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="NORMAL">NORMAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="URGENT">URGENT</option>
                </select>
              </label>
              <div className="space-y-1 font-semibold">
                Pendidikan Minimal
                <ListSelect values={EDUCATION_LEVELS} value={form.minEducation} onChange={(v) => setForm((f) => ({ ...f, minEducation: v }))} placeholder="-- Pilih Pendidikan --" />
              </div>
              <label className="space-y-1 font-semibold">
                Target Tanggal Masuk
                <Input type="date" value={form.targetJoinDate} onChange={(e) => setForm({ ...form, targetJoinDate: e.target.value })} />
              </label>
            </div>
            <label className="block space-y-1 font-semibold">
              Kualifikasi & Skill Wajib
              <Input value={form.requiredSkills} onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })} />
            </label>
            <label className="block space-y-1 font-semibold">
              Alasan Detail
              <Input value={form.reasonDetail} onChange={(e) => setForm({ ...form, reasonDetail: e.target.value })} />
            </label>
            <label className="block space-y-1 font-semibold">
              Rencana Uraian Tugas (Jobdesc)
              <textarea
                rows={4}
                value={form.proposedJobdesc}
                onChange={(e) => setForm({ ...form, proposedJobdesc: e.target.value })}
                className="w-full rounded-md border border-input p-2 text-xs"
              />
            </label>
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setOpenNew(false)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm">
                Kirim Permohonan
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
