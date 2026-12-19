import { test, expect, type Page } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3001";

async function mockPurchaseRequestPage(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("one_erp_token", "test");
    localStorage.setItem(
      "one_erp_user",
      JSON.stringify({ id: "test", name: "Test", role: "admin" })
    );
  });

  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const data = path.endsWith("/auth/me")
      ? { user: { id: "test", name: "Test", role: "admin" } }
      : path.endsWith("/products")
        ? [
            {
              id: "p1",
              name: "Sample Product for Resize Testing",
              sku: "SKU-RSZ",
            },
          ]
        : [];
    await route.fulfill({ json: { success: true, data } });
  });
}

async function getDialogBounds(page: Page) {
  return page.getByRole("dialog").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
      fits:
        r.left >= -1 &&
        r.right <= window.innerWidth + 1 &&
        r.top >= -1 &&
        r.bottom <= window.innerHeight + 1,
      overflow: el.scrollWidth > el.clientWidth + 1,
      fieldsFit: Array.from(el.querySelectorAll("input,select,button")).every(
        (field) => {
          const f = field.getBoundingClientRect();
          return f.left >= r.left - 1 && f.right <= r.right + 1;
        }
      ),
    };
  });
}

test("GlobalModal can be resized, maximized, restored, and reset on desktop 1440x900", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockPurchaseRequestPage(page);

  await page.goto(`${BASE_URL}/procurement/purchase-requests`, {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("button", { name: "Ajukan Permintaan Pembelian" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("data-dialog-resizable", "true");

  const initial = await getDialogBounds(page);
  expect(initial.fits).toBe(true);
  expect(initial.overflow).toBe(false);
  expect(initial.fieldsFit).toBe(true);

  // Drag right edge ('e') outward to widen
  const eHandle = dialog.locator('[data-resize-handle="e"]');
  const eBox = await eHandle.boundingBox();
  expect(eBox).not.toBeNull();
  if (!eBox) return;

  await page.mouse.move(eBox.x + eBox.width / 2, eBox.y + eBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(eBox.x + eBox.width / 2 + 80, eBox.y + eBox.height / 2, {
    steps: 5,
  });
  await page.mouse.up();

  const afterWiden = await getDialogBounds(page);
  expect(afterWiden.width).toBeGreaterThan(initial.width + 100);
  expect(afterWiden.fits).toBe(true);
  expect(afterWiden.overflow).toBe(false);
  expect(afterWiden.fieldsFit).toBe(true);

  // Drag bottom-right corner ('se') to resize both width and height
  const seHandle = dialog.locator('[data-resize-handle="se"]');
  const seBox = await seHandle.boundingBox();
  expect(seBox).not.toBeNull();
  if (!seBox) return;

  await page.mouse.move(seBox.x + seBox.width / 2, seBox.y + seBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    seBox.x + seBox.width / 2 - 60,
    seBox.y + seBox.height / 2 - 50,
    { steps: 5 }
  );
  await page.mouse.up();

  const afterCorner = await getDialogBounds(page);
  expect(afterCorner.width).toBeLessThan(afterWiden.width - 50);
  expect(afterCorner.fits).toBe(true);
  expect(afterCorner.overflow).toBe(false);
  expect(afterCorner.fieldsFit).toBe(true);

  // Maximize button
  const maxBtn = dialog.getByRole("button", { name: "Perbesar popup" });
  await expect(maxBtn).toBeVisible();
  await maxBtn.click();
  await expect(dialog).toHaveAttribute("data-dialog-maximized", "true");

  const maximized = await getDialogBounds(page);
  expect(maximized.width).toBeGreaterThanOrEqual(1400);
  expect(maximized.height).toBeGreaterThanOrEqual(860);
  expect(maximized.fits).toBe(true);

  // Restore button
  const restoreBtn = dialog.getByRole("button", {
    name: "Kembalikan ukuran popup",
  });
  await expect(restoreBtn).toBeVisible();
  await restoreBtn.click();
  await expect(dialog).toHaveAttribute("data-dialog-maximized", "false");

  // Reset button returns to default size
  const resetBtn = dialog.getByRole("button", { name: "Reset ukuran popup" });
  await expect(resetBtn).toBeVisible();
  await resetBtn.click();

  const afterReset = await getDialogBounds(page);
  expect(Math.abs(afterReset.width - initial.width)).toBeLessThanOrEqual(2);
  expect(afterReset.fits).toBe(true);
  expect(afterReset.overflow).toBe(false);
  expect(afterReset.fieldsFit).toBe(true);
});

test("GlobalModal bottom sheet is responsive and height-adjustable on smartphone 390x844", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockPurchaseRequestPage(page);

  await page.goto(`${BASE_URL}/procurement/purchase-requests`, {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("button", { name: "Ajukan Permintaan Pembelian" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  const initial = await getDialogBounds(page);
  expect(initial.fits).toBe(true);
  expect(initial.overflow).toBe(false);
  expect(initial.fieldsFit).toBe(true);
  expect(initial.width).toBeGreaterThanOrEqual(388);

  const pageOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1
  );
  expect(pageOverflow).toBe(true);

  // Drag mobile bottom-sheet handle down to shrink height
  const mobileHandle = dialog.locator('[data-resize-handle="mobile-sheet"]');
  await expect(mobileHandle).toBeVisible();
  const hBox = await mobileHandle.boundingBox();
  expect(hBox).not.toBeNull();
  if (!hBox) return;

  await page.mouse.move(hBox.x + hBox.width / 2, hBox.y + hBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    hBox.x + hBox.width / 2,
    hBox.y + hBox.height / 2 + 180,
    { steps: 6 }
  );
  await page.mouse.up();

  const afterDrag = await getDialogBounds(page);
  expect(afterDrag.height).toBeLessThan(initial.height - 100);
  expect(afterDrag.fits).toBe(true);
  expect(afterDrag.overflow).toBe(false);
  expect(afterDrag.fieldsFit).toBe(true);

  // Maximize & restore on mobile
  const maxBtn = dialog.getByRole("button", { name: "Perbesar popup" });
  await maxBtn.click();
  await expect(dialog).toHaveAttribute("data-dialog-maximized", "true");

  const maximized = await getDialogBounds(page);
  expect(maximized.height).toBeGreaterThanOrEqual(820);
  expect(maximized.fits).toBe(true);

  await dialog.getByRole("button", { name: "Kembalikan ukuran popup" }).click();
  await expect(dialog).toHaveAttribute("data-dialog-maximized", "false");
});
