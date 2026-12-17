import { crc32, deflateSync } from "node:zlib";
import { expect, type Page, test } from "@playwright/test";

/**
 * J-05 (plan v3 §21.2): log in, create a product with a pack, upload a photo,
 * see it on the shop, archive and delete it; and edit the shop details.
 * Uses the seed admin from .env.local (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD).
 */
const email = process.env.SEED_ADMIN_EMAIL ?? "";
const password = process.env.SEED_ADMIN_PASSWORD ?? "";

test.skip(!email || !password, "Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD");

/** A small solid-colour PNG, built in memory (no fixture files needed). */
function makePng(size = 64, rgb: [number, number, number] = [196, 242, 90]): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array(size).fill(rgb).flat())]);
  const pixels = deflateSync(Buffer.concat(Array(size).fill(row)));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", pixels),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function login(page: Page) {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.locator("form[data-ready]")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  // The first login after a server start can be slow.
  await expect(page.getByRole("heading", { level: 1, name: /Hello/ })).toBeVisible({
    timeout: 20_000,
  });
}

async function openNav(page: Page, name: string) {
  const menu = page.getByRole("button", { name: "Open admin menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name }).click();
}

test.describe.configure({ mode: "serial" });

test("admin creates a product with a photo, then archives and deletes it", async ({
  page,
}, testInfo) => {
  const name = `Test durian ${testInfo.project.name} ${Date.now()}`;
  await login(page);

  await openNav(page, "Products");
  await page.getByRole("link", { name: "New product" }).click();
  await page.getByLabel("Product name").fill(name);
  await expect(page.getByLabel("Web address")).toHaveValue(/^test-durian-/);
  // The label text includes the required "*" marker, so match it loosely.
  await page.getByLabel(/^Origin\s*\*?$/).selectOption("local");
  await page.getByLabel("Pack name").fill("1 piece");
  await page.getByLabel("Weight (grams)").fill("1500");
  await page.getByLabel("Weight is approximate").check();
  await page.getByLabel("Price (LKR)", { exact: true }).fill("2400");
  await page.getByLabel("Description", { exact: true }).fill("Creamy and strong. A test product.");
  await page.getByRole("button", { name: "Create product" }).click();

  // Lands on the edit page, ready for photos.
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.locator("#photo-upload").setInputFiles({
    name: "durian.png",
    mimeType: "image/png",
    buffer: makePng(),
  });
  await expect(page.getByText("Main photo")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel(/Description \(for screen readers/)).toHaveValue(name);

  // Edit: add a second pack and save.
  await page.getByRole("button", { name: "Add pack" }).click();
  await page.getByLabel("Pack name").nth(1).fill("2 pieces");
  await page.getByLabel("Weight (grams)").nth(1).fill("3000");
  await page.getByLabel("Price (LKR)", { exact: true }).nth(1).fill("4500");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Product saved.")).toBeVisible();

  // It is on the shop straight away.
  await page.goto("/shop");
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(
    page.getByTestId("product-card").filter({ hasText: name }).getByText("From LKR 2,400"),
  ).toBeVisible();

  // Archive, then delete for good (cleans up the test product and its photo).
  await page.goto("/admin/products");
  await page.getByRole("link", { name }).click();
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("Archived: hidden from the shop.")).toBeVisible();
  await page.getByRole("button", { name: "Delete permanently" }).click();
  await expect(page).toHaveURL(/status=archived/);
  await expect(page.getByRole("link", { name })).toHaveCount(0);
});

test("admin edits the shop details", async ({ page }) => {
  await login(page);
  await openNav(page, "Settings");
  const testText = `Test tagline ${Date.now()}`;
  const tagline = page.getByLabel("Short description");
  // Never "restore" a value an earlier failed run left behind.
  const current = await tagline.inputValue();
  const original = current.startsWith("Test tagline")
    ? "Fresh local and imported fruit, delivered in and around Bentota, Sri Lanka."
    : current;

  try {
    await tagline.fill(testText);
    await page.getByRole("button", { name: "Save shop details" }).click();
    await expect(page.getByText("Shop details saved.")).toBeVisible();

    await page.reload();
    await expect(page.locator("form[data-ready]").first()).toBeVisible();
    await expect(page.getByLabel("Short description")).toHaveValue(testText);
  } finally {
    // Put the real tagline back, and wait until the save has really landed.
    await page.getByLabel("Short description").fill(original);
    await page.getByRole("button", { name: "Save shop details" }).click();
    await expect(page.getByText("Shop details saved.")).toBeVisible();
    await page.reload();
    await expect(page.locator("form[data-ready]").first()).toBeVisible();
    await expect(page.getByLabel("Short description")).toHaveValue(original);
  }
});

test("a bad WhatsApp number shows a clear error", async ({ page }) => {
  await login(page);
  await openNav(page, "Settings");
  await page.getByLabel("WhatsApp number").fill("0771234567");
  await page.getByRole("button", { name: "Save shop details" }).click();
  await expect(
    page.getByText("Use 94 followed by 9 digits", { exact: false }).first(),
  ).toBeVisible();
});

test("staff log in from the shop's header", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Log in (staff)" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.locator("form[data-ready]")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Hello/ })).toBeVisible({
    timeout: 20_000,
  });

  // Logged in already: the same button goes straight to the dashboard.
  await page.goto("/");
  await page.getByRole("link", { name: "Log in (staff)" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Hello/ })).toBeVisible();
});
