"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { LayoutRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext, PathParamsContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { X } from "lucide-react";
import { navigationConfig } from "@/config/navigation";
import { translatedNavTitle } from "@/lib/i18n/navigation";
import { useTranslation } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

const MAX_TABS = 8;

type Tab = {
  path: string;
  node: React.ReactNode;
  router: React.ContextType<typeof LayoutRouterContext>;
  search: React.ContextType<typeof SearchParamsContext>;
  params: React.ContextType<typeof PathParamsContext>;
};

const NAV = navigationConfig.flatMap((g) => g.items.flatMap((i) => [...(i.href ? [{ href: i.href, title: i.title }] : []), ...(i.items ?? [])]));

function titleOf(path: string): string {
  const exact = NAV.find((n) => n.href === path);
  if (exact) return exact.title;
  const parts = path.split("/").filter(Boolean);
  const last = parts.filter((p) => !/\d|^[0-9a-f-]{16,}$/i.test(p)).pop() ?? "Halaman";
  return last.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

/**
 * Tab seperti browser: halaman yang sudah dibuka tetap hidup (tersembunyi lewat `<Activity>`), jadi
 * isian form dan pencarian tidak hilang saat pindah halaman. Konteks router tiap tab dibekukan
 * supaya halaman yang tersembunyi tidak ikut berganti isi.
 */
export function WorkspaceTabs({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const nav = useRouter();
  const { t: dict, isIndonesian } = useTranslation();
  const router = React.useContext(LayoutRouterContext);
  const search = React.useContext(SearchParamsContext);
  const params = React.useContext(PathParamsContext);
  const [tabs, setTabs] = React.useState<Tab[]>([]);
  const [closing, setClosing] = React.useState<string | null>(null);

  const current: Tab = { path: pathname, node: children, router, search, params };
  const stored = tabs.find((t) => t.path === pathname);
  if (closing !== pathname && (!stored || stored.router !== router || stored.node !== children || stored.search !== search)) {
    let next = stored ? tabs.map((t) => (t.path === pathname ? current : t)) : [...tabs, current];
    if (next.length > MAX_TABS) next = next.filter((_, i) => i !== next.findIndex((t) => t.path !== pathname));
    setTabs(next);
  }
  if (closing && closing !== pathname) setClosing(null);

  const hrefOf = (t: Tab) => {
    const q = t.search?.toString();
    return q ? `${t.path}?${q}` : t.path;
  };

  const close = (path: string) => {
    const i = tabs.findIndex((t) => t.path === path);
    const rest = tabs.filter((t) => t.path !== path);
    if (path === pathname) {
      if (!rest.length) return;
      setClosing(path);
      nav.push(hrefOf(rest[Math.max(0, i - 1)]));
    }
    setTabs(rest);
  };

  return (
    <>
      {tabs.length > 1 && (
        <div role="tablist" aria-label="Halaman terbuka" className="sticky top-14 sm:top-16 z-20 mb-3 flex gap-1 overflow-x-auto rounded-lg border border-border bg-white/90 p-1 backdrop-blur print:hidden">
          {tabs.map((t) => {
            const active = t.path === pathname;
            const title = translatedNavTitle(titleOf(t.path), dict, isIndonesian);
            return (
              <div key={t.path} className={cn("flex shrink-0 items-center rounded-md text-xs font-semibold", active ? "bg-brand-primary text-white" : "bg-slate-100 text-muted-foreground")}>
                <button type="button" role="tab" aria-selected={active} onClick={() => !active && nav.push(hrefOf(t))} className="max-w-44 cursor-pointer truncate py-1.5 pl-3 pr-1.5">
                  {title}
                </button>
                <button type="button" aria-label={`Tutup tab ${title}`} onClick={() => close(t.path)} className="mr-1 cursor-pointer rounded p-0.5 hover:bg-black/10">
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {tabs.map((stale) => {
        const active = stale.path === pathname;
        const t = active ? current : stale;
        return (
          <React.Activity key={t.path} mode={active ? "visible" : "hidden"}>
            <LayoutRouterContext.Provider value={t.router}>
              <PathnameContext.Provider value={t.path}>
                <SearchParamsContext.Provider value={t.search!}>
                  <PathParamsContext.Provider value={t.params}>{t.node}</PathParamsContext.Provider>
                </SearchParamsContext.Provider>
              </PathnameContext.Provider>
            </LayoutRouterContext.Provider>
          </React.Activity>
        );
      })}
    </>
  );
}
