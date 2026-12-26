"use client";

import * as React from "react";
import { companiesApi, CompanyProfile } from "@/lib/api/companies";
import { bankingApi, BankAccountItem, BankItem } from "@/lib/api/banking";

export interface ResolvedBankAccount extends BankAccountItem {
  swiftCode?: string;
}

export function useCompanyPrintAssets() {
  const [company, setCompany] = React.useState<CompanyProfile | null>(null);
  const [logoUrl, setLogoUrl] = React.useState<string | null>(null);
  const [companySignatureUrl, setCompanySignatureUrl] = React.useState<string | null>("/signature-steven.png");
  const [bankAccounts, setBankAccounts] = React.useState<ResolvedBankAccount[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let mounted = true;
    const createdUrls: string[] = [];

    async function loadAll() {
      setLoading(true);
      try {
        const [compRes, accRes, banksRes] = await Promise.allSettled([
          companiesApi.getCurrent(),
          bankingApi.listBankAccounts({ perPage: 100 }),
          bankingApi.listBanks(),
        ]);

        if (!mounted) return;

        const comp = compRes.status === "fulfilled" ? compRes.value.data : null;
        setCompany(comp);

        const banks: BankItem[] =
          banksRes.status === "fulfilled" ? banksRes.value.data || [] : [];
        const swiftByBankId = new Map(
          banks.filter((b) => b.swiftCode).map((b) => [b.id, b.swiftCode as string])
        );

        const accounts: BankAccountItem[] =
          accRes.status === "fulfilled" ? accRes.value.data || [] : [];
        const merged = accounts.map((a) => ({
          ...a,
          swiftCode: a.swiftCode || (a.bankId ? swiftByBankId.get(a.bankId) : undefined),
        }));
        setBankAccounts(merged);

        const [lUrl, sUrl] = await Promise.all([
          comp?.logoKey ? companiesApi.fetchLogoBlobUrl().catch(() => null) : Promise.resolve(null),
          comp?.signatureKey ? companiesApi.fetchSignatureBlobUrl().catch(() => null) : Promise.resolve(null),
        ]);

        if (!mounted) {
          if (lUrl) URL.revokeObjectURL(lUrl);
          if (sUrl) URL.revokeObjectURL(sUrl);
          return;
        }
        if (lUrl) {
          createdUrls.push(lUrl);
          setLogoUrl(lUrl);
        } else {
          setLogoUrl(null);
        }
        if (sUrl) {
          createdUrls.push(sUrl);
          setCompanySignatureUrl(sUrl);
        } else {
          // Default official signature asset for Ko Steven (S3-16)
          setCompanySignatureUrl("/signature-steven.png");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadAll();
    return () => {
      mounted = false;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const resolveBankAccount = React.useCallback(
    (preferredId?: string | null, currency?: string): ResolvedBankAccount | null => {
      const bankOnly = bankAccounts.filter((a) => a.type === "bank" && a.isActive !== false);
      const pool = bankOnly.length > 0 ? bankOnly : bankAccounts;
      if (pool.length === 0) return null;

      if (preferredId) {
        const byPref = pool.find((a) => a.id === preferredId);
        if (byPref) return byPref;
      }
      if (company?.defaultBankAccountId) {
        const byDefault = pool.find((a) => a.id === company.defaultBankAccountId);
        if (byDefault && (!currency || byDefault.currency === currency)) {
          return byDefault;
        }
      }
      if (currency) {
        const byCurr = pool.find(
          (a) => (a.currency || "IDR").toUpperCase() === currency.toUpperCase()
        );
        if (byCurr) return byCurr;
      }
      if (company?.defaultBankAccountId) {
        const byDefaultAny = pool.find((a) => a.id === company.defaultBankAccountId);
        if (byDefaultAny) return byDefaultAny;
      }
      return pool[0] || null;
    },
    [bankAccounts, company?.defaultBankAccountId]
  );

  const companySigner = React.useMemo(
    () => ({
      name: company?.signerName?.trim() || "Steven Santoso",
      title: company?.signerTitle?.trim() || "Director",
      signatureUrl: companySignatureUrl,
    }),
    [company?.signerName, company?.signerTitle, companySignatureUrl]
  );

  return {
    company,
    logoUrl,
    companySignatureUrl,
    companySigner,
    bankAccounts,
    resolveBankAccount,
    loading,
  };
}
