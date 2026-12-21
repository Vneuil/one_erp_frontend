"use client";

import * as React from "react";
import { approvalApi } from "@/lib/api/approval";
import { authApi } from "@/lib/api/auth";

export interface DocumentSigner {
  userId?: string | null;
  name: string;
  title?: string;
  actedAt?: string;
  signatureUrl: string | null;
}

export interface FallbackSigner {
  userId?: string | null;
  name?: string | null;
  title?: string | null;
}

export interface UseDocumentSignaturesOptions {
  enabled?: boolean;
  approvalDocumentType?: string;
  documentId?: string | null;
  fallbackSigner?: FallbackSigner | null;
}

export function useDocumentSignatures({
  enabled = true,
  approvalDocumentType,
  documentId,
  fallbackSigner,
}: UseDocumentSignaturesOptions) {
  const [signers, setSigners] = React.useState<DocumentSigner[]>([]);
  const [loading, setLoading] = React.useState(false);

  const fallbackUserId = fallbackSigner?.userId ?? null;
  const fallbackName = fallbackSigner?.name ?? null;
  const fallbackTitle = fallbackSigner?.title ?? null;

  React.useEffect(() => {
    if (!enabled) {
      setSigners([]);
      setLoading(false);
      return;
    }

    let mounted = true;
    const createdUrls: string[] = [];

    async function load() {
      setLoading(true);
      try {
        let entries: Array<{
          userId?: string | null;
          name: string;
          title?: string;
          actedAt?: string;
        }> = [];

        if (approvalDocumentType && documentId) {
          try {
            const reqRes = await approvalApi.getActiveRequestForDocument(
              approvalDocumentType,
              documentId
            );
            const approvedSteps = (reqRes.data?.steps || [])
              .filter((s) => s.status === "approved")
              .sort((a, b) => a.levelOrder - b.levelOrder);
            if (approvedSteps.length > 0) {
              entries = approvedSteps.map((s) => ({
                userId: s.actedById ?? null,
                name: s.actedByName || "",
                title: s.stepName || s.approverRole || "",
                actedAt: s.actedAt,
              }));
            }
          } catch {
            // No active approval request or lookup failed — fall back below.
          }
        }

        if (entries.length === 0 && (fallbackUserId || fallbackName)) {
          entries = [
            {
              userId: fallbackUserId,
              name: fallbackName || "",
              title: fallbackTitle || undefined,
            },
          ];
        }

        const distinctUserIds = Array.from(
          new Set(
            entries
              .map((e) => e.userId)
              .filter((id): id is string => typeof id === "string" && id.trim() !== "")
          )
        );

        const urlByUserId = new Map<string, string | null>();
        if (distinctUserIds.length > 0) {
          const results = await Promise.all(
            distinctUserIds.map(async (uid) => ({
              uid,
              url: await authApi.fetchUserSignatureBlobUrl(uid),
            }))
          );
          for (const { uid, url } of results) {
            if (url) {
              if (!mounted) {
                URL.revokeObjectURL(url);
                continue;
              }
              createdUrls.push(url);
            }
            urlByUserId.set(uid, url);
          }
        }

        if (!mounted) {
          createdUrls.forEach((u) => URL.revokeObjectURL(u));
          return;
        }

        setSigners(
          entries.map((e) => ({
            ...e,
            signatureUrl: e.userId ? (urlByUserId.get(e.userId) ?? null) : null,
          }))
        );
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void load();
    return () => {
      mounted = false;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [enabled, approvalDocumentType, documentId, fallbackUserId, fallbackName, fallbackTitle]);

  return {
    signers,
    primarySigner: signers[0] ?? null,
    hasAnySignature: signers.some((s) => Boolean(s.signatureUrl)),
    loading,
  };
}
