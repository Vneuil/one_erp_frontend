"use client";

import * as React from "react";
import { Upload, Trash2, PenTool, CheckCircle2, AlertCircle } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { useTranslation } from "@/lib/i18n/translations";
import { PageHeader } from "@/components/shared/page-header";
import { ThemePersonalizerPanel } from "@/components/layout/theme-personalizer";
import { Button } from "@/components/ui/button";
import { authApi } from "@/lib/api/auth";
import { ChangePasswordCard } from "./change-password-card";
import { useConfirmDelete } from "@/components/shared/global-modal";

export default function ProfilePage() {
  const confirmDelete = useConfirmDelete();
  const { currentUser, currentCompany, setUser } = useAppStore();
  const { t, isIndonesian } = useTranslation();

  const [signatureKey, setSignatureKey] = React.useState<string>(currentUser.signatureKey || "");
  const [signaturePreview, setSignaturePreview] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [sigMsg, setSigMsg] = React.useState<string | null>(null);
  const [sigError, setSigError] = React.useState<string | null>(null);

  const loadSignaturePreview = React.useCallback(async (hasKey: boolean) => {
    if (!hasKey) {
      setSignaturePreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }
    const url = await authApi.fetchMySignatureBlobUrl();
    setSignaturePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
  }, []);

  React.useEffect(() => {
    let mounted = true;
    async function loadMe() {
      try {
        const res = await authApi.getMe();
        if (!mounted || !res.data?.user) return;
        const u = res.data.user;
        setUser({ ...currentUser, ...u });
        const key = u.signatureKey || "";
        setSignatureKey(key);
        if (key) {
          const url = await authApi.fetchMySignatureBlobUrl();
          if (!mounted) {
            if (url) URL.revokeObjectURL(url);
            return;
          }
          setSignaturePreview((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return url;
          });
        } else {
          setSignaturePreview((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return null;
          });
        }
      } catch {
        // Keep current cached user info if /auth/me fails transiently.
      }
    }
    void loadMe();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    return () => {
      setSignaturePreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, []);

  const handleUploadSignature = async (file: File | undefined) => {
    if (!file) return;
    setSigError(null);
    setSigMsg(null);
    setUploading(true);
    try {
      const res = await authApi.uploadMySignature(file);
      const updated = res.data;
      const nextKey = updated?.signatureKey || "";
      setSignatureKey(nextKey);
      if (updated) {
        setUser({ ...currentUser, ...updated, signatureKey: nextKey });
      }
      await loadSignaturePreview(Boolean(nextKey));
      setSigMsg(
        isIndonesian
          ? "Tanda tangan digital berhasil disimpan untuk akun Anda."
          : "Digital signature saved for your account."
      );
      setTimeout(() => setSigMsg(null), 4000);
    } catch (err) {
      setSigError(
        err instanceof Error
          ? err.message
          : isIndonesian
            ? "Gagal mengunggah tanda tangan."
            : "Failed to upload signature."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteSignature = async () => {
    if (!(await confirmDelete("tanda tangan"))) return;
    setSigError(null);
    setSigMsg(null);
    setUploading(true);
    try {
      const res = await authApi.deleteMySignature();
      const updated = res.data;
      setSignatureKey("");
      if (updated) {
        setUser({ ...currentUser, ...updated, signatureKey: "" });
      } else {
        setUser({ ...currentUser, signatureKey: "" });
      }
      await loadSignaturePreview(false);
      setSigMsg(
        isIndonesian
          ? "Tanda tangan digital berhasil dihapus."
          : "Digital signature removed."
      );
      setTimeout(() => setSigMsg(null), 3500);
    } catch (err) {
      setSigError(
        err instanceof Error
          ? err.message
          : isIndonesian
            ? "Gagal menghapus tanda tangan."
            : "Failed to remove signature."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.header.myProfile}
        description={
          isIndonesian
            ? "Informasi akun yang sedang masuk, tanda tangan digital pribadi, dan personalisasi tema tampilan."
            : "Your signed-in account details, personal digital signature, and theme personalization."
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="space-y-6">
          <dl className="erp-card p-6 space-y-4">
            {[
              [isIndonesian ? "Nama" : "Name", currentUser.name],
              ["Email", currentUser.email],
              [isIndonesian ? "Peran" : "Role", currentUser.role],
              [isIndonesian ? "Perusahaan" : "Company", currentCompany.name],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-semibold break-words text-foreground">{value}</dd>
              </div>
            ))}
          </dl>

          <ChangePasswordCard />

          <div className="erp-card p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                <PenTool className="h-4 w-4 text-brand-primary" />
                {isIndonesian ? "Tanda Tangan Digital Saya" : "My Digital Signature"}
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {isIndonesian
                  ? "Khusus untuk akun Anda. Tanda tangan ini akan otomatis tampil saat dokumen yang Anda setujui atau terbitkan dicetak (selama opsi tanda tangan dicentang)."
                  : "Unique to your account. This signature appears automatically when documents you approve or issue are printed (when the signature option is checked)."}
              </p>
            </div>

            {sigMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>{sigMsg}</span>
              </div>
            )}
            {sigError && (
              <div className="p-2.5 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                <span>{sigError}</span>
              </div>
            )}

            <div className="space-y-3 p-4 rounded-lg border border-border bg-slate-50/50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  {isIndonesian ? "Pratinjau Tanda Tangan" : "Signature Preview"}
                </span>
                {signatureKey && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-red-600 hover:text-red-700"
                    disabled={uploading}
                    onClick={() => void handleDeleteSignature()}
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    {isIndonesian ? "Hapus" : "Remove"}
                  </Button>
                )}
              </div>

              <div className="h-24 rounded-md border border-dashed border-border bg-white flex items-center justify-center overflow-hidden p-2">
                {signaturePreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={signaturePreview}
                    alt={isIndonesian ? "Tanda Tangan Saya" : "My Signature"}
                    className="max-h-20 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-muted-foreground">
                    {isIndonesian
                      ? "Belum ada tanda tangan diunggah"
                      : "No signature uploaded yet"}
                  </span>
                )}
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-brand-primary hover:underline">
                <Upload className="h-3.5 w-3.5" />
                {uploading
                  ? isIndonesian
                    ? "Mengunggah..."
                    : "Uploading..."
                  : isIndonesian
                    ? "Pilih File Tanda Tangan (PNG/JPG, maks. 5 MB)"
                    : "Choose Signature File (PNG/JPG, max 5 MB)"}
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    void handleUploadSignature(f);
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="erp-card p-6 lg:col-span-2 space-y-4">
          <div>
            <h2 className="text-base font-bold text-foreground">
              {isIndonesian ? "Personalisasi Tema & Tampilan" : "Theme & View Personalization"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isIndonesian
                ? "Tersimpan khusus untuk akun Anda dan otomatis aktif saat login kembali."
                : "Saved uniquely to your account and restored whenever you sign in."}
            </p>
          </div>
          <ThemePersonalizerPanel />
        </div>
      </div>
    </div>
  );
}
