export const PRINT_EVENT = "erp:print";

/**
 * Call before printing from an iframe or popup window: their `beforeprint`
 * never reaches the main window, so ClientCrudTracker would miss the print.
 */
export function notifyPrint(title?: string) {
  window.dispatchEvent(new CustomEvent(PRINT_EVENT, { detail: title }));
}
