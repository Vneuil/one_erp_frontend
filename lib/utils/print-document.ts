import { notifyPrint } from "@/lib/utils/print-tracking";

export interface PrintDocumentOptions {
  title?: string;
  padding?: string;
  fontFamily?: string;
  pageSize?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function waitWithTimeout(promise: Promise<void>, ms: number): Promise<void> {
  return Promise.race([
    promise,
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, ms);
    }),
  ]);
}

function inlineBlobImage(img: HTMLImageElement): string | null {
  if (!img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) {
    return null;
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

/**
 * Prints a specific DOM element inside an isolated hidden same-origin iframe.
 * Isolating from the parent document avoids Radix Dialog focus/scroll-lock
 * (`body[data-scroll-locked]`), CSS `transform` fixed-position traps, and
 * dashboard chrome interference during `window.print()`.
 */
export async function printElementViaIframe(
  sourceEl: HTMLElement | null,
  options: PrintDocumentOptions = {}
): Promise<void> {
  if (!sourceEl || typeof window === "undefined") {
    window.print();
    return;
  }

  const {
    title = document.title || "Dokumen Cetak",
    padding = "10mm 14mm",
    fontFamily = "Arial, Helvetica, sans-serif",
    pageSize = "A4 portrait",
  } = options;

  const existing = document.getElementById("erp-print-iframe");
  if (existing) {
    existing.remove();
  }

  const iframe = document.createElement("iframe");
  iframe.id = "erp-print-iframe";
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText =
    "position: fixed; left: -10000px; top: 0; width: 794px; height: 1123px; border: 0; opacity: 0; pointer-events: none; z-index: -1;";
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument;
  const iframeWin = iframe.contentWindow;
  if (!iframeDoc || !iframeWin) {
    iframe.remove();
    window.print();
    return;
  }

  iframeDoc.open();
  iframeDoc.write(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head><body></body></html>`
  );
  iframeDoc.close();

  if (document.documentElement.className) {
    iframeDoc.documentElement.className = document.documentElement.className;
  }

  const stylesheetPromises: Promise<void>[] = [];
  const headNodes = Array.from(document.head.querySelectorAll('link[rel="stylesheet"], style'));
  for (const node of headNodes) {
    if (node.tagName === "LINK") {
      const srcLink = node as HTMLLinkElement;
      if (!srcLink.href) continue;
      const clonedLink = iframeDoc.createElement("link");
      clonedLink.rel = "stylesheet";
      clonedLink.href = srcLink.href;
      if (srcLink.media) clonedLink.media = srcLink.media;
      const loadPromise = new Promise<void>((resolve) => {
        clonedLink.addEventListener("load", () => resolve(), { once: true });
        clonedLink.addEventListener("error", () => resolve(), { once: true });
      });
      stylesheetPromises.push(waitWithTimeout(loadPromise, 3000));
      iframeDoc.head.appendChild(clonedLink);
    } else if (node.tagName === "STYLE") {
      const text = node.textContent || "";
      if (
        text.includes("data-scroll-locked") ||
        text.includes("erp-print-portal") ||
        text.includes("visibility: hidden")
      ) {
        continue;
      }
      const clonedStyle = iframeDoc.createElement("style");
      clonedStyle.textContent = text;
      iframeDoc.head.appendChild(clonedStyle);
    }
  }

  const overrideStyle = iframeDoc.createElement("style");
  overrideStyle.textContent = `
    @page {
      size: ${pageSize};
      margin: 0;
    }
    *, *::before, *::after {
      box-sizing: border-box;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      height: auto !important;
      min-height: 0 !important;
      overflow: visible !important;
      background: #ffffff !important;
      color: #000000 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .erp-iframe-print-sheet {
      width: 100% !important;
      max-width: none !important;
      min-height: 0 !important;
      margin: 0 !important;
      background: #ffffff !important;
      color: #000000 !important;
      box-shadow: none !important;
      border: none !important;
      overflow: visible !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
  `;
  iframeDoc.head.appendChild(overrideStyle);

  const sheet = iframeDoc.createElement("div");
  sheet.className = "erp-iframe-print-sheet";
  sheet.style.padding = padding;
  sheet.style.fontFamily = fontFamily;

  for (const child of Array.from(sourceEl.childNodes)) {
    sheet.appendChild(iframeDoc.importNode(child, true));
  }
  iframeDoc.body.appendChild(sheet);

  const sourceImgs = Array.from(sourceEl.querySelectorAll("img"));
  const clonedImgs = Array.from(sheet.querySelectorAll("img"));
  const imagePromises: Promise<void>[] = [];

  for (let i = 0; i < clonedImgs.length; i++) {
    const clonedImg = clonedImgs[i];
    const sourceImg = sourceImgs[i];
    const rawSrc = clonedImg.getAttribute("src") || "";

    if (sourceImg && (rawSrc.startsWith("blob:") || clonedImg.src.startsWith("blob:"))) {
      const dataUrl = inlineBlobImage(sourceImg);
      if (dataUrl) {
        clonedImg.src = dataUrl;
      }
    }

    if (!clonedImg.complete || clonedImg.naturalWidth === 0) {
      const imgPromise = new Promise<void>((resolve) => {
        clonedImg.addEventListener("load", () => resolve(), { once: true });
        clonedImg.addEventListener("error", () => resolve(), { once: true });
      });
      imagePromises.push(waitWithTimeout(imgPromise, 3000));
    }
  }

  await Promise.all([...stylesheetPromises, ...imagePromises]);

  await new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => resolve());
    });
  });

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    iframeWin.removeEventListener("afterprint", cleanup);
    window.removeEventListener("afterprint", cleanup);
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  iframeWin.addEventListener("afterprint", cleanup, { once: true });
  window.addEventListener("afterprint", cleanup, { once: true });
  window.setTimeout(cleanup, 60000);

  notifyPrint(title);
  iframeWin.focus();
  iframeWin.print();
}
