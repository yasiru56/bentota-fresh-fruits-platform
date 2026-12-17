import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { withDb } from "./db";

/**
 * J-07 and the accessibility check (plan v3 §20–21): every public page passes
 * axe (WCAG 2.2 AA), and the contact form reaches Admin → Messages.
 */
const email = process.env.SEED_ADMIN_EMAIL ?? "";
const password = process.env.SEED_ADMIN_PASSWORD ?? "";
const SENDER = "E2E Contact";

test.describe.configure({ mode: "serial" });

test.afterAll(async () => {
  await withDb((db) =>
    db.query("delete from messages where name like $1", [`${SENDER}%`]).then(() => {}),
  );
});

const PAGES = [
  "/",
  "/shop",
  "/shop/gala-apple",
  "/checkout",
  "/baskets",
  "/store",
  "/about",
  "/contact",
  "/faq",
  "/policies/terms",
  "/no-such-page",
  "/admin/login",
];

for (const path of PAGES) {
  test(`no accessibility problems on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("main").first()).toBeVisible();
    // Let client parts (checkout, open-now badge) render first.
    await page.waitForLoadState("networkidle").catch(() => undefined);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .exclude("iframe") // the Google map is checked by Google
      .analyze();
    const summary = results.violations.map(
      (v) =>
        `${v.id} (${v.impact}): ${v.help} — ${v.nodes
          .map((n) => n.target.join(" "))
          .slice(0, 3)
          .join(" | ")}`,
    );
    expect(summary, summary.join("\n")).toEqual([]);
  });
}

test("each page has exactly one main heading", async ({ page }) => {
  for (const path of ["/", "/shop", "/baskets", "/store", "/about", "/contact", "/faq"]) {
    await page.goto(path);
    await expect(page.locator("h1"), path).toHaveCount(1);
  }
});

test("the contact form sends a message that staff can read", async ({ page }) => {
  test.skip(!email || !password, "Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD");
  const name = `${SENDER} ${Date.now()}`;

  await page.goto("/contact");
  await expect(page.locator("form[data-ready]")).toBeVisible();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Topic").selectOption("wholesale");
  await page.getByLabel("Mobile number").fill("077 555 0202");
  await page.getByLabel(/^Message/).fill("Do you sell boxes of oranges for a hotel?");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.waitForTimeout(3_200); // people take a few seconds; robots don't
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Your message is sent")).toBeVisible();
  await expect(page.getByTestId("message-ref")).toHaveText(/^MSG-\d{6}-\d{3}$/);

  await page.goto("/admin/login");
  await expect(page.locator("form[data-ready]")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Hello/ })).toBeVisible({
    timeout: 20_000,
  });
  await page.goto("/admin/messages");
  const card = page.getByRole("listitem").filter({ hasText: name });
  await expect(card).toContainText("Wholesale");
  await expect(card.getByRole("link", { name: "Reply on WhatsApp" })).toBeVisible();
  await card.getByRole("button", { name: "Mark as read" }).click();
  await expect(page.getByText("Marked as read.")).toBeVisible();
});

test("a form filled in too fast (like a robot) is refused", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.locator("form[data-ready]")).toBeVisible();
  await page.getByLabel("Your name").fill(`${SENDER} robot`);
  await page.getByLabel("Mobile number").fill("077 555 0303");
  await page.getByLabel(/^Message/).fill("Buy cheap things now at my website");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "take a moment" }).first()).toBeVisible();
});

test("the gift basket request reaches staff", async ({ page }) => {
  await page.goto("/baskets");
  await expect(page.locator("form[data-ready]")).toBeVisible();
  await page.getByLabel("Occasion").selectOption("Birthday");
  await page.getByLabel("Budget").selectOption({ index: 2 });
  await page
    .getByLabel("Tell us about the basket")
    .fill("Mostly apples and grapes, with a birthday card please.");
  await page.getByLabel("Your name").fill(`${SENDER} basket`);
  await page.getByLabel("Mobile number").fill("077 555 0404");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.waitForTimeout(3_200);
  await page.getByRole("button", { name: "Send basket request" }).click();
  await expect(page.getByTestId("message-ref")).toHaveText(/^MSG-/);
});
