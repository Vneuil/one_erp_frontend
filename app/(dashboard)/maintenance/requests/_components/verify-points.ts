import type { Verification } from "@/lib/api/maintenance";

/** The five checkboxes of form MNT-001-PMP, in printed order. */
export const VERIFY_POINTS: { key: keyof Verification; label: string }[] = [
  { key: "toolsAccounted", label: "Part & tools (alat kerja) yang telah digunakan sesuai dengan kondisi awal" },
  { key: "damageFixed", label: "Kerusakan alat/mesin sudah diperbaiki" },
  { key: "areaClean", label: "Kebersihan area perbaikan dalam kondisi rapih dan bersih dari kontaminasi" },
  { key: "machineClean", label: "Mesin/alat yang diperbaiki dalam kondisi bersih" },
  { key: "noOilSpill", label: "Tidak ada ceceran oli" },
];
