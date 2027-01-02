import type { NavGroup } from "@/config/navigation";
import type { MenuAccessUser, PermissionItem } from "@/lib/api/rbac";
import { PRICE_MODULES } from "@/lib/price-modules";

// API path segments mirror the backend RBAC middleware, including legacy exemptions.
const routeModules: Record<string, string[]> = {
  "/sales/trade-invoices": ["trade-invoices"],
  "/sales/packing-lists": ["packing-lists"],
  "/crm/whatsapp": ["omnichannel"], "/pos/loyalty": ["loyalty"],
  "/manufacturing/bom": ["bom"],
  "/master-data/products": ["product"], "/master-data/categories-units": ["product-categories", "units-of-measure"],
  "/master-data/certifications": ["product"], "/master-data/currencies": ["finance"],
  "/master-data/customers": ["customers"], "/master-data/suppliers": ["suppliers"], "/master-data/supplier-codes": ["suppliers"], "/master-data/supplier-certificates": ["suppliers"], "/master-data/certification-bodies": ["suppliers"],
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
  "/qc/parameters": ["qa"], "/qc/coa": ["qa"], "/qc/lot-trace": ["qa"], "/qc/reports": ["qa"],
};
const routeAnyModules: Record<string, string[]> = {
  "/master-data/pricing-terms": ["payment-terms", "delivery-terms", "tax-rates"],
};
const moduleParentFallback: Record<string, string> = {
  bom: "manufacturing",
  qa: "qc",
  maintenance: "manufacturing",
};

const moduleAliases: Record<string, string> = {
  products: "product",
  warehouses: "warehouse",
  reports: "report",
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
  "/todos",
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

export interface MenuPicItem {
  id: string;
  name: string;
}

/** The module whose "Harga" grant governs a page, if the page shows money. */
export function routePriceModule(pathname: string): string | null {
  // Own payslips are always visible; QC money is only on the brontol report.
  if (pathname.startsWith("/hr-self") || pathname === "/hrm/my-payslips") return null;
  if (pathname.startsWith("/qc") && pathname !== "/qc/brontol") return null;
  const first = pathname.split("/")[1];
  const module = routeModules[pathname]?.[0] ?? routeModules[`/${first}/${pathname.split("/")[2]}`]?.[0] ?? moduleAliases[first] ?? first;
  return PRICE_MODULES.has(module) ? module : null;
}

const ADMIN_OR_OWNER_ROLES = new Set(["admin", "owner", "superadmin", "super_admin"]);

export const ADMIN_OWNER_ONLY_ROUTES = new Set([
  "/settings/system-logs",
  "/settings/activity-log",
  "/reports/data-changes",
]);

export const ACCOUNT_MANAGEMENT_ROUTES = new Set([
  "/settings/users",
  "/settings/roles",
  "/settings/permissions",
]);

export function isAdminOrOwnerRole(role?: string | null, roleNames?: string[] | null): boolean {
  if (role && ADMIN_OR_OWNER_ROLES.has(role.trim().toLowerCase())) return true;
  if (Array.isArray(roleNames)) {
    return roleNames.some((r) => Boolean(r && ADMIN_OR_OWNER_ROLES.has(r.trim().toLowerCase())));
  }
  return false;
}

export function canViewRoute(
  href: string,
  permissions: PermissionItem[] | null,
  account?: AccessAccount,
  roleNames?: string[],
): boolean {
  const cleanHref = href.split("?")[0];
  if (ADMIN_OWNER_ONLY_ROUTES.has(cleanHref)) {
    return isAdminOrOwnerRole(account?.role, roleNames);
  }
  // A staff account with no custom role is opt-in elsewhere, but never manages accounts.
  if (ACCOUNT_MANAGEMENT_ROUTES.has(cleanHref) && account?.role.toLowerCase() === "staff" && !hasAssignedRoles(account)) {
    return false;
  }
  if (permissions === null || exempt.includes(cleanHref)) return true;
  const anyModules = routeAnyModules[cleanHref];
  if (anyModules) {
    return anyModules.some((module) => Boolean(findPermission(permissions, module)?.canView));
  }
  const modules = routeModules[cleanHref] ?? [cleanHref.split("/")[1]];
  return modules.every((module) => Boolean(findPermission(permissions, module)?.canView));
}

export function userCanViewRoute(href: string, user: MenuAccessUser): boolean {
  const cleanHref = href.split("?")[0];
  if (ADMIN_OWNER_ONLY_ROUTES.has(cleanHref)) {
    return Boolean(user.isFullAccess);
  }
  if (user.isFullAccess || exempt.includes(cleanHref)) return true;
  const viewable = new Set(user.viewableModules ?? []);
  const hasView = (mod: string) => {
    const canonical = moduleAliases[mod] ?? mod;
    if (viewable.has(canonical) || viewable.has(mod)) return true;
    const parent = moduleParentFallback[canonical];
    return Boolean(parent && viewable.has(parent));
  };
  const anyModules = routeAnyModules[cleanHref];
  if (anyModules) {
    return anyModules.some(hasView);
  }
  const modules = routeModules[cleanHref] ?? [cleanHref.split("/")[1]];
  return modules.every(hasView);
}

function sortPics(items: MenuPicItem[]): MenuPicItem[] {
  return [...items].sort((a, b) =>
    a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.name.localeCompare(b.name)
  );
}

export function buildMenuPicsIndex(
  navigation: NavGroup[],
  users: MenuAccessUser[],
): { byHref: Record<string, MenuPicItem[]>; byItemTitle: Record<string, MenuPicItem[]> } {
  const byHref: Record<string, MenuPicItem[]> = {};
  const byItemTitle: Record<string, MenuPicItem[]> = {};

  const resolveHref = (href: string): MenuPicItem[] => {
    const cleanHref = href.split("?")[0];
    if (byHref[href]) return byHref[href];
    if (byHref[cleanHref]) {
      byHref[href] = byHref[cleanHref];
      return byHref[cleanHref];
    }
    const matched = sortPics(
      users
        .filter((u) => userCanViewRoute(cleanHref, u))
        .map((u) => ({ id: u.id, name: u.name }))
    );
    byHref[cleanHref] = matched;
    byHref[href] = matched;
    return matched;
  };

  for (const group of navigation) {
    for (const item of group.items) {
      if (item.items && item.items.length > 0) {
        const union = new Map<string, MenuPicItem>();
        for (const sub of item.items) {
          for (const pic of resolveHref(sub.href)) {
            if (!union.has(pic.id)) union.set(pic.id, pic);
          }
        }
        byItemTitle[item.title] = sortPics(Array.from(union.values()));
      } else if (item.href) {
        byItemTitle[item.title] = resolveHref(item.href);
      }
    }
  }

  return { byHref, byItemTitle };
}

export function filterNavigation(
  navigation: NavGroup[],
  permissions: PermissionItem[] | null,
  account?: AccessAccount,
  roleNames?: string[],
): NavGroup[] {
  return navigation.map((group) => ({ ...group, items: group.items.flatMap((item) => {
    if (item.items) {
      const children = item.items.filter((sub) => canViewRoute(sub.href, permissions, account, roleNames));
      return children.length ? [{ ...item, items: children }] : [];
    }
    return item.href && canViewRoute(item.href, permissions, account, roleNames) ? [item] : [];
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
    return Boolean(perm && (perm.canViewPrices || perm.canEditPrices));
  }
  return role === "owner" || role === "superadmin" || role === "finance";
}
