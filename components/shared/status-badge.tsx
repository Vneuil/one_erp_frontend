import * as React from "react";
import { Badge } from "@/components/ui/badge";

export type StatusType =
  | "draft"
  | "revised"
  | "pending"
  | "approved"
  | "processing"
  | "completed"
  | "cancelled"
  | "paid"
  | "unpaid"
  | "overdue"
  | "active"
  | "inactive"
  | "in_stock"
  | "low_stock"
  | "out_of_stock";

interface StatusBadgeProps {
  status: string;
  label?: string;
}

export function formatStatusLabel(status?: string | null): string {
  const raw = (status || "").trim();
  if (!raw) return "-";
  return raw
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const raw = (status || "").trim();
  const norm = raw.toLowerCase().replace(/[\s-]+/g, "_");
  const displayLabel = label || formatStatusLabel(raw);

  switch (norm) {
    case "final":
    case "approved":
    case "confirmed":
    case "shipped":
    case "delivered":
    case "completed":
    case "invoiced":
    case "posted":
    case "paid":
    case "active":
    case "in_stock":
      return <Badge variant="success">{displayLabel}</Badge>;

    case "pending":
    case "pending_approval":
    case "processing":
    case "partial":
    case "low_stock":
      return <Badge variant="warning">{displayLabel}</Badge>;

    case "rejected":
    case "cancelled":
    case "void":
    case "voided":
    case "overdue":
    case "inactive":
    case "out_of_stock":
      return <Badge variant="destructive">{displayLabel}</Badge>;

    case "revised":
      return <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200">{displayLabel}</Badge>;

    case "draft":
    case "unpaid":
      return <Badge variant="secondary">{displayLabel}</Badge>;

    default:
      return <Badge variant="outline">{displayLabel}</Badge>;
  }
}
