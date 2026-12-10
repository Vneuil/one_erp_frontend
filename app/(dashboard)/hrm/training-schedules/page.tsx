"use client";

import * as React from "react";
import { Calendar, Plus, Users, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { hrmApi, type EmployeeItem } from "@/lib/api/hrm";
import { hrisApi, type TrainingSchedule } from "@/lib/api/hris";

const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export default function TrainingSchedulesPage() {
  const [year, setYear] = React.useState(new Date().getFullYear());
  const [schedules, setSchedules] = React.useState<TrainingSchedule[]>([]);
  const [employees, setEmployees] = React.useState<EmployeeItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [openForm, setOpenForm] = React.useState(false);
  const [editing, setEditing] = React.useState<TrainingSchedule | null>(null);
  const [form, setForm] = React.useState({
    title: "",
    category: "Hard Skill / Teknis",
    trainerName: "",
    organizer: "Internal HR",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    location: "Ruang Meeting Utama",
    targetDepartment: "Semua Divisi",
    description: "",
    status: "PLANNED",
  });

  const [assigningFor, setAssigningFor] = React.useState<TrainingSchedule | null>(null);
  const [selectedEmpIds, setSelectedEmpIds] = React.useState<string[]>([]);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, eRes] = await Promise.all([
        hrisApi.listTrainingSchedules(year),
        hrmApi.listEmployees({ page: 1, perPage: 200 }),
      ]);
      if (sRes.success) setSchedules(sRes.data || []);
      if (eRes.success) setEmployees(eRes.data || []);
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal memuat jadwal training." });
    } finally {
      setLoading(false);
    }
  }, [year]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await hrisApi.updateTrainingSchedule(editing.id, { ...form, year });
        setNotice({ kind: "ok", text: "Jadwal training berhasil diperbarui." });
      } else {
        await hrisApi.createTrainingSchedule({ ...form, year });
        setNotice({ kind: "ok", text: "Jadwal training baru berhasil ditambahkan." });
      }
      setOpenForm(false);
      await loadAll();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal menyimpan jadwal training." });
    }
  };

  const handleAssign = async () => {
    if (!assigningFor) return;
    try {
      await hrisApi.assignTrainingParticipants(assigningFor.id, selectedEmpIds);
      setAssigningFor(null);
      setNotice({ kind: "ok", text: "Daftar peserta training berhasil diperbarui." });
      await loadAll();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal menyimpan peserta." });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
            <Calendar className="h-6 w-6 text-brand-primary" />
            <span>Jadwal Training Tahunan</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Perencanaan kalender pelatihan tahunan, materi & pemateri, serta penunjukan peserta karyawan.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value) || new Date().getFullYear())}
            className="w-24 h-9 text-xs font-bold"
          />
          <Button
            variant="gradient"
            size="sm"
            className="gap-1.5 font-bold"
            onClick={() => {
              setEditing(null);
              setOpenForm(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Buat Jadwal Training
          </Button>
        </div>
      </div>

      {/* Annual Calendar Matrix */}
      <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-2">
        {MONTHS_ID.map((mName, idx) => {
          const mm = String(idx + 1).padStart(2, "0");
          const count = schedules.filter((s) => s.startDate.startsWith(`${year}-${mm}`)).length;
          return (
            <div key={mName} className="rounded-xl border border-border bg-white p-2.5 text-center shadow-2xs">
              <div className="text-[11px] font-bold text-muted-foreground">{mName}</div>
              <div className={`text-lg font-black ${count > 0 ? "text-brand-primary" : "text-slate-300"}`}>{count}</div>
            </div>
          );
        })}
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
            <CardContent className="p-8 text-center text-xs text-muted-foreground">Memuat jadwal training...</CardContent>
          </Card>
        ) : schedules.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-xs text-muted-foreground">
              Belum ada jadwal training untuk tahun {year}.
            </CardContent>
          </Card>
        ) : (
          schedules.map((s) => (
            <Card key={s.id} className="border-border shadow-2xs">
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-foreground text-sm">{s.title}</span>
                    <Badge variant="outline">{s.status}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {s.startDate} s/d {s.endDate} · Pemateri: {s.trainerName || "-"} · Lokasi: {s.location || "-"} · Target: {s.targetDepartment || "-"}
                  </div>
                  <div className="text-[11px] text-brand-primary font-semibold">
                    Peserta terdaftar: {(s.participants || []).length} orang
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1"
                    onClick={() => {
                      setAssigningFor(s);
                      setSelectedEmpIds((s.participants || []).map((p) => p.employeeId));
                    }}
                  >
                    <Users className="h-3.5 w-3.5" />
                    Atur Peserta
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={() => {
                      setEditing(s);
                      setForm({
                        title: s.title,
                        category: s.category,
                        trainerName: s.trainerName,
                        organizer: s.organizer,
                        startDate: s.startDate,
                        endDate: s.endDate,
                        location: s.location,
                        targetDepartment: s.targetDepartment,
                        description: s.description || "",
                        status: s.status,
                      });
                      setOpenForm(true);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs text-rose-600"
                    onClick={async () => {
                      await hrisApi.deleteTrainingSchedule(s.id);
                      await loadAll();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Modal Form Training */}
      <Dialog open={openForm} onOpenChange={setOpenForm}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Jadwal Training" : "Buat Jadwal Training Tahunan"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3 text-xs">
            <label className="block space-y-1 font-semibold">
              Judul Pelatihan *
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 font-semibold">
                Kategori
                <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </label>
              <label className="space-y-1 font-semibold">
                Pemateri / Trainer
                <Input value={form.trainerName} onChange={(e) => setForm({ ...form, trainerName: e.target.value })} />
              </label>
              <label className="space-y-1 font-semibold">
                Tanggal Mulai *
                <Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
              </label>
              <label className="space-y-1 font-semibold">
                Tanggal Selesai *
                <Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required />
              </label>
              <label className="space-y-1 font-semibold">
                Lokasi
                <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </label>
              <label className="space-y-1 font-semibold">
                Status
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="PLANNED">PLANNED</option>
                  <option value="ONGOING">ONGOING</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1 font-semibold">
              Target Divisi / Deskripsi
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-md border border-input p-2 text-xs"
              />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setOpenForm(false)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm">
                Simpan Jadwal
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Assign Participants */}
      <Dialog open={Boolean(assigningFor)} onOpenChange={(open) => !open && setAssigningFor(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pilih Peserta: {assigningFor?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-xs max-h-80 overflow-y-auto">
            {employees.map((emp) => {
              const checked = selectedEmpIds.includes(emp.id);
              return (
                <label key={emp.id} className="flex items-center justify-between rounded-lg border border-border p-2.5 cursor-pointer hover:bg-slate-50">
                  <div>
                    <div className="font-semibold text-foreground">{emp.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {emp.nip} · {emp.department}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSelectedEmpIds(
                        e.target.checked ? [...selectedEmpIds, emp.id] : selectedEmpIds.filter((id) => id !== emp.id)
                      )
                    }
                  />
                </label>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setAssigningFor(null)}>
              Batal
            </Button>
            <Button variant="gradient" size="sm" onClick={handleAssign}>
              Simpan ({selectedEmpIds.length} Peserta)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
