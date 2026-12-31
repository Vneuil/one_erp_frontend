"use client";

import * as React from "react";
import type { Column } from "@/components/data-table/data-table";
import { approvalApi, type ApprovalRequest, type ApprovalStep } from "@/lib/api/approval";
import { fetchAllPages } from "@/lib/api/pagination";
import { peopleApi, type Person } from "@/lib/api/people";
import { useAppStore } from "@/stores/app-store";

const cache = new Map<string, { at: number; data: Promise<unknown> }>();

/** Satu permintaan dipakai bersama semua baris; hasilnya kedaluwarsa setelah `ttl` ms. */
function shared<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.data as Promise<T>;
  const data = load().catch((err) => {
    cache.delete(key);
    throw err;
  });
  cache.set(key, { at: Date.now(), data });
  return data;
}

export function usePeople(): Person[] {
  const token = useAppStore((s) => s.token);
  const [people, setPeople] = React.useState<Person[]>([]);
  React.useEffect(() => {
    let alive = true;
    shared(`people:${token}`, 300_000, async () => (await peopleApi.list()).data || [])
      .then((list) => alive && setPeople(list))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [token]);
  return people;
}

/** Dokumen lama menyimpan email sebagai pembuat; tampilkan namanya. */
export function personName(value: string | undefined | null, people: Person[]): string {
  const raw = (value || "").trim();
  return people.find((p) => p.email.toLowerCase() === raw.toLowerCase())?.name || raw;
}

export function approverNames(step: ApprovalStep, people: Person[], requesterEmail?: string): string[] {
  const roleId = step.approverRoleId?.toLowerCase();
  const role = step.approverRole?.trim().toLowerCase();
  return people
    .filter((p) => !requesterEmail || p.email.toLowerCase() !== requesterEmail.toLowerCase())
    .filter((p) =>
      (roleId && p.roleIds.some((id) => id.toLowerCase() === roleId)) ||
      (role && [p.role, ...p.roleNames].some((r) => r.trim().toLowerCase() === role))
    )
    .map((p) => p.name)
    .filter(Boolean);
}

export function CreatedBy({ value }: { value?: string | null }) {
  const people = usePeople();
  return <span className="text-xs">{personName(value, people) || "-"}</span>;
}

type Creatable = { createdByName?: string; createdBy?: string; createdByEmail?: string; requestedBy?: string };

export function createdByColumn<T extends object>(): Column<T> {
  return {
    key: "createdBy",
    header: "Dibuat Oleh",
    render: (item) => {
      const d = item as Creatable;
      return <CreatedBy value={d.createdByName || d.createdByEmail || d.createdBy || d.requestedBy} />;
    },
  };
}

/** Baris "Menunggu: ..." / "Disetujui oleh ..." di bawah status dokumen. */
export function ApprovalBy({ documentType, documentId, status }: { documentType: string; documentId: string; status?: string }) {
  const people = usePeople();
  const token = useAppStore((s) => s.token);
  const [request, setRequest] = React.useState<ApprovalRequest | null>(null);

  React.useEffect(() => {
    let alive = true;
    shared(`approvals:${token}:${documentType}`, 3_000, async () => {
      const all = await fetchAllPages((p) => approvalApi.listRequests({ ...p, documentType }));
      const latest = new Map<string, ApprovalRequest>();
      // Urutan server: terbaru dulu.
      for (const r of all) if (!latest.has(r.documentId)) latest.set(r.documentId, r);
      return latest;
    })
      .then((map) => alive && setRequest(map.get(documentId) ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [token, documentType, documentId, status]);

  if (!request) return null;
  const steps = request.steps || [];
  let text = "";
  if (request.status === "pending") {
    const step = steps.find((s) => s.levelOrder === request.currentLevel);
    if (step) text = `Menunggu: ${approverNames(step, people, request.requesterEmail).join(", ") || step.approverRole}`;
  } else {
    const acted = steps.filter((s) => s.status === request.status && s.actedByName);
    const names = [...new Set(acted.map((s) => personName(s.actedByName, people)))];
    if (names.length) text = `${request.status === "approved" ? "Disetujui" : "Ditolak"} oleh ${names.join(", ")}`;
  }
  return text ? <div className="mt-1 max-w-56 text-[11px] leading-tight text-muted-foreground">{text}</div> : null;
}

export function withApprovalBy<T extends { id: string }>(documentType: string, column: Column<T>): Column<T> {
  return {
    ...column,
    render: (item) => (
      <div>
        {column.render?.(item)}
        <ApprovalBy documentType={documentType} documentId={item.id} status={(item as { status?: string }).status} />
      </div>
    ),
  };
}
