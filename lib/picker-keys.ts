import type * as React from "react";

/**
 * Tombol Enter di kotak cari pemilih memilih hasil pertama, bukan mengirim form induknya.
 * `panel` adalah jumlah induk dari kotak cari ke panel yang memuat daftar `role="option"`.
 */
export function pickFirstOnEnter(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.key !== "Enter") return;
  e.preventDefault();
  const input = e.currentTarget;
  let panel: HTMLElement | null = input.parentElement;
  while (panel && !panel.querySelector('[role="listbox"]')) panel = panel.parentElement;
  // Tanpa kata kunci, Enter tidak memilih apa pun supaya tidak salah pilih.
  if (input.value.trim()) panel?.querySelector<HTMLElement>('[role="option"]')?.click();
}
