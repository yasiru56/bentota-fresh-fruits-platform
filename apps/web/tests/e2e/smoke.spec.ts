import { expect, test } from "@playwright/test";

/** Sprint 0 smoke test: the seeded catalogue reaches the page with no console errors. */
test.describe("smoke", () => {
  test("home links to the shop, and the shop lists seeded products", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.getByRole("link", { name: "Shop fresh fruit" }).click();

    await expect(page).toHaveURL(/\/shop$/);
    await expect(page.getByRole("heading", { level: 1, name: "Shop fresh fruit" })).toBeVisible();
    await expect(page.getByTestId("product-card").first()).toBeVisible();

    // States from the seed (plan v3 §16.3) are visible.
    await expect(page.getByText("Sold out").first()).toBeVisible();
    await expect(page.getByText("Price coming soon").first()).toBeVisible();
    await expect(page.getByText("In store only").first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("no sideways scroll on the shop page", async ({ page }) => {
    await page.goto("/shop");
    await expect(page.getByTestId("product-card").first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
