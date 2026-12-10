"use client";

import * as React from "react";
import { Wallet, Calculator, Printer, CheckCircle2, Banknote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { MoneyDisplay } from "@/components/shared/money-display";
import { PayrollAccessGuard } from "@/components/hris/payroll-access-guard";
import { payrollApi, type PayrollEntry } from "@/lib/api/payroll";
import { useNavigationAccess } from "@/providers/navigation-access";

export default function PayrollRunsPage() {
  const { canApprove } = useNavigationAccess();
  const mayApprove = canApprove("payroll");

  const [cycleTab, setCycleTab] = React.useState<"MONTHLY" | "WEEKLY">("MONTHLY");
  const [period, setPeriod] = React.useState(new Date().toISOString().slice(0, 7));
  const [taxMethod, setTaxMethod] = React.useState<"auto" | "manual">("auto");

  const todayStr = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const [periodStart, setPeriodStart] = React.useState(weekAgo);
  const [periodEnd, setPeriodEnd] = React.useState(todayStr);

  const [entries, setEntries] = React.useState<PayrollEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [running, setRunning] = React.useState(false);
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [slip, setSlip] = React.useState<PayrollEntry | null>(null);

  const loadEntries = React.useCallback(async () => {
    setLoading(true);
    try {
      const pFilter = cycleTab === "MONTHLY" ? period : `${periodStart}..${periodEnd}`;
      const res = await payrollApi.listEntries({
        page: 1,
        perPage: 200,
        payCycle: cycleTab,
        period: pFilter,
      });
      if (res.success) setEntries(res.data || []);
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal memuat data payroll." });
    } finally {
      setLoading(false);
    }
  }, [cycleTab, period, periodStart, periodEnd]);

  React.useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const handleRunMonthly = async () => {
    setRunning(true);
    setNotice(null);
    try {
      const res = await payrollApi.calculateMonthlyRun(period, taxMethod);
      setNotice({
        kind: "ok",
        text: `Kalkulasi gaji bulanan periode ${period} selesai (${(res.data || []).length} karyawan diproses).`,
      });
      await loadEntries();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal menghitung gaji bulanan." });
    } finally {
      setRunning(false);
    }
  };

  const handleRunWeekly = async () => {
    setRunning(true);
    setNotice(null);
    try {
      const res = await payrollApi.calculateWeeklyRun(periodStart, periodEnd);
      setNotice({
        kind: "ok",
        text: `Kalkulasi gaji mingguan & BBM relokasi (${periodStart} s/d ${periodEnd}) selesai (${(res.data || []).length} entri diproses).`,
      });
      await loadEntries();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal menghitung payroll mingguan." });
    } finally {
      setRunning(false);
    }
  };

  const handleStatus = async (id: string, status: "approved" | "paid") => {
    try {
      await payrollApi.updateEntryStatus(id, status);
      setNotice({ kind: "ok", text: `Status entri berhasil diubah ke ${status.toUpperCase()} (jurnal Finance diposting otomatis).` });
      await loadEntries();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal mengubah status payroll." });
    }
  };

  const totalTHP = entries.reduce((s, e) => s + (e.takeHomePay || 0), 0);
  const totalBonuses = entries.reduce((s, e) => s + (e.bonusShipment || 0) + (e.bonusTeladan || 0), 0);
  const totalAllowances = entries.reduce((s, e) => s + (e.allowance || 0), 0);

  return (
    <PayrollAccessGuard>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
              <Wallet className="h-6 w-6 text-brand-primary" />
              <span>Rekap & Kalkulator Payroll (Bulanan & Mingguan)</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Kalkulasi gaji bulanan (tetap/kontrak/probation), gaji mingguan freelance, BBM relokasi mingguan, tunjangan jabatan, bonus shipment, & reward teladan.
            </p>
          </div>
        </div>

        {/* Cycle Tabs & Runner Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setCycleTab("MONTHLY")}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                cycleTab === "MONTHLY" ? "bg-brand-tint text-brand-primary" : "text-muted-foreground hover:bg-slate-100"
              }`}
            >
              Siklus Bulanan (MONTHLY)
            </button>
            <button
              type="button"
              onClick={() => setCycleTab("WEEKLY")}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                cycleTab === "WEEKLY" ? "bg-brand-tint text-brand-primary" : "text-muted-foreground hover:bg-slate-100"
              }`}
            >
              Siklus Mingguan (Freelance & BBM Relokasi)
            </button>
          </div>

          {cycleTab === "MONTHLY" ? (
            <div className="flex flex-wrap items-center gap-2">
              <Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="w-40 h-9 text-xs" />
              <select
                value={taxMethod}
                onChange={(e) => setTaxMethod(e.target.value as "auto" | "manual")}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value="auto">PPh 21 Otomatis</option>
                <option value="manual">Tanpa PPh 21 Otomatis</option>
              </select>
              <Button variant="gradient" size="sm" className="gap-1.5 font-bold" onClick={handleRunMonthly} disabled={running}>
                <Calculator className="h-4 w-4" />
                {running ? "Menghitung..." : "Hitung Payroll Bulanan"}
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className="w-36 h-9 text-xs" />
              <span className="text-xs text-muted-foreground">s/d</span>
              <Input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className="w-36 h-9 text-xs" />
              <Button variant="gradient" size="sm" className="gap-1.5 font-bold" onClick={handleRunWeekly} disabled={running}>
                <Calculator className="h-4 w-4" />
                {running ? "Menghitung..." : "Hitung Payroll Mingguan"}
              </Button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground font-semibold">Total Take Home Pay (THP)</div>
              <div className="text-2xl font-black text-foreground mt-1">
                <MoneyDisplay amount={totalTHP} />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground font-semibold">Total Tunjangan (Jabatan, BBM, Kos)</div>
              <div className="text-2xl font-black text-brand-primary mt-1">
                <MoneyDisplay amount={totalAllowances} />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground font-semibold">Total Bonus (Shipment & Teladan)</div>
              <div className="text-2xl font-black text-emerald-600 mt-1">
                <MoneyDisplay amount={totalBonuses} />
              </div>
            </CardContent>
          </Card>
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
              <div className="p-8 text-center text-xs text-muted-foreground">Memuat rekap payroll...</div>
            ) : entries.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                Belum ada entri payroll untuk periode ini. Klik tombol Hitung di kanan atas untuk men-generate perhitungan otomatis.
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-border">
                  <tr className="text-left text-muted-foreground">
                    <th className="p-3 font-semibold">Karyawan</th>
                    <th className="p-3 font-semibold">Kategori</th>
                    <th className="p-3 font-semibold text-right">Gaji Pokok</th>
                    <th className="p-3 font-semibold text-right">Tunjangan</th>
                    <th className="p-3 font-semibold text-right">Bonus</th>
                    <th className="p-3 font-semibold text-right">Potongan</th>
                    <th className="p-3 font-semibold text-right">Take Home Pay</th>
                    <th className="p-3 font-semibold text-center">Status</th>
                    <th className="p-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {entries.map((e) => {
                    const totalDed =
                      (e.deductionAbsence || 0) +
                      (e.deductionLate || 0) +
                      (e.deductionTax || 0) +
                      (e.deductionCoop || 0) +
                      (e.deductionCanteen || 0) +
                      (e.deductionAdvance || 0);
                    const totalBonus = (e.bonusShipment || 0) + (e.bonusTeladan || 0) + (e.overtimePay || 0);
                    return (
                      <tr key={e.id} className="hover:bg-slate-50/60">
                        <td className="p-3">
                          <div className="font-bold text-foreground">{e.employeeName}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {e.nip} · {e.department}
                            {e.isAttendanceExemptSnapshot ? " · Exempt Kehadiran" : ""}
                          </div>
                        </td>
                        <td className="p-3">
                          <Badge variant="outline">
                            {e.entryCategory === "WEEKLY_BBM_RELOCATION" ? "BBM Mingguan" : e.payCycle || "MONTHLY"}
                          </Badge>
                          <div className="text-[10px] text-muted-foreground mt-0.5">
                            Hadir {e.attendedDays ?? 0} hr · Sakit {e.sickDays ?? 0} · Telat {e.lateCount ?? 0}
                          </div>
                        </td>
                        <td className="p-3 text-right font-medium"><MoneyDisplay amount={e.baseSalary} /></td>
                        <td className="p-3 text-right font-medium"><MoneyDisplay amount={e.allowance} /></td>
                        <td className="p-3 text-right font-medium text-emerald-700"><MoneyDisplay amount={totalBonus} /></td>
                        <td className="p-3 text-right font-medium text-rose-600"><MoneyDisplay amount={totalDed} /></td>
                        <td className="p-3 text-right font-black text-foreground"><MoneyDisplay amount={e.takeHomePay} /></td>
                        <td className="p-3 text-center">
                          <Badge variant={e.status === "paid" ? "default" : "secondary"}>{e.status.toUpperCase()}</Badge>
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => setSlip(e)}>
                              <Printer className="h-3.5 w-3.5" />
                              Slip
                            </Button>
                            {mayApprove && e.status === "calculated" && (
                              <Button size="sm" variant="gradient" className="h-7 text-xs gap-1" onClick={() => handleStatus(e.id, "approved")}>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Approve
                              </Button>
                            )}
                            {mayApprove && e.status === "approved" && (
                              <Button size="sm" variant="gradient" className="h-7 text-xs gap-1" onClick={() => handleStatus(e.id, "paid")}>
                                <Banknote className="h-3.5 w-3.5" />
                                Bayar
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        {/* Detailed Payslip Dialog */}
        <Dialog open={Boolean(slip)} onOpenChange={(open) => !open && setSlip(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Slip Gaji Rinci — {slip?.employeeName}</DialogTitle>
            </DialogHeader>
            {slip && (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl bg-slate-50 border border-border p-3 grid grid-cols-2 gap-2">
                  <div><strong>Periode:</strong> {slip.period}</div>
                  <div><strong>Siklus:</strong> {slip.entryCategory === "WEEKLY_BBM_RELOCATION" ? "BBM Relokasi Mingguan" : slip.payCycle}</div>
                  <div><strong>NIP / Divisi:</strong> {slip.nip} / {slip.department}</div>
                  <div><strong>Kehadiran:</strong> Hadir {slip.attendedDays ?? 0} · Sakit {slip.sickDays ?? 0} · Telat {slip.lateCount ?? 0}</div>
                </div>

                <div className="space-y-1.5 border-b border-border pb-2">
                  <div className="font-bold text-emerald-700">Penerimaan</div>
                  <div className="flex justify-between"><span>Gaji Pokok</span><MoneyDisplay amount={slip.baseSalary} /></div>
                  {(slip.allowancePosition || 0) > 0 && (
                    <div className="flex justify-between">
                      <span>Tunjangan Jabatan (Dasar <MoneyDisplay amount={slip.allowancePositionBase || 0} />, Potongan <MoneyDisplay amount={slip.deductionPositionAllowance || 0} />)</span>
                      <MoneyDisplay amount={slip.allowancePosition || 0} />
                    </div>
                  )}
                  {(slip.allowanceBbm || 0) > 0 && <div className="flex justify-between"><span>Tunjangan BBM</span><MoneyDisplay amount={slip.allowanceBbm || 0} /></div>}
                  {(slip.allowanceKos || 0) > 0 && <div className="flex justify-between"><span>Tunjangan Kos</span><MoneyDisplay amount={slip.allowanceKos || 0} /></div>}
                  {(slip.allowanceFlexible || 0) > 0 && <div className="flex justify-between"><span>Tunjangan Fleksibel</span><MoneyDisplay amount={slip.allowanceFlexible || 0} /></div>}
                  {(slip.bonusShipment || 0) > 0 && <div className="flex justify-between"><span>Bonus Pengiriman Sales</span><MoneyDisplay amount={slip.bonusShipment || 0} /></div>}
                  {(slip.bonusTeladan || 0) > 0 && <div className="flex justify-between"><span>Bonus Karyawan Teladan</span><MoneyDisplay amount={slip.bonusTeladan || 0} /></div>}
                  {(slip.overtimePay || 0) > 0 && <div className="flex justify-between"><span>Lembur</span><MoneyDisplay amount={slip.overtimePay || 0} /></div>}
                </div>

                <div className="space-y-1.5 border-b border-border pb-2">
                  <div className="font-bold text-rose-600">Potongan</div>
                  <div className="flex justify-between"><span>Potongan Absen / Cuti Unpaid</span><MoneyDisplay amount={slip.deductionAbsence || 0} /></div>
                  <div className="flex justify-between"><span>Potongan Terlambat</span><MoneyDisplay amount={slip.deductionLate || 0} /></div>
                  <div className="flex justify-between"><span>PPh 21</span><MoneyDisplay amount={slip.deductionTax || 0} /></div>
                  <div className="flex justify-between"><span>Koperasi / Kantin / Kasbon</span><MoneyDisplay amount={(slip.deductionCoop || 0) + (slip.deductionCanteen || 0) + (slip.deductionAdvance || 0)} /></div>
                </div>

                <div className="flex justify-between items-center text-base font-black pt-1">
                  <span>Take Home Pay</span>
                  <span className="text-brand-primary"><MoneyDisplay amount={slip.takeHomePay} /></span>
                </div>
              </div>
            )}
            <DialogFooter className="print:hidden">
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                Cetak Slip
              </Button>
              <Button variant="gradient" size="sm" onClick={() => setSlip(null)}>
                Tutup
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PayrollAccessGuard>
  );
}
