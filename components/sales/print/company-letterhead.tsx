"use client";

import * as React from "react";
import { CompanyProfile } from "@/lib/api/companies";
import { formatNpwp } from "@/lib/utils/tax-id";

interface CompanyLetterheadProps {
  company: CompanyProfile | null;
  logoUrl?: string | null;
  variant?: "pi" | "ci" | "standard";
}

export function formatCompanyLocationLine(company: CompanyProfile | null): string {
  if (!company) return "";
  const cityProv = [company.city, company.province].filter(Boolean).join(", ");
  const countryZip = [company.country, company.postalCode].filter(Boolean).join(" ");
  if (cityProv && countryZip) return `${cityProv} - ${countryZip}`;
  return cityProv || countryZip;
}

export function CompanyLetterhead({
  company,
  logoUrl,
  variant = "standard",
}: CompanyLetterheadProps) {
  const companyName = (company?.name || "").toUpperCase();
  const locationLine = formatCompanyLocationLine(company);

  const telLine =
    variant === "ci"
      ? [company?.phone, company?.fax].filter(Boolean).join(" / ")
      : company?.phone || "";

  return (
    <div className="flex items-start justify-between gap-4 pb-3">
      <div className="min-w-[140px] flex items-center">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt={company?.name || "Company Logo"}
            className="max-h-[62px] max-w-[180px] object-contain"
          />
        ) : (
          <div className="text-sm font-bold tracking-wide text-slate-800">
            {companyName}
          </div>
        )}
      </div>

      <div className="text-right leading-tight text-slate-900">
        {companyName && (
          <h2 className="text-[18px] font-bold tracking-tight uppercase">
            {companyName}
          </h2>
        )}
        {company?.address && (
          <p className="text-[11px] whitespace-pre-line">{company.address}</p>
        )}
        {locationLine && <p className="text-[11px]">{locationLine}</p>}
        {telLine && (
          <p className="text-[11px]">
            {variant === "ci" ? "Tel/Fax" : "Tel"} : {telLine}
          </p>
        )}
        {variant !== "ci" && company?.email && (
          <p className="text-[11px]">Email : {company.email}</p>
        )}
        {variant === "standard" && company?.taxId && (
          <p className="text-[11px]">NPWP : {formatNpwp(company.taxId)}</p>
        )}
      </div>
    </div>
  );
}
