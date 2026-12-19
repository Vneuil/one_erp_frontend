import type { NavGroup } from "@/config/navigation";
import type { PermissionItem } from "@/lib/api/rbac";

// API path segments mirror the backend RBAC middleware, including legacy exemptions.
const routeModules: Record<string, string[]> = {
  "/crm/whatsapp": ["omnichannel"], "/pos/loyalty": ["loyalty"],
  "/manufacturing/bom": ["bom"],
  "/master-data/products": ["products"], "/master-data/categories-units": ["product-categories", "units-of-measure"],
  "/master-data/certifications": ["products"], "/master-data/currencies": ["finance"],
  "/master-data/pricing-terms": ["payment-terms", "customer-types", "tax-rates"],
  "/master-data/customers": ["customers"], "/master-data/suppliers": ["suppliers"], "/master-data/supplier-certificates": ["suppliers"],
  "/master-data/salesmen": ["salesmen"], "/master-data/warehouses": ["warehouses"],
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

function findPermission(permissions: PermissionItem[] | null | undefined, module: string): PermissionItem | undefined {
  if (!permissions) return undefined;
  const direct = permissions.find((p) => p.module === module);
  if (direct) return direct;
  const parent = moduleParentFallback[module];
  return parent ? permissions.find((p) => p.module === parent) : undefined;
}

const exempt = ["/dashboard", "/profile", "/approvals", "/billing/subscription", "/settings/tenants", "/settings/company", "/ai/assistant", "/settings/ai", "/hr-self/profile", "/hr-self/trainings", "/hrm/my-payslips"];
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

// Mirrors the backend ApprovalGate (rbac.mayApprove) so the UI only offers
// approval actions the server would accept. The server stays authoritative.
export function canApproveModule(
  module: string,
  account: { role: string; roleId?: string | null },
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin") return true;
  if (account.roleId) return Boolean(findPermission(permissions, module)?.canApprove);
  return role === "manager";
}

export function canCreateModule(
  module: string,
  account: { role: string; roleId?: string | null },
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin") return true;
  if (account.roleId && permissions) {
    const perm = findPermission(permissions, module);
    return perm ? Boolean(perm.canCreate || perm.canManage) : false;
  }
  return true;
}

export function canEditModule(
  module: string,
  account: { role: string; roleId?: string | null },
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin") return true;
  if (account.roleId && permissions) {
    const perm = findPermission(permissions, module);
    return perm ? Boolean(perm.canEdit || perm.canManage) : false;
  }
  return true;
}

export function canDeleteModule(
  module: string,
  account: { role: string; roleId?: string | null },
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin") return true;
  if (account.roleId && permissions) {
    const perm = findPermission(permissions, module);
    return perm ? Boolean(perm.canDelete) : false;
  }
  return role === "manager";
}

export function canSubmitModule(
  module: string,
  account: { role: string; roleId?: string | null },
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin") return true;
  if (account.roleId && permissions) {
    const perm = findPermission(permissions, module);
    return perm ? Boolean(perm.canSubmit || perm.canCreate || perm.canManage) : false;
  }
  return true;
}

// Confidential Pricing check: hides pricing/cost fields from staff/operators
export function canViewPricesModule(
  module: string,
  account: { role: string; roleId?: string | null },
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin" || role === "owner" || role === "superadmin" || role === "finance") return true;
  if (account.roleId && permissions) {
    const perm = findPermission(permissions, module);
    if (perm && perm.canViewPrices !== undefined) {
      return perm.canViewPrices;
    }
  }
  return role === "manager";
}

export function canEditPricesModule(
  module: string,
  account: { role: string; roleId?: string | null },
  permissions: PermissionItem[] | null,
): boolean {
  const role = account.role.toLowerCase();
  if (role === "admin" || role === "owner" || role === "superadmin") return true;
  if (account.roleId && permissions) {
    const perm = findPermission(permissions, module);
    if (perm && perm.canEditPrices !== undefined) {
      return perm.canEditPrices;
    }
  }
  return role === "manager" || role === "finance";
}
