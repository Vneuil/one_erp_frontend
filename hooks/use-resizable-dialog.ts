"use client";

import * as React from "react";

export type ResizeDirection = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

interface PersistedModalSize {
  width?: number;
  height?: number;
  mobileHeight?: number;
}

interface DesktopSize {
  width?: number;
  height?: number;
}

export interface UseResizableDialogOptions {
  enabled: boolean;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  minWidth?: number;
  minHeight?: number;
  defaultMaximized?: boolean;
  persistSizeKey?: string;
}

export interface UseResizableDialogResult {
  isMobile: boolean;
  isMaximized: boolean;
  isResizing: boolean;
  activeDirection: ResizeDirection | "mobile-sheet" | null;
  liveSize: { width: number; height: number } | null;
  hasCustomSize: boolean;
  contentStyle: React.CSSProperties;
  startDesktopResize: (
    direction: ResizeDirection,
    e: React.PointerEvent<HTMLDivElement>
  ) => void;
  startMobileResize: (e: React.PointerEvent<HTMLDivElement>) => void;
  handleDesktopKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  handleMobileKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  toggleMaximize: () => void;
  resetSize: () => void;
}

const DESKTOP_MARGIN = 32;
const MOBILE_TOP_MARGIN = 16;
const STORAGE_PREFIX = "one_erp_modal_size:";
const KEYBOARD_STEP = 40;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function getCursorForDirection(direction: ResizeDirection): string {
  switch (direction) {
    case "n":
    case "s":
      return "ns-resize";
    case "e":
    case "w":
      return "ew-resize";
    case "ne":
    case "sw":
      return "nesw-resize";
    case "nw":
    case "se":
      return "nwse-resize";
  }
}

function getDesktopBounds(minWidth: number, minHeight: number) {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const maxW = Math.max(280, vw - DESKTOP_MARGIN);
  const maxH = Math.max(200, vh - DESKTOP_MARGIN);
  return {
    maxW,
    maxH,
    effMinW: Math.min(minWidth, maxW),
    effMinH: Math.min(minHeight, maxH),
  };
}

function getMobileBounds(minHeight: number) {
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const maxH = Math.max(240, vh - MOBILE_TOP_MARGIN);
  return {
    maxH,
    effMinH: Math.min(Math.max(240, minHeight), maxH),
  };
}

function readPersistedSize(key?: string): PersistedModalSize | null {
  if (!key || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    const result: PersistedModalSize = {};
    if (typeof record.width === "number" && Number.isFinite(record.width)) {
      result.width = record.width;
    }
    if (typeof record.height === "number" && Number.isFinite(record.height)) {
      result.height = record.height;
    }
    if (
      typeof record.mobileHeight === "number" &&
      Number.isFinite(record.mobileHeight)
    ) {
      result.mobileHeight = record.mobileHeight;
    }
    return Object.keys(result).length > 0 ? result : null;
  } catch {
    return null;
  }
}

function writePersistedSize(key: string | undefined, value: PersistedModalSize) {
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function removePersistedSize(key: string | undefined) {
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_PREFIX + key);
  } catch {
    // ignore
  }
}

function readInitialDesktopSize(
  enabled: boolean,
  persistSizeKey: string | undefined,
  minWidth: number,
  minHeight: number
): DesktopSize | null {
  if (!enabled || !persistSizeKey || typeof window === "undefined") return null;
  const saved = readPersistedSize(persistSizeKey);
  if (!saved || (saved.width === undefined && saved.height === undefined)) {
    return null;
  }
  const dBounds = getDesktopBounds(minWidth, minHeight);
  return {
    width:
      saved.width !== undefined
        ? clamp(saved.width, dBounds.effMinW, dBounds.maxW)
        : undefined,
    height:
      saved.height !== undefined
        ? clamp(saved.height, dBounds.effMinH, dBounds.maxH)
        : undefined,
  };
}

function readInitialMobileHeight(
  enabled: boolean,
  persistSizeKey: string | undefined,
  minHeight: number
): number | null {
  if (!enabled || !persistSizeKey || typeof window === "undefined") return null;
  const saved = readPersistedSize(persistSizeKey);
  if (!saved || saved.mobileHeight === undefined) return null;
  const mBounds = getMobileBounds(minHeight);
  return clamp(saved.mobileHeight, mBounds.effMinH, mBounds.maxH);
}

