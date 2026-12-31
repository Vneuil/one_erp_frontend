"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { createPortal } from "react-dom";
import { AppWindow, Maximize2, Minimize2, Minus, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useResizableDialog,
  type ResizeDirection,
} from "@/hooks/use-resizable-dialog";

const DialogOpenContext = React.createContext<boolean | undefined>(undefined);
const Dialog = (props: React.ComponentProps<typeof DialogPrimitive.Root>) => (
  <DialogOpenContext.Provider value={props.open}>
    <DialogPrimitive.Root {...props} />
  </DialogOpenContext.Provider>
);

/** Deretan popup yang diperkecil, di pojok kanan bawah. */
function dialogDock(): HTMLElement {
  let dock = document.getElementById("erp-dialog-dock");
  if (!dock) {
    dock = document.createElement("div");
    dock.id = "erp-dialog-dock";
    dock.className = "fixed right-3 bottom-20 lg:bottom-3 z-[45] flex max-w-[90vw] flex-wrap justify-end gap-2 print:hidden";
    document.body.appendChild(dock);
  }
  return dock;
}
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/40 backdrop-blur-xs data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

function partitionDialogClasses(className?: string): {
  outerClasses: string;
  innerClasses: string;
} {
  if (!className) return { outerClasses: "", innerClasses: "" };

  const outer: string[] = [];
  const inner: string[] = [];

  for (const token of className.split(/\s+/).filter(Boolean)) {
    const bare = token.replace(/^(?:sm:|md:|lg:|xl:|2xl:|max-sm:|max-md:)+/, "");
    const isOverflowVisible = bare === "overflow-visible";
    const isInnerToken =
      /^(?:p|px|py|pt|pr|pb|pl)-/.test(bare) ||
      /^(?:gap|gap-x|gap-y|space-y|space-x)-/.test(bare) ||
      /^grid-cols-/.test(bare) ||
      /^text-(?:left|center|right)$/.test(bare) ||
      /^font-/.test(bare);

    if (isOverflowVisible) {
      outer.push(token);
      inner.push(token);
    } else if (isInnerToken) {
      inner.push(token);
    } else {
      outer.push(token);
    }
  }

  return {
    outerClasses: outer.join(" "),
    innerClasses: inner.join(" "),
  };
}

function mergeRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
  return (value: T | null) => {
    for (const ref of refs) {
      if (typeof ref === "function") {
        ref(value);
      } else if (ref && typeof ref === "object") {
        (ref as React.MutableRefObject<T | null>).current = value;
      }
    }
  };
}

const DESKTOP_RESIZE_HANDLES: Array<{
  dir: ResizeDirection;
  className: string;
  label?: string;
}> = [
  {
    dir: "n",
    className:
      "inset-x-3 top-0 h-1.5 cursor-ns-resize hover:bg-brand-primary/30",
  },
  {
    dir: "s",
    className:
      "inset-x-3 bottom-0 h-1.5 cursor-ns-resize hover:bg-brand-primary/30",
  },
  {
    dir: "w",
    className:
      "inset-y-3 left-0 w-1.5 cursor-ew-resize hover:bg-brand-primary/30",
  },
  {
    dir: "e",
    className:
      "inset-y-4 right-0 w-1 cursor-ew-resize hover:bg-brand-primary/30",
  },
  {
    dir: "nw",
    className:
      "top-0 left-0 h-3.5 w-3.5 cursor-nwse-resize rounded-tl-2xl",
  },
  {
    dir: "ne",
    className:
      "top-0 right-0 h-3.5 w-3.5 cursor-nesw-resize rounded-tr-2xl",
  },
  {
    dir: "sw",
    className:
      "bottom-0 left-0 h-3.5 w-3.5 cursor-nesw-resize rounded-bl-2xl",
  },
  {
    dir: "se",
    className:
      "bottom-0 right-0 h-4 w-4 cursor-nwse-resize rounded-br-2xl flex items-end justify-end p-0.5 text-muted-foreground/60 hover:text-brand-primary focus:outline-none focus:ring-1 focus:ring-ring",
    label: "Ubah ukuran popup",
  },
];

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    hideCloseButton?: boolean;
    overlayClassName?: string;
    resizable?: boolean;
    showMaximizeButton?: boolean;
    minWidth?: number;
    minHeight?: number;
    defaultMaximized?: boolean;
    persistSizeKey?: string;
  }
