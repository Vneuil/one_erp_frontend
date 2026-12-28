"use client";

import * as React from "react";
import { Cake } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { hrmApi, EmployeeItem } from "@/lib/api/hrm";

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** Active employees born in the given month (1-12), earliest day first. */
function birthdaysIn(employees: EmployeeItem[], month: number) {
  return employees
    .filter((e) => !e.status || /^(active|aktif)$/i.test(e.status))
    .map((e) => {
      const m = /^\d{4}-(\d{2})-(\d{2})/.exec(e.birthDate || "");
      return { name: e.name, month: m ? Number(m[1]) : 0, day: m ? Number(m[2]) : 0 };
    })
    .filter((e) => e.month === month)
    .sort((a, b) => a.day - b.day || a.name.localeCompare(b.name));
}

interface Props {
  /** Pass the already loaded list to avoid a second request. */
  employees?: EmployeeItem[];
  /** Keep the card visible when nobody has a birthday this month. */
  showEmpty?: boolean;
}

export function BirthdayCard({ employees, showEmpty }: Props) {
  const [loaded, setLoaded] = React.useState<EmployeeItem[]>([]);

  React.useEffect(() => {
    if (employees) return;
    let alive = true;
    hrmApi
      .listEmployees({ page: 1, perPage: 100 })
      .then((r) => alive && setLoaded(r.data || []))
      // Roles without employee access simply do not see the card.
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [employees]);

  const now = new Date();
  const list = birthdaysIn(employees || loaded, now.getMonth() + 1);
  const today = list.filter((e) => e.day === now.getDate());
  if (!list.length && !showEmpty) return null;

  return (
    <Card>
      <CardContent className="p-4 space-y-2 text-xs">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Cake className="h-4 w-4 text-primary" />
          Ulang Tahun Bulan {MONTHS[now.getMonth()]}
        </div>
        {today.length > 0 && (
          <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-sm font-semibold text-amber-900">
            🎉 Selamat Ulang Tahun, {today.map((e) => e.name).join(", ")}! Semoga sehat dan sukses selalu.
          </div>
        )}
        {list.length === 0 ? (
          <p className="text-muted-foreground">Belum ada karyawan berulang tahun bulan ini. Isi Tanggal Lahir pada profil karyawan.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {list.map((e) => (
              <span key={`${e.name}-${e.day}`} className="rounded-full border border-border px-2.5 py-1">
                <b>
                  {e.day} {MONTHS[e.month - 1].slice(0, 3)}
                </b>{" "}
                · {e.name}
              </span>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
