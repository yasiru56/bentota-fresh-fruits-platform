import { randomUUID } from "node:crypto";
import { access } from "node:fs/promises";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deliveryOptions } from "../../src/domain/delivery-rules.ts";
import {
  bearer,
  createUser,
  hasTestDb,
  login,
  seedCatalogue,
  setup,
  type TestContext,
} from "./helpers.ts";

describe.skipIf(!hasTestDb)("API with a real database", () => {
  let t: TestContext;
  let ids: Awaited<ReturnType<typeof seedCatalogue>>;
  let adminToken: string;
  let managerToken: string;

  beforeAll(async () => {
    t = await setup();
    ids = await seedCatalogue(t.db);
    await createUser(t.db, "admin@example.test", "admin-password-1", "admin");
    await createUser(t.db, "manager@example.test", "manager-password-1", "manager");
    adminToken = await login(t.app, "admin@example.test", "admin-password-1");
    managerToken = await login(t.app, "manager@example.test", "manager-password-1");
  });

  afterAll(async () => {
    await t?.close();
  });

  /** A checkout body for delivery to the test zone, on the first open slot. */
  async function checkout(
    lines: { productId: string; packId: string; quantity: number }[],
    expectedTotal: number,
  ) {
    const areas = (await t.app.inject("/v1/delivery-areas")).json().areas;
    const area = areas.find((a: { id: string }) => a.id === ids.zone);
    const day = deliveryOptions(area, [], 7, new Date())[0];
    return {
      idempotencyKey: randomUUID(),
      lines,
      name: "Test Buyer",
      phone: "077 123 4567",
      email: "",
      method: "delivery",
      zoneId: ids.zone,
      address: "12 Beach Road, Bentota",
      landmark: "",
      date: day.date,
      slotId: day.slots[0].id,
      pickupTime: "",
      gift: false,
      recipientName: "",
      recipientPhone: "",
      giftMessage: "",
      payment: "cod",
      notes: "",
      acceptTerms: true,
      expectedTotal,
    };
  }

  // -------------------------------------------------------------------------
  describe("health", () => {
    it("is live and ready", async () => {
      expect((await t.app.inject("/health/live")).statusCode).toBe(200);
      const ready = await t.app.inject("/health/ready");
      expect(ready.statusCode).toBe(200);
      expect(ready.json().checks).toEqual({ database: "ok", storage: "ok" });
    });
  });

  // -------------------------------------------------------------------------
  describe("public shop data", () => {
    it("shows only active, not archived products", async () => {
      const slugs = (await t.app.inject("/v1/catalogue/products"))
        .json()
        .products.map((p: { slug: string }) => p.slug);
      expect(slugs).toEqual(expect.arrayContaining(["rock-melon", "red-papaya"]));
      expect(slugs).not.toContain("hidden-fruit");
      expect(slugs).not.toContain("old-fruit");
      expect((await t.app.inject("/v1/catalogue/products/hidden-fruit")).statusCode).toBe(404);
    });

    it("shows only active delivery areas", async () => {
      const names = (await t.app.inject("/v1/delivery-areas"))
        .json()
        .areas.map((a: { name: string }) => a.name);
      expect(names).toEqual(["Bentota"]);
    });

    it("never shows orders or messages without a login", async () => {
      expect((await t.app.inject("/v1/admin/orders")).statusCode).toBe(401);
      expect((await t.app.inject("/v1/admin/messages")).statusCode).toBe(401);
      expect(
        (await t.app.inject({ url: "/v1/admin/orders", headers: bearer("x".repeat(43)) }))
          .statusCode,
      ).toBe(401);
    });
  });

  // -------------------------------------------------------------------------
  describe("placing orders", () => {
    it("saves an order, reduces counted stock, emails the shop, and is idempotent", async () => {
      const body = await checkout(
        [{ productId: ids.melon, packId: ids.countedPack, quantity: 2 }],
        800 * 2 + 200,
      );
      const res = await t.app.inject({ method: "POST", url: "/v1/orders", payload: body });
      expect(res.statusCode).toBe(201);
      const order = res.json();
      expect(order.orderNo).toMatch(/^BFF-\d{6}-\d{4}$/);
      expect(order.token).toMatch(/^[0-9a-f]{64}$/);
      expect(order.stockChanged).toBe(true);

      const stock = await t.db.query("select stock_qty from product_packs where id = $1", [
        ids.countedPack,
      ]);
      expect(stock.rows[0].stock_qty).toBe(8);
      await new Promise((r) => setTimeout(r, 50));
      expect(t.sent.some((m) => m.subject.startsWith(`New order ${order.orderNo}`))).toBe(true);

      // Same idempotency key (double click): same order, stock not reduced again.
      const again = await t.app.inject({ method: "POST", url: "/v1/orders", payload: body });
      expect(again.json().orderNo).toBe(order.orderNo);
      const stock2 = await t.db.query("select stock_qty from product_packs where id = $1", [
        ids.countedPack,
      ]);
      expect(stock2.rows[0].stock_qty).toBe(8);

      // The customer page needs the secret token.
      const page = await t.app.inject(`/v1/orders/${order.orderNo}?token=${order.token}`);
      expect(page.statusCode).toBe(200);
      expect(page.json().order.items).toHaveLength(1);
      expect(page.json().order.history[0].status).toBe("placed");
      const wrong = await t.app.inject(`/v1/orders/${order.orderNo}?token=${"0".repeat(64)}`);
      expect(wrong.statusCode).toBe(404);
    });

    it("refuses a total that doesn't match the live prices", async () => {
      const body = await checkout(
        [{ productId: ids.papaya, packId: ids.normalPack, quantity: 1 }],
        1,
      );
      const res = await t.app.inject({ method: "POST", url: "/v1/orders", payload: body });
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe("PRICE_CHANGED");
    });

    it("refuses more than the counted stock", async () => {
      // Only 8 left after the first test; the shop allows up to 10 per line.
      const body = await checkout(
        [{ productId: ids.melon, packId: ids.countedPack, quantity: 9 }],
        800 * 9 + 200,
      );
      const res = await t.app.inject({ method: "POST", url: "/v1/orders", payload: body });
      expect([409]).toContain(res.statusCode);
      expect(["CONFLICT", "PRICE_CHANGED"]).toContain(res.json().error.code);
    });

    it("returns field errors for bad input", async () => {
      const res = await t.app.inject({ method: "POST", url: "/v1/orders", payload: { name: "x" } });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe("VALIDATION");
      expect(res.json().error.fieldErrors.name).toBeTruthy();
    });
  });

  // -------------------------------------------------------------------------
  describe("staff roles", () => {
    it("lets a Manager work on orders and products", async () => {
      const orders = await t.app.inject({
        url: "/v1/admin/orders?status=all",
        headers: bearer(managerToken),
      });
      expect(orders.statusCode).toBe(200);
      expect(orders.json().total).toBeGreaterThan(0);
      const products = await t.app.inject({
        url: "/v1/admin/products?status=all",
        headers: bearer(managerToken),
      });
      expect(products.json().products.length).toBe(4);
    });

    it("keeps staff, settings and delivery changes for Admins", async () => {
      for (const [method, url, payload] of [
        ["GET", "/v1/admin/staff", undefined],
        [
          "PUT",
          "/v1/admin/settings/payment",
          { cod: true, payAtPickup: true, bankTransfer: false, bankDetails: "" },
        ],
        ["DELETE", `/v1/admin/delivery-zones/${ids.zone}`, undefined],
      ] as const) {
        const res = await t.app.inject({ method, url, payload, headers: bearer(managerToken) });
        expect(res.statusCode, `${method} ${url}`).toBe(403);
      }
      const asAdmin = await t.app.inject({ url: "/v1/admin/staff", headers: bearer(adminToken) });
      expect(asAdmin.statusCode).toBe(200);
      expect(asAdmin.json().staff).toHaveLength(2);
      expect(JSON.stringify(asAdmin.json())).not.toContain("password");
    });

    it("never removes the last Admin", async () => {
      const me = (await t.app.inject({ url: "/v1/auth/me", headers: bearer(adminToken) })).json()
        .user;
      const self = await t.app.inject({
        method: "DELETE",
        url: `/v1/admin/staff/${me.id}`,
        headers: bearer(adminToken),
      });
      expect(self.statusCode).toBe(400);
    });
  });

  // -------------------------------------------------------------------------
  describe("order status", () => {
    it("cancelling puts counted stock back, and a cancelled order stays cancelled", async () => {
      const body = await checkout(
        [{ productId: ids.melon, packId: ids.countedPack, quantity: 3 }],
        800 * 3 + 200,
      );
      const placed = (
        await t.app.inject({ method: "POST", url: "/v1/orders", payload: body })
      ).json();
      const id = (await t.db.query("select id from orders where order_no = $1", [placed.orderNo]))
        .rows[0].id;
      const before = (
        await t.db.query("select stock_qty from product_packs where id = $1", [ids.countedPack])
      ).rows[0].stock_qty;

      const cancel = await t.app.inject({
        method: "POST",
        url: `/v1/admin/orders/${id}/status`,
        headers: bearer(managerToken),
        payload: { status: "cancelled", note: "Customer asked" },
      });
      expect(cancel.statusCode).toBe(200);
      const after = (
        await t.db.query("select stock_qty from product_packs where id = $1", [ids.countedPack])
      ).rows[0].stock_qty;
      expect(after).toBe(before + 3);

      const reopen = await t.app.inject({
        method: "POST",
        url: `/v1/admin/orders/${id}/status`,
        headers: bearer(managerToken),
        payload: { status: "confirmed" },
      });
      expect(reopen.statusCode).toBe(409);

      const detail = (
        await t.app.inject({ url: `/v1/admin/orders/${id}`, headers: bearer(managerToken) })
      ).json().order;
      expect(detail.history.map((h: { status: string }) => h.status)).toEqual([
        "placed",
        "cancelled",
      ]);
      expect(detail.history[1].by_user).toBeTruthy();
    });
  });

  // -------------------------------------------------------------------------
  describe("products and photos", () => {
    it("creates a product with packs, then uploads, serves and deletes a photo", async () => {
      const created = await t.app.inject({
        method: "POST",
        url: "/v1/admin/products",
        headers: bearer(managerToken),
        payload: {
          name: "Golden pineapple",
          slug: "golden-pineapple",
          categoryId: ids.category,
          origin: "local",
          channel: "both",
          tags: [],
          description: "Sweet.",
          originStory: "",
          storageTips: "",
          nutrition: [],
          seasonMonths: [],
          featured: false,
          active: true,
          packs: [
            {
              label: "1 piece",
              weightGrams: 1500,
              weightIsApprox: true,
              price: 650,
              compareAtPrice: null,
              trackStock: false,
              stockQty: null,
              availability: "in-stock",
              active: true,
            },
          ],
        },
      });
      expect(created.statusCode).toBe(201);
      const productId = created.json().id;

      // Multipart upload, like the admin photo manager sends it.
      const boundary = "----bff-test";
      const bytes = Buffer.from("RIFF0000WEBPVP8 fake image bytes");
      const multipart = Buffer.concat([
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="alt"\r\n\r\nGolden pineapple on a table\r\n` +
            `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="p.webp"\r\nContent-Type: image/webp\r\n\r\n`,
        ),
        bytes,
        Buffer.from(`\r\n--${boundary}--\r\n`),
      ]);
      const upload = await t.app.inject({
        method: "POST",
        url: `/v1/admin/products/${productId}/images`,
        headers: {
          ...bearer(managerToken),
          "content-type": `multipart/form-data; boundary=${boundary}`,
        },
        payload: multipart,
      });
      expect(upload.statusCode).toBe(201);
      const { id: imageId, path } = upload.json();
      expect(path).toMatch(new RegExp(`^products/${productId}/[0-9a-f-]{36}\\.webp$`));

      const served = await t.app.inject(`/media/${path}`);
      expect(served.statusCode).toBe(200);
      expect(served.headers["content-type"]).toBe("image/webp");
      expect(served.rawPayload.equals(bytes)).toBe(true);

      const product = (await t.app.inject("/v1/catalogue/products/golden-pineapple")).json()
        .product;
      expect(product.images[0]).toEqual({ path, alt: "Golden pineapple on a table", sortOrder: 0 });

      const removed = await t.app.inject({
        method: "DELETE",
        url: `/v1/admin/images/${imageId}`,
        headers: bearer(managerToken),
      });
      expect(removed.statusCode).toBe(200);
      await expect(access(join(t.storageDir, path))).rejects.toThrow();
      expect((await t.app.inject(`/media/${path}`)).statusCode).toBe(404);
    });

    it("refuses a second product with the same web address", async () => {
      const first = (
        await t.app.inject({ url: "/v1/admin/products?q=golden", headers: bearer(managerToken) })
      ).json().products[0];
      const res = await t.app.inject({
        method: "POST",
        url: "/v1/admin/products",
        headers: bearer(managerToken),
        payload: {
          name: "Another pineapple",
          slug: first.slug,
          categoryId: ids.category,
          origin: "local",
          channel: "both",
          tags: [],
          description: "",
          originStory: "",
          storageTips: "",
          nutrition: [],
          seasonMonths: [],
          featured: false,
          active: true,
          packs: first.packs.map((p: Record<string, unknown>) => ({
            ...p,
            id: undefined,
            sortOrder: undefined,
          })),
        },
      });
      expect(res.statusCode).toBe(409);
      expect(res.json().error.fieldErrors.slug).toBeTruthy();
    });

    it("blocks path tricks on the photo route", async () => {
      expect((await t.app.inject("/media/../package.json")).statusCode).toBe(404);
      expect((await t.app.inject("/media/products/x/../../etc/passwd")).statusCode).toBe(404);
    });
  });

  // -------------------------------------------------------------------------
  describe("logins", () => {
    it("rejects a wrong password with the same message as an unknown email", async () => {
      const wrong = await t.app.inject({
        method: "POST",
        url: "/v1/auth/login",
        payload: { email: "admin@example.test", password: "nope-nope-nope" },
      });
      const unknown = await t.app.inject({
        method: "POST",
        url: "/v1/auth/login",
        payload: { email: "nobody@example.test", password: "nope-nope-nope" },
      });
      expect(wrong.statusCode).toBe(401);
      expect(unknown.json()).toEqual(wrong.json());
    });

    it("a reset link logs in once, and a password change logs out other sessions", async () => {
      const ask = await t.app.inject({
        method: "POST",
        url: "/v1/auth/password-reset",
        payload: { email: "manager@example.test" },
      });
      expect(ask.statusCode).toBe(202);
      await new Promise((r) => setTimeout(r, 50));
      const mail = t.sent.find((m) => m.to === "manager@example.test");
      const token = /token=([\w-]+)/.exec(mail!.text)![1];

      const redeem = await t.app.inject({
        method: "POST",
        url: "/v1/auth/password-reset/redeem",
        payload: { token },
      });
      expect(redeem.statusCode).toBe(200);
      const newSession = redeem.json().token;
      const reuse = await t.app.inject({
        method: "POST",
        url: "/v1/auth/password-reset/redeem",
        payload: { token },
      });
      expect(reuse.statusCode).toBe(400);

      const change = await t.app.inject({
        method: "POST",
        url: "/v1/auth/me/password",
        headers: bearer(newSession),
        payload: { password: "a-brand-new-password" },
      });
      expect(change.statusCode).toBe(204);
      // The older session (managerToken) has ended; the one that changed the password still works.
      expect(
        (await t.app.inject({ url: "/v1/auth/me", headers: bearer(managerToken) })).statusCode,
      ).toBe(401);
      expect(
        (await t.app.inject({ url: "/v1/auth/me", headers: bearer(newSession) })).statusCode,
      ).toBe(200);
      managerToken = newSession;
    });

    it("logout ends the session", async () => {
      const token = await login(t.app, "admin@example.test", "admin-password-1");
      const out = await t.app.inject({
        method: "POST",
        url: "/v1/auth/logout",
        headers: bearer(token),
      });
      expect(out.statusCode).toBe(204);
      expect((await t.app.inject({ url: "/v1/auth/me", headers: bearer(token) })).statusCode).toBe(
        401,
      );
    });
  });
});