>(
  (
    {
      className,
      children,
      hideCloseButton = false,
      overlayClassName,
      resizable = false,
      showMaximizeButton,
      minWidth,
      minHeight,
      defaultMaximized = false,
      persistSizeKey,
      style,
      onEscapeKeyDown,
      ...props
    },
    ref
  ) => {
    const contentRef = React.useRef<HTMLDivElement | null>(null);
    const composedRef = React.useMemo(
      () => mergeRefs<HTMLDivElement>(ref, contentRef),
      [ref]
    );

    const {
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
    } = useResizableDialog({
      enabled: resizable,
      dialogRef: contentRef,
      minWidth,
      minHeight,
      defaultMaximized,
      persistSizeKey,
    });

    const effectiveShowMaximize =
      showMaximizeButton ?? (resizable && !hideCloseButton);

    // Diperkecil: isi popup disembunyikan tapi tetap hidup, sehingga isian tidak hilang dan
    // halaman di belakangnya bisa dipakai.
    const open = React.useContext(DialogOpenContext);
    const [minimizedTitle, setMinimizedTitle] = React.useState<string | null>(null);
    if (open === false && minimizedTitle !== null) setMinimizedTitle(null);
    const minimized = minimizedTitle !== null;
    const minimize = () =>
      setMinimizedTitle(contentRef.current?.querySelector("h2")?.textContent?.trim() || "Popup");

    const hasCustomMaxWidth =
      typeof className === "string" &&
      /\b(?:sm:|md:|lg:|xl:|2xl:)?max-w-/.test(className);

    const { outerClasses, innerClasses } = partitionDialogClasses(className);
    const showActionButtons = !hideCloseButton || effectiveShowMaximize;

    return (
      <>
      {minimized && createPortal(
        <button
          type="button"
          onClick={() => setMinimizedTitle(null)}
          title="Tampilkan kembali"
          className="pointer-events-auto flex max-w-64 cursor-pointer items-center gap-2 rounded-lg border border-brand-primary bg-white px-3 py-2 text-xs font-semibold text-foreground shadow-lg"
        >
          <AppWindow className="h-3.5 w-3.5 shrink-0 text-brand-primary" />
          <span className="truncate">{minimizedTitle}</span>
        </button>,
        dialogDock()
      )}
      <React.Activity mode={minimized ? "hidden" : "visible"}>
      <DialogPortal>
        <DialogOverlay className={overlayClassName} />
        <DialogPrimitive.Content
          ref={composedRef}
          style={{ ...contentStyle, ...style }}
          data-dialog-resizable={resizable ? "true" : undefined}
          data-dialog-maximized={isMaximized ? "true" : "false"}
          data-dialog-custom-sized={
            hasCustomSize && !isMaximized ? "true" : undefined
          }
          data-dialog-has-resize-actions={
            effectiveShowMaximize ? "true" : undefined
          }
          className={cn(
            "fixed inset-x-0 bottom-0 top-auto z-50 flex flex-col w-full max-w-none translate-x-0 translate-y-0 border border-border bg-white shadow-2xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 rounded-t-2xl rounded-b-none max-h-[92dvh] overflow-hidden sm:inset-auto sm:left-[50%] sm:top-[50%] sm:bottom-auto sm:w-[calc(100%-2rem)] sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-2xl sm:max-h-[calc(100dvh-2rem)] sm:data-[state=closed]:zoom-out-95 sm:data-[state=open]:zoom-in-95",
            !hasCustomMaxWidth && "sm:max-w-lg",
            isResizing && "transition-none select-none",
            outerClasses
          )}
          {...props}
          onEscapeKeyDown={(e) => {
            // Esc di daftar pencarian dropdown hanya menutup daftarnya, bukan seluruh popup.
            if ((e.target as HTMLElement | null)?.closest?.("[data-search-select]")) e.preventDefault();
            else onEscapeKeyDown?.(e);
          }}
        >
          {/* Mobile bottom-sheet drag handle */}
          {resizable && (
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="Ubah tinggi popup"
              tabIndex={0}
              data-resize-handle="mobile-sheet"
              onPointerDown={startMobileResize}
              onDoubleClick={resetSize}
              onKeyDown={handleMobileKeyDown}
              className="sm:hidden shrink-0 flex items-center justify-center pt-2.5 pb-1.5 cursor-ns-resize touch-none select-none focus:outline-none"
            >
              <span
                className={cn(
                  "h-1.5 w-10 rounded-full transition-colors",
                  activeDirection === "mobile-sheet"
                    ? "bg-brand-primary"
                    : "bg-border hover:bg-muted-foreground/40"
                )}
              />
            </div>
          )}

          {/* Inner scrollable content container */}
          <div
            data-dialog-scroll-body
            className={cn(
              "flex-1 min-h-0 min-w-0 grid grid-cols-[minmax(0,1fr)] content-start gap-4 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6 sm:pb-6",
              resizable && "pt-2.5 sm:pt-6",
              innerClasses
            )}
          >
            {children}
          </div>

          {/* Top-right window action buttons (never CSS-hidden to preserve bounds checks) */}
          {showActionButtons && (
            <div
              className={cn(
                "absolute right-2.5 sm:right-3.5 z-30 flex items-center gap-1",
                resizable ? "top-[26px] sm:top-3.5" : "top-3 sm:top-4"
              )}
            >
              {resizable && hasCustomSize && !isMaximized && (
                <button
                  type="button"
                  onClick={resetSize}
                  aria-label="Reset ukuran popup"
                  title="Reset ukuran default"
                  className="h-8 w-8 sm:h-7 sm:w-7 flex items-center justify-center rounded-md bg-white/85 backdrop-blur-xs text-muted-foreground opacity-80 ring-offset-background transition-all hover:opacity-100 hover:bg-accent hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}

              {effectiveShowMaximize && (
                <button
                  type="button"
                  onClick={minimize}
                  aria-label="Perkecil popup"
                  title="Perkecil (minimize)"
                  className="h-8 w-8 sm:h-7 sm:w-7 flex items-center justify-center rounded-md bg-white/85 backdrop-blur-xs text-muted-foreground opacity-80 ring-offset-background transition-all hover:opacity-100 hover:bg-accent hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
              )}

              {effectiveShowMaximize && (
                <button
                  type="button"
                  onClick={toggleMaximize}
                  aria-label={
                    isMaximized ? "Kembalikan ukuran popup" : "Perbesar popup"
                  }
                  title={isMaximized ? "Kembalikan ukuran" : "Perbesar popup"}
                  className="h-8 w-8 sm:h-7 sm:w-7 flex items-center justify-center rounded-md bg-white/85 backdrop-blur-xs text-muted-foreground opacity-80 ring-offset-background transition-all hover:opacity-100 hover:bg-accent hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 cursor-pointer"
                >
                  {isMaximized ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                </button>
              )}

              {!hideCloseButton && (
                <DialogPrimitive.Close className="h-8 w-8 sm:h-7 sm:w-7 flex items-center justify-center rounded-md bg-white/85 backdrop-blur-xs opacity-80 ring-offset-background transition-all hover:opacity-100 hover:bg-accent focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 disabled:pointer-events-none cursor-pointer">
                  <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                  <span className="sr-only">Close</span>
                </DialogPrimitive.Close>
              )}
            </div>
          )}

          {/* Desktop resize handles (strictly inside dialog border box) */}
          {resizable &&
            DESKTOP_RESIZE_HANDLES.map((handle) => {
              const isSe = handle.dir === "se";
              const isActive = activeDirection === handle.dir;
              return (
                <div
                  key={handle.dir}
                  data-resize-handle={handle.dir}
                  role={isSe ? "separator" : undefined}
                  tabIndex={isSe ? 0 : undefined}
                  aria-label={handle.label}
                  aria-hidden={!isSe ? true : undefined}
                  onPointerDown={(e) => startDesktopResize(handle.dir, e)}
                  onDoubleClick={resetSize}
                  onKeyDown={isSe ? handleDesktopKeyDown : undefined}
                  className={cn(
                    "hidden sm:block absolute z-20 touch-none select-none transition-colors",
                    handle.className,
                    isSe && "sm:flex",
                    isActive && !isSe && "bg-brand-primary/40",
                    isActive && isSe && "text-brand-primary"
                  )}
                >
                  {isSe && (
                    <svg
                      viewBox="0 0 12 12"
                      className="h-3 w-3 pointer-events-none"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="M10.5 3.5L3.5 10.5" />
                      <path d="M10.5 7.5L7.5 10.5" />
                    </svg>
                  )}
                </div>
              );
            })}

          {/* Live size indicator badge during active resize */}
          {isResizing && liveSize && (
            <div
              aria-live="polite"
              className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-40 pointer-events-none rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[11px] font-mono text-white shadow-md whitespace-nowrap"
            >
              {isMobile
                ? `${liveSize.height}px`
                : `${liveSize.width} × ${liveSize.height}`}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPortal>
      </React.Activity>
      </>
    );
  }
);
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    data-dialog-header
    className={cn(
      "flex flex-col space-y-1.5 text-center sm:text-left min-w-0",
      className
    )}
    {...props}
  />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2 min-w-0",
      className
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-lg font-semibold leading-none tracking-tight text-foreground",
      className
    )}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
