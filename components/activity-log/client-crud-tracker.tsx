"use client";

import * as React from "react";
import { systemLogsApi } from "@/lib/api/system-logs";
import { PRINT_EVENT } from "@/lib/utils/print-tracking";

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

function inferModuleFromPathname(pathname: string): string {
  const clean = pathname.toLowerCase();
  if (clean.startsWith("/master-data/products") || clean.startsWith("/master-data/categories-units") || clean.startsWith("/master-data/certifications") || clean.startsWith("/master-data/labels")) return "product";
  if (clean.startsWith("/master-data/customers")) return "customers";
  if (clean.startsWith("/master-data/suppliers") || clean.startsWith("/master-data/supplier-") || clean.startsWith("/master-data/certification-bodies")) return "suppliers";
  if (clean.startsWith("/master-data/salesmen")) return "salesman";
  if (clean.startsWith("/master-data/shipping-methods")) return "shipping";
  if (clean.startsWith("/master-data/currencies") || clean.startsWith("/settings/currencies")) return "finance";
  if (clean.startsWith("/master-data/pricing-terms")) return "pricing";
  if (clean.startsWith("/master-data/warehouses")) return "warehouse";
  if (clean.startsWith("/sales/trade-invoices")) return "trade-invoices";
  if (clean.startsWith("/sales/packing-lists")) return "packing-lists";
  if (clean.startsWith("/sales")) return "sales";
  if (clean.startsWith("/procurement")) return "procurement";
  if (clean.startsWith("/inventory")) return "inventory";
  if (clean.startsWith("/warehouse")) return "warehouse";
  if (clean.startsWith("/manufacturing/bom")) return "bom";
  if (clean.startsWith("/manufacturing")) return "manufacturing";
  if (clean.startsWith("/maintenance")) return "maintenance";
  if (clean.startsWith("/qc/parameters") || clean.startsWith("/qc/coa") || clean.startsWith("/qc/lot-trace") || clean.startsWith("/qc/reports")) return "qa";
  if (clean.startsWith("/qc")) return "qc";
  if (clean.startsWith("/finance")) return "finance";
  if (clean.startsWith("/banking")) return "banking";
  if (clean.startsWith("/assets")) return "assets";
  if (clean.startsWith("/payroll") || clean.startsWith("/hrm/payroll") || clean.startsWith("/hrm/my-payslips")) return "payroll";
  if (clean.startsWith("/hrm") || clean.startsWith("/hr-self")) return "hrm";
  if (clean.startsWith("/recruitment")) return "recruitment";
  if (clean.startsWith("/lms")) return "lms";
  if (clean.startsWith("/crm/whatsapp")) return "omnichannel";
  if (clean.startsWith("/crm")) return "crm";
  if (clean.startsWith("/pos/loyalty")) return "loyalty";
  if (clean.startsWith("/pos")) return "pos";
  if (clean.startsWith("/commissions")) return "commission";
  if (clean.startsWith("/contracts")) return "contracts";
  if (clean.startsWith("/projects")) return "project";
  if (clean.startsWith("/goals")) return "goals";
  if (clean.startsWith("/support")) return "support";
  if (clean.startsWith("/devices")) return "device";
  if (clean.startsWith("/tools/chat") || clean.startsWith("/tools/drive") || clean.startsWith("/tools/exports")) return "collaboration";
  if (clean.startsWith("/tools")) return "docflow";
  if (clean.startsWith("/guestbook")) return "guestbook";
  if (clean.startsWith("/guesthygiene")) return "guesthygiene";
  if (clean.startsWith("/approvals") || clean.startsWith("/settings/approval-workflows")) return "approval";
  if (clean.startsWith("/reports")) return "report";
  if (clean.startsWith("/settings/users")) return "users";
  if (clean.startsWith("/settings/roles") || clean.startsWith("/settings/permissions")) return "rbac";
  if (clean.startsWith("/settings/company")) return "company";
  if (clean.startsWith("/settings/tenants")) return "tenant";
  if (clean.startsWith("/settings/backup")) return "backup";
  if (clean.startsWith("/settings/integration")) return "integration";
  if (clean.startsWith("/settings/ai") || clean.startsWith("/ai")) return "ai-assistant";
  if (clean.startsWith("/settings/system-logs")) return "system-logs";
  return "report";
}

/**
 * Invisible global listener that records client-side PRINT (window.print / Ctrl+P)
 * and blob EXPORT (ExcelJS / CSV downloads) across all ERP pages into System Logs.
 */
export function ClientCrudTracker() {
  React.useEffect(() => {
    if (typeof window === "undefined") return;

    let lastPrintAt = 0;
    const onBeforePrint = (event: Event) => {
      const now = Date.now();
      if (now - lastPrintAt < 2000) return;
      lastPrintAt = now;
      const pathname = window.location.pathname || "/";
      const mod = inferModuleFromPathname(pathname);
      const idMatch = pathname.match(UUID_RE);
      const heading = document.querySelector("h1")?.textContent?.trim();
      const title = event instanceof CustomEvent ? (event.detail as string | undefined) : undefined;
      const label = title || heading || document.title || pathname;

      systemLogsApi
        .recordClientEvent({
          module: mod,
          subAction: "PRINT",
          path: pathname,
          entityId: idMatch?.[0],
          entityLabel: label.slice(0, 180),
          summary: `Cetak halaman: ${label.slice(0, 160)}`,
        })
        .catch(() => {
          // Best-effort telemetry: never interrupt printing.
        });
    };

    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener(PRINT_EVENT, onBeforePrint);

    const originalClick = HTMLAnchorElement.prototype.click;
    let lastExportKey = "";
    let lastExportAt = 0;

    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      try {
        const downloadName = this.getAttribute("download") || this.download || "";
        const href = this.getAttribute("href") || this.href || "";
        if (downloadName && href.startsWith("blob:")) {
          const now = Date.now();
          const key = `${window.location.pathname}|${downloadName}`;
          if (key !== lastExportKey || now - lastExportAt > 1500) {
            lastExportKey = key;
            lastExportAt = now;
            const pathname = window.location.pathname || "/";
            const mod = inferModuleFromPathname(pathname);
            const idMatch = pathname.match(UUID_RE);
            systemLogsApi
              .recordClientEvent({
                module: mod,
                subAction: "EXPORT",
                path: pathname,
                entityId: idMatch?.[0],
                entityLabel: downloadName.slice(0, 180),
                summary: `Ekspor file: ${downloadName.slice(0, 160)}`,
              })
              .catch(() => {
                // Best-effort telemetry.
              });
          }
        }
      } catch {
        // Never break user downloads.
      }
      return originalClick.apply(this);
    };

    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener(PRINT_EVENT, onBeforePrint);
      HTMLAnchorElement.prototype.click = originalClick;
    };
  }, []);

  return null;
}
