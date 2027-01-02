"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { useNavigationAccess } from "@/providers/navigation-access";

function ActivityLogRedirectInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAdminOrOwner } = useNavigationAccess();

  React.useEffect(() => {
    if (!isAdminOrOwner) return;
    const params = new URLSearchParams();
    const tab = searchParams.get("tab");
    const logId = searchParams.get("logId");
    if (tab === "rules") {
      params.set("tab", "rules");
    } else {
      params.set("tab", "activities");
    }
    if (logId) {
      params.set("logId", logId);
    }
    router.replace(`/settings/system-logs?${params.toString()}`);
  }, [isAdminOrOwner, router, searchParams]);

  if (!isAdminOrOwner) {
    return (
      <div className="max-w-lg mx-auto mt-16 p-6 rounded-xl border border-rose-200 bg-rose-50/70 text-center space-y-2">
        <ShieldAlert className="h-8 w-8 text-rose-600 mx-auto" />
        <h2 className="text-sm font-bold text-rose-800">Akses Ditolak</h2>
        <p className="text-xs text-rose-700">
          Log aktivitas dan System Logs hanya dapat diakses oleh Admin dan Owner perusahaan.
        </p>
      </div>
    );
  }

  return (
    <div className="py-16 text-center text-xs text-muted-foreground">
      Mengarahkan ke System Logs terpadu...
    </div>
  );
}

export default function ActivityLogPage() {
  return (
    <React.Suspense fallback={<div className="py-12 text-center text-xs text-muted-foreground">Memuat halaman...</div>}>
      <ActivityLogRedirectInner />
    </React.Suspense>
  );
}
