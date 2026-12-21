import type { NavGroup } from "@/config/navigation";
import type { PermissionItem } from "@/lib/api/rbac";

// API path segments mirror the backend RBAC middleware, including legacy exemptions.
const routeModules: Record<string, string[]> = {
  "/sales/trade-invoices": ["trade-invoices"],
  "/crm/whatsapp": ["omnichannel"], "/pos/loyalty": ["loyalty"],
  "/manufacturing/bom": ["bom"],
  "/master-data/products": ["product"], "/master-data/categories-units": ["product-categories", "units-of-measure"],
  "/master-data/certifications": ["product"], "/master-data/currencies": ["finance"],
  "/master-data/pricing-terms": ["payment-terms", "customer-types", "tax-rates"],
  "/master-data/customers": ["customers"], "/master-data/suppliers": ["suppliers"], "/master-data/supplier-certificates": ["suppliers"], "/master-data/certification-bodies": ["suppliers"],
  "/master-data/salesmen": ["salesmen"], "/master-data/warehouses": ["warehouse"],
  "/master-data/shipping-methods": ["shipping-methods"],
  "/tools/chat": ["collaboration"], "/tools/drive": ["collaboration"],
  "/tools/meetings": ["docflow"], "/tools/forms": ["docflow"], "/tools/signatures": ["docflow"], "/tools/exports": ["collaboration"],
  "/hrm/payroll": ["payroll"],
  "/payroll/runs": ["payroll"],
  "/payroll/compensation": ["payroll"],
  "/payroll/shipment-bonuses": ["payroll"],
  "/payroll/teladan-rewards": ["payroll"],
  "/payroll/configs": ["payroll"],
  "/payroll/company-regulations": ["payroll"],
  "/settings/users": ["users"], "/settings/activity-log": ["activity-logs"],
  "/settings/system-logs": ["system-logs"],
  "/settings/backup": ["backup"],
  "/settings/ai": ["ai-assistant"],
  "/ai/assistant": ["ai-assistant"],
  "/reports/data-changes": ["report"],
  "/settings/approval-workflows": ["rbac"], "/settings/currencies": ["finance"],
  "/settings/integration": ["integration"],
  "/settings/roles": ["rbac"], "/settings/permissions": ["rbac"],
  "/qc/parameters": ["qa"], "/qc/lot-trace": ["qa"], "/qc/reports": ["qa"],
};
const moduleParentFallback: Record<string, string> = {
  bom: "manufacturing",
  qa: "qc",
};

const moduleAliases: Record<string, string> = {
  products: "product",
  warehouses: "warehouse",
};

function findPermission(permissions: PermissionItem[] | null | undefined, module: string): PermissionItem | undefined {
  if (!permissions) return undefined;
  const canonical = moduleAliases[module] ?? module;
  const direct = permissions.find((p) => p.module === canonical || p.module === module);
  if (direct) return direct;
  const parent = moduleParentFallback[canonical];
  return parent ? permissions.find((p) => p.module === parent) : undefined;
}

export interface AccessAccount {
  role: string;
  roleId?: string | null;
  roleIds?: string[];
}

function hasAssignedRoles(account: AccessAccount): boolean {
  return Boolean((account.roleIds && account.roleIds.length > 0) || account.roleId);
}

const exempt = [
  "/dashboard",
  "/profile",
  "/approvals",
  "/billing/subscription",
  "/settings/tenants",
  "/settings/company",
  "/hr-self/profile",
  "/hr-self/trainings",
  "/hrm/my-payslips",
  "/hrm/team-approvals",
];

export function canViewRoute(href: string, permissions: PermissionItem[] | null): boolean {
  if (permissions === null || exempt.includes(href)) return true;
  const modules = routeModules[href] ?? [href.split("/")[1]];
  return modules.every((module) => Boolean(findPermission(permissions, module)?.canView));
}

export function filterNavigation(navigation: NavGroup[], permissions: PermissionItem[] | null): NavGroup[] {
  return navigation.map((group) => ({ ...group, items: group.items.flatMap((item) => {
    if (item.items) {
      const children = item.items.filter((sub) => canViewRoute(sub.href, permissions));
      return children.length ? [{ ...item, items: children }] : [];
    }
    return item.href && canViewRoute(item.href, permissions) ? [item] : [];
  }) })).filter((group) => group.items.length > 0);
}

export function canViewModule(
  module: string,
  account: AccessAccount,
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin" || permissions === null) return true;
  if (hasAssignedRoles(account) && permissions) {
    return Boolean(findPermission(permissions, module)?.canView);
  }
  return true;
}

// Mirrors the backend ApprovalGate so the UI only offers approval actions the
// server would accept. The server stays authoritative.
export function canApproveModule(
  module: string,
  account: AccessAccount,
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin") return true;
  if (hasAssignedRoles(account) && permissions) {
    return Boolean(findPermission(permissions, module)?.canApprove);
  }
  return role === "manager";
}

export function canCreateModule(
  module: string,
  account: AccessAccount,
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin") return true;
  if (hasAssignedRoles(account) && permissions) {
    const perm = findPermission(permissions, module);
    return perm ? Boolean(perm.canCreate || perm.canManage) : false;
  }
  return true;
}

export function canEditModule(
  module: string,
  account: AccessAccount,
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin") return true;
  if (hasAssignedRoles(account) && permissions) {
    const perm = findPermission(permissions, module);
    return perm ? Boolean(perm.canEdit || perm.canManage) : false;
  }
  return true;
}

export function canDeleteModule(
  module: string,
  account: AccessAccount,
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin") return true;
  if (hasAssignedRoles(account) && permissions) {
    const perm = findPermission(permissions, module);
    return perm ? Boolean(perm.canDelete || perm.canManage) : false;
  }
  return role === "manager";
}

export function canSubmitModule(
  module: string,
  account: AccessAccount,
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin") return true;
  if (hasAssignedRoles(account) && permissions) {
    const perm = findPermission(permissions, module);
    return perm ? Boolean(perm.canSubmit || perm.canCreate || perm.canManage) : false;
  }
  return true;
}

// Confidential Pricing check: driven strictly by merged RBAC permissions when
// custom roles are assigned (no hardcoded finance/owner/superadmin shortcut).
export function canViewPricesModule(
  module: string,
  account: AccessAccount,
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin") return true;
  if (hasAssignedRoles(account) && permissions) {
    const perm = findPermission(permissions, module);
    return Boolean(perm && (perm.canViewPrices || perm.canEditPrices));
  }
  return role === "owner" || role === "superadmin" || role === "manager" || role === "finance";
}

export function canEditPricesModule(
  module: string,
  account: AccessAccount,
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin") return true;
  if (hasAssignedRoles(account) && permissions) {
    const perm = findPermission(permissions, module);
    return Boolean(perm && perm.canEditPrices);
  }
  return role === "owner" || role === "superadmin" || role === "finance";
}
