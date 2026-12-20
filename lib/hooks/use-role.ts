"use client";

import { useAppStore } from "@/stores/app-store";
import { useNavigationAccess } from "@/providers/navigation-access";

/**
 * Dynamic RBAC-backed capability hook. Every boolean is derived from the
 * user's merged RBAC permissions (union across all assigned roles), never
 * from hardcoded role names.
 */
export function useRole() {
  const role = useAppStore((s) => s.currentUser.role);
  const {
    roleName,
    roleNames,
    roleIds,
    canViewModule,
    canEdit,
    canViewPrices,
    canEditPrices,
  } = useNavigationAccess();

  const canOverrideFinal = canEdit("final-doc-override");
  const canManageRBAC = canEdit("rbac");

  return {
    role,
    roleName,
    roleNames,
    roleIds,
    isOwner: canOverrideFinal,
    canOverrideFinal,
    isSuperAdmin: canManageRBAC,
    canManageMasterData: canEdit("customers") || canEdit("suppliers"),
    canEditPrices: canEditPrices("sales"),
    canUseTradeDocs: canViewModule("trade-invoices"),
    canSeePrices: canViewPrices("sales"),
  };
}
