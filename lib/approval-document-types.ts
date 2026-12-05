import type { DocumentTypeDescriptor } from "@/lib/api/approval";

const BADGE_TONE_CLASSES: Record<string, string> = {
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  purple: "bg-purple-50 text-purple-700 border-purple-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  teal: "bg-teal-50 text-teal-700 border-teal-200",
  indigo: "bg-indigo-50 text-indigo-700 border-indigo-200",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  slate: "bg-slate-100 text-slate-700 border-slate-300",
};

export function getDocumentTypeBadgeClass(badgeTone?: string): string {
  if (!badgeTone) return BADGE_TONE_CLASSES.slate;
  return BADGE_TONE_CLASSES[badgeTone.toLowerCase()] || BADGE_TONE_CLASSES.slate;
}

export function resolveDocumentDetailHref(
  desc: DocumentTypeDescriptor | undefined,
  documentId: string
): string {
  if (!desc?.detailRoute) return "";
  return desc.detailRoute.replace("{id}", encodeURIComponent(documentId));
}
