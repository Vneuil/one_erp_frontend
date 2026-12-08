"use client";

import * as React from "react";
import { assetsApi, ASSET_CATEGORIES, AssetCategory } from "@/lib/api/assets";

/** Loads tenant-managed asset categories (falls back to defaults while loading / on error). */
export function useAssetCategories() {
  const [categories, setCategories] = React.useState<AssetCategory[]>([...ASSET_CATEGORIES]);

  const reload = React.useCallback(async () => {
    try {
      const res = await assetsApi.listCategories();
      if (res.data?.length) setCategories(res.data);
    } catch {
      /* keep fallback */
    }
  }, []);

  React.useEffect(() => {
    reload();
  }, [reload]);

  const labelOf = React.useCallback(
    (value?: string) => categories.find((c) => c.value === value)?.label ?? value ?? "-",
    [categories]
  );

  return { categories, reload, labelOf };
}
