"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  Loader2,
  Trash2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  useModalStore,
  type ConfirmModalOptions,
  type AlertModalOptions,
  type PromptModalOptions,
  type CustomModalOptions,
  type ModalVariant,
  type GlobalModalSize,
} from "@/stores/modal-store";
import { cn } from "@/lib/utils";

export type {
  ModalVariant,
  GlobalModalSize,
  ConfirmModalOptions,
  AlertModalOptions,
  PromptModalOptions,
  CustomModalOptions,
};

const SIZE_CLASSES: Record<GlobalModalSize, string> = {
  xs: "sm:max-w-xs",
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
  xl: "sm:max-w-xl",
  "2xl": "sm:max-w-2xl",
  "3xl": "sm:max-w-3xl",
  "4xl": "sm:max-w-4xl",
  "5xl": "sm:max-w-5xl",
  full: "sm:max-w-[calc(100vw-2rem)]",
};

export interface GlobalModalProps {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  size?: GlobalModalSize;
  dismissible?: boolean;
  hideCloseButton?: boolean;
  hideHeader?: boolean;
  resizable?: boolean;
  showMaximizeButton?: boolean;
  minWidth?: number;
  minHeight?: number;
  defaultMaximized?: boolean;
  persistSizeKey?: string;
  contentClassName?: string;
  bodyClassName?: string;
  overlayClassName?: string;
  children?: React.ReactNode;
}

/**
 * Unified declarative modal popup wrapper built on top of the global Dialog primitive.
 * Provides consistent sizing, overlay, header/footer layout, interactive resizing,
 * maximize/restore controls, and dismissible controls.
 */
export function GlobalModal({
  open,
  onOpenChange,
  title,
  description,
  icon,
  header,
  footer,
  size = "md",
  dismissible = true,
  hideCloseButton,
  hideHeader = false,
  resizable = true,
  showMaximizeButton,
  minWidth,
  minHeight,
  defaultMaximized = false,
  persistSizeKey,
  contentClassName,
  bodyClassName,
  overlayClassName,
  children,
}: GlobalModalProps) {
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !dismissible) return;
    onOpenChange?.(nextOpen);
  };

  const effectiveHideClose = hideCloseButton ?? !dismissible;
  const effectiveShowMaximize =
    showMaximizeButton ?? (resizable && !hideHeader && !effectiveHideClose);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        overlayClassName={overlayClassName}
        hideCloseButton={effectiveHideClose}
        resizable={resizable}
        showMaximizeButton={effectiveShowMaximize}
        minWidth={minWidth}
        minHeight={minHeight}
        defaultMaximized={defaultMaximized}
        persistSizeKey={persistSizeKey}
        onEscapeKeyDown={(e) => {
          if (!dismissible) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (!dismissible) e.preventDefault();
        }}
        className={cn(SIZE_CLASSES[size], contentClassName)}
      >
        {hideHeader ? (
          <div className="sr-only">
            <DialogTitle>{title ?? "Dialog"}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </div>
        ) : header !== undefined ? (
          header
        ) : (title || description || icon) ? (
          <DialogHeader className="text-left space-y-1">
            <div className={cn("flex items-start gap-3", !icon && "block")}>
              {icon && <div className="shrink-0 mt-0.5">{icon}</div>}
              <div className="min-w-0 flex-1 space-y-1">
                {title && <DialogTitle>{title}</DialogTitle>}
                {description && <DialogDescription>{description}</DialogDescription>}
              </div>
            </div>
          </DialogHeader>
        ) : null}

        {children && <div data-global-modal-body className={cn("min-w-0", bodyClassName)}>{children}</div>}

        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Hook to trigger a confirmation modal.
 * Returns a promise resolving to `true` if confirmed, or `false` if cancelled/closed.
 */
export function useConfirm() {
  const confirm = useModalStore((s) => s.confirm);
  return React.useCallback(
    (options: string | ConfirmModalOptions) => confirm(options),
    [confirm]
  );
}

