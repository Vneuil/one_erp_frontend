"use client";

import * as React from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import type { RoleItem } from "@/lib/api/rbac";

export interface MultiRoleSelectProps {
  roles: RoleItem[];
  value: string[];
  onChange: (nextIds: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  isOptionDisabled?: (role: RoleItem) => boolean;
  disabledLabel?: string;
  className?: string;
  compact?: boolean;
}

export function MultiRoleSelect({
  roles,
  value,
  onChange,
  placeholder = "Pilih role...",
  disabled = false,
  isOptionDisabled,
  disabledLabel = "Terbatas",
  className = "",
  compact = false,
}: MultiRoleSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const selectedSet = React.useMemo(() => new Set(value), [value]);
  const selectedRoles = React.useMemo(
    () => value.map((id) => roles.find((r) => r.id === id)).filter((r): r is RoleItem => Boolean(r)),
    [roles, value]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) => r.name.toLowerCase().includes(q) || (r.description || "").toLowerCase().includes(q)
    );
  }, [roles, search]);

  const toggle = (role: RoleItem) => {
    if (disabled) return;
    if (isOptionDisabled?.(role)) return;
    const next = selectedSet.has(role.id)
      ? value.filter((id) => id !== role.id)
      : [...value, role.id];
    onChange(next);
  };

  const clearAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    onChange([]);
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-1.5 rounded-md border border-input bg-white px-2 text-left text-xs transition-colors hover:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-brand-primary disabled:opacity-50 ${
          compact ? "min-h-7 py-0.5" : "min-h-9 py-1.5"
        }`}
      >
        <div className="flex flex-wrap items-center gap-1 flex-1 min-w-0">
          {selectedRoles.length === 0 ? (
            <span className="text-muted-foreground text-[11px] truncate">{placeholder}</span>
          ) : (
            selectedRoles.map((r) => (
              <span
                key={r.id}
                className="inline-flex items-center gap-0.5 rounded bg-brand-tint/80 text-brand-primary border border-brand-primary/20 px-1.5 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap"
              >
                {r.name}
              </span>
            ))
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {selectedRoles.length > 0 && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              title="Kosongkan role"
              onClick={clearAll}
              className="rounded p-0.5 text-muted-foreground hover:bg-slate-200 hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </span>
          )}
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 min-w-[240px] rounded-md border border-border bg-white shadow-lg">
          {roles.length > 5 && (
            <div className="relative border-b border-border p-1.5">
              <Search className="absolute left-3.5 top-3 h-3 w-3 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari role..."
                className="w-full rounded border border-input bg-slate-50 py-1 pl-7 pr-2 text-[11px] focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-primary"
              />
            </div>
          )}
          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <p className="px-2 py-2 text-center text-[11px] text-muted-foreground">Role tidak ditemukan.</p>
            ) : (
              filtered.map((role) => {
                const checked = selectedSet.has(role.id);
                const optDisabled = Boolean(isOptionDisabled?.(role));
                return (
                  <button
                    key={role.id}
                    type="button"
                    disabled={optDisabled}
                    onClick={() => toggle(role)}
                    className={`flex w-full items-start gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors ${
                      optDisabled
                        ? "cursor-not-allowed opacity-50"
                        : checked
                        ? "bg-brand-tint/50 text-foreground"
                        : "hover:bg-slate-100 text-foreground"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? "border-brand-primary bg-brand-primary text-white"
                          : "border-input bg-white"
                      }`}
                    >
                      {checked && <Check className="h-2.5 w-2.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-[11px] truncate">{role.name}</span>
                        {optDisabled && (
                          <span className="text-[9px] text-muted-foreground">({disabledLabel})</span>
                        )}
                      </div>
                      {role.description && (
                        <p className="text-[10px] text-muted-foreground line-clamp-1">{role.description}</p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
          {value.length > 0 && (
            <div className="flex items-center justify-between border-t border-border bg-slate-50 px-2 py-1.5 text-[10px]">
              <span className="text-muted-foreground">{value.length} role dipilih</span>
              <button
                type="button"
                onClick={clearAll}
                className="font-semibold text-rose-600 hover:underline"
              >
                Kosongkan
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
