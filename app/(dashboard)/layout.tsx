"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { CommandMenu } from "@/components/layout/command-menu";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { JobDescriptionPopup } from "@/components/layout/job-description-popup";
import { FirstLoginJobdescGate } from "@/components/hris/first-login-jobdesc-gate";
import { TeladanCongratsPopup } from "@/components/hris/teladan-congrats-popup";
import { AccountBackground } from "@/components/layout/account-background";
import { PriceHiddenNotice } from "@/components/layout/price-hidden-notice";
import { ThemeSync } from "@/components/layout/theme-sync";
import { ThemePersonalizerModal } from "@/components/layout/theme-personalizer";
import { AppsLauncherModal } from "@/components/layout/apps-launcher";
import { WorkspaceTabs } from "@/components/layout/workspace-tabs";
import { AccountPagesGuard } from "@/components/layout/account-pages-guard";
import { ClientCrudTracker } from "@/components/activity-log/client-crud-tracker";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NavigationAccessProvider } from "@/providers/navigation-access";
import { QueryProvider } from "@/providers/query-provider";
import { useSidebarStore } from "@/stores/sidebar-store";
import { useAppStore } from "@/stores/app-store";
import { cn } from "@/lib/utils";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { isCollapsed } = useSidebarStore();
  const hydrateFromStorage = useAppStore((s) => s.hydrateFromStorage);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const companyId = useAppStore((s) => s.currentCompany?.id);

  // This whole route group has no server-side auth check (it's all
  // client-rendered), so without this guard any dashboard URL - including
  // ones linked directly from the public landing page - rendered fully
  // logged-in-looking UI (with the store's hardcoded default identity) to
  // anyone, authenticated or not. Real API calls would still 401 without a
  // token, but the UI itself never redirected to /login.
  const [authChecked, setAuthChecked] = React.useState(false);

  React.useEffect(() => {
    hydrateFromStorage();
    setAuthChecked(true);
  }, [hydrateFromStorage]);

  React.useEffect(() => {
    if (authChecked && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authChecked, isAuthenticated, router]);

  // Render nothing until the auth check has run and passed, so an
  // unauthenticated visitor never sees a flash of dashboard UI or the
  // default placeholder identity before being redirected.
  if (!authChecked || !isAuthenticated) {
    return null;
  }

  return (
    <QueryProvider>
      <TooltipProvider delayDuration={200} skipDelayDuration={100}>
      <NavigationAccessProvider>
      <div data-app-shell className="isolate min-h-screen bg-[#fafafc] text-foreground flex">
        <ThemeSync />
        <ClientCrudTracker />
        <AccountBackground />
        <ThemePersonalizerModal />
        <AppsLauncherModal />

        {/* Navigation Sidebar */}
        <Sidebar />

        {/* Global Quick Command Palette (Cmd + K) */}
        <CommandMenu />

        {/* First-Login Role Job Description Popup */}
        <JobDescriptionPopup />

        {/* Sprint 3: Hard First-Login Jobdesc Audit Gate & Teladan Congratulations Popup */}
        <FirstLoginJobdescGate />
        <TeladanCongratsPopup />

        {/* Main Content Area */}
        <div
          data-app-content
          className={cn(
            "flex-1 flex flex-col min-w-0 transition-all duration-300",
            isCollapsed ? "lg:pl-20" : "lg:pl-64"
          )}
        >
          {process.env.NEXT_PUBLIC_APP_ENV &&
            process.env.NEXT_PUBLIC_APP_ENV !== "production" && (
              <div
                role="status"
                className="w-full bg-amber-100 border-b border-amber-300 px-4 py-1.5 text-center text-[11px] font-semibold text-amber-950 print:hidden"
              >
                LINGKUNGAN {process.env.NEXT_PUBLIC_APP_ENV.toUpperCase()} / UAT — Data uji coba terpisah dari Production
              </div>
            )}
          <Header />
          <main className="flex-1 w-full max-w-7xl mx-auto min-w-0 px-[var(--erp-page-px)] py-[var(--erp-page-py)] pb-[calc(var(--erp-bottom-nav-h)+env(safe-area-inset-bottom)+1.25rem)] lg:pb-8">
            <PriceHiddenNotice />
            <WorkspaceTabs key={companyId}>
              <AccountPagesGuard>{children}</AccountPagesGuard>
            </WorkspaceTabs>
          </main>
        </div>

        {/* Mobile Bottom Navigation Bar */}
        <MobileBottomNav />
      </div>
    </NavigationAccessProvider>
    </TooltipProvider>
    </QueryProvider>
  );
}