/** Konfirmasi seragam sebelum menghapus data. */
export function useConfirmDelete() {
  const confirm = useConfirm();
  return React.useCallback(
    (what: string) =>
      confirm({
        title: `Hapus ${what}`,
        message: `Apakah Anda yakin ingin menghapus ${what} ini? Data yang dihapus tidak bisa dikembalikan.`,
        confirmText: "Hapus",
        variant: "destructive",
      }),
    [confirm]
  );
}

/**
 * Hook to trigger an alert/notification modal.
 * Returns a promise resolving when dismissed.
 */
export function useAlert() {
  const alertFn = useModalStore((s) => s.alert);
  return React.useCallback(
    (options: string | AlertModalOptions) => alertFn(options),
    [alertFn]
  );
}

/**
 * Hook to trigger a prompt modal for user input / reason / notes.
 * Returns a promise resolving to the string entered, or `null` if cancelled.
 */
export function usePrompt() {
  const promptFn = useModalStore((s) => s.prompt);
  return React.useCallback(
    (options: string | PromptModalOptions) => promptFn(options),
    [promptFn]
  );
}

/**
 * Unified hook for confirm, alert, prompt, and custom global modals.
 */
export function useGlobalModal() {
  const confirm = useConfirm();
  const alert = useAlert();
  const prompt = usePrompt();
  const openModal = useModalStore((s) => s.openModal);
  const close = useModalStore((s) => s.close);

  return { confirm, alert, prompt, openModal, close };
}

/**
 * Backward-compatible alias for useGlobalModal.
 */
export function useConfirmModal() {
  const confirm = useConfirm();
  const alert = useAlert();
  const prompt = usePrompt();
  const close = useModalStore((s) => s.close);

  return { confirm, alert, prompt, close };
}

/**
 * Direct imperative helper functions (usable outside React components, e.g. print utilities).
 */
export const confirmModal = (options: string | ConfirmModalOptions) =>
  useModalStore.getState().confirm(options);

export const alertModal = (options: string | AlertModalOptions) =>
  useModalStore.getState().alert(options);

export const promptModal = (options: string | PromptModalOptions) =>
  useModalStore.getState().prompt(options);

export const openGlobalModal = (options: CustomModalOptions) =>
  useModalStore.getState().openModal(options);

export const closeGlobalModal = (result?: boolean) =>
  useModalStore.getState().close(result);

function getVariantIcon(variant: ModalVariant, message?: React.ReactNode) {
  if (variant === "destructive") {
    const isDelete =
      typeof message === "string" && /(hapus|delete|remove)/i.test(message);
    return isDelete ? (
      <Trash2 className="h-6 w-6 text-rose-600" />
    ) : (
      <AlertTriangle className="h-6 w-6 text-rose-600" />
    );
  }
  if (variant === "warning") {
    return <AlertTriangle className="h-6 w-6 text-amber-600" />;
  }
  if (variant === "success") {
    return <CheckCircle2 className="h-6 w-6 text-emerald-600" />;
  }
  if (variant === "info") {
    return <Info className="h-6 w-6 text-blue-600" />;
  }
  return <HelpCircle className="h-6 w-6 text-brand-primary" />;
}

function getIconContainerClasses(variant: ModalVariant) {
  switch (variant) {
    case "destructive":
      return "bg-rose-50 border-rose-200/70 ring-4 ring-rose-50/60";
    case "warning":
      return "bg-amber-50 border-amber-200/70 ring-4 ring-amber-50/60";
    case "success":
      return "bg-emerald-50 border-emerald-200/70 ring-4 ring-emerald-50/60";
    case "info":
      return "bg-blue-50 border-blue-200/70 ring-4 ring-blue-50/60";
    default:
      return "bg-brand-tint border-brand-primary/20 ring-4 ring-brand-tint/60";
  }
}

/**
 * Global imperative modal host rendered once at the root layout level.
 * Stacks above nested declarative modals (`z-[60]`).
 */
