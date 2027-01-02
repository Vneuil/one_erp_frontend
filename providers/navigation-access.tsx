"use client";

import * as React from "react";
import { navigationConfig, type NavGroup } from "@/config/navigation";
import { apiClient } from "@/lib/api/client";
import { rbacApi, type MenuAccessUser, type PermissionItem } from "@/lib/api/rbac";
import { useAppStore, type UserInfo, type CompanyInfo } from "@/stores/app-store";
import { useTranslation } from "@/lib/i18n/translations";
import {
  filterNavigation,
  canViewRoute,
  canViewModule,
  canCreateModule,
  canEditModule,
  canDeleteModule,
  canSubmitModule,
  canApproveModule,
  canViewPricesModule,
  canEditPricesModule,
  buildMenuPicsIndex,
  isAdminOrOwnerRole,
  type AccessAccount,
  type MenuPicItem,
} from "@/lib/navigation-access";

interface AccessContextType {
  navigation: NavGroup[];
  isAdminOrOwner: boolean;
  canView: (href: string) => boolean;
  canViewModule: (module: string) => boolean;
  canCreate: (module: string) => boolean;
  canEdit: (module: string) => boolean;
  canDelete: (module: string) => boolean;
  canSubmit: (module: string) => boolean;
  canApprove: (module: string) => boolean;
  canViewPrices: (module: string) => boolean;
  canEditPrices: (module: string) => boolean;
  getRoutePics: (href: string) => MenuPicItem[];
  getMenuItemPics: (title: string, href?: string) => MenuPicItem[];
  menuPicsLoaded: boolean;
  refreshMenuAccess: () => void;
  roleName: string | null;
  roleNames: string[];
  roleIds: string[];
}

const AccessContext = React.createContext<AccessContextType>({
  navigation: [],
  isAdminOrOwner: false,
  canView: () => false,
  canViewModule: () => false,
  canCreate: () => false,
  canEdit: () => false,
  canDelete: () => false,
  canSubmit: () => false,
  canApprove: () => false,
  canViewPrices: () => false,
  canEditPrices: () => false,
  getRoutePics: () => [],
  getMenuItemPics: () => [],
  menuPicsLoaded: false,
  refreshMenuAccess: () => {},
  roleName: null,
  roleNames: [],
  roleIds: [],
});
export const useNavigationAccess = () => React.useContext(AccessContext);

