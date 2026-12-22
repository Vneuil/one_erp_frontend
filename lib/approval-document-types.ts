import type { ApprovalRequest, DocumentTypeDescriptor } from "@/lib/api/approval";

const BADGE_TONE_CLASSES: Record<string, string> = {
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  purple: "bg-purple-50 text-purple-700 border-purple-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  teal: "bg-teal-50 text-teal-700 border-teal-200",
  indigo: "bg-indigo-50 text-indigo-700 border-indigo-200",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  slate: "bg-slate-100 text-slate-700 border-slate-300",
};

export interface ApprovalModuleTab {
  key: string;
  label: string;
  count: number;
}

export const APPROVAL_MODULE_ORDER = [
  "sales",
  "pr",
  "po",
  "atk",
  "procurement",
  "qc",
  "qa",
  "inventory",
  "manufacturing",
  "finance",
  "assets",
  "hrm",
  "payroll",
] as const;

const MODULE_LABELS: Record<string, { id: string; en: string }> = {
  sales: { id: "Penjualan", en: "Sales" },
  pr: { id: "PR", en: "PR" },
  po: { id: "PO", en: "PO" },
  atk: { id: "ATK", en: "Office Supplies" },
  procurement: { id: "Pembelian Lain", en: "Other Procurement" },
  qc: { id: "Quality Control (QC)", en: "Quality Control (QC)" },
  qa: { id: "Quality Assurance (QA)", en: "Quality Assurance (QA)" },
  inventory: { id: "Persediaan", en: "Inventory" },
  manufacturing: { id: "Produksi", en: "Production" },
  finance: { id: "Keuangan", en: "Finance" },
  assets: { id: "Aktiva", en: "Fixed Assets" },
  hrm: { id: "SDM & HR", en: "HR & People" },
  payroll: { id: "Payroll", en: "Payroll" },
  other: { id: "Lainnya", en: "Others" },
};

export function getApprovalModuleLabel(moduleKey: string, isIndonesian = true): string {
  const key = moduleKey.trim().toLowerCase();
  const known = MODULE_LABELS[key];
  if (known) return isIndonesian ? known.id : known.en;
  return key
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function resolveApprovalModule(
  documentType: string,
  docTypeMap: Record<string, DocumentTypeDescriptor>
): string {
  const registered = docTypeMap[documentType]?.module?.trim().toLowerCase();
  if (registered) return registered;

  const dt = (documentType || "").trim().toLowerCase();
  if (dt.startsWith("sales_") || dt === "customer_po") return "sales";
  if (dt.startsWith("purchase_")) return "procurement";
  if (dt.startsWith("asset_")) return "assets";
  if (dt.startsWith("qc_") || dt.startsWith("magnet_trap_")) return "qc";
  if (dt.startsWith("finance_") || dt.startsWith("journal_") || dt.startsWith("cash_")) return "finance";
  if (dt.startsWith("hrm_") || dt.startsWith("leave_")) return "hrm";
  if (dt.startsWith("payroll_")) return "payroll";
  return "other";
}

const PURCHASE_GROUPS: Record<string, string> = { purchase_request: "pr", purchase_order: "po" };

/** Kelompok tab Pusat Persetujuan: pembelian dipecah PR / PO / ATK, sisanya per modul. */
export function resolveApprovalGroup(
  request: { documentType: string; category?: string },
  docTypeMap: Record<string, DocumentTypeDescriptor>
): string {
  const group = PURCHASE_GROUPS[request.documentType];
  if (group) return request.category === "ATK" ? "atk" : group;
  return resolveApprovalModule(request.documentType, docTypeMap);
}

export function buildApprovalModuleTabs(
  requests: ApprovalRequest[],
  docTypes: DocumentTypeDescriptor[],
  isIndonesian = true
): ApprovalModuleTab[] {
  const docTypeMap: Record<string, DocumentTypeDescriptor> = {};
  const counts = new Map<string, number>();

  for (const dt of docTypes) {
    docTypeMap[dt.code] = dt;
    const mod = PURCHASE_GROUPS[dt.code] ?? dt.module?.trim().toLowerCase();
    if (PURCHASE_GROUPS[dt.code] && !counts.has("atk")) counts.set("atk", 0);
    if (mod && !counts.has(mod)) {
      counts.set(mod, 0);
    }
  }

  for (const req of requests) {
    const mod = resolveApprovalGroup(req, docTypeMap);
    counts.set(mod, (counts.get(mod) ?? 0) + 1);
  }

  const orderIndex = (key: string): number => {
    if (key === "other") return APPROVAL_MODULE_ORDER.length + 2;
    const idx = APPROVAL_MODULE_ORDER.indexOf(key as (typeof APPROVAL_MODULE_ORDER)[number]);
    return idx >= 0 ? idx : APPROVAL_MODULE_ORDER.length + 1;
  };

  const sortedKeys = Array.from(counts.keys()).sort((a, b) => {
    const ia = orderIndex(a);
    const ib = orderIndex(b);
    if (ia !== ib) return ia - ib;
    return a.localeCompare(b);
  });

  return [
    {
      key: "all",
      label: isIndonesian ? "Semua" : "All",
      count: requests.length,
    },
    ...sortedKeys.map((key) => ({
      key,
      label: getApprovalModuleLabel(key, isIndonesian),
      count: counts.get(key) ?? 0,
    })),
  ];
}

export function getDocumentTypeBadgeClass(badgeTone?: string): string {
  if (!badgeTone) return BADGE_TONE_CLASSES.slate;
  return BADGE_TONE_CLASSES[badgeTone.toLowerCase()] || BADGE_TONE_CLASSES.slate;
}

export function resolveDocumentDetailHref(
  desc: DocumentTypeDescriptor | undefined,
  documentId: string
): string {
  if (!desc?.detailRoute) return "";
  return desc.detailRoute.replace("{id}", encodeURIComponent(documentId));
}
