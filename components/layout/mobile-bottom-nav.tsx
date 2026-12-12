"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardCheck,
  BookOpen,
  Wallet,
  Menu,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSidebarStore } from "@/stores/sidebar-store";
import { useNavigationAccess } from "@/providers/navigation-access";
import { useTranslation } from "@/lib/i18n/translations";
import { approvalApi } from "@/lib/api/approval";

const POLL_MS = 60_000;

export function MobileBottomNav() {
  const pathname = usePathname();
  const { isMobileOpen, setMobileOpen } = useSidebarStore();
  const { canView } = useNavigationAccess();
  const { isIndonesian } = useTranslation();
  const [pendingCount, setPendingCount] = React.useState(0);

  const canSeeApprovals = canView("/approvals");

  React.useEffect(() => {
    if (!canSeeApprovals) return;
    let alive = true;
    const load = () => {
      approvalApi
        .listMyPendingApprovals()
        .then((res) => {
          if (alive) setPendingCount((res.data || []).length);
        })
        .catch(() => {
          // Silently ignore background poll failures so the nav never interrupts the user.
        });
    };
    load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [canSeeApprovals, pathname]);

  const items = [
    {
      href: "/dashboard",
      label: isIndonesian ? "Beranda" : "Home",
      icon: LayoutDashboard,
      visible: canView("/dashboard") || true,
      badge: 0,
    },
    {
      href: "/approvals",
      label: isIndonesian ? "Approval" : "Approvals",
      icon: ClipboardCheck,
      visible: canSeeApprovals,
      badge: pendingCount,
    },
    {
      href: "/reports/center",
      label: isIndonesian ? "Laporan" : "Reports",
      icon: BookOpen,
      visible: canView("/reports/center"),
      badge: 0,
    },
    {
      href: "/finance/reports",
      label: isIndonesian ? "Keuangan" : "Finance",
      icon: Wallet,
      visible: canView("/finance/reports"),
      badge: 0,
    },
  ].filter((item) => item.visible);

  return (
    <nav
      aria-label="Mobile navigation"
      className="erp-mobile-nav fixed bottom-0 inset-x-0 z-40 lg:hidden print:hidden bg-white/95 backdrop-blur-md border-t border-border shadow-[0_-4px_16px_rgba(0,0,0,0.05)]"
    >
      <div className="flex items-stretch justify-around h-16 px-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex-1 flex flex-col items-center justify-center gap-0.5 min-w-0 px-1 text-[10px] font-medium transition-colors",
                isActive ? "text-brand-primary font-bold" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "relative flex items-center justify-center w-10 h-7 rounded-full transition-colors",
                  isActive && "bg-brand-tint"
                )}
              >
                <Icon className="h-4.5 w-4.5" />
                {item.badge > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </span>
              <span className="truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileOpen(!isMobileOpen)}
          className={cn(
            "flex-1 flex flex-col items-center justify-center gap-0.5 min-w-0 px-1 text-[10px] font-medium transition-colors cursor-pointer",
            isMobileOpen ? "text-brand-primary font-bold" : "text-muted-foreground hover:text-foreground"
          )}
          aria-label={isIndonesian ? "Menu Lainnya" : "More Menu"}
          aria-expanded={isMobileOpen}
        >
          <span
            className={cn(
              "flex items-center justify-center w-10 h-7 rounded-full transition-colors",
              isMobileOpen && "bg-brand-tint"
            )}
          >
            <Menu className="h-4.5 w-4.5" />
          </span>
          <span className="truncate max-w-full">Menu</span>
        </button>
      </div>
    </nav>
  );
}
