"use client";

import { usePathname } from "next/navigation";
import { EyeOff } from "lucide-react";
import { useNavigationAccess } from "@/providers/navigation-access";
import { routePriceModule } from "@/lib/navigation-access";

/** Explains the zeros a role without "Harga" sees. */
export function PriceHiddenNotice() {
  const pathname = usePathname();
  const { canViewPrices } = useNavigationAccess();
  const module = routePriceModule(pathname);
  if (!module || canViewPrices(module)) return null;
  return (
    <div role="status" className="mb-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
      <EyeOff className="h-3.5 w-3.5 shrink-0" />
      Harga disembunyikan untuk role Anda. Nominal di halaman ini tampil 0 atau kosong.
    </div>
  );
}
