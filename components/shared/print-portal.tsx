"use client";

import * as React from "react";
import { createPortal } from "react-dom";

let activePrintPortals = 0;

export interface PrintPortalProps {
  open: boolean;
  children: React.ReactNode;
  padding?: string;
  fontFamily?: string;
  pageSize?: string;
}

/**
 * Renders print content into a direct child of `document.body` via a portal.
 * When `open` is true, `@media print` hides all other body children so the sheet
 * prints at full page dimensions instead of being clipped by transformed/scrollable modals.
 */
export function PrintPortal({
  open,
  children,
  padding = "10mm 14mm",
  fontFamily = "Arial, Helvetica, sans-serif",
  pageSize = "A4 portrait",
}: PrintPortalProps) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!open || !mounted) return;
    activePrintPortals += 1;
    document.body.classList.add("erp-has-print-portal");
    return () => {
      activePrintPortals = Math.max(0, activePrintPortals - 1);
      if (activePrintPortals === 0) {
        document.body.classList.remove("erp-has-print-portal");
      }
    };
  }, [open, mounted]);

  if (!open || !mounted) return null;

  return createPortal(
    <div className="erp-print-portal" aria-hidden="true">
      <style>{`@page { size: ${pageSize}; margin: 0; }`}</style>
      <div className="erp-print-sheet" style={{ padding, fontFamily }}>
        {children}
      </div>
    </div>,
    document.body
  );
}
