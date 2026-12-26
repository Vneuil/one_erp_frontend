"use client";

import { create } from "zustand";
import type { UserThemePreferences } from "@/lib/theme/theme-presets";

export interface CompanyInfo {
  id: string;
  code: string;
  name: string;
  currency: string;
}

export interface RoleJobDescription {
  roleId: string;
  roleName: string;
  jobDescription: string;
}

export interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: string;
  roleId?: string | null;
  roleIds?: string[];
  roleNames?: string[];
  companyId?: string;
  hasLoggedIn?: boolean;
  signatureKey?: string;
  backgroundKey?: string;
  themePreferences?: Partial<UserThemePreferences>;
}

interface AppState {
  currentCompany: CompanyInfo;
  currentUser: UserInfo;
  token: string | null;
  isAuthenticated: boolean;
  commandMenuOpen: boolean;
  pendingJobDescription: RoleJobDescription | null;
  setCompany: (company: CompanyInfo) => void;
  setUser: (user: UserInfo) => void;
  login: (token: string, user: UserInfo, company?: CompanyInfo) => void;
  setToken: (token: string) => void;
  logout: () => void;
  setCommandMenuOpen: (open: boolean) => void;
  toggleCommandMenu: () => void;
  setPendingJobDescription: (jd: RoleJobDescription | null) => void;
  clearPendingJobDescription: () => void;
  hydrateFromStorage: () => void;
}

const DEFAULT_COMPANY: CompanyInfo = {
  id: "c19387c1-7b16-4bf4-b377-590c35d2ae9d",
  code: "ONE-ID",
  name: "PT Sentosa Mandiri Solusindo",
  currency: "IDR",
};

const DEFAULT_USER: UserInfo = {
  id: "5cbe6e5d-a11f-41a2-a9b6-97f61f49b453",
  name: "Administrator",
  email: "admin@one-erp.com",
  role: "admin",
};

// Token, current company and current user are persisted to localStorage so
// a full page reload (used after switching companies, so every page
// refetches under the new tenant) doesn't fall back to the hardcoded demo
// defaults. The store's initial state always uses the hardcoded defaults
// (matching what the server renders) and is rehydrated from localStorage
// client-side after mount via hydrateFromStorage() - reading localStorage
// directly in create() would make the client's first render diverge from
// the server-rendered HTML and trigger a React hydration error.
function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const PENDING_JOB_DESC_KEY = "one_erp_pending_job_desc";

function readSessionJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const useAppStore = create<AppState>((set) => ({
  currentCompany: DEFAULT_COMPANY,
  currentUser: DEFAULT_USER,
  token: null,
  isAuthenticated: false,
  commandMenuOpen: false,
  pendingJobDescription: null,

  hydrateFromStorage: () => {
    if (typeof window === "undefined") return;
    const token = localStorage.getItem("one_erp_token");
    set({
      token,
      isAuthenticated: !!token,
      currentCompany: readJSON("one_erp_company", DEFAULT_COMPANY),
      currentUser: readJSON("one_erp_user", DEFAULT_USER),
      pendingJobDescription: readSessionJSON<RoleJobDescription | null>(PENDING_JOB_DESC_KEY, null),
    });
  },

  setCompany: (company) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("one_erp_company", JSON.stringify(company));
    }
    set({ currentCompany: company });
  },
  setUser: (user) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("one_erp_user", JSON.stringify(user));
    }
    set({ currentUser: user });
  },

  login: (token, user, company) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("one_erp_token", token);
      localStorage.setItem("one_erp_user", JSON.stringify(user));
      if (company) {
        localStorage.setItem("one_erp_company", JSON.stringify(company));
      }
    }
    set({
      token,
      currentUser: user,
      isAuthenticated: true,
      ...(company ? { currentCompany: company } : {}),
    });
  },

  setToken: (token) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("one_erp_token", token);
    }
    set({ token });
  },

  logout: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("one_erp_token");
      localStorage.removeItem("one_erp_user");
      localStorage.removeItem("one_erp_company");
      sessionStorage.removeItem(PENDING_JOB_DESC_KEY);
    }
    set({
      token: null,
      isAuthenticated: false,
      pendingJobDescription: null,
    });
  },

  setCommandMenuOpen: (open) => set({ commandMenuOpen: open }),
  toggleCommandMenu: () => set((state) => ({ commandMenuOpen: !state.commandMenuOpen })),

  setPendingJobDescription: (jd) => {
    if (typeof window !== "undefined") {
      if (jd) {
        sessionStorage.setItem(PENDING_JOB_DESC_KEY, JSON.stringify(jd));
      } else {
        sessionStorage.removeItem(PENDING_JOB_DESC_KEY);
      }
    }
    set({ pendingJobDescription: jd });
  },

  clearPendingJobDescription: () => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem(PENDING_JOB_DESC_KEY);
    }
    set({ pendingJobDescription: null });
  },
}));
