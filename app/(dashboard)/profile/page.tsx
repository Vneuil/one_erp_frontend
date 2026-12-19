"use client";

import { useAppStore } from "@/stores/app-store";
import { useTranslation } from "@/lib/i18n/translations";
import { PageHeader } from "@/components/shared/page-header";
import { ThemePersonalizerPanel } from "@/components/layout/theme-personalizer";

export default function ProfilePage() {
  const { currentUser, currentCompany } = useAppStore();
  const { t, isIndonesian } = useTranslation();
  return (
    <div className="space-y-6">
      <PageHeader
        title={t.header.myProfile}
        description={
          isIndonesian
            ? "Informasi akun yang sedang masuk dan personalisasi tema tampilan."
            : "Your signed-in account details and theme personalization."
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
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