export function GlobalModalHost() {
  const {
    isOpen,
    type,
    title,
    message,
    description,
    confirmText,
    cancelText,
    variant,
    icon,
    isLoading,
    promptValue,
    promptPlaceholder,
    promptInputType,
    promptRequired,
    customSize,
    customContent,
    customFooter,
    customDismissible,
    customContentClassName,
    customResizable,
    customDefaultMaximized,
    customMinWidth,
    customMinHeight,
    customPersistSizeKey,
    setPromptValue,
    onConfirmAction,
    close,
    setLoading,
  } = useModalStore();

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      if (type === "custom" && !customDismissible) return;
      if (!isLoading) close(false);
    }
  };

  const handleConfirm = async () => {
    if (isLoading) return;
    if (type === "prompt" && promptRequired && !promptValue.trim()) return;

    if (onConfirmAction) {
      try {
        setLoading(true);
        await onConfirmAction();
        close(true);
      } catch (err) {
        setLoading(false);
        throw err;
      }
    } else {
      close(true);
    }
  };

  const handleCancel = () => {
    if (isLoading) return;
    close(false);
  };

  if (type === "custom") {
    return (
      <GlobalModal
        open={isOpen}
        onOpenChange={handleOpenChange}
        title={title}
        description={description}
        icon={icon}
        footer={customFooter}
        size={customSize}
        dismissible={customDismissible}
        resizable={customResizable}
        defaultMaximized={customDefaultMaximized}
        minWidth={customMinWidth}
        minHeight={customMinHeight}
        persistSizeKey={customPersistSizeKey}
        overlayClassName="z-[60]"
        contentClassName={cn("z-[60]", customContentClassName)}
      >
        {customContent}
      </GlobalModal>
    );
  }

  const defaultIcon = getVariantIcon(variant, message);

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent
        overlayClassName="z-[60]"
        resizable={false}
        className="z-[60] sm:max-w-md p-5 sm:p-6 sm:rounded-2xl border border-border shadow-2xl gap-5"
        onEscapeKeyDown={(e) => {
          if (isLoading) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (isLoading) e.preventDefault();
        }}
      >
        <div className="flex items-start gap-4">
          <div
            className={cn(
              "flex-shrink-0 flex items-center justify-center w-12 h-12 rounded-xl border transition-all",
              getIconContainerClasses(variant)
            )}
          >
            {icon ?? defaultIcon}
          </div>

          <div className="flex-1 min-w-0 pt-0.5">
            <DialogHeader className="text-left space-y-1">
              <DialogTitle className="text-base font-semibold text-foreground tracking-tight">
                {title}
              </DialogTitle>
              <DialogDescription className="text-sm text-foreground/80 font-normal leading-relaxed">
                {message}
              </DialogDescription>
            </DialogHeader>

            {description && (
              <div className="mt-2 text-xs text-muted-foreground/90 leading-relaxed bg-muted/50 p-2.5 rounded-lg border border-border/40">
                {description}
              </div>
            )}
          </div>
        </div>

        {type === "prompt" && (
          <div className="space-y-1.5 pt-1">
            {promptInputType === "textarea" ? (
              <Textarea
                rows={3}
                placeholder={promptPlaceholder || "Tuliskan keterangan..."}
                value={promptValue}
                onChange={(e) => setPromptValue(e.target.value)}
                disabled={isLoading}
                autoFocus
                className="text-sm bg-white border-border focus-visible:ring-brand-primary/30"
              />
            ) : (
              <Input
                type="text"
                placeholder={promptPlaceholder || "Tuliskan keterangan..."}
                value={promptValue}
                onChange={(e) => setPromptValue(e.target.value)}
                disabled={isLoading}
                autoFocus
                className="text-sm bg-white border-border focus-visible:ring-brand-primary/30"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleConfirm();
                  }
                }}
              />
            )}
            {promptRequired && !promptValue.trim() && (
              <p className="text-xs text-rose-500 font-medium">Bidang ini wajib diisi.</p>
            )}
          </div>
        )}

        <DialogFooter className="flex-row sm:justify-end gap-2 pt-2 border-t border-border/50">
          {(type === "confirm" || type === "prompt") && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCancel}
              disabled={isLoading}
              className="flex-1 sm:flex-initial h-9 px-4 font-medium"
            >
              {cancelText || "Batal"}
            </Button>
          )}

          <Button
            type="button"
            variant={variant === "destructive" ? "destructive" : "default"}
            size="sm"
            onClick={handleConfirm}
            disabled={
              isLoading ||
              (type === "prompt" && promptRequired && !promptValue.trim())
            }
            className={cn(
              "flex-1 sm:flex-initial h-9 px-4 font-medium transition-all",
              variant === "warning" &&
                "bg-amber-600 hover:bg-amber-700 text-white shadow-sm shadow-amber-600/20",
              variant === "info" &&
                "bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20"
            )}
            autoFocus={type !== "prompt"}
          >
            {isLoading && <Loader2 className="w-4 h-4 animate-spin mr-1.5" />}
            {confirmText ||
              (type === "alert"
                ? "Mengerti"
                : type === "prompt"
                ? "Simpan"
                : "Lanjutkan")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Root provider component that mounts the global modal host and bridges any fallback `window.alert`.
 */
export function GlobalModalProvider({
  children,
  interceptWindowAlert = true,
}: {
  children: React.ReactNode;
  interceptWindowAlert?: boolean;
}) {
  React.useEffect(() => {
    if (!interceptWindowAlert || typeof window === "undefined") return;

    const originalAlert = window.alert;
    window.alert = (message?: unknown) => {
      alertModal(String(message ?? ""));
    };

    return () => {
      window.alert = originalAlert;
    };
  }, [interceptWindowAlert]);

  return (
    <>
      {children}
      <GlobalModalHost />
    </>
  );
}

/**
 * Declarative confirmation dialog for components that prefer local controlled state.
 */
export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  message: React.ReactNode;
  description?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  variant?: ModalVariant;
  icon?: React.ReactNode;
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title = "Konfirmasi",
  message,
  description,
  confirmText = "Lanjutkan",
  cancelText = "Batal",
  variant = "default",
  icon,
  isLoading = false,
  onConfirm,
}: ConfirmDialogProps) {
  const defaultIcon = getVariantIcon(variant, message);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent resizable={false} className="sm:max-w-md p-5 sm:p-6 sm:rounded-2xl border border-border shadow-2xl gap-5">
        <div className="flex items-start gap-4">
          <div
            className={cn(
              "flex-shrink-0 flex items-center justify-center w-12 h-12 rounded-xl border transition-all",
              getIconContainerClasses(variant)
            )}
          >
            {icon ?? defaultIcon}
          </div>

          <div className="flex-1 min-w-0 pt-0.5">
            <DialogHeader className="text-left space-y-1">
              <DialogTitle className="text-base font-semibold text-foreground tracking-tight">
                {title}
              </DialogTitle>
              <DialogDescription className="text-sm text-foreground/80 font-normal leading-relaxed">
                {message}
              </DialogDescription>
            </DialogHeader>

            {description && (
              <div className="mt-2 text-xs text-muted-foreground/90 leading-relaxed bg-muted/50 p-2.5 rounded-lg border border-border/40">
                {description}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="flex-row sm:justify-end gap-2 pt-2 border-t border-border/50">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
            className="flex-1 sm:flex-initial h-9 px-4 font-medium"
          >
            {cancelText}
          </Button>

          <Button
            type="button"
            variant={variant === "destructive" ? "destructive" : "default"}
            size="sm"
            onClick={onConfirm}
            disabled={isLoading}
            className={cn(
              "flex-1 sm:flex-initial h-9 px-4 font-medium transition-all",
              variant === "warning" &&
                "bg-amber-600 hover:bg-amber-700 text-white shadow-sm shadow-amber-600/20",
              variant === "info" &&
                "bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20"
            )}
          >
            {isLoading && <Loader2 className="w-4 h-4 animate-spin mr-1.5" />}
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const ConfirmModal = GlobalModalHost;
export const ConfirmModalProvider = GlobalModalProvider;

export {
  DialogHeader as GlobalModalHeader,
  DialogTitle as GlobalModalTitle,
  DialogDescription as GlobalModalDescription,
  DialogFooter as GlobalModalFooter,
};
