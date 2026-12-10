"use client";

import * as React from "react";
import { UserCircle, CheckCircle2, FileText, Trophy, Eye } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { hrisApi, type OnboardingStatus, type TeladanBanner } from "@/lib/api/hris";
import type { EmployeeItem } from "@/lib/api/hrm";
import { payrollApi, type CompanyRegulation } from "@/lib/api/payroll";
import { apiClientDownload } from "@/lib/api/client";

export default function MyProfilePortalPage() {
  const [profile, setProfile] = React.useState<EmployeeItem | null>(null);
  const [onboarding, setOnboarding] = React.useState<OnboardingStatus | null>(null);
  const [teladan, setTeladan] = React.useState<TeladanBanner | null>(null);
  const [regulations, setRegulations] = React.useState<CompanyRegulation[]>([]);
  const [preview, setPreview] = React.useState<{ title: string; url: string; contentType: string } | null>(null);

  React.useEffect(() => {
    hrisApi.getMyProfile().then((r) => r.success && setProfile(r.data)).catch(() => {});
    hrisApi.getOnboardingStatus().then((r) => r.success && setOnboarding(r.data)).catch(() => {});
    hrisApi.getMyTeladanBanner().then((r) => r.success && setTeladan(r.data)).catch(() => {});
    payrollApi.listPublicRegulations().then((r) => r.success && setRegulations(r.data || [])).catch(() => {});
  }, []);

  const openReg = async (reg: CompanyRegulation) => {
    const res = await apiClientDownload(`/hr-self/company-regulations/${reg.id}/file`);
    if ("blob" in res) {
      setPreview({
        title: reg.title,
        url: URL.createObjectURL(res.blob),
        contentType: reg.contentType || res.blob.type,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
          <UserCircle className="h-6 w-6 text-brand-primary" />
          <span>Profil & Job Description Saya</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Informasi kepegawaian, riwayat persetujuan Jobdesc, status penghargaan Karyawan Teladan, dan peraturan perusahaan.
        </p>
      </div>

      {teladan && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-center gap-3">
          <Trophy className="h-8 w-8 text-amber-600 shrink-0" />
          <div>
            <div className="font-bold text-amber-900">Selamat! Anda Terpilih sebagai Karyawan Teladan</div>
            <div className="text-xs text-amber-800">{teladan.message}</div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border shadow-2xs">
          <CardContent className="p-5 space-y-3 text-xs">
            <div className="font-bold text-sm text-foreground">Data Kepegawaian</div>
            {profile ? (
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-muted-foreground">Nama</span><div className="font-bold">{profile.name}</div></div>
                <div><span className="text-muted-foreground">NIP</span><div className="font-bold">{profile.nip}</div></div>
                <div><span className="text-muted-foreground">Divisi</span><div className="font-bold">{profile.department}</div></div>
                <div><span className="text-muted-foreground">Jabatan</span><div className="font-bold">{profile.role}</div></div>
                <div><span className="text-muted-foreground">Kontrak</span><div className="font-bold">{profile.contractStatus || profile.contractType}</div></div>
                <div><span className="text-muted-foreground">Pendidikan</span><div className="font-bold">{profile.lastEducation || "-"}</div></div>
                <div className="col-span-2">
                  <span className="text-muted-foreground">Fasilitas Diterima</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {(profile.facilities || []).length === 0 ? "-" : profile.facilities?.map((f) => <Badge key={f} variant="outline">{f}</Badge>)}
                  </div>
                </div>
                <div className="col-span-2">
                  <span className="text-muted-foreground">Skill / Kompetensi</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {(profile.skills || []).length === 0 ? "-" : profile.skills?.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-muted-foreground">Memuat profil...</div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border shadow-2xs">
          <CardContent className="p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-brand-primary" />
                Job Description Resmi
              </span>
              {onboarding?.isJobdescAcknowledged && (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Disetujui {onboarding.jobdescAcknowledgedAt ? new Date(onboarding.jobdescAcknowledgedAt).toLocaleDateString("id-ID") : ""}
                </span>
              )}
            </div>
            <div className="rounded-xl border border-border bg-slate-50 p-3.5 whitespace-pre-wrap leading-relaxed text-foreground">
              {onboarding?.jobDescription || "-"}
            </div>
          </CardContent>
        </Card>
      </div>

      {regulations.length > 0 && (
        <Card className="border-border shadow-2xs">
          <CardContent className="p-5 space-y-3 text-xs">
            <div className="font-bold text-sm text-foreground">Dokumen Peraturan Perusahaan (PP)</div>
            <div className="space-y-2">
              {regulations.map((reg) => (
                <div key={reg.id} className="flex items-center justify-between rounded-xl border border-border p-3">
                  <div>
                    <div className="font-bold text-foreground">{reg.title} (v{reg.version})</div>
                    <div className="text-muted-foreground">Berlaku: {reg.effectiveDate || "-"} · {reg.summaryNotes || reg.category}</div>
                  </div>
                  {reg.fileName && (
                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => openReg(reg)}>
                      <Eye className="h-3.5 w-3.5" />
                      Baca PP
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog
        open={Boolean(preview)}
        onOpenChange={(open) => {
          if (!open && preview) {
            URL.revokeObjectURL(preview.url);
            setPreview(null);
          }
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{preview?.title}</DialogTitle>
          </DialogHeader>
          {preview && (
            <div className="rounded-xl border border-border overflow-hidden bg-slate-100">
              {preview.contentType.includes("pdf") ? (
                <iframe src={preview.url} title={preview.title} className="w-full h-[520px]" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview.url} alt={preview.title} className="max-h-[520px] mx-auto object-contain" />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