export function useResizableDialog({
  enabled,
  dialogRef,
  minWidth = 320,
  minHeight = 220,
  defaultMaximized = false,
  persistSizeKey,
}: UseResizableDialogOptions): UseResizableDialogResult {
  const [isMobile, setIsMobile] = React.useState(false);
  const [desktopSize, setDesktopSize] = React.useState<DesktopSize | null>(() =>
    readInitialDesktopSize(enabled, persistSizeKey, minWidth, minHeight)
  );
  const [mobileHeight, setMobileHeight] = React.useState<number | null>(() =>
    readInitialMobileHeight(enabled, persistSizeKey, minHeight)
  );
  const [isMaximized, setIsMaximized] = React.useState(defaultMaximized);
  const [isResizing, setIsResizing] = React.useState(false);
  const [activeDirection, setActiveDirection] = React.useState<
    ResizeDirection | "mobile-sheet" | null
  >(null);
  const [liveSize, setLiveSize] = React.useState<{
    width: number;
    height: number;
  } | null>(null);

  const cleanupDragRef = React.useRef<(() => void) | null>(null);
  const desktopSizeRef = React.useRef<DesktopSize | null>(desktopSize);
  const mobileHeightRef = React.useRef<number | null>(mobileHeight);

  React.useEffect(() => {
    desktopSizeRef.current = desktopSize;
  }, [desktopSize]);

  React.useEffect(() => {
    mobileHeightRef.current = mobileHeight;
  }, [mobileHeight]);

  // Sync mobile media query (matches Tailwind `sm:` breakpoint of 640px)
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(mq.matches);
    update();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  // Re-clamp custom dimensions whenever viewport shrinks or rotates
  React.useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const handleWindowResize = () => {
      const dBounds = getDesktopBounds(minWidth, minHeight);
      setDesktopSize((prev) => {
        if (!prev) return prev;
        const nextWidth =
          prev.width !== undefined
            ? clamp(prev.width, dBounds.effMinW, dBounds.maxW)
            : undefined;
        const nextHeight =
          prev.height !== undefined
            ? clamp(prev.height, dBounds.effMinH, dBounds.maxH)
            : undefined;
        if (nextWidth === prev.width && nextHeight === prev.height) return prev;
        return { width: nextWidth, height: nextHeight };
      });

      const mBounds = getMobileBounds(minHeight);
      setMobileHeight((prev) => {
        if (prev === null) return prev;
        const next = clamp(prev, mBounds.effMinH, mBounds.maxH);
        return next === prev ? prev : next;
      });
    };

    window.addEventListener("resize", handleWindowResize);
    return () => window.removeEventListener("resize", handleWindowResize);
  }, [enabled, minWidth, minHeight]);

  // Ensure drag listeners and body cursor styles are always cleaned up on unmount
  React.useEffect(() => {
    return () => {
      cleanupDragRef.current?.();
      cleanupDragRef.current = null;
    };
  }, []);

  const persistCurrentSizes = React.useCallback(
    (nextDesktop: DesktopSize | null, nextMobile: number | null) => {
      if (!persistSizeKey) return;
      const payload: PersistedModalSize = {};
      if (nextDesktop?.width !== undefined) payload.width = nextDesktop.width;
      if (nextDesktop?.height !== undefined) payload.height = nextDesktop.height;
      if (nextMobile !== null) payload.mobileHeight = nextMobile;
      if (Object.keys(payload).length > 0) {
        writePersistedSize(persistSizeKey, payload);
      } else {
        removePersistedSize(persistSizeKey);
      }
    },
    [persistSizeKey]
  );

  const startDesktopResize = React.useCallback(
    (direction: ResizeDirection, e: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled || !dialogRef.current) return;
      e.preventDefault();
      e.stopPropagation();

      cleanupDragRef.current?.();

      const handleEl = e.currentTarget;
      const pointerId = e.pointerId;
      try {
        handleEl.setPointerCapture(pointerId);
      } catch {
        // ignore if pointer capture is unsupported
      }

      const rect = dialogRef.current.getBoundingClientRect();
      const startW = rect.width;
      const startH = rect.height;
      const startX = e.clientX;
      const startY = e.clientY;
      const hasE = direction.includes("e");
      const hasW = direction.includes("w");
      const hasS = direction.includes("s");
      const hasN = direction.includes("n");

      const wasMaximized = isMaximized;
      if (wasMaximized) {
        setIsMaximized(false);
        const seeded: DesktopSize = {
          width: Math.round(startW),
          height: Math.round(startH),
        };
        desktopSizeRef.current = seeded;
        setDesktopSize(seeded);
      }

      const prevCursor = document.body.style.cursor;
      const prevUserSelect = document.body.style.userSelect;
      document.body.style.cursor = getCursorForDirection(direction);
      document.body.style.userSelect = "none";

      setIsResizing(true);
      setActiveDirection(direction);
      setLiveSize({ width: Math.round(startW), height: Math.round(startH) });

      let latestDesktop: DesktopSize | null = desktopSizeRef.current;

      const onPointerMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        const { maxW, maxH, effMinW, effMinH } = getDesktopBounds(
          minWidth,
          minHeight
        );

        const next: DesktopSize = {
          width: latestDesktop?.width,
          height: latestDesktop?.height,
        };

        // Desktop dialogs are centered, so scale deltas by 2 so the dragged edge tracks cursor 1:1.
        if (hasE) next.width = clamp(startW + dx * 2, effMinW, maxW);
        if (hasW) next.width = clamp(startW - dx * 2, effMinW, maxW);
        if (hasS) next.height = clamp(startH + dy * 2, effMinH, maxH);
        if (hasN) next.height = clamp(startH - dy * 2, effMinH, maxH);

        latestDesktop = next;
        desktopSizeRef.current = next;
        setDesktopSize(next);
        setLiveSize({
          width: Math.round(next.width ?? startW),
          height: Math.round(next.height ?? startH),
        });
      };

      const finish = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        try {
          if (handleEl.hasPointerCapture(pointerId)) {
            handleEl.releasePointerCapture(pointerId);
          }
        } catch {
          // ignore
        }
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevUserSelect;
        setIsResizing(false);
        setActiveDirection(null);
        setLiveSize(null);
        persistCurrentSizes(latestDesktop, mobileHeightRef.current);
        cleanupDragRef.current = null;
      };

      cleanupDragRef.current = finish;
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    },
    [enabled, dialogRef, isMaximized, minWidth, minHeight, persistCurrentSizes]
  );

  const startMobileResize = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled || !dialogRef.current) return;
      e.preventDefault();
      e.stopPropagation();

      cleanupDragRef.current?.();

      const handleEl = e.currentTarget;
      const pointerId = e.pointerId;
      try {
        handleEl.setPointerCapture(pointerId);
      } catch {
        // ignore
      }

      const rect = dialogRef.current.getBoundingClientRect();
      const startW = rect.width;
      const startH = rect.height;
      const startY = e.clientY;

      if (isMaximized) {
        setIsMaximized(false);
        mobileHeightRef.current = Math.round(startH);
        setMobileHeight(Math.round(startH));
      }

      const prevCursor = document.body.style.cursor;
      const prevUserSelect = document.body.style.userSelect;
      document.body.style.cursor = "ns-resize";
      document.body.style.userSelect = "none";

      setIsResizing(true);
      setActiveDirection("mobile-sheet");
      setLiveSize({ width: Math.round(startW), height: Math.round(startH) });

      let latestMobile: number | null = mobileHeightRef.current;

      const onPointerMove = (moveEvent: PointerEvent) => {
        const dy = moveEvent.clientY - startY;
        const { maxH, effMinH } = getMobileBounds(minHeight);
        // Bottom sheet is anchored to bottom: 0, so dragging upward (dy < 0) increases height 1:1.
        const nextH = clamp(startH - dy, effMinH, maxH);
        latestMobile = nextH;
        mobileHeightRef.current = nextH;
        setMobileHeight(nextH);
        setLiveSize({ width: Math.round(startW), height: nextH });
      };

      const finish = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        try {
          if (handleEl.hasPointerCapture(pointerId)) {
            handleEl.releasePointerCapture(pointerId);
          }
        } catch {
          // ignore
        }
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevUserSelect;
        setIsResizing(false);
        setActiveDirection(null);
        setLiveSize(null);
        persistCurrentSizes(desktopSizeRef.current, latestMobile);
        cleanupDragRef.current = null;
      };

      cleanupDragRef.current = finish;
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    },
    [enabled, dialogRef, isMaximized, minHeight, persistCurrentSizes]
  );

  const handleDesktopKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!enabled || !dialogRef.current) return;
      if (
        e.key !== "ArrowLeft" &&
        e.key !== "ArrowRight" &&
        e.key !== "ArrowUp" &&
        e.key !== "ArrowDown"
      ) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();

      const rect = dialogRef.current.getBoundingClientRect();
      const { maxW, maxH, effMinW, effMinH } = getDesktopBounds(
        minWidth,
        minHeight
      );
      if (isMaximized) setIsMaximized(false);

      const prev = desktopSizeRef.current;
      const next: DesktopSize = {
        width: prev?.width,
        height: prev?.height,
      };
      if (e.key === "ArrowRight") {
        next.width = clamp(rect.width + KEYBOARD_STEP, effMinW, maxW);
      } else if (e.key === "ArrowLeft") {
        next.width = clamp(rect.width - KEYBOARD_STEP, effMinW, maxW);
      } else if (e.key === "ArrowDown") {
        next.height = clamp(rect.height + KEYBOARD_STEP, effMinH, maxH);
      } else if (e.key === "ArrowUp") {
        next.height = clamp(rect.height - KEYBOARD_STEP, effMinH, maxH);
      }

      desktopSizeRef.current = next;
      setDesktopSize(next);
      persistCurrentSizes(next, mobileHeightRef.current);
    },
    [enabled, dialogRef, minWidth, minHeight, isMaximized, persistCurrentSizes]
  );

  const handleMobileKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!enabled || !dialogRef.current) return;
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      e.preventDefault();
      e.stopPropagation();

      const rect = dialogRef.current.getBoundingClientRect();
      const { maxH, effMinH } = getMobileBounds(minHeight);
      if (isMaximized) setIsMaximized(false);

      const nextH =
        e.key === "ArrowUp"
          ? clamp(rect.height + KEYBOARD_STEP, effMinH, maxH)
          : clamp(rect.height - KEYBOARD_STEP, effMinH, maxH);

      mobileHeightRef.current = nextH;
      setMobileHeight(nextH);
      persistCurrentSizes(desktopSizeRef.current, nextH);
    },
    [enabled, dialogRef, minHeight, isMaximized, persistCurrentSizes]
  );

  const toggleMaximize = React.useCallback(() => {
    if (!enabled) return;
    setIsMaximized((prev) => !prev);
  }, [enabled]);

  const resetSize = React.useCallback(() => {
    setIsMaximized(false);
    setDesktopSize(null);
    setMobileHeight(null);
    desktopSizeRef.current = null;
    mobileHeightRef.current = null;
    removePersistedSize(persistSizeKey);
  }, [persistSizeKey]);

  const hasCustomSize = isMobile
    ? mobileHeight !== null
    : desktopSize !== null &&
      (desktopSize.width !== undefined || desktopSize.height !== undefined);

  const contentStyle = React.useMemo<React.CSSProperties>(() => {
    if (!enabled) return {};

    if (isMobile) {
      if (isMaximized) {
        return {
          height: "calc(100dvh - 1rem)",
          maxHeight: "calc(100dvh - 1rem)",
        };
      }
      if (mobileHeight !== null) {
        return {
          height: `${mobileHeight}px`,
          maxHeight: "calc(100dvh - 1rem)",
        };
      }
      return {};
    }

    if (isMaximized) {
      return {
        width: "calc(100vw - 2rem)",
        maxWidth: "calc(100vw - 2rem)",
        height: "calc(100dvh - 2rem)",
        maxHeight: "calc(100dvh - 2rem)",
      };
    }

    if (!desktopSize) return {};

    const style: React.CSSProperties = {};
    if (desktopSize.width !== undefined) {
      style.width = `${desktopSize.width}px`;
      style.maxWidth = "calc(100vw - 2rem)";
    }
    if (desktopSize.height !== undefined) {
      style.height = `${desktopSize.height}px`;
      style.maxHeight = "calc(100dvh - 2rem)";
    }
    return style;
  }, [enabled, isMobile, isMaximized, desktopSize, mobileHeight]);

  return {
    isMobile,
    isMaximized,
    isResizing,
    activeDirection,
    liveSize,
    hasCustomSize,
    contentStyle,
    startDesktopResize,
    startMobileResize,
    handleDesktopKeyDown,
    handleMobileKeyDown,
    toggleMaximize,
    resetSize,
  };
}
