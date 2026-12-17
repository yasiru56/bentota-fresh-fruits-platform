import { expect, type Page, test } from "@playwright/test";
import { withDb } from "./db";

/**
 * J-01 and J-04 (plan v3 §21.2): add to cart → checkout → order saved with a
 * number → visible and editable in admin; minimum order and pickup rules.
 */
const email = process.env.SEED_ADMIN_EMAIL ?? "";
const password = process.env.SEED_ADMIN_PASSWORD ?? "";
const CUSTOMER = "E2E Tester";

test.skip(!email || !password, "Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD");
test.describe.configure({ mode: "serial" });

test.afterAll(async () => {
  await withDb(async (db) => {
    // Cancelling first puts any counted stock back, then the test orders go.
    const { rows } = await db.query<{ id: string }>(
      "select id from orders where customer_name = $1 and status <> 'cancelled'",
      [CUSTOMER],
    );
    for (const o of rows)
      await db.query("select update_order_status($1, 'cancelled', null, 'e2e clean-up')", [o.id]);
    await db.query("delete from orders where customer_name = $1", [CUSTOMER]);
  });
});

test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => console.log(`PAGEERROR ${page.url()}: ${e.message}`));
});

const visible = (page: Page) => page.locator("main").filter({ visible: true });

async function addGalaApple(page: Page, pack: "500 g" | "1 kg") {
  await page.goto("/shop/gala-apple");
  const main = visible(page);
  await main.getByRole("radio", { name: pack }).click();
  await main.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText(`Added Gala apple (${pack})`)).toBeVisible();
}

async function chooseArea(page: Page, name: string) {
  const select = page.getByLabel("Delivery area");
  const value = await select.locator("option", { hasText: name }).first().getAttribute("value");
  await select.selectOption(value!);
}

async function fillContact(page: Page) {
  await page.getByLabel("Name").fill(CUSTOMER);
  await page.getByLabel("Mobile number").fill("077 555 0101");
}

test("customer orders for delivery; the order appears in admin and can be confirmed", async ({
  page,
}) => {
  await addGalaApple(page, "1 kg");

  // Cart drawer: quantity and live subtotal.
  await page.getByTestId("cart-button").click();
  const cart = page.getByRole("dialog", { name: "Your cart" });
  await expect(cart.getByTestId("cart-subtotal")).toHaveText("LKR 1,700");
  await cart.getByRole("button", { name: "One more Gala apple" }).click();
  await expect(cart.getByTestId("cart-subtotal")).toHaveText("LKR 3,400");
  await expect(page.getByTestId("cart-button")).toHaveAttribute("aria-label", "Cart, 2 items");
  await cart.getByRole("link", { name: "Checkout" }).click();

  // Checkout.
  await expect(page.getByRole("heading", { level: 1, name: "Checkout" })).toBeVisible();
  await fillContact(page);
  await chooseArea(page, "Bentota");
  await page.getByLabel("Address").fill("12 Galle Road, Bentota");
  await page.locator('label:has(input[name="slot"])').first().click();
  await expect(page.getByTestId("checkout-total")).toHaveText("LKR 3,600"); // 3,400 + 200 delivery
  await page.getByRole("checkbox", { name: /I accept the/ }).check();
  await page.getByRole("button", { name: /Place order/ }).click();

  // Confirmation.
  await expect(page.getByRole("heading", { name: /Your order is placed/ })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page).toHaveURL(/\/order\/BFF-\d{6}-\d{4}\?t=[0-9a-f]{64}$/);
  const orderNo = await page.getByTestId("order-no").innerText();
  await expect(page.getByTestId("order-total")).toHaveText("LKR 3,600");
  await expect(page.getByTestId("cart-button")).toHaveAttribute("aria-label", "Cart, empty");

  // Without the secret token the order is not shown.
  await page.goto(`/order/${orderNo}`);
  await expect(page.getByRole("heading", { name: /Your order is placed/ })).toHaveCount(0);

  // Admin: the order is there as New; confirm it.
  await page.goto("/admin/login");
  await expect(page.locator("form[data-ready]")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Hello/ })).toBeVisible({
    timeout: 20_000,
  });
  await page.goto(`/admin/orders?q=${orderNo}&status=all`);
  await page.getByRole("link", { name: new RegExp(orderNo) }).click();
  await expect(page.getByRole("heading", { level: 1, name: orderNo })).toBeVisible();
  await expect(visible(page).getByText("12 Galle Road, Bentota")).toBeVisible();
  await page.getByLabel("Status").selectOption("confirmed");
  await page.getByLabel("Note (optional)").fill("Confirmed by phone (test)");
  await page.getByRole("button", { name: "Save status" }).click();
  await expect(page.getByText("Status updated.")).toBeVisible();
  await expect(visible(page).getByText("Confirmed by phone (test)")).toBeVisible();
  await page.getByRole("button", { name: "Mark as paid" }).click();
  await expect(page.getByText("Marked as paid.")).toBeVisible();
});

test("an order below the area's minimum is blocked; pickup has no minimum", async ({ page }) => {
  await addGalaApple(page, "500 g"); // LKR 900
  await page.goto("/checkout");
  await fillContact(page);
  await chooseArea(page, "Aluthgama"); // minimum 2,000
  await expect(page.getByRole("alert").filter({ hasText: "minimum order" })).toContainText(
    "Add LKR 1,100 more",
  );
  await expect(page.getByRole("button", { name: /Place order/ })).toBeDisabled();

  // Pickup: no fee, no minimum.
  await page.getByRole("radio", { name: "I'll pick it up" }).check();
  await page.getByLabel("Pickup time").selectOption({ index: 1 });
  await expect(page.getByTestId("checkout-total")).toHaveText("LKR 900");
  await page.getByRole("checkbox", { name: /I accept the/ }).check();
  await page.getByRole("button", { name: /Place order/ }).click();
  await expect(page.getByRole("heading", { name: /Your order is placed/ })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText("when you pick up your order")).toBeVisible();
});

test("removing from the cart can be undone", async ({ page }) => {
  await addGalaApple(page, "500 g");
  await page.getByTestId("cart-button").click();
  const cart = page.getByRole("dialog", { name: "Your cart" });
  await cart.getByRole("button", { name: "Remove Gala apple" }).click();
  await expect(cart.getByText("Your cart is empty.")).toBeVisible();
  await cart.getByRole("button", { name: "Undo" }).click();
  await expect(cart.getByTestId("cart-subtotal")).toHaveText("LKR 900");
});