export function NavigationAccessProvider({ children }: { children: React.ReactNode }) {
  const { token, setUser, setCompany } = useAppStore();
  const { isIndonesian } = useTranslation();
  const [permissions, setPermissions] = React.useState<PermissionItem[] | null>([]);
  const [account, setAccount] = React.useState<AccessAccount>({ role: "" });
  const [roleNames, setRoleNames] = React.useState<string[]>([]);
  const [roleIds, setRoleIds] = React.useState<string[]>([]);
  const [ready, setReady] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);
  const [menuAccessUsers, setMenuAccessUsers] = React.useState<MenuAccessUser[]>([]);
  const [menuPicsLoaded, setMenuPicsLoaded] = React.useState(false);
  const [menuAccessVersion, setMenuAccessVersion] = React.useState(0);

  const refreshMenuAccess = React.useCallback(() => {
    setMenuAccessVersion((v) => v + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    setReady(false);
    setFailed(false);
    (async () => {
      const result = await apiClient<{ user: UserInfo; company?: CompanyInfo }>("/auth/me");
      if (!result.success || !result.data?.user) throw new Error("Unable to load account");
      const { user, company } = result.data;

      let granted: PermissionItem[] | null = null;
      let resolvedRoleNames: string[] = user.roleNames ?? [];
      let resolvedRoleIds: string[] = user.roleIds ?? (user.roleId ? [user.roleId] : []);

      try {
        const myPerms = await rbacApi.getMyPermissions();
        if (myPerms.success && myPerms.data) {
          resolvedRoleIds = myPerms.data.roleIds ?? [];
          resolvedRoleNames = myPerms.data.roleNames ?? [];
          if (myPerms.data.isFullAccess || user.role.toLowerCase() === "admin") {
            granted = null;
          } else {
            granted = myPerms.data.permissions ?? [];
          }
        } else if (user.role.toLowerCase() !== "admin") {
          throw new Error(myPerms.message || "Failed to load permissions");
        }
      } catch (err) {
        if (user.role.toLowerCase() !== "admin") {
          throw err;
        }
      }

      if (cancelled) return;
      setUser({
        ...user,
        roleIds: resolvedRoleIds,
        roleNames: resolvedRoleNames,
        roleId: resolvedRoleIds[0] ?? user.roleId ?? null,
      });
      if (company) setCompany(company);
      setPermissions(granted);
      setAccount({
        role: user.role,
        roleId: resolvedRoleIds[0] ?? user.roleId ?? null,
        roleIds: resolvedRoleIds,
      });
      setRoleNames(resolvedRoleNames);
      setRoleIds(resolvedRoleIds);
      setReady(true);
    })().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [token, attempt, setUser, setCompany]);

  React.useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    rbacApi
      .getMenuAccess()
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data?.users) {
          setMenuAccessUsers(res.data.users);
          setMenuPicsLoaded(true);
        }
      })
      .catch(() => {
        // Non-blocking: sidebar keeps working even if PIC metadata fails to load.
      });
    return () => {
      cancelled = true;
    };
  }, [ready, token, menuAccessVersion]);

  const picsIndex = React.useMemo(
    () => buildMenuPicsIndex(navigationConfig, menuAccessUsers),
    [menuAccessUsers]
  );

  const value = React.useMemo<AccessContextType>(
    () => ({
      navigation: filterNavigation(navigationConfig, permissions, account, roleNames),
      isAdminOrOwner: isAdminOrOwnerRole(account.role, roleNames),
      canView: (href: string) => canViewRoute(href, permissions, account, roleNames),
      canViewModule: (module: string) => canViewModule(module, account, permissions),
      canCreate: (module: string) => canCreateModule(module, account, permissions),
      canEdit: (module: string) => canEditModule(module, account, permissions),
      canDelete: (module: string) => canDeleteModule(module, account, permissions),
      canSubmit: (module: string) => canSubmitModule(module, account, permissions),
      canApprove: (module: string) => canApproveModule(module, account, permissions),
      canViewPrices: (module: string) => canViewPricesModule(module, account, permissions),
      canEditPrices: (module: string) => canEditPricesModule(module, account, permissions),
      getRoutePics: (href: string) => picsIndex.byHref[href] ?? picsIndex.byHref[href.split("?")[0]] ?? [],
      getMenuItemPics: (title: string, href?: string) =>
        picsIndex.byItemTitle[title] ??
        (href ? (picsIndex.byHref[href] ?? picsIndex.byHref[href.split("?")[0]] ?? []) : []),
      menuPicsLoaded,
      refreshMenuAccess,
      roleName: roleNames[0] ?? null,
      roleNames,
      roleIds,
    }),
    [permissions, account, roleNames, roleIds, picsIndex, menuPicsLoaded, refreshMenuAccess]
  );

  if (failed)
    return (
      <div role="alert" className="p-6 space-y-3">
        <p>{isIndonesian ? "Gagal memuat akun dan izin akses." : "Unable to load your account and permissions."}</p>
        <button className="underline" onClick={() => setAttempt((n) => n + 1)}>
          {isIndonesian ? "Coba lagi" : "Retry"}
        </button>
        <a className="block underline" href="/login">
          {isIndonesian ? "Masuk kembali" : "Sign in again"}
        </a>
      </div>
    );
  if (!ready) return <p role="status" className="p-6">{isIndonesian ? "Memuat akun…" : "Loading account…"}</p>;
  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}
