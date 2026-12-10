"use client";

import * as React from "react";
import { ShieldOff } from "lucide-react";
import { useNavigationAccess } from "@/providers/navigation-access";

export function PayrollAccessGuard({ children }: { children: React.ReactNode }) {
  const { canView } = useNavigationAccess();
  if (!canView("/payroll/runs")) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50/80 p-8 text-center space-y-2 max-w-xl mx-auto mt-10">
        <div className="h-12 w-12 rounded-xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
          <ShieldOff className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-red-900">Akses Payroll Ditolak (403)</h2>
        <p className="text-sm text-red-700">
          Modul Payroll, Gaji Pokok, Tunjangan, Bonus, dan Peraturan Perusahaan hanya dapat diakses oleh role{" "}
          <strong>HRIS_PAYROLL</strong> atau <strong>Owner / Admin</strong>.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}
