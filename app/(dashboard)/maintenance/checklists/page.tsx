"use client";

import * as React from "react";
import { Plus, Printer, Pencil, Eye, Trash2, ClipboardCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { GlobalModal, GlobalModalFooter, useAlert, useConfirm } from "@/components/shared/global-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useAppStore } from "@/stores/app-store";
import { useNavigationAccess } from "@/providers/navigation-access";
import { formatActionError } from "@/lib/utils/error-message";
import {
  maintenanceApi,
  today,
  type ChecklistCell,
  type ChecklistInput,
  type ChecklistTemplate,
  type ChecklistWeek,
  type MaintenanceChecklist,
} from "@/lib/api/maintenance";
import { ChecklistPrint } from "./_components/checklist-print";
import { EmployeeSelect } from "@/components/qc/master-pickers";

/** A month can span five calendar weeks. */
const WEEKS = 5;
const emptyWeeks = (): ChecklistWeek[] => Array.from({ length: WEEKS }, () => ({ date: "", performer: "", cells: {} }));
/** Sheets saved with four columns get the missing fifth. */
const padWeeks = (weeks: ChecklistWeek[]) => [...weeks, ...emptyWeeks()].slice(0, WEEKS);

interface Editor {
  template: ChecklistTemplate;
  sheet: MaintenanceChecklist | null;
  form: ChecklistInput;
  week: number;
}

/** The first week nobody has filled in yet, which is what the user came to do. */
const nextWeek = (weeks: ChecklistWeek[]) => {
  const i = weeks.findIndex((w) => Object.keys(w.cells).length === 0);
  return i < 0 ? 0 : i;
};

export default function MaintenanceChecklistsPage() {
  const alert = useAlert();
  const confirm = useConfirm();
  const { currentUser, currentCompany } = useAppStore();
  const { canCreate, canEdit, canDelete, canApprove } = useNavigationAccess();
  const me = currentUser?.name || currentUser?.email || "";

  const [period, setPeriod] = React.useState(today().slice(0, 7));
  const [templates, setTemplates] = React.useState<ChecklistTemplate[]>([]);
  const [sheets, setSheets] = React.useState<MaintenanceChecklist[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [editor, setEditor] = React.useState<Editor | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [printing, setPrinting] = React.useState<MaintenanceChecklist | null>(null);

  const load = React.useCallback(async () => {
    if (!period) return;
    setLoading(true);
    try {
      const [tpl, list] = await Promise.all([
        maintenanceApi.listTemplates(),
        maintenanceApi.listChecklists({ period }),
      ]);
      setTemplates(tpl.data || []);
      setSheets(list.data || []);
    } catch (err) {
      await alert(formatActionError("Gagal memuat ceklis perawatan", err));
    } finally {
      setLoading(false);
    }
  }, [period, alert]);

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

  const open = (template: ChecklistTemplate, sheet: MaintenanceChecklist | null) => {
    const weeks = sheet ? padWeeks(sheet.weeks) : emptyWeeks();
    setEditor({
      // A saved sheet keeps the points it was created with.
      template: sheet ? { ...template, points: sheet.points, revision: sheet.revision } : template,
      sheet,
      week: nextWeek(weeks),
      form: { templateCode: template.code, period, pic: sheet?.pic ?? me, weeks, notes: sheet?.notes ?? "" },
    });
  };

  const locked = editor !== null && (editor.sheet ? editor.sheet.status === "checked" || !canEdit("maintenance") : false);

  const setForm = (patch: Partial<ChecklistInput>) => setEditor((e) => e && { ...e, form: { ...e.form, ...patch } });

  // Touching a week stamps today and the current user if those are still blank.
  const setWeek = (patch: (w: ChecklistWeek) => ChecklistWeek) =>
    setEditor((e) => {
      if (!e) return e;
      const weeks = e.form.weeks.map((w, i) =>
        i === e.week ? patch({ ...w, date: w.date || today(), performer: w.performer || me }) : w,
      );
      return { ...e, form: { ...e.form, weeks } };
    });

  const setCell = (key: string, cell: ChecklistCell) =>
    setWeek((w) => ({ ...w, cells: { ...w.cells, [key]: cell } }));

  const save = async () => {
    if (!editor) return;
    setSaving(true);
    try {
      if (editor.sheet) await maintenanceApi.updateChecklist(editor.sheet.id, editor.form);
      else await maintenanceApi.createChecklist(editor.form);
      setEditor(null);
      await load();
    } catch (err) {
      await alert(formatActionError("Gagal menyimpan ceklis", err));
    } finally {
      setSaving(false);
    }
  };

  const act = async (sheet: MaintenanceChecklist, kind: "check" | "delete") => {
    const check = kind === "check";
    const ok = await confirm({
      title: check ? "Tandai Sudah Diperiksa" : "Hapus Ceklis",
      message: check
        ? `Ceklis ${sheet.room} akan ditandatangani atas nama ${me} dan tidak bisa diubah lagi.`
        : `Hapus ceklis ${sheet.room} (${sheet.documentNo})?`,
      confirmText: check ? "Periksa" : "Hapus",
      variant: check ? "default" : "destructive",
    });
    if (!ok) return;
    try {
      if (check) await maintenanceApi.checkChecklist(sheet.id, today());
      else await maintenanceApi.deleteChecklist(sheet.id);
      await load();
    } catch (err) {
      await alert(formatActionError(check ? "Gagal memeriksa ceklis" : "Gagal menghapus ceklis", err));
    }
  };

  const week = editor?.form.weeks[editor.week];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perawatan Alat, Mesin & Gedung (PAM)"
        description="Ceklis mingguan per ruangan, diperiksa Supervisor Produksi (Form MNT-003-PAM1 s/d PAM5)"
      >
        <Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="h-8 text-xs w-40" aria-label="Bulan" />
      </PageHeader>

      {loading ? (
        <p className="py-8 text-center text-xs text-muted-foreground">Memuat data...</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {templates.map((t) => {
            const sheet = sheets.find((s) => s.templateCode === t.code) ?? null;
            const filled = sheet?.weeks.filter((w) => Object.keys(w.cells).length > 0).length ?? 0;
            const issues = sheet?.weeks.reduce((n, w) => n + Object.values(w.cells).filter((c) => !c.ok).length, 0) ?? 0;
            return (
              <Card key={t.code}>
                <CardContent className="p-4 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold">{t.room}</div>
                      <div className="text-muted-foreground font-mono">MNT-003-{t.code}{sheet && ` • ${sheet.documentNo}`}</div>
                    </div>
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      !sheet ? "bg-muted text-muted-foreground"
                        : sheet.status === "checked" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    }`}>
                      {!sheet ? "Belum diisi" : sheet.status === "checked" ? "Diperiksa SPV" : "Menunggu SPV"}
                    </span>
                  </div>
                  <div className="text-muted-foreground">
                    Terisi {filled}/{WEEKS} minggu
                    {issues > 0 && <span className="text-amber-700"> • {issues} temuan</span>}
                    {sheet?.supervisor && ` • ${sheet.supervisor}, ${sheet.checkedDate}`}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {!sheet && canCreate("maintenance") && (
                      <Button size="sm" className="h-7 px-2 text-xs gap-1" onClick={() => open(t, null)}><Plus className="h-3.5 w-3.5" /> Isi Ceklis</Button>
                    )}
                    {sheet && (
                      <>
                        <Button size="sm" className="h-7 px-2 text-xs gap-1" variant="outline" onClick={() => open(t, sheet)}>
                          {sheet.status === "open" && canEdit("maintenance")
                            ? <><Pencil className="h-3.5 w-3.5" /> Isi</>
                            : <><Eye className="h-3.5 w-3.5" /> Lihat</>}
                        </Button>
                        {sheet.status === "open" && filled > 0 && canApprove("maintenance") && (
                          <Button size="sm" className="h-7 px-2 text-xs gap-1" onClick={() => act(sheet, "check")}><ClipboardCheck className="h-3.5 w-3.5" /> Periksa</Button>
                        )}
                        <Button size="sm" className="h-7 px-2 text-xs gap-1" variant="outline" onClick={() => setPrinting(sheet)} aria-label={`Cetak ${t.room}`}>
                          <Printer className="h-3.5 w-3.5" />
                        </Button>
                        {sheet.status === "open" && canDelete("maintenance") && (
                          <Button size="sm" className="h-7 px-2 text-xs gap-1" variant="outline" onClick={() => act(sheet, "delete")} aria-label={`Hapus ${t.room}`}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <GlobalModal
        open={editor !== null}
        onOpenChange={(o) => !o && setEditor(null)}
        size="xl"
        title={editor ? `PAM ${editor.template.room} — ${editor.form.period}` : ""}
      >
        {editor && week && (
          <div className="space-y-3 text-xs">
            <div className="flex gap-1.5" role="tablist">
              {editor.form.weeks.map((w, i) => (
                <Button key={i} size="sm" className="h-7 px-2 text-xs gap-1" role="tab" aria-selected={editor.week === i} variant={editor.week === i ? "default" : "outline"} onClick={() => setEditor({ ...editor, week: i })}>
                  Minggu {i + 1}{Object.keys(w.cells).length > 0 && " ✓"}
                </Button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block"><span className="font-semibold block mb-1">Penanggung Jawab</span>
                <EmployeeSelect everyone value={editor.form.pic || ""} disabled={locked} onChange={(v) => setForm({ pic: v })} /></label>
              <label className="block"><span className="font-semibold block mb-1">Tanggal Pelaksanaan</span>
                <Input type="date" value={week.date} disabled={locked} onChange={(e) => setWeek((w) => ({ ...w, date: e.target.value }))} className="h-8 text-xs" /></label>
              <label className="block"><span className="font-semibold block mb-1">Pelaksana (paraf)</span>
                <EmployeeSelect everyone value={week.performer || ""} disabled={locked} onChange={(v) => setWeek((w) => ({ ...w, performer: v }))} /></label>
            </div>

            {!locked && (
              <Button size="sm" className="h-7 px-2 text-xs gap-1" onClick={() => setWeek((w) => ({
                ...w,
                cells: Object.fromEntries(editor.template.points.map((p) => [p.key, w.cells[p.key]?.note ? w.cells[p.key] : { ok: true }])),
              }))}>
                ✓ Centang Semua (yang belum ada temuan)
              </Button>
            )}

            <div className="border rounded-md divide-y">
              {editor.template.points.map((p, i) => {
                const cell = week.cells[p.key];
                return (
                  <React.Fragment key={p.key}>
                    {p.group !== editor.template.points[i - 1]?.group && (
                      <div className="bg-muted/50 px-2.5 py-1.5 font-bold">{p.group}</div>
                    )}
                    <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_1fr] items-center gap-2 px-2.5 py-1.5">
                      <div>
                        <div className="font-medium">{p.name}</div>
                        {p.condition && <div className="text-muted-foreground">{p.condition}</div>}
                      </div>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={cell?.ok ?? false} disabled={locked} onChange={(e) => setCell(p.key, { ok: e.target.checked })} />
                        Sesuai
                      </label>
                      <Input
                        value={cell?.note ?? ""}
                        disabled={locked || cell?.ok}
                        onChange={(e) => setCell(p.key, { ok: false, note: e.target.value })}
                        placeholder="Jika tidak sesuai: perawatan yang diberikan"
                        aria-label={`Perawatan ${p.group} ${p.name}`}
                        className="h-7 text-xs col-span-2 sm:col-span-1"
                      />
                    </div>
                  </React.Fragment>
                );
              })}
            </div>

            <label className="block"><span className="font-semibold block mb-1">Catatan (ketidaksesuaian pada alat dan mesin)</span>
              <textarea rows={2} value={editor.form.notes} disabled={locked} onChange={(e) => setForm({ notes: e.target.value })} className="w-full text-xs border rounded-md px-2 py-1.5 bg-background" /></label>
          </div>
        )}

        <GlobalModalFooter>
          <Button variant="outline" size="sm" onClick={() => setEditor(null)}>{locked ? "Tutup" : "Batal"}</Button>
          {!locked && <Button size="sm" onClick={save} disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</Button>}
        </GlobalModalFooter>
      </GlobalModal>

      <ChecklistPrint sheet={printing} company={currentCompany?.name ?? ""} />
    </div>
  );
}
