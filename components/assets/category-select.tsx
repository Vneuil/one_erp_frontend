"use client";

import * as React from "react";
import Link from "next/link";
import { Settings2, Pencil, Trash2, Check, X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { assetsApi, AssetCategory, AssetCategoryAsset, ASSET_STATUS_LABELS } from "@/lib/api/assets";
import { useConfirm } from "@/components/shared/confirm-modal";

const selectClass =
  "flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary";

interface Props {
  value: string;
  onChange: (value: string) => void;
  categories: AssetCategory[];
  onCategoriesChanged: () => void | Promise<void>;
}

/** Category dropdown with a manage (create / rename / delete) button beside it. */
export function CategorySelect({ value, onChange, categories, onCategoriesChanged }: Props) {
  const confirm = useConfirm();
  const [open, setOpen] = React.useState(false);
  const [newLabel, setNewLabel] = React.useState("");
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editLabel, setEditLabel] = React.useState("");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [usage, setUsage] = React.useState<AssetCategoryAsset[]>([]);
  const [usageLoading, setUsageLoading] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await onCategoriesChanged();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan");
    } finally {
      setBusy(false);
    }
  };

  const toggleUsage = async (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    setUsage([]);
    setUsageLoading(true);
    try {
      const res = await assetsApi.listCategoryAssets(id);
      setUsage(res.data || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal memuat daftar aktiva");
    } finally {
      setUsageLoading(false);
    }
  };

  const handleCreate = () => {
    const label = newLabel.trim();
    if (!label) return;
    run(async () => {
      const res = await assetsApi.createCategory(label);
      setNewLabel("");
      if (res.data?.value) onChange(res.data.value);
    });
  };

  const handleUpdate = (id: string) => {
    const label = editLabel.trim();
    if (!label) return;
    run(async () => {
      await assetsApi.updateCategory(id, label);
      setEditingId(null);
    });
  };

  const handleDelete = async (c: AssetCategory) => {
    if (!c.id) return;
    const ok = await confirm({
      title: "Hapus Kategori",
      message: `Hapus kategori "${c.label}"? Kategori yang masih dipakai aktiva tidak dapat dihapus.`,
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    run(async () => {
      await assetsApi.deleteCategory(c.id!);
      if (value === c.value) onChange(categories.find((o) => o.value !== c.value)?.value ?? "");
    });
  };

  return (
    <>
      <div className="mt-1 flex gap-2">
        <select className={selectClass} value={value} onChange={(e) => onChange(e.target.value)}>
          {!categories.some((c) => c.value === value) && (
            <option value={value}>{value || "Pilih kategori"}</option>
          )}
          {categories.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-10 w-10 shrink-0"
          title="Kelola kategori"
          aria-label="Kelola kategori"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <Settings2 className="h-4 w-4" />
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Kelola Kategori Aktiva Tetap</DialogTitle>
            <DialogDescription>Tambah, ubah nama, atau hapus kategori.</DialogDescription>
          </DialogHeader>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
          )}

          <div className="flex gap-2">
            <Input
              placeholder="Nama kategori baru"
              value={newLabel}
              maxLength={50}
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleCreate();
                }
              }}
            />
            <Button type="button" onClick={handleCreate} disabled={busy || !newLabel.trim()}>
              <Plus className="h-4 w-4 mr-1" /> Tambah
            </Button>
          </div>

          <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border">
            {categories.map((c) => (
              <li key={c.id ?? c.value} className="px-3 py-2 text-sm">
                <div className="flex items-center gap-2">
                {editingId === c.id ? (
                  <>
                    <Input
                      autoFocus
                      value={editLabel}
                      maxLength={100}
                      onChange={(e) => setEditLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleUpdate(c.id!);
                        }
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className="h-8"
                    />
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={busy} onClick={() => handleUpdate(c.id!)} aria-label="Simpan">
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditingId(null)} aria-label="Batal">
                      <X className="h-4 w-4" />
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 truncate">{c.label}</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 min-w-8 w-auto px-2 text-xs font-semibold tabular-nums"
                      disabled={!c.id}
                      title="Lihat aktiva yang menggunakan kategori ini"
                      aria-label={`${c.assetCount ?? 0} aktiva menggunakan ${c.label}`}
                      aria-expanded={expandedId === c.id}
                      onClick={() => toggleUsage(c.id!)}
                    >
                      {c.assetCount ?? 0}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={!c.id}
                      onClick={() => {
                        setEditingId(c.id!);
                        setEditLabel(c.label);
                      }}
                      aria-label={`Ubah ${c.label}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-600"
                      disabled={busy || !c.id}
                      onClick={() => handleDelete(c)}
                      aria-label={`Hapus ${c.label}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </>
                )}
                </div>
                {expandedId === c.id && (
                  <div className="mt-2 rounded-md bg-muted/40 px-3 py-2 text-xs">
                    {usageLoading ? (
                      <span className="text-muted-foreground">Memuat...</span>
                    ) : usage.length === 0 ? (
                      <span className="text-muted-foreground">Belum ada aktiva yang menggunakan kategori ini.</span>
                    ) : (
                      <ul className="max-h-40 space-y-1 overflow-y-auto">
                        {usage.map((a) => (
                          <li key={a.id} className="flex items-center justify-between gap-2">
                            <Link href={`/assets/${a.id}`} className="truncate text-brand-primary hover:underline">
                              <span className="font-mono">{a.assetCode}</span> — {a.name}
                            </Link>
                            <span className="shrink-0 text-muted-foreground">{ASSET_STATUS_LABELS[a.status] ?? a.status}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            ))}
            {categories.length === 0 && (
              <li className="px-3 py-4 text-center text-xs text-muted-foreground">Belum ada kategori</li>
            )}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
