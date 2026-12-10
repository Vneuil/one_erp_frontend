"use client";

import * as React from "react";
import { Trophy, Sparkles, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { PayrollAccessGuard } from "@/components/hris/payroll-access-guard";
import { payrollApi, type TeladanReward } from "@/lib/api/payroll";

export default function TeladanRewardsPage() {
  const [rewardType, setRewardType] = React.useState("QUARTERLY_3M");
  const [endMonth, setEndMonth] = React.useState(new Date().toISOString().slice(0, 7));
  const [rewards, setRewards] = React.useState<TeladanReward[]>([]);
  const [evaluating, setEvaluating] = React.useState(false);
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const load = React.useCallback(async () => {
    try {
      const res = await payrollApi.listTeladanRewards();
      if (res.success) setRewards(res.data || []);
    } catch {
      // ignore
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleEvaluate = async () => {
    setEvaluating(true);
    setNotice(null);
    try {
      const res = await payrollApi.evaluateTeladanCandidates(rewardType, endMonth);
      setNotice({
        kind: "ok",
        text: `Evaluasi selesai: ditemukan ${(res.data || []).length} karyawan memenuhi kriteria tanpa keterlambatan.`,
      });
      await load();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal mengevaluasi kandidat karyawan teladan." });
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <PayrollAccessGuard>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
              <Trophy className="h-6 w-6 text-amber-500" />
              <span>Reward Karyawan Teladan</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Pengecekan streak hadir tepat waktu (3 Bulanan, Semester, & Akhir Tahun) serta aktivasi pop-up notifikasi dashboard saat login.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={rewardType}
              onChange={(e) => setRewardType(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs font-medium"
            >
              <option value="QUARTERLY_3M">3 Bulanan (Zero Late)</option>
              <option value="SEMESTER_6M">Semester (6 Bulan)</option>
              <option value="ANNUAL_12M">Akhir Tahun (12 Bulan)</option>
            </select>
            <Input type="month" value={endMonth} onChange={(e) => setEndMonth(e.target.value)} className="w-40 h-9 text-xs" />
            <Button variant="gradient" size="sm" className="gap-1.5 font-bold" onClick={handleEvaluate} disabled={evaluating}>
              <Sparkles className="h-4 w-4" />
              {evaluating ? "Mengevaluasi..." : "Cek Kandidat Teladan"}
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

        <Card className="border-border shadow-2xs">
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-border">
                <tr className="text-left text-muted-foreground">
                  <th className="p-3 font-semibold">Karyawan</th>
                  <th className="p-3 font-semibold">Kategori Reward</th>
                  <th className="p-3 font-semibold">Periode Streak</th>
                  <th className="p-3 font-semibold text-center">On-Time / Telat / Alpa</th>
                  <th className="p-3 font-semibold text-right">Bonus Reward</th>
                  <th className="p-3 font-semibold text-center">Pop-up</th>
                  <th className="p-3 font-semibold text-center">Status</th>
                  <th className="p-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rewards.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-muted-foreground">
                      Belum ada kandidat reward karyawan teladan. Klik &quot;Cek Kandidat Teladan&quot; di atas.
                    </td>
                  </tr>
                ) : (
                  rewards.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="p-3">
                        <div className="font-bold text-foreground">{r.employeeName}</div>
                        <div className="text-[11px] text-muted-foreground">{r.department}</div>
                      </td>
                      <td className="p-3 font-semibold">{r.rewardType}</td>
                      <td className="p-3 text-muted-foreground">
                        {r.startMonth} s/d {r.endMonth} ({r.streakMonths} bln)
                      </td>
                      <td className="p-3 text-center">
                        <span className="text-emerald-700 font-bold">{r.onTimeDays}</span> / {r.lateCount} / {r.absentCount}
                      </td>
                      <td className="p-3 text-right font-black text-emerald-700">
                        <MoneyDisplay amount={r.bonusAmount} />
                      </td>
                      <td className="p-3 text-center">
                        <Badge variant={r.isPopupActive ? "default" : "secondary"}>
                          {r.isPopupActive ? "Aktif" : "Sudah Dilihat"}
                        </Badge>
                      </td>
                      <td className="p-3 text-center"><Badge variant="outline">{r.status}</Badge></td>
                      <td className="p-3 text-right">
                        {r.status === "ELIGIBLE" && (
                          <Button
                            size="sm"
                            variant="gradient"
                            className="h-7 text-xs gap-1"
                            onClick={async () => {
                              await payrollApi.approveTeladanReward(r.id);
                              await load();
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve & Masukkan Payroll
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </PayrollAccessGuard>
  );
}
