import { expect, type Page, test } from "@playwright/test";

/**
 * J-03 and J-08 (plan v3 §21.2): filters and sort live in the URL, the
 * product page works, and unknown URLs show the branded not-found pages.
 */

// Print browser crashes so a failure shows its cause.
test.beforeEach(({ page }) => {
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(`HTTP ${r.status()} ${r.request().method()} ${r.url()}`);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(`CONSOLE ${page.url()}: ${m.text().slice(0, 500)}`);
  });
  page.on("pageerror", (e) =>
    console.log(`PAGEERROR ${page.url()}: ${e.message}
${e.stack ?? ""}`),
  );
});

/** Open the shop and wait until filters respond (after the page is interactive). */
async function openShop(page: Page, url = "/shop") {
  await page.goto(url);
  await expect(page.locator("[data-shop-ready]")).toBeVisible();
}

/** On phones the filters sit in a bottom sheet. */
async function filters(page: Page) {
  const button = page.getByRole("button", { name: /^Filters/ });
  if (await button.isVisible()) {
    await button.click();
    return page.getByRole("dialog", { name: "Filters" });
  }
  return page.getByRole("complementary", { name: "Filters" });
}

async function closeFilters(page: Page) {
  const show = page.getByRole("button", { name: /^Show \d+ results?/ });
  if (await show.isVisible()) await show.click();
}

/** Next keeps the previous page mounted but hidden, so scope to what's visible. */
const main = (page: Page) => page.locator("main").filter({ visible: true });

const firstCardName = (page: Page) =>
  main(page).getByTestId("product-card").first().getByRole("heading").innerText();

test("home links to a fruit type, and the shop shows it filtered", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: /^Citrus/ }).click();
  await expect(page).toHaveURL(/\/shop\?cat=citrus$/);
  await expect(page.getByTestId("result-count")).toHaveText("5 products");
  await expect(page.getByRole("button", { name: "Remove filter: Citrus" })).toBeVisible();
});

test("filters and sort are saved in the URL, shareable, and Back undoes the last one", async ({
  page,
  context,
}) => {
  await openShop(page);
  await expect(page.getByTestId("result-count")).toHaveText("40 products");

  let panel = await filters(page);
  await panel.getByRole("radio", { name: "Local" }).click();
  await panel.getByRole("switch", { name: /In stock/ }).check();
  await closeFilters(page);
  await page.getByLabel("Sort").selectOption("price-asc");

  await expect(page).toHaveURL(/origin=local/);
  await expect(page).toHaveURL(/stock=1/);
  await expect(page).toHaveURL(/sort=price-asc/);
  const count = await page.getByTestId("result-count").innerText();
  const first = await firstCardName(page);

  // Same link in a new tab shows the same list in the same order.
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other.getByTestId("result-count")).toHaveText(count);
  expect(await firstCardName(other)).toBe(first);
  await other.close();

  // Back removes only the sort.
  await page.goBack();
  await expect(page).not.toHaveURL(/sort=/);
  await expect(page).toHaveURL(/stock=1/);

  // Chips remove one filter at a time.
  await page.getByRole("button", { name: "Remove filter: In stock" }).click();
  await expect(page).not.toHaveURL(/stock=1/);
  await expect(page).toHaveURL(/origin=local/);
  panel = await filters(page);
  await expect(panel.getByRole("radio", { name: "Local" })).toHaveAttribute("aria-checked", "true");
});

test("search finds local names, and no results offers a way out", async ({ page }) => {
  await openShop(page);
  await page.getByRole("searchbox", { name: "Search fruit" }).fill("thambili");
  await expect(page).toHaveURL(/q=thambili/);
  await expect(page.getByTestId("result-count")).toHaveText("1 product");
  await expect(page.getByRole("heading", { name: "King coconut" })).toBeVisible();

  await page.getByRole("searchbox", { name: "Search fruit" }).fill("zzzz");
  await expect(page.getByRole("heading", { name: "No fruit matches" })).toBeVisible();
  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(page.getByTestId("result-count")).toHaveText("40 products");
});

test("product page: packs change the price, Shop stays highlighted", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await openShop(page);
  await page.getByRole("link", { name: "Gala apple" }).click();
  await expect(page).toHaveURL(/\/shop\/gala-apple$/);
  await expect(page.getByRole("heading", { level: 1, name: "Gala apple" })).toBeVisible();

  const product = main(page);
  await expect(product.getByTestId("price")).toHaveText("LKR 900");
  await expect(product.getByText("LKR 1,800 / kg")).toBeVisible();
  await product.getByRole("radio", { name: "1 kg" }).click();
  await expect(product.getByTestId("price")).toHaveText("LKR 1,700");
  await expect(product.getByText("LKR 1,700 / kg")).toBeVisible();

  // "Shop" in the header is the current section on a product page.
  const menu = page.getByRole("button", { name: "Open menu" });
  if (await menu.isVisible()) await menu.click();
  await expect(
    page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Shop" }),
  ).toHaveAttribute("aria-current", "page");
  if (await page.getByRole("dialog", { name: "Menu" }).isVisible()) {
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
    await expect(menu).toBeFocused();
  }

  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "More apples & pears" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("sold-out and coming-soon products cannot be ordered", async ({ page }) => {
  await page.goto("/shop/lemon");
  await expect(page.getByText("Sold out").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Order on WhatsApp" })).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Quantity" })).toHaveCount(0);

  await page.goto("/shop/raspberries");
  await expect(page.getByRole("paragraph").filter({ hasText: "Price coming soon" })).toBeVisible();
});

test("unknown product and unknown URL show friendly not-found pages", async ({ page }) => {
  await page.goto("/shop/does-not-exist");
  await expect(
    page.getByRole("heading", { name: "This fruit isn't available any more" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Browse fruit" }).click();
  await expect(page).toHaveURL(/\/shop$/);

  const res = await page.goto("/no-such-page");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "We couldn't find that page" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search fruit" }).fill("mango");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/shop\?q=mango/);
  await expect(page.getByRole("heading", { name: "TJC mango" })).toBeVisible();
});

test("footer links open the policy pages", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Footer" })
    .getByRole("link", { name: "Terms of sale" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Terms of sale" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Prices" })).toBeVisible();
});
