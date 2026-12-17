"use client";

import * as React from "react";
import { CompanyProfile } from "@/lib/api/companies";
import { ResolvedBankAccount } from "@/hooks/use-company-print-assets";
import { formatCompanyLocationLine } from "./company-letterhead";

interface BankDetailsBlockProps {
  bankAccount: ResolvedBankAccount | null;
  company: CompanyProfile | null;
  currency?: string;
  mode?: "linear" | "compact";
}

export function BankDetailsBlock({
  bankAccount,
  company,
  currency,
  mode = "linear",
}: BankDetailsBlockProps) {
  if (!bankAccount) {
    return (
      <p className="text-[10.5px] italic text-slate-500">
        Belum ada rekening bank dipilih.
      </p>
    );
  }

  const accCurrency = (currency || bankAccount.currency || "IDR").toUpperCase();
  const beneficiary = bankAccount.accountHolder || company?.name || "";
  const companyFullAddress = [company?.address, formatCompanyLocationLine(company)]
    .filter(Boolean)
    .join(", ");

  if (mode === "compact") {
    return (
      <table className="w-full text-[10.5px] leading-snug border-collapse">
        <tbody>
          <tr>
            <td className="w-[96px] align-top py-[1px]">Bank name</td>
            <td className="w-[10px] align-top py-[1px]">:</td>
            <td className="align-top py-[1px] font-medium">{bankAccount.bankName}</td>
          </tr>
          <tr>
            <td className="align-top py-[1px]">Bank Address</td>
            <td className="align-top py-[1px]">:</td>
            <td className="align-top py-[1px]">{bankAccount.branch || "-"}</td>
          </tr>
          <tr>
            <td className="align-top py-[1px]">Swift Code</td>
            <td className="align-top py-[1px]">:</td>
            <td className="align-top py-[1px]">{bankAccount.swiftCode || "-"}</td>
          </tr>
          <tr>
            <td className="align-top py-[1px]">{accCurrency} Account #</td>
            <td className="align-top py-[1px]">:</td>
            <td className="align-top py-[1px] font-semibold">{bankAccount.accountNumber}</td>
          </tr>
          <tr>
            <td className="align-top py-[1px]">Beneficiary</td>
            <td className="align-top py-[1px]">:</td>
            <td className="align-top py-[1px]">{beneficiary || "-"}</td>
          </tr>
          {companyFullAddress && (
            <tr>
              <td className="align-top py-[1px]">Address</td>
              <td className="align-top py-[1px]">:</td>
              <td className="align-top py-[1px]">{companyFullAddress}</td>
            </tr>
          )}
        </tbody>
      </table>
    );
  }

  return (
    <table className="w-full text-[11px] leading-snug border-collapse">
      <tbody>
        <tr>
          <td className="w-[115px] font-bold align-top py-[1.5px]">Bank Detail</td>
          <td className="w-[12px] align-top py-[1.5px]">:</td>
          <td className="align-top py-[1.5px]">{bankAccount.bankName}</td>
        </tr>
        <tr>
          <td className="font-bold align-top py-[1.5px]">Bank Address</td>
          <td className="align-top py-[1.5px]">:</td>
          <td className="align-top py-[1.5px]">{bankAccount.branch || "-"}</td>
        </tr>
        <tr>
          <td className="font-bold align-top py-[1.5px]">SWIFT Code</td>
          <td className="align-top py-[1.5px]">:</td>
          <td className="align-top py-[1.5px]">{bankAccount.swiftCode || ""}</td>
        </tr>
        <tr>
          <td className="font-bold align-top py-[1.5px]">Beneficiary</td>
          <td className="align-top py-[1.5px]">:</td>
          <td className="align-top py-[1.5px]">{beneficiary || "-"}</td>
        </tr>
        {companyFullAddress && (
          <tr>
            <td className="font-bold align-top py-[1.5px]">Address</td>
            <td className="align-top py-[1.5px]">:</td>
            <td className="align-top py-[1.5px]">{companyFullAddress}</td>
          </tr>
        )}
        <tr>
          <td className="font-bold align-top py-[1.5px]">{accCurrency} Account #</td>
          <td className="align-top py-[1.5px]">:</td>
          <td className="align-top py-[1.5px] font-semibold">{bankAccount.accountNumber}</td>
        </tr>
      </tbody>
    </table>
  );
}
