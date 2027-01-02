"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { ACCOUNT_MANAGEMENT_ROUTES } from "@/lib/navigation-access";
import { useNavigationAccess } from "@/providers/navigation-access";

// Hiding the menu is not enough: these pages must also refuse a typed-in URL.
export function AccountPagesGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { canView } = useNavigationAccess();

  if (!ACCOUNT_MANAGEMENT_ROUTES.has(pathname) || canView(pathname)) return <>{children}</>;

  return (
    <div className="mx-auto mt-16 max-w-xl rounded-xl border border-rose-200 bg-rose-50 p-8 text-center text-rose-700">
      <ShieldAlert className="mx-auto mb-3 h-9 w-9" />
      <h2 className="mb-2 text-lg font-bold">Akses Ditolak</h2>
      <p className="text-sm">
        Halaman pengguna, role, dan hak akses hanya dapat dibuka oleh Admin, Owner, atau role yang diberi izin.
      </p>
    </div>
  );
}
