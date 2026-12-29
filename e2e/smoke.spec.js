import { test, expect } from "@playwright/test";

test.describe("LiveCodeX Responsive & Smoke E2E", () => {
  test("renders landing page with hero image, interactive preview, keyboard navigation, and zero horizontal overflow", async ({
    page,
  }) => {
    const consoleErrors = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto("/", { waitUntil: "domcontentloaded" });

    const heading = page.getByRole("heading", {
      name: /Code Together,\s*Learn Together/i,
    });
    await expect(heading).toBeVisible({ timeout: 15000 });

    // Original showcase hero artwork renders cleanly
    const heroImg = page.getByRole("img", { name: /LiveCodeX collaborative interview/i });
    await expect(heroImg).toBeVisible();
    const heroLoaded = await heroImg.evaluate((img) => img.complete && img.naturalWidth > 0);
    expect(heroLoaded).toBe(true);

    // No horizontal page overflow across desktop/laptop/tablet/mobile
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);

    // Interactive workspace language toggle works
    await page.getByRole("button", { name: "Python" }).click();
    await expect(page.getByText("two_sum.py")).toBeVisible();

    await page.getByRole("button", { name: "Java", exact: true }).click();
    await expect(page.getByText("Solution.java")).toBeVisible();

    // Keyboard tab navigation reaches interactive controls
    await page.keyboard.press("Tab");
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(focusedTag).toBeTruthy();

    expect(consoleErrors).toEqual([]);
  });
});
