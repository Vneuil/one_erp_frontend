"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string; disabled?: boolean };

function textOf(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children);
  return String(node);
}

function collect(children: React.ReactNode, out: Option[] = []): Option[] {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement<React.OptionHTMLAttributes<HTMLOptionElement>>(child)) return;
    if (child.type === "option") {
      const label = textOf(child.props.children);
      out.push({ value: String(child.props.value ?? label), label, disabled: child.props.disabled });
    } else {
      collect(child.props.children, out);
    }
  });
  return out;
}

/**
 * Pengganti `<select>` untuk daftar panjang: bisa dicari dengan mengetik. Menerima `<option>` yang
 * sama, dan `onChange` tetap memberi `e.target.value`.
 */
export function SearchSelect({ children, value, onChange, className, disabled, required, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const options = collect(children);
  const current = String(value ?? "");
  // Sama seperti <select> bawaan: nilai yang tidak ada di daftar menampilkan pilihan pertama.
  const selected = options.find((o) => o.value === current) ?? options.find((o) => !o.disabled);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const [pos, setPos] = React.useState<{ left: number; top?: number; bottom?: number; width: number; listHeight: number; host: HTMLElement } | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  // Saat mencari, pilihan kosong ("— Pilih —") tidak ikut supaya Enter mengambil hasil pertama.
  const filtered = words.length ? options.filter((o) => o.value !== "" && words.every((w) => o.label.toLowerCase().includes(w))) : options;

  // Di dalam dialog, daftar dipasang di dialognya supaya fokus tidak direbut focus trap.
  const host = () => triggerRef.current?.closest<HTMLElement>('[role="dialog"]') ?? document.body;

  const openList = () => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const h = host();
    // Dialog memakai transform, jadi posisi fixed di dalamnya relatif ke dialog.
    const base = h === document.body ? { left: 0, top: 0, bottom: window.innerHeight } : h.getBoundingClientRect();
    // Daftar harus muat di dalam dialog: kalau lewat tepinya, memberi fokus ke kotak cari menggeser
    // dialog, dan geseran itu menutup daftarnya lagi.
    const inner = h === document.body ? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight } : base;
    const minX = Math.max(inner.left, 0) + 8;
    const maxX = Math.min("right" in inner ? inner.right : window.innerWidth, window.innerWidth) - 8;
    const width = Math.min(Math.max(r.width, 320), maxX - minX);
    const left = Math.max(minX, Math.min(r.left, maxX - width)) - base.left;
    const below = Math.min(inner.bottom, window.innerHeight) - r.bottom;
    const above = r.top - Math.max(inner.top, 0);
    const up = below < 300 && above > below;
    const listHeight = Math.max(96, Math.min(224, (up ? above : below) - 52));
    setPos({ left, width, listHeight, host: h, ...(up ? { bottom: base.bottom - r.top + 4 } : { top: r.bottom - base.top + 4 }) });
    setQuery("");
    setActive(0);
    setOpen(true);
  };

  React.useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !triggerRef.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("scroll", outside, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("scroll", outside, true);
      setOpen(false);
    };
  }, [open]);

  // Bukan autoFocus: fokus tidak boleh ikut menggeser halaman atau dialog.
  const focusSearch = React.useCallback((el: HTMLInputElement | null) => el?.focus({ preventScroll: true }), []);

  const choose = (o: Option) => {
    if (o.disabled) return;
    setOpen(false);
    triggerRef.current?.focus();
    onChange?.({ target: { value: o.value }, currentTarget: { value: o.value } } as unknown as React.ChangeEvent<HTMLSelectElement>);
  };

  return (
    <div className="relative min-w-0 w-full">
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-label={rest["aria-label"]}
        disabled={disabled}
        title={selected?.label}
        onClick={() => (open ? setOpen(false) : openList())}
        className={cn(className, "flex w-full items-center justify-between gap-2 text-left cursor-pointer disabled:cursor-not-allowed disabled:opacity-60")}
      >
        <span className={cn("truncate", !current && "text-muted-foreground")}>{selected?.label ?? ""}</span>
        <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      </button>
      {required && <input tabIndex={-1} aria-hidden="true" required value={current} onChange={() => undefined} className="pointer-events-none absolute bottom-0 left-1/2 h-px w-px opacity-0" />}
      {open && pos && createPortal(
        <div ref={panelRef} data-search-select style={{ left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width }} className="fixed z-[70] rounded-lg border border-border bg-white text-xs text-foreground shadow-lg">
          <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <input
              ref={focusSearch}
              value={query}
              placeholder="Ketik untuk mencari..."
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const next = Math.max(0, Math.min(filtered.length - 1, active + (e.key === "ArrowDown" ? 1 : -1)));
                  setActive(next);
                  panelRef.current?.querySelectorAll('[role="option"]')[next]?.scrollIntoView({ block: "nearest" });
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (filtered[active]) choose(filtered[active]);
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  setOpen(false);
                }
              }}
              className="w-full bg-transparent focus:outline-none"
            />
          </div>
          <ul role="listbox" style={{ maxHeight: pos.listHeight }} className="overflow-y-auto p-1" onWheel={(e) => e.stopPropagation()}>
            {filtered.length === 0 && <li className="px-2.5 py-3 text-center text-muted-foreground">Tidak ditemukan.</li>}
            {filtered.map((o, i) => (
              <li
                key={`${o.value}-${i}`}
                role="option"
                aria-selected={o.value === current}
                aria-disabled={o.disabled}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(o)}
                className={cn("flex cursor-pointer items-start justify-between gap-2 rounded-md px-2.5 py-2", i === active && "bg-slate-100", o.disabled && "cursor-not-allowed opacity-50")}
              >
                <span className="min-w-0 break-words">{o.label}</span>
                {o.value === current && <Check className="h-3.5 w-3.5 shrink-0 text-brand-primary" />}
              </li>
            ))}
          </ul>
        </div>,
        pos.host
      )}
    </div>
  );
}
