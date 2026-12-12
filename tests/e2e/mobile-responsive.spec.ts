import { test, expect, type Page } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3001";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800, isMobile: true },
  { name: "mobile-390", width: 390, height: 844, isMobile: true },
  { name: "tablet-768", width: 768, height: 1024, isMobile: false },
  { name: "desktop-1440", width: 1440, height: 900, isMobile: false },
];

const ROUTES = [
  "/dashboard",
  "/approvals",
  "/reports/center",
  "/finance/reports",
  "/finance/general-ledger",
  "/sales/sales-orders",
  "/sales/invoices",
  "/procurement/purchase-orders",
  "/inventory/stock",
  "/hrm/dashboard",
  "/manufacturing/dashboard",
  "/crm/whatsapp",
  "/pos",
  "/projects/kanban",
  "/login",
];

async function setupMockSession(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("one_erp_token", "eyJhbGciOiJIUzI1NiJ9.eyJ0ZW5hbnRJZCI6InQxIn0.sig");
    localStorage.setItem(
      "one_erp_user",
      JSON.stringify({ id: "u1", name: "Owner Test", email: "owner@manna.id", role: "admin" })
    );
    localStorage.setItem(
      "one_erp_company",
      JSON.stringify({ id: "t1", name: "PT Manna", code: "MNA" })
    );
  });

  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;

    if (path.endsWith("/auth/me")) {
      return route.fulfill({
        json: {
          success: true,
          data: {
            user: { id: "u1", name: "Owner Test", email: "owner@manna.id", role: "admin" },
            company: { id: "t1", name: "PT Manna", code: "MNA" },
          },
        },
      });
    }

    if (path.endsWith("/approvals/pending")) {
      return route.fulfill({
        json: {
          success: true,
          data: [
            {
              id: "apr-1",
              workflowId: "wf-1",
              documentType: "sales_order",
              documentId: "so-1",
              documentNumber: "SO-2026-001",
              amount: 12500000,
              requesterName: "Budi Santoso",
              status: "pending",
              currentLevel: 1,
              steps: [{ id: "st-1", levelOrder: 1, approverRole: "Owner", status: "pending" }],
              createdAt: "2026-12-10T08:00:00Z",
            },
          ],
        },
      });
    }

    if (path.endsWith("/sales/orders") || path.endsWith("/sales-orders")) {
      return route.fulfill({
        json: {
          success: true,
          data: [
            {
              id: "so-1",
              orderNumber: "SO-2026-001",
              customerName: "PT Sumber Makmur",
              orderDate: "2026-12-10",
              totalAmount: 12500000,
              status: "pending",
              paymentStatus: "unpaid",
            },
          ],
          meta: { page: 1, perPage: 20, total: 1, totalPages: 1 },
        },
      });
    }

    if (path.endsWith("/finance/general-ledger")) {
      return route.fulfill({
        json: {
          success: true,
          data: { accounts: [] },
        },
      });
    }

    if (path.endsWith("/hrm/dashboard")) {
      return route.fulfill({
        json: {
          success: true,
          data: {
            asOf: "2026-12-13",
            headcount: 42,
            newJoiners30d: 2,
            presentToday: 40,
            lateToday: 1,
            notClockedInYet: 1,
            pending: { total: 3, leaves: 2, overtime: 1, advances: 0 },
            overtimeHoursMonth: 18,
            lateIncidentsMonth: 4,
            byDepartment: [{ name: "Produksi", count: 22 }],
            byContract: [{ name: "Tetap", count: 35 }],
            byStatus: [{ name: "Aktif", count: 42 }],
            expiringDocuments: [],
          },
        },
      });
    }

    if (path.endsWith("/manufacturing/dashboard")) {
      return route.fulfill({
        json: {
          success: true,
          data: {
            activeBoms: 12,
            unitsCompletedThisMonth: 1240,
            ordersByStatus: { in_progress: 3, planned: 2 },
            upcomingOrders: [],
          },
        },
      });
    }

    return route.fulfill({
      json: { success: true, data: [] },
    });
  });
}

for (const vp of VIEWPORTS) {
  test.describe(`Responsive layout @ ${vp.name} (${vp.width}x${vp.height})`, () => {
    for (const routePath of ROUTES) {
      test(`${routePath} has no horizontal page overflow`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await setupMockSession(page);

        await page.goto(`${BASE_URL}${routePath}`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(450);

        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));

        expect(
          metrics.scrollWidth,
          `${routePath} overflowed at ${vp.width}px (${metrics.scrollWidth} > ${metrics.innerWidth})`
        ).toBeLessThanOrEqual(metrics.innerWidth + 1);
      });
    }
  });
}

test("Mobile bottom nav and drawer navigation work cleanly at 390px and hide bottom nav at 1440px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setupMockSession(page);
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: "domcontentloaded" });

  const mobileNav = page.locator('nav[aria-label="Mobile navigation"]');
  await expect(mobileNav).toBeVisible();

  const toggleBtn = page.locator('button[aria-label="Toggle navigation"]');
  await expect(toggleBtn).toBeVisible();
  await toggleBtn.click();

  const closeBtn = page.locator('aside button[aria-label*="Tutup"], aside button[aria-label*="Close"]');
  await expect(closeBtn).toBeVisible();
  await closeBtn.click();

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(mobileNav).toBeHidden();
});
