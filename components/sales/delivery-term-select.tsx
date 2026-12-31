"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pricingApi, DeliveryTermItem } from "@/lib/api/pricing";

const CREATE_NEW_VALUE = "__create_new__";
const selectClass =
  "flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm shadow-xs";

interface DeliveryTermSelectProps {
  deliveryTermId: string;
  value: string;
  deliveryTerms: DeliveryTermItem[];
  onChange: (deliveryTermId: string, name: string) => void;
  onCreated: (created: DeliveryTermItem) => void;
  disabled?: boolean;
}

export function DeliveryTermSelect({
  deliveryTermId,
  value,
  deliveryTerms,
  onChange,
  onCreated,
  disabled,
}: DeliveryTermSelectProps) {
  const [creating, setCreating] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newDesc, setNewDesc] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const sortedTerms = React.useMemo(
    () => [...deliveryTerms].sort((a, b) => a.name.localeCompare(b.name)),
    [deliveryTerms]
  );

  const matched = React.useMemo(() => {
    if (deliveryTermId) {
      const byId = sortedTerms.find((dt) => dt.id === deliveryTermId);
      if (byId) return byId;
    }
    const trimmed = value.trim().toLowerCase();
    if (!trimmed) return undefined;
    return sortedTerms.find((dt) => dt.name.trim().toLowerCase() === trimmed);
  }, [deliveryTermId, value, sortedTerms]);

  const selectValue = matched ? matched.name : value || "";

  const handleCreate = async () => {
    const name = newName.trim();
    if (!name) return;
    setSaving(true);
    setError(null);
    try {
      const res = await pricingApi.createDeliveryTerm(name, newDesc.trim());
      if (res.data) {
        onCreated(res.data);
        onChange(res.data.id, res.data.name);
      }
      setNewName("");
      setNewDesc("");
      setCreating(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Gagal membuat delivery term.");
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      void handleCreate();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setCreating(false);
      setError(null);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-1.5">
        <SearchSelect
          className={selectClass}
          value={selectValue}
          disabled={disabled}
          onChange={(e) => {
            const v = e.target.value;
            if (v === CREATE_NEW_VALUE) {
              setError(null);
              setCreating(true);
              return;
            }
            if (v === "") {
              onChange("", "");
              return;
            }
            const found =
              sortedTerms.find((dt) => dt.name === v) ||
              sortedTerms.find(
                (dt) => dt.name.trim().toLowerCase() === v.trim().toLowerCase()
              );
            onChange(found?.id || "", v);
          }}
        >
          <option value="">-- Pilih Delivery Term --</option>
          {value && !matched && <option value={value}>{value}</option>}
          {sortedTerms.map((dt) => (
            <option key={dt.id} value={dt.name}>
              {dt.name}
              {dt.description ? ` — ${dt.description}` : ""}
            </option>
          ))}
          <option value={CREATE_NEW_VALUE}>+ Buat Delivery Term Baru...</option>
        </SearchSelect>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-10 w-10 shrink-0"
          disabled={disabled}
          title="Buat Delivery Term baru"
          aria-label="Buat Delivery Term baru"
          onClick={() => {
            setError(null);
            setCreating((prev) => !prev);
          }}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {creating && (
        <div className="rounded-lg border border-brand-primary/30 bg-slate-50/80 p-2.5 space-y-2 mt-1.5">
          <Input
            autoFocus
            maxLength={100}
            placeholder="Nama delivery term, mis. FOB Semarang / CIF"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={handleKeyDown}
            className="h-8 text-xs bg-white"
          />
          <Input
            maxLength={255}
            placeholder="Keterangan singkat (opsional)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            onKeyDown={handleKeyDown}
            className="h-8 text-xs bg-white"
          />
          {error && <p className="text-[11px] text-rose-600">{error}</p>}
          <div className="flex items-center gap-2 justify-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs"
              onClick={() => {
                setCreating(false);
                setError(null);
              }}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              variant="gradient"
              className="h-7 px-2.5 text-xs"
              disabled={saving || !newName.trim()}
              onClick={() => void handleCreate()}
            >
              {saving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
