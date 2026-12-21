"use client";

import * as React from "react";
import { authApi } from "@/lib/api/auth";

function normalizeSignerKey(value?: string | null): string {
  return (value || "").trim().toLowerCase();
}

/**
 * Resolves per-user digital signature images (as data URLs) matching any of
 * the given signer display names or email addresses within the active company.
 * Returned map is keyed by normalized lowercase name/email.
 */
export async function resolveUserSignaturesByNames(
  names: Array<string | null | undefined>
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const wanted = Array.from(
    new Set(names.map(normalizeSignerKey).filter(Boolean))
  );
  if (wanted.length === 0) {
    return result;
  }

  let signers;
  try {
    const res = await authApi.listCompanySigners();
    signers = res.data || [];
  } catch {
    return result;
  }

  const matchedUserIdByKey = new Map<string, string>();
  for (const key of wanted) {
    const hit = signers.find(
      (s) =>
        s.hasSignature &&
        (normalizeSignerKey(s.name) === key || normalizeSignerKey(s.email) === key)
    );
    if (hit) {
      matchedUserIdByKey.set(key, hit.id);
    }
  }

  const distinctUserIds = Array.from(new Set(matchedUserIdByKey.values()));
  if (distinctUserIds.length === 0) {
    return result;
  }

  const dataUrlByUserId = new Map<string, string>();
  await Promise.all(
    distinctUserIds.map(async (uid) => {
      const dataUrl = await authApi.fetchUserSignatureDataUrl(uid);
      if (dataUrl) {
        dataUrlByUserId.set(uid, dataUrl);
      }
    })
  );

  for (const [key, uid] of matchedUserIdByKey.entries()) {
    const dataUrl = dataUrlByUserId.get(uid);
    if (dataUrl) {
      result.set(key, dataUrl);
    }
  }

  return result;
}

export function lookupSignature(
  map: Map<string, string>,
  name?: string | null
): string | null {
  const key = normalizeSignerKey(name);
  if (!key) return null;
  return map.get(key) ?? null;
}

export function useResolvedSignaturesByNames(
  names: Array<string | null | undefined>,
  enabled = true
): Map<string, string> {
  const [signatures, setSignatures] = React.useState<Map<string, string>>(
    () => new Map()
  );
  const signatureDepsKey = names.map(normalizeSignerKey).join("\x1f");

  React.useEffect(() => {
    if (!enabled) {
      setSignatures(new Map());
      return;
    }
    const list = signatureDepsKey ? signatureDepsKey.split("\x1f") : [];
    if (list.every((s) => !s)) {
      setSignatures(new Map());
      return;
    }
    let mounted = true;
    void resolveUserSignaturesByNames(list).then((map) => {
      if (mounted) {
        setSignatures(map);
      }
    });
    return () => {
      mounted = false;
    };
  }, [enabled, signatureDepsKey]);

  return signatures;
}
