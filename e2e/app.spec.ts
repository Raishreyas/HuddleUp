import { expect, test } from "@playwright/test";

test.describe("HuddleUp E2E", () => {
  test("landing page renders without console or page errors", async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    const response = await page.goto("/");
    expect(response).not.toBeNull();
    expect(response?.status()).toBeLessThan(400);

    await expect(page.locator("header").getByText("HuddleUp")).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: /Premium Video Conferences/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Start a meeting/i }),
    ).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("mobile viewport renders landing and sign-in pages without horizontal overflow", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "mobile-chromium",
      "Mobile-only overflow check",
    );

    for (const route of ["/", "/sign-in"]) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));

      expect(innerWidth).toBeLessThanOrEqual(390);
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
    }
  });

  test("unauthenticated navigation to protected routes redirects to /sign-in", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/);

    await page.goto("/room/test-room-123");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("public /sign-in page renders without 500 error", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });

    const response = await page.goto("/sign-in");
    expect(response).not.toBeNull();
    expect(response?.status()).toBeLessThan(500);

    await expect(
      page.getByRole("heading", { level: 1, name: /Welcome back to HuddleUp/i }),
    ).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
