"use client";

import * as React from "react";
import { KeyRound, CheckCircle2, AlertCircle } from "lucide-react";
import { useTranslation } from "@/lib/i18n/translations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authApi } from "@/lib/api/auth";

const EMPTY = { current: "", next: "", confirm: "" };

export function ChangePasswordCard() {
  const { isIndonesian } = useTranslation();
  const [form, setForm] = React.useState(EMPTY);
  const [show, setShow] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const fields = [
    {
      key: "current",
      label: isIndonesian ? "Password Lama" : "Current Password",
      autoComplete: "current-password",
    },
    {
      key: "next",
      label: isIndonesian ? "Password Baru" : "New Password",
      autoComplete: "new-password",
    },
    {
      key: "confirm",
      label: isIndonesian ? "Ulangi Password Baru" : "Confirm New Password",
      autoComplete: "new-password",
    },
  ] as const;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (form.next.length < 6) {
      setError(
        isIndonesian
          ? "Password baru minimal 6 karakter."
          : "New password must be at least 6 characters."
      );
      return;
    }
    if (form.next !== form.confirm) {
      setError(isIndonesian ? "Konfirmasi password tidak sama." : "Passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      await authApi.changePassword(form.current, form.next);
      setForm(EMPTY);
      setMessage(isIndonesian ? "Password berhasil diubah." : "Password changed.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isIndonesian
            ? "Gagal mengubah password."
            : "Failed to change password."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="erp-card p-6 space-y-4">
      <h2 className="text-base font-bold text-foreground flex items-center gap-2">
        <KeyRound className="h-4 w-4 text-brand-primary" />
        {isIndonesian ? "Ganti Password" : "Change Password"}
      </h2>

      {message && (
        <div role="status" className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="p-2.5 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {fields.map(({ key, label, autoComplete }) => (
        <label key={key} className="block space-y-1">
          <span className="text-xs text-muted-foreground">{label}</span>
          <Input
            type={show ? "text" : "password"}
            autoComplete={autoComplete}
            required
            value={form[key]}
            onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
          />
        </label>
      ))}

      <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
        {isIndonesian ? "Tampilkan password" : "Show password"}
      </label>

      <Button type="submit" size="sm" disabled={saving}>
        {saving
          ? isIndonesian ? "Menyimpan..." : "Saving..."
          : isIndonesian ? "Simpan Password" : "Save Password"}
      </Button>
    </form>
  );
}
