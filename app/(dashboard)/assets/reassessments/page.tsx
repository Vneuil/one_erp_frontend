"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, Pencil, Scale, Send, XCircle } from "lucide-react";
import { EditReassessmentModal } from "@/components/assets/edit-reassessment-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyDisplay } from "@/components/shared/money-display";
import { assetsApi, AssetReassessment } from "@/lib/api/assets";
import { approvalApi, ApprovalRequest } from "@/lib/api/approval";
import { canUserApprove } from "@/components/shared/approval-timeline";
import { useNavigationAccess } from "@/providers/navigation-access";
import { useAppStore } from "@/stores/app-store";
import { useConfirm, usePrompt } from "@/components/shared/confirm-modal";

const selectClass =
  "h-9 rounded-lg border border-border bg-white px-3 py-1.5 text-xs text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary";

export default function AssetReassessmentsPage() {
  const confirm = useConfirm();
  const prompt = usePrompt();
  const currentUser = useAppStore((s) => s.currentUser);
  const { canApprove, roleName, roleNames, roleIds } = useNavigationAccess();
  const mayApproveAssets = canApprove("assets");
  const [items, setItems] = React.useState<AssetReassessment[]>([]);
  const [activeApprovals, setActiveApprovals] = React.useState<Record<string, ApprovalRequest>>({});
  const [loading, setLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState("");
  const [bookFilter, setBookFilter] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);
  const [editingReassessment, setEditingReassessment] = React.useState<AssetReassessment | null>(null);

  React.useEffect(() => {
    let alive = true;
    Promise.all([
      assetsApi.listReassessments({
        status: statusFilter || undefined,
        bookType: bookFilter || undefined,
      }),
      approvalApi
        .listRequests({ documentType: "asset_reassessment", status: "pending", perPage: 100 })
        .catch(() => ({ data: [] as ApprovalRequest[] })),
    ])
      .then(([res, appRes]) => {
        if (!alive) return;
        setError(null);
        setItems(res.data || []);
        const map: Record<string, ApprovalRequest> = {};
        for (const req of appRes.data || []) {
          map[req.documentId] = req;
        }
        setActiveApprovals(map);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "Gagal memuat daftar reassessment");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [statusFilter, bookFilter, reloadTick]);

  const reload = () => setReloadTick((t) => t + 1);

  const handleSubmit = async (r: AssetReassessment) => {
    const ok = await confirm({
      title: "Ajukan Asset Reassessment",
      message: `Ajukan ${r.reassessmentNumber} untuk ${r.assetName || r.assetCode}?`,
      description: "Jika belum ada hierarki approval aktif, pengajuan akan otomatis disetujui (Auto-Approved).",
      confirmText: "Ajukan Sekarang",
    });
    if (!ok) return;
    try {
      const res = await assetsApi.submitReassessment(r.id);
      setNotice(
        res.data.status === "approved"
          ? `${r.reassessmentNumber} disetujui otomatis (${res.data.autoApproved ? "Auto-Approved" : "Approved"}).`
          : `${r.reassessmentNumber} masuk antrean persetujuan.`
      );
      reload();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal mengajukan reassessment");
    }
  };

  const handleApprove = async (r: AssetReassessment) => {
    const comments = await prompt({
      title: "Setujui Asset Reassessment",
      message: `Setujui ${r.reassessmentNumber} (efektif ${r.effectiveDate})?`,
      placeholder: "Catatan persetujuan (opsional)",
      confirmText: "Setujui",
    });
    if (comments === null) return;
    try {
      await assetsApi.approveReassessment(r.id, comments || undefined);
      setNotice(`${r.reassessmentNumber} disetujui.`);
      reload();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal menyetujui reassessment");
    }
  };

  const handleReject = async (r: AssetReassessment) => {
    const reason = await prompt({
      title: "Tolak Asset Reassessment",
      message: `Masukkan alasan penolakan untuk ${r.reassessmentNumber}:`,
      placeholder: "Alasan penolakan (wajib)",
      confirmText: "Tolak",
      required: true,
    });
    if (!reason) return;
    try {
      await assetsApi.rejectReassessment(r.id, reason);
      setNotice(`${r.reassessmentNumber} ditolak.`);
      reload();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal menolak reassessment");
    }
  };

  const handleCancel = async (r: AssetReassessment) => {
    const ok = await confirm({
      title: "Batalkan Draft Reassessment",
      message: `Batalkan draft ${r.reassessmentNumber}?`,
      variant: "warning",
      confirmText: "Batalkan",
    });
    if (!ok) return;
    try {
      await assetsApi.cancelReassessment(r.id);
      setNotice(`${r.reassessmentNumber} dibatalkan.`);
      reload();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal membatalkan reassessment");
    }
  };

  const totalCount = items.length;
  const pendingCount = items.filter((i) => i.status === "pending_approval").length;
  const approvedCount = items.filter((i) => i.status === "approved").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Penilaian Ulang Aktiva (Asset Reassessment)"
        description="Kontrol perubahan nilai residu, umur ekonomis, dan frekuensi penyusutan dengan tanggal efektif, approval, dan audit trail"
      >
        <Link href="/assets">
          <Button variant="outline" size="sm" className="gap-1.5 text-xs">
            Pilih Aktiva untuk Reassessment <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </PageHeader>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{notice}</div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">Total Pengajuan</div>
            <div className="mt-1 text-2xl font-bold text-foreground">{totalCount}</div>
          </CardContent>
        </Card>
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">Menunggu Approval</div>
            <div className="mt-1 text-2xl font-bold text-amber-700">{pendingCount}</div>
          </CardContent>
        </Card>
        <Card className="border-border bg-white shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">Disetujui / Auto-Approved</div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">{approvedCount}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="border-border bg-white shadow-xs">
        <CardContent className="p-4 flex flex-wrap gap-3 items-center">
          <div className="text-xs font-semibold text-muted-foreground">Filter:</div>
          <select
            className={selectClass}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="revised">Revised</option>
            <option value="pending_approval">Menunggu Approval</option>
            <option value="approved">Disetujui / Auto-Approved</option>
            <option value="rejected">Ditolak</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
          <select
            className={selectClass}
            value={bookFilter}
            onChange={(e) => setBookFilter(e.target.value)}
          >
            <option value="">Semua Buku</option>
            <option value="commercial">Commercial Book</option>
            <option value="fiscal">Fiscal Book</option>
          </select>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border-border bg-white shadow-xs overflow-hidden">
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-border bg-muted/60 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 text-left">Nomor</th>
                <th className="px-3 py-2.5 text-left">Aktiva</th>
                <th className="px-3 py-2.5 text-left">Buku</th>
                <th className="px-3 py-2.5 text-left">Tgl Efektif</th>
                <th className="px-3 py-2.5 text-right">Nilai Residu (Lama → Baru)</th>
                <th className="px-3 py-2.5 text-right">Umur (Bln)</th>
                <th className="px-3 py-2.5 text-right">Beban/Prd Baru</th>
                <th className="px-3 py-2.5 text-left">Alasan</th>
                <th className="px-3 py-2.5 text-left">Status</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-white">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-muted-foreground">
                    Memuat data reassessment...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-muted-foreground">
                    <Scale className="mx-auto h-7 w-7 text-muted-foreground/50 mb-2" />
                    Belum ada pengajuan Asset Reassessment. Buka halaman{" "}
                    <Link href="/assets" className="text-brand-indigo font-semibold hover:underline">
                      Daftar Aktiva
                    </Link>{" "}
                    lalu pilih Detail aktiva untuk mengajukan reassessment.
                  </td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr key={r.id} className="hover:bg-brand-tint/40 transition-colors">
                    <td className="px-3 py-2.5 font-mono font-semibold text-foreground">{r.reassessmentNumber}</td>
                    <td className="px-3 py-2.5">
                      <Link href={`/assets/${r.assetId}`} className="font-semibold text-brand-indigo hover:text-brand-primary hover:underline">
                        {r.assetCode} — {r.assetName}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 uppercase font-semibold text-foreground">{r.bookType}</td>
                    <td className="px-3 py-2.5 text-foreground">{r.effectiveDate}</td>
                    <td className="px-3 py-2.5 text-right">
                      <MoneyDisplay amount={r.oldResidualValue} /> → <MoneyDisplay amount={r.newResidualValue} className="text-brand-indigo" />
                    </td>
                    <td className="px-3 py-2.5 text-right text-foreground">
                      {r.oldUsefulLifeMonths} → {r.newUsefulLifeMonths}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold">
                      <MoneyDisplay amount={r.newPeriodicDepreciation} className="text-emerald-700" />
                    </td>
                    <td className="px-3 py-2.5 max-w-xs text-foreground">{r.reason}</td>
                    <td className="px-3 py-2.5">
                      {r.status === "approved" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          {r.autoApproved ? "Auto-Approved" : "Disetujui"}
                        </span>
                      ) : r.status === "pending_approval" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
                          <Clock className="h-3 w-3" />
                          Menunggu Approval
                        </span>
                      ) : r.status === "revised" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">
                          Revised
                        </span>
                      ) : r.status === "rejected" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-medium text-rose-700">
                          <XCircle className="h-3 w-3" />
                          Ditolak
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-muted border border-border px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {r.status}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                      {["draft", "revised", "rejected"].includes(r.status) && (
                        <Button size="sm" variant="outline" className="h-7 gap-1 text-[11px]" onClick={() => setEditingReassessment(r)}>
                          <Pencil className="h-3 w-3" /> {r.status === "rejected" ? "Revisi" : "Edit"}
                        </Button>
                      )}
                      {["draft", "revised"].includes(r.status) && (
                        <Button size="sm" variant="outline" className="h-7 gap-1 text-[11px]" onClick={() => handleSubmit(r)}>
                          <Send className="h-3 w-3" /> Submit
                        </Button>
                      )}
                      {r.status === "draft" && (
                        <Button size="sm" variant="ghost" className="h-7 text-[11px] text-rose-700" onClick={() => handleCancel(r)}>
                          Batal
                        </Button>
                      )}
                      {r.status === "pending_approval" &&
                        canUserApprove(
                          currentUser?.role,
                          currentUser?.email,
                          activeApprovals[r.id]?.requesterEmail,
                          activeApprovals[r.id],
                          r.status,
                          { roleName, roleNames, roleId: currentUser?.roleId, roleIds, mayApproveModule: mayApproveAssets }
                        ) && (
                        <>
                          <Button size="sm" variant="outline" className="h-7 text-[11px] text-emerald-700 border-emerald-200 hover:bg-emerald-50" onClick={() => handleApprove(r)}>
                            Setujui
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 text-[11px] text-rose-700 border-rose-200 hover:bg-rose-50" onClick={() => handleReject(r)}>
                            Tolak
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <EditReassessmentModal
        reassessment={editingReassessment}
        open={Boolean(editingReassessment)}
        onClose={() => setEditingReassessment(null)}
        onSaved={(updated) => {
          setNotice(
            updated.status === "approved"
              ? `${updated.reassessmentNumber} diperbarui & disetujui (${updated.autoApproved ? "Auto-Approved" : "Approved"}).`
              : updated.status === "pending_approval"
              ? `${updated.reassessmentNumber} diperbarui & diajukan untuk approval.`
              : `Draft ${updated.reassessmentNumber} diperbarui.`
          );
          reload();
        }}
      />
    </div>
  );
}
