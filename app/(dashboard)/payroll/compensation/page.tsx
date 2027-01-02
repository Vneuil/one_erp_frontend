"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Sliders, Plus, Trash2, Save, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { MoneyDisplay } from "@/components/shared/money-display";
import { PayrollAccessGuard } from "@/components/hris/payroll-access-guard";
import { payrollApi, type EmployeeAllowance, type EmployeeCompensation } from "@/lib/api/payroll";
import { validateNpwpInput, formatNpwp } from "@/lib/utils/tax-id";

const PTKP_OPTIONS = ["TK/0", "TK/1", "TK/2", "TK/3", "K/0", "K/1", "K/2", "K/3"];

const ALLOWANCE_LABELS: Record<string, string> = {
  POSITION: "Tunjangan Jabatan (Dipotong Telat/Sakit)",
  BBM_WEEKLY_RELOCATION: "BBM Mingguan (Relokasi Timur → Barat)",
  BBM_MONTHLY_CANVASSING: "BBM Bulanan (Sales / Canvassing)",
  BOARDING_KOS: "Tunjangan Kos (Luar Kota)",
  FLEXIBLE: "Tunjangan Fleksibel Lainnya",
};

export default function EmployeeCompensationPage() {
  const [items, setItems] = React.useState<EmployeeCompensation[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [editing, setEditing] = React.useState<EmployeeCompensation | null>(null);
  const [allowances, setAllowances] = React.useState<Omit<EmployeeAllowance, "id" | "employeeId">[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const deepLinkHandledRef = React.useRef(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await payrollApi.listEmployeeCompensation();
      if (res.success) setItems(res.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const openEditor = React.useCallback((emp: EmployeeCompensation) => {
    setEditing({ ...emp });
    setAllowances(
      (emp.allowances || []).map((a) => ({
        allowanceType: a.allowanceType,
        name: a.name,
        payCycle: a.payCycle,
        calculationBasis: a.calculationBasis,
        amount: a.amount,
        isActive: a.isActive,
        notes: a.notes || "",
      }))
    );
  }, []);

  React.useEffect(() => {
    if (deepLinkHandledRef.current || typeof window === "undefined" || items.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const employeeId = params.get("employeeId");
    if (!employeeId) return;
    const match = items.find((i) => i.employeeId === employeeId);
    if (!match) return;
    deepLinkHandledRef.current = true;
    openEditor(match);
    params.delete("employeeId");
    const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}${window.location.hash}`;
    window.history.replaceState({}, "", nextUrl);
  }, [items, openEditor]);

  const addAllowanceRow = () => {
    setAllowances([
      ...allowances,
      {
        allowanceType: "POSITION",
        name: "Tunjangan Jabatan",
        payCycle: "MONTHLY",
        calculationBasis: "PROPORTIONAL_ATTENDANCE",
        amount: 0,
        isActive: true,
        notes: "",
      },
    ]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const npwpErr = validateNpwpInput(editing.npwp ?? "");
    if (npwpErr) {
      setNotice({ kind: "err", text: npwpErr });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await payrollApi.updateEmployeeCompensation(editing.employeeId, {
        baseSalary: Number(editing.baseSalary),
        weeklyDailyRate: Number(editing.weeklyDailyRate),
        payCycle: editing.payCycle,
        isAttendanceDeductionExempt: editing.isAttendanceDeductionExempt,
        ptkpStatus: editing.ptkpStatus || "TK/0",
        hasNpwp: editing.npwp?.trim() ? true : editing.hasNpwp,
        npwp: editing.npwp?.trim() ?? "",
        bankName: editing.bankName,
        bankAccountNumber: editing.bankAccountNumber,
        allowances,
      });
      setEditing(null);
      setNotice({ kind: "ok", text: `Profil kompensasi & tunjangan ${editing.name} berhasil disimpan.` });
      await load();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal menyimpan profil kompensasi." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <PayrollAccessGuard>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
            <Sliders className="h-6 w-6 text-brand-primary" />
            <span>Gaji Pokok, Exempt Kehadiran & Tunjangan</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Atur gaji pokok bulanan, tarif harian freelance, pengecualian potongan kehadiran, Tunjangan Jabatan, BBM Mingguan/Bulanan, dan Tunjangan Kos.
          </p>
          <label className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-foreground">
            Isi / ubah gaji pokok & exempt kehadiran:
            <SearchSelect
              value=""
              onChange={(e) => {
                const emp = items.find((i) => i.employeeId === e.target.value);
                if (emp) openEditor(emp);
              }}
              disabled={loading || items.length === 0}
              className="h-9 min-w-[260px] rounded-md border border-primary bg-background px-2 text-xs"
            >
              <option value="">{items.length === 0 && !loading ? "Belum ada karyawan" : "-- Pilih Karyawan --"}</option>
              {items.map((i) => (
                <option key={i.employeeId} value={i.employeeId}>{i.name} ({i.nip})</option>
              ))}
            </SearchSelect>
          </label>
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

        <Card className="border-border shadow-2xs">
          <CardContent className="p-0 overflow-x-auto">
            {loading ? (
              <div className="p-8 text-center text-xs text-muted-foreground">Memuat profil kompensasi...</div>
            ) : (
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-border">
                  <tr className="text-left text-muted-foreground">
                    <th className="p-3 font-semibold">Karyawan</th>
                    <th className="p-3 font-semibold">Siklus & Kontrak</th>
                    <th className="p-3 font-semibold text-right">Gaji Pokok / Tarif</th>
                    <th className="p-3 font-semibold">Tunjangan Aktif</th>
                    <th className="p-3 font-semibold text-center">Exempt Potongan</th>
                    <th className="sticky right-0 bg-slate-50 p-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((emp) => (
                    <tr key={emp.employeeId} className="hover:bg-slate-50/60">
                      <td className="p-3">
                        <div className="font-bold text-foreground">{emp.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {emp.nip} · {emp.role} ({emp.department}) {emp.originCity ? `· Asal: ${emp.originCity}` : ""}
                        </div>
                      </td>
                      <td className="p-3">
                        <Badge variant="outline">{emp.payCycle}</Badge>
                        <div className="text-[10px] text-muted-foreground mt-0.5">{emp.contractStatus}</div>
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          PTKP: {emp.ptkpStatus || "TK/0"} · {emp.npwp?.trim() ? `NPWP: ${formatNpwp(emp.npwp)}` : emp.hasNpwp ? "NPWP -" : "Non-NPWP"}
                        </div>
                      </td>
                      <td className="p-3 text-right font-bold">
                        {emp.payCycle === "WEEKLY" ? (
                          <span><MoneyDisplay amount={emp.weeklyDailyRate} /> /hari</span>
                        ) : (
                          <MoneyDisplay amount={emp.baseSalary} />
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {emp.allowances.filter((a) => a.isActive).length === 0 ? (
                            <span className="text-muted-foreground">-</span>
                          ) : (
                            emp.allowances
                              .filter((a) => a.isActive)
                              .map((a, idx) => (
                                <Badge key={idx} variant="secondary" className="text-[10px]">
                                  {a.name}
                                </Badge>
                              ))
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-center">
                        {emp.isAttendanceDeductionExempt ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <ShieldCheck className="h-3.5 w-3.5" /> Exempt
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Normal</span>
                        )}
                      </td>
                      <td className="sticky right-0 bg-white p-3 text-right">
                        <Button size="sm" variant="outline" className="h-7 text-xs whitespace-nowrap" onClick={() => openEditor(emp)}>
                          Atur Gaji & Tunjangan
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        <GlobalModal
          open={Boolean(editing)}
          onOpenChange={(open) => !open && setEditing(null)}
          size="3xl"
          title={<>Profil Kompensasi: {editing?.name} ({editing?.nip})</>}
        >
            {editing && (
              <form onSubmit={handleSave} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1 font-semibold">
                    Siklus Penggajian
                    <select
                      value={editing.payCycle}
                      onChange={(e) => setEditing({ ...editing, payCycle: e.target.value })}
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="MONTHLY">MONTHLY (Bulanan)</option>
                      <option value="WEEKLY">WEEKLY (Mingguan Freelance)</option>
                    </select>
                  </label>
                  <label className="space-y-1 font-semibold">
                    Gaji Pokok Bulanan (Rp)
                    <Input
                      type="number"
                      min={0}
                      value={editing.baseSalary}
                      onChange={(e) => setEditing({ ...editing, baseSalary: Number(e.target.value) })}
                    />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Tarif Harian Freelance (Rp)
                    <Input
                      type="number"
                      min={0}
                      value={editing.weeklyDailyRate}
                      onChange={(e) => setEditing({ ...editing, weeklyDailyRate: Number(e.target.value) })}
                    />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Bank Pembayaran
                    <Input value={editing.bankName || ""} onChange={(e) => setEditing({ ...editing, bankName: e.target.value })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    No. Rekening
                    <Input value={editing.bankAccountNumber || ""} onChange={(e) => setEditing({ ...editing, bankAccountNumber: e.target.value })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Status PTKP (PPh 21)
                    <select
                      value={editing.ptkpStatus || "TK/0"}
                      onChange={(e) => setEditing({ ...editing, ptkpStatus: e.target.value })}
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      {PTKP_OPTIONS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 font-semibold">
                    Nomor NPWP (15/16 digit)
                    <Input
                      inputMode="numeric"
                      maxLength={25}
                      placeholder="16 digit (NIK/Coretax) atau 15 digit"
                      value={editing.npwp || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditing({
                          ...editing,
                          npwp: val,
                          hasNpwp: val.trim() ? true : editing.hasNpwp,
                        });
                      }}
                    />
                    {editing.npwp?.trim() && (
                      <span className="text-[10px] font-mono text-muted-foreground block">
                        Format: {formatNpwp(editing.npwp)}
                      </span>
                    )}
                  </label>
                  <label className="flex items-center gap-2 pt-5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editing.hasNpwp}
                      onChange={(e) => setEditing({ ...editing, hasNpwp: e.target.checked })}
                    />
                    Memiliki NPWP (jika tidak, PPh 21 tarif 120%)
                  </label>
                  <label className="flex items-center gap-2 pt-5 font-semibold cursor-pointer sm:col-span-3">
                    <input
                      type="checkbox"
                      checked={editing.isAttendanceDeductionExempt}
                      onChange={(e) => setEditing({ ...editing, isAttendanceDeductionExempt: e.target.checked })}
                    />
                    Exempt Potongan Kehadiran (Telat/Absen tidak memotong gaji)
                  </label>
                </div>

                <div className="space-y-2 border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">Komponen Tunjangan Karyawan</span>
                    <Button type="button" size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={addAllowanceRow}>
                      <Plus className="h-3.5 w-3.5" />
                      Tambah Tunjangan
                    </Button>
                  </div>

                  {allowances.length === 0 ? (
                    <div className="p-4 text-center text-muted-foreground border border-dashed rounded-xl">
                      Belum ada tunjangan aktif. Klik &quot;Tambah Tunjangan&quot; untuk menambahkan Tunjangan Jabatan, BBM, atau Kos.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {allowances.map((a, idx) => (
                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-border p-2.5 bg-slate-50/50">
                          <select
                            className="sm:col-span-4 h-8 rounded-md border border-input bg-background px-2 text-xs"
                            value={a.allowanceType}
                            onChange={(e) => {
                              const nextType = e.target.value;
                              const next = [...allowances];
                              next[idx] = {
                                ...a,
                                allowanceType: nextType,
                                name: ALLOWANCE_LABELS[nextType] || nextType,
                                payCycle: nextType === "BBM_WEEKLY_RELOCATION" ? "WEEKLY" : "MONTHLY",
                                calculationBasis:
                                  nextType === "POSITION"
                                    ? "PROPORTIONAL_ATTENDANCE"
                                    : nextType.startsWith("BBM_")
                                    ? "DAILY_ATTENDED"
                                    : "FIXED_MONTHLY",
                              };
                              setAllowances(next);
                            }}
                          >
                            {Object.entries(ALLOWANCE_LABELS).map(([k, label]) => (
                              <option key={k} value={k}>
                                {label}
                              </option>
                            ))}
                          </select>
                          <Input
                            className="sm:col-span-3 h-8 text-xs"
                            placeholder="Nama Tunjangan"
                            value={a.name}
                            onChange={(e) => {
                              const next = [...allowances];
                              next[idx] = { ...a, name: e.target.value };
                              setAllowances(next);
                            }}
                          />
                          <Input
                            type="number"
                            min={0}
                            className="sm:col-span-3 h-8 text-xs"
                            placeholder="Nominal (0 = ikut tarif default)"
                            value={a.amount}
                            onChange={(e) => {
                              const next = [...allowances];
                              next[idx] = { ...a, amount: Number(e.target.value) };
                              setAllowances(next);
                            }}
                          />
                          <label className="sm:col-span-1 flex items-center justify-center gap-1">
                            <input
                              type="checkbox"
                              checked={a.isActive}
                              onChange={(e) => {
                                const next = [...allowances];
                                next[idx] = { ...a, isActive: e.target.checked };
                                setAllowances(next);
                              }}
                            />
                          </label>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="sm:col-span-1 h-8 text-rose-600"
                            onClick={() => setAllowances(allowances.filter((_, i) => i !== idx))}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <GlobalModalFooter>
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditing(null)}>
                    Batal
                  </Button>
                  <Button type="submit" variant="gradient" size="sm" className="gap-1.5" disabled={saving}>
                    <Save className="h-3.5 w-3.5" />
                    {saving ? "Menyimpan..." : "Simpan Kompensasi"}
                  </Button>
                </GlobalModalFooter>
              </form>
            )}
          </GlobalModal>
      </div>
    </PayrollAccessGuard>
  );
}
