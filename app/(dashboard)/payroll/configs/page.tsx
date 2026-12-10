"use client";

import * as React from "react";
import { Settings, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PayrollAccessGuard } from "@/components/hris/payroll-access-guard";
import { payrollApi, type PayrollConfig } from "@/lib/api/payroll";

export default function PayrollConfigsPage() {
  const [cfg, setCfg] = React.useState<PayrollConfig | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);

  React.useEffect(() => {
    payrollApi.getConfig().then((res) => {
      if (res.success && res.data) setCfg(res.data);
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfg) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await payrollApi.updateConfig(cfg);
      if (res.success && res.data) {
        setCfg(res.data);
        setNotice({ kind: "ok", text: "Konfigurasi rumus & tarif payroll berhasil diperbarui tanpa mengubah kode." });
      }
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal menyimpan konfigurasi." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <PayrollAccessGuard>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
            <Settings className="h-6 w-6 text-brand-primary" />
            <span>Master Konfigurasi Rumus & Tarif Payroll</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Sesuaikan langsung nominal, bobot potongan tunjangan jabatan, tarif BBM, tarif kontainer & New Buyer, serta bonus Teladan dari UI.
          </p>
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

        {!cfg ? (
          <Card>
            <CardContent className="p-8 text-center text-xs text-muted-foreground">Memuat konfigurasi payroll...</CardContent>
          </Card>
        ) : (
          <form onSubmit={handleSave} className="space-y-5 text-xs">
            <Card>
              <CardContent className="p-5 space-y-3">
                <div className="font-bold text-sm text-foreground">1. Kalender Kerja & Potongan Kehadiran Gaji Pokok</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <label className="space-y-1 font-semibold">
                    Hari Kerja / Bulan
                    <Input type="number" min={1} value={cfg.monthlyWorkDays} onChange={(e) => setCfg({ ...cfg, monthlyWorkDays: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Hari Kerja / Minggu
                    <Input type="number" min={1} value={cfg.weeklyWorkDays} onChange={(e) => setCfg({ ...cfg, weeklyWorkDays: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Jam Masuk Standar (HH:mm)
                    <Input value={cfg.workStartTime} onChange={(e) => setCfg({ ...cfg, workStartTime: e.target.value })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Toleransi Telat (menit)
                    <Input type="number" min={0} value={cfg.lateToleranceMinutes} onChange={(e) => setCfg({ ...cfg, lateToleranceMinutes: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Mode Potongan Telat
                    <select
                      value={cfg.lateDeductionMode}
                      onChange={(e) => setCfg({ ...cfg, lateDeductionMode: e.target.value })}
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="PER_INCIDENT">Nominal per Kejadian</option>
                      <option value="PERCENT_OF_DAILY">Persentase Upah Harian</option>
                      <option value="NONE">Tidak Memotong Gaji Pokok</option>
                    </select>
                  </label>
                  <label className="space-y-1 font-semibold">
                    Denda Telat / Kejadian (Rp)
                    <Input type="number" min={0} value={cfg.latePenaltyPerIncident} onChange={(e) => setCfg({ ...cfg, latePenaltyPerIncident: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Mode Potongan Absen
                    <select
                      value={cfg.absentDeductionMode}
                      onChange={(e) => setCfg({ ...cfg, absentDeductionMode: e.target.value })}
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="DAILY_PRORATA">Prorata Gaji / Hari Kerja</option>
                      <option value="FIXED_PER_DAY">Nominal Tetap / Hari</option>
                      <option value="NONE">Tidak Memotong</option>
                    </select>
                  </label>
                  <label className="space-y-1 font-semibold">
                    Potongan Tetap Absen / Hari (Rp)
                    <Input type="number" min={0} value={cfg.absentFixedPenaltyPerDay} onChange={(e) => setCfg({ ...cfg, absentFixedPenaltyPerDay: Number(e.target.value) })} />
                  </label>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-3">
                <div className="font-bold text-sm text-foreground">2. Rumus Potongan Tunjangan Jabatan (Terlambat & Sakit Mengurangi Tunjangan)</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <label className="space-y-1 font-semibold sm:col-span-2">
                    Mode Rumus Tunjangan Jabatan
                    <select
                      value={cfg.posAllowanceFormulaMode}
                      onChange={(e) => setCfg({ ...cfg, posAllowanceFormulaMode: e.target.value })}
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="PROPORTIONAL_CLEAN_DAYS">Proporsional Hari Bersih (Bobot Telat, Sakit, Absen)</option>
                      <option value="PERCENT_PER_EVENT">Persentase (%) per Kejadian</option>
                      <option value="FIXED_PER_EVENT">Potongan Nominal Tetap per Kejadian</option>
                    </select>
                  </label>
                  <label className="space-y-1 font-semibold">
                    Bobot Hari Telat (Proporsional)
                    <Input type="number" step="0.1" min={0} value={cfg.posAllowLateWeight} onChange={(e) => setCfg({ ...cfg, posAllowLateWeight: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Bobot Hari Sakit (Proporsional)
                    <Input type="number" step="0.1" min={0} value={cfg.posAllowSickWeight} onChange={(e) => setCfg({ ...cfg, posAllowSickWeight: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Bobot Hari Absen (Proporsional)
                    <Input type="number" step="0.1" min={0} value={cfg.posAllowAbsentWeight} onChange={(e) => setCfg({ ...cfg, posAllowAbsentWeight: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Potongan % Telat / Kejadian
                    <Input type="number" step="0.5" min={0} value={cfg.posAllowLatePct} onChange={(e) => setCfg({ ...cfg, posAllowLatePct: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Potongan % Sakit / Hari
                    <Input type="number" step="0.5" min={0} value={cfg.posAllowSickPct} onChange={(e) => setCfg({ ...cfg, posAllowSickPct: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Potongan Tetap Sakit / Hari (Rp)
                    <Input type="number" min={0} value={cfg.posAllowSickFixed} onChange={(e) => setCfg({ ...cfg, posAllowSickFixed: Number(e.target.value) })} />
                  </label>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-3">
                <div className="font-bold text-sm text-foreground">3. Tunjangan BBM & Bonus Pengiriman Sales</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <label className="space-y-1 font-semibold">
                    BBM Mingguan Relokasi / Hari (Rp)
                    <Input type="number" min={0} value={cfg.bbmWeeklyDailyRate} onChange={(e) => setCfg({ ...cfg, bbmWeeklyDailyRate: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    BBM Bulanan Sales / Hari (Rp)
                    <Input type="number" min={0} value={cfg.bbmMonthlySalesDailyRate} onChange={(e) => setCfg({ ...cfg, bbmMonthlySalesDailyRate: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Tarif Kontainer 40 feet (Rp)
                    <Input type="number" min={0} value={cfg.shipmentRate40Ft} onChange={(e) => setCfg({ ...cfg, shipmentRate40Ft: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Tarif Kontainer 20 feet (Rp)
                    <Input type="number" min={0} value={cfg.shipmentRate20Ft} onChange={(e) => setCfg({ ...cfg, shipmentRate20Ft: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Tarif LCL / Paletan (Rp)
                    <Input type="number" min={0} value={cfg.shipmentRateLcl} onChange={(e) => setCfg({ ...cfg, shipmentRateLcl: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Mode Bonus New Buyer
                    <select
                      value={cfg.newBuyerBonusMode}
                      onChange={(e) => setCfg({ ...cfg, newBuyerBonusMode: e.target.value })}
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="PERCENTAGE_MULTIPLIER">Pengali Persentase (%)</option>
                      <option value="CUSTOM_RATES">Tarif Nominal Khusus New Buyer</option>
                    </select>
                  </label>
                  <label className="space-y-1 font-semibold">
                    Pengali New Buyer (%)
                    <Input type="number" min={100} value={cfg.newBuyerMultiplierPct} onChange={(e) => setCfg({ ...cfg, newBuyerMultiplierPct: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Tarif New Buyer 40ft (Rp)
                    <Input type="number" min={0} value={cfg.newBuyerRate40Ft} onChange={(e) => setCfg({ ...cfg, newBuyerRate40Ft: Number(e.target.value) })} />
                  </label>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-3">
                <div className="font-bold text-sm text-foreground">4. Pengaturan Reward Karyawan Teladan</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <label className="space-y-1 font-semibold">
                    Kriteria Seleksi
                    <select
                      value={cfg.teladanSelectionMode}
                      onChange={(e) => setCfg({ ...cfg, teladanSelectionMode: e.target.value })}
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="ALL_ZERO_LATE">Semua Zero Late</option>
                      <option value="TOP_3">Top 3 Paling Awal</option>
                    </select>
                  </label>
                  <label className="space-y-1 font-semibold">
                    Bonus 3 Bulanan (Rp)
                    <Input type="number" min={0} value={cfg.teladanQuarterlyBonus} onChange={(e) => setCfg({ ...cfg, teladanQuarterlyBonus: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Bonus Semester / 6 Bln (Rp)
                    <Input type="number" min={0} value={cfg.teladanSemesterBonus} onChange={(e) => setCfg({ ...cfg, teladanSemesterBonus: Number(e.target.value) })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Bonus Akhir Tahun / 12 Bln (Rp)
                    <Input type="number" min={0} value={cfg.teladanAnnualBonus} onChange={(e) => setCfg({ ...cfg, teladanAnnualBonus: Number(e.target.value) })} />
                  </label>
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button type="submit" variant="gradient" size="sm" className="gap-1.5 font-bold" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Menyimpan..." : "Simpan Semua Konfigurasi Payroll"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </PayrollAccessGuard>
  );
}
