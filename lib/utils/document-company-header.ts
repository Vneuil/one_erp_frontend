"use client";

import * as React from "react";
import { companiesApi } from "@/lib/api/companies";
import { certificationsApi } from "@/lib/api/products";

export interface DocumentCompanyHeader {
  companyName: string;
  certificationCodes: string;
  certificationLine: string;
  address: string;
  phone: string;
  email: string;
  logoDataUrl: string;
}

const EMPTY_HEADER: DocumentCompanyHeader = {
  companyName: "",
  certificationCodes: "",
  certificationLine: "",
  address: "",
  phone: "",
  email: "",
  logoDataUrl: "",
};

let cachedHeader: DocumentCompanyHeader | null = null;
let inflightPromise: Promise<DocumentCompanyHeader> | null = null;

function escHtml(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeCertificationLine(raw?: string): string {
  const cleaned = (raw || "")
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join(" / ");
  return cleaned;
}

async function fetchUrlAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function invalidateDocumentCompanyHeaderCache(): void {
  cachedHeader = null;
  inflightPromise = null;
}

export function getCachedDocumentCompanyHeader(): DocumentCompanyHeader {
  return cachedHeader || EMPTY_HEADER;
}

export async function getDocumentCompanyHeader(forceRefresh = false): Promise<DocumentCompanyHeader> {
  if (!forceRefresh && cachedHeader) {
    return cachedHeader;
  }
  if (!forceRefresh && inflightPromise) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    try {
      const compRes = await companiesApi.getCurrent().catch(() => null);
      const comp = compRes?.data;
      const companyName = (comp?.name || "").trim();
      let certificationCodes = (comp?.certificationCodes || "").trim();

      let [certFallback, logoDataUrl] = await Promise.all([
        !certificationCodes
          ? certificationsApi.list({ activeOnly: true }).catch(() => null)
          : Promise.resolve(null),
        comp?.logoKey
          ? companiesApi.fetchLogoDataUrl().catch(() => null)
          : Promise.resolve(null),
      ]);

      if (!logoDataUrl && typeof window !== "undefined") {
        logoDataUrl = await fetchUrlAsDataUrl(`${window.location.origin}/logo.png`);
      }

      if (!certificationCodes && certFallback) {
        const activeCerts = (certFallback.data || []).filter((c) => c.code?.trim());
        const seen = new Set<string>();
        const codes: string[] = [];
        for (const c of activeCerts) {
          const code = c.code.trim();
          if (!seen.has(code.toLowerCase())) {
            seen.add(code.toLowerCase());
            codes.push(code);
          }
        }
        certificationCodes = codes.join("   ");
      }

      const header: DocumentCompanyHeader = {
        companyName,
        certificationCodes,
        certificationLine: normalizeCertificationLine(certificationCodes),
        address: [comp?.address, comp?.city, comp?.province, comp?.country, comp?.postalCode]
          .filter((s) => Boolean(s && s.trim()))
          .join(", "),
        phone: (comp?.phone || "").trim(),
        email: (comp?.email || "").trim(),
        logoDataUrl: logoDataUrl || "",
      };
      cachedHeader = header;
      return header;
    } finally {
      inflightPromise = null;
    }
  })();

  return inflightPromise;
}

export function useDocumentCompanyHeader(): {
  header: DocumentCompanyHeader;
  loading: boolean;
  refresh: () => Promise<void>;
} {
  const [header, setHeader] = React.useState<DocumentCompanyHeader>(() => getCachedDocumentCompanyHeader());
  const [loading, setLoading] = React.useState<boolean>(() => !cachedHeader);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    try {
      const next = await getDocumentCompanyHeader(true);
      setHeader(next);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    void getDocumentCompanyHeader().then((h) => {
      if (active) {
        setHeader(h);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return { header, loading, refresh };
}

export function formatExcelHeaderLeft(h: DocumentCompanyHeader): {
  companyName: string;
  certificationLine: string;
} {
  return {
    companyName: h.companyName || "",
    certificationLine: h.certificationCodes || h.certificationLine || "",
  };
}

export function formatHtmlHeaderLeft(h: DocumentCompanyHeader, separator = "<br/>"): string {
  const logoHtml = h.logoDataUrl
    ? `<img src="${h.logoDataUrl}" alt="" style="max-height:36px;max-width:96px;object-fit:contain;flex-shrink:0;" />`
    : "";
  const nameHtml = h.companyName ? `<div style="font-weight:700;">${escHtml(h.companyName)}</div>` : "";
  const certRaw = h.certificationCodes || h.certificationLine;
  const certHtml = certRaw
    ? `<div style="font-size:8.5px;line-height:1.25;">${escHtml(certRaw).replace(/\r?\n/g, separator)}</div>`
    : "";
  const textHtml = [nameHtml, certHtml].filter(Boolean).join("");
  if (!logoHtml) {
    return textHtml;
  }
  return `<div style="display:flex;align-items:center;gap:8px;">${logoHtml}<div>${textHtml}</div></div>`;
}
