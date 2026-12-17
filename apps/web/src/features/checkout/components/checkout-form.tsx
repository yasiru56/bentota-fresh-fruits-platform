"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox, FormField, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { useCatalogue } from "@/features/cart/catalogue";
import { useCart } from "@/features/cart/store";
import { cn } from "@/lib/cn";
import { deliveryOptions, formatDate, pickupOptions } from "@/lib/delivery-rules";
import { formatLKR } from "@/lib/money";
import { orderTotals, priceCart } from "@/lib/pricing";
import { useHydrated } from "@/lib/use-hydrated";
import { placeOrder } from "../actions";
import { PAYMENT_LABELS, type PlaceOrderResult } from "../schema";
import { rememberOrder } from "./my-orders";

type Payment = keyof typeof PAYMENT_LABELS;

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section
      className="rounded-[var(--radius-md)] border border-border bg-surface p-4 md:p-6"
      aria-labelledby={`step-${n}`}
    >
      <h2 id={`step-${n}`} className="mb-4 flex items-center gap-3 text-xl">
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-primary font-ui text-sm font-bold text-on-primary">
          {n}
        </span>
        {title}
      </h2>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

/**
 * Checkout (plan v3 §12.6): contact, delivery or pickup, gift, payment and
 * review on one page. Totals here use the same pricing code as the server,
 * which checks everything again before saving.
 */
export function CheckoutForm() {
  // The form keeps the current time and a one-time order key, so it only
  // renders in the browser (never while the page is pre-built).
  const hydrated = useHydrated();
  if (!hydrated) {
    return (
      <div className="h-96 animate-pulse rounded-[var(--radius-md)] bg-border/50" aria-hidden />
    );
  }
  return <CheckoutInner />;
}

function CheckoutInner() {
  const router = useRouter();
  const lines = useCart((s) => s.lines);
  const clearCart = useCart((s) => s.clear);
  const setCartOpen = useCart((s) => s.setOpen);
  const { catalogue, error: loadError, retry } = useCatalogue(true);
  const [now] = useState(() => new Date());
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [result, setResult] = useState<PlaceOrderResult | null>(null);
  const [pending, startTransition] = useTransition();

  const [f, setF] = useState({
    name: "",
    phone: "",
    email: "",
    method: "delivery" as "delivery" | "pickup",
    zoneId: "",
    address: "",
    landmark: "",
    date: "",
    slotId: "",
    pickupTime: "",
    gift: false,
    recipientName: "",
    recipientPhone: "",
    giftMessage: "",
    payment: "" as Payment | "",
    notes: "",
    acceptTerms: false,
  });
  const set = <K extends keyof typeof f>(k: K, value: (typeof f)[K]) =>
    setF((s) => ({ ...s, [k]: value }));
  const errors = (result && !result.ok && result.fieldErrors) || {};

  const settings = catalogue?.settings;
  const priced = useMemo(
    () =>
      catalogue
        ? priceCart(lines, catalogue.products, catalogue.settings.orders.maxQtyPerLine)
        : null,
    [catalogue, lines],
  );
  const zone = catalogue?.areas.find((a) => a.id === f.zoneId);
  const closed = settings?.hours.closedDates.map((c) => c.date) ?? [];

  const deliveryDays = useMemo(
    () =>
      zone && settings ? deliveryOptions(zone, closed, settings.orders.bookingDaysAhead, now) : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- closed derives from settings
    [zone, settings, now],
  );
  const pickupDays = useMemo(
    () =>
      settings?.orders.pickupEnabled
        ? pickupOptions(
            settings.hours,
            settings.orders.bookingDaysAhead,
            settings.orders.pickupLeadMinutes,
            now,
          )
        : [],
    [settings, now],
  );

  const paymentOptions: Payment[] = settings
    ? ([
        f.method === "delivery" && settings.payment.cod ? "cod" : null,
        f.method === "pickup" && settings.payment.payAtPickup ? "pay-at-pickup" : null,
        settings.payment.bankTransfer ? "bank-transfer" : null,
      ].filter(Boolean) as Payment[])
    : [];
  const payment = paymentOptions.includes(f.payment as Payment)
    ? (f.payment as Payment)
    : (paymentOptions[0] ?? "");

  const totals = priced
    ? orderTotals(
        priced.subtotal,
        f.method === "delivery" && zone ? { method: "delivery", zone } : { method: "pickup" },
      )
    : null;
  const deliveryDay = deliveryDays.find((d) => d.date === f.date) ?? deliveryDays[0];
  const pickupDay = pickupDays.find((d) => d.date === f.date) ?? pickupDays[0];

  if (lines.length === 0) {
    return (
      <div className="rounded-[var(--radius-md)] border border-border bg-surface p-8 text-center">
        <h2 className="text-2xl">Your cart is empty</h2>
        <p className="mt-2 text-text-muted">Add some fruit, then come back to check out.</p>
        <Button asChild className="mt-4">
          <Link href="/shop">Shop fresh fruit</Link>
        </Button>
      </div>
    );
  }

  if (loadError) {
    return (
      <div role="alert" className="rounded-[var(--radius-md)] border border-border bg-surface p-6">
        <p>We couldn&apos;t load the latest prices.</p>
        <Button variant="secondary" className="mt-3" onClick={retry}>
          Try again
        </Button>
      </div>
    );
  }

  if (!catalogue || !priced || !totals || !settings) {
    return (
      <div
        className="h-96 animate-pulse rounded-[var(--radius-md)] bg-border/50"
        aria-label="Loading checkout"
      />
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!totals || !priced) return;
    const date = f.method === "delivery" ? (deliveryDay?.date ?? "") : (pickupDay?.date ?? "");
    const slotId =
      f.method === "delivery"
        ? deliveryDay?.slots.some((s) => s.id === f.slotId)
          ? f.slotId
          : ""
        : "";
    const pickupTime =
      f.method === "pickup" ? (pickupDay?.times.includes(f.pickupTime) ? f.pickupTime : "") : "";

    startTransition(async () => {
      const res = await placeOrder({
        ...f,
        date,
        slotId,
        pickupTime,
        payment: payment || "cod",
        acceptTerms: f.acceptTerms as true,
        idempotencyKey,
        lines: priced.lines.map(({ productId, packId, quantity }) => ({
          productId,
          packId,
          quantity,
        })),
        expectedTotal: totals.total,
      });
      setResult(res);
      if (res.ok) {
        rememberOrder({
          orderNo: res.orderNo,
          token: res.token,
          placedAt: new Date().toISOString(),
        });
        clearCart();
        setIdempotencyKey(crypto.randomUUID());
        router.push(`/order/${res.orderNo}?t=${res.token}`);
        return;
      }
      toast.error(res.error);
      if (res.code === "PRICE_CHANGED" || res.code === "CONFLICT") retry();
      const first = res.fieldErrors && Object.keys(res.fieldErrors)[0];
      if (first) document.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="flex flex-col gap-6">
        <FormMessage result={result && !result.ok ? result : null} />

        <Section n={1} title="Your details">
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Name" required error={errors.name}>
              {(a) => (
                <Input
                  {...a}
                  data-field="name"
                  autoComplete="name"
                  value={f.name}
                  onChange={(e) => set("name", e.target.value)}
                />
              )}
            </FormField>
            <FormField
              label="Mobile number"
              required
              error={errors.phone}
              hint="We'll confirm your order on this number."
            >
              {(a) => (
                <Input
                  {...a}
                  data-field="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="077 123 4567"
                  value={f.phone}
                  onChange={(e) => set("phone", e.target.value)}
                />
              )}
            </FormField>
          </div>
          <FormField label="Email (optional)" error={errors.email}>
            {(a) => (
              <Input
                {...a}
                data-field="email"
                type="email"
                autoComplete="email"
                value={f.email}
                onChange={(e) => set("email", e.target.value)}
              />
            )}
          </FormField>
        </Section>

        <Section n={2} title="Delivery or pickup">
          <div
            className="grid gap-3 sm:grid-cols-2"
            role="radiogroup"
            aria-label="Delivery or pickup"
          >
            {(["delivery", "pickup"] as const)
              .filter((m) => m === "delivery" || settings.orders.pickupEnabled)
              .map((m) => (
                <label
                  key={m}
                  className={cn(
                    "flex min-h-14 cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] border px-4",
                    f.method === m ? "border-primary bg-surface-sage/30" : "border-border-strong",
                  )}
                >
                  <input
                    type="radio"
                    name="method"
                    className="size-5 accent-[var(--forest-black)]"
                    checked={f.method === m}
                    onChange={() => set("method", m)}
                  />
                  <span className="font-ui font-semibold">
                    {m === "delivery" ? "Deliver to me" : "I'll pick it up"}
                  </span>
                </label>
              ))}
          </div>

          {f.method === "delivery" ? (
            <>
              <FormField label="Delivery area" required error={errors.zoneId}>
                {(a) => (
                  <Select
                    {...a}
                    data-field="zoneId"
                    value={f.zoneId}
                    onChange={(e) => set("zoneId", e.target.value)}
                  >
                    <option value="">Choose your area</option>
                    {catalogue.areas.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} — {z.fee === 0 ? "free" : formatLKR(z.fee)}
                        {z.minOrder > 0 ? ` (min. ${formatLKR(z.minOrder)})` : ""}
                      </option>
                    ))}
                  </Select>
                )}
              </FormField>
              <FormField label="Address" required error={errors.address}>
                {(a) => (
                  <Textarea
                    {...a}
                    data-field="address"
                    rows={2}
                    autoComplete="street-address"
                    value={f.address}
                    onChange={(e) => set("address", e.target.value)}
                  />
                )}
              </FormField>
              <FormField label="Landmark (optional)" hint="e.g. Opposite the temple, blue gate">
                {(a) => (
                  <Input
                    {...a}
                    value={f.landmark}
                    onChange={(e) => set("landmark", e.target.value)}
                  />
                )}
              </FormField>

              {zone &&
                (deliveryDays.length === 0 ? (
                  <p className="rounded-[var(--radius-sm)] bg-warning/10 p-3 text-warning">
                    No delivery times are free in the next {settings.orders.bookingDaysAhead} days
                    for {zone.name}.
                  </p>
                ) : (
                  <>
                    <FormField label="Delivery date" required error={errors.date}>
                      {(a) => (
                        <Select
                          {...a}
                          data-field="date"
                          value={deliveryDay?.date ?? ""}
                          onChange={(e) => set("date", e.target.value)}
                        >
                          {deliveryDays.map((d) => (
                            <option key={d.date} value={d.date}>
                              {formatDate(d.date)}
                            </option>
                          ))}
                        </Select>
                      )}
                    </FormField>
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium">
                        Time slot{" "}
                        <span className="text-danger" aria-hidden>
                          *
                        </span>
                      </legend>
                      <div className="flex flex-wrap gap-2">
                        {deliveryDay?.slots.map((s) => (
                          <label
                            key={s.id}
                            className={cn(
                              "flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4",
                              f.slotId === s.id
                                ? "border-primary bg-primary text-on-primary"
                                : "border-border-strong",
                            )}
                          >
                            <input
                              type="radio"
                              name="slot"
                              data-field="slotId"
                              className="sr-only"
                              checked={f.slotId === s.id}
                              onChange={() => set("slotId", s.id)}
                            />
                            {s.label}
                          </label>
                        ))}
                      </div>
                      {errors.slotId && <p className="mt-1 text-sm text-danger">{errors.slotId}</p>}
                    </fieldset>
                  </>
                ))}
            </>
          ) : pickupDays.length === 0 ? (
            <p className="rounded-[var(--radius-sm)] bg-warning/10 p-3 text-warning">
              No pickup times are free right now.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Pickup date" required error={errors.date}>
                {(a) => (
                  <Select
                    {...a}
                    data-field="date"
                    value={pickupDay?.date ?? ""}
                    onChange={(e) => set("date", e.target.value)}
                  >
                    {pickupDays.map((d) => (
                      <option key={d.date} value={d.date}>
                        {formatDate(d.date)}
                      </option>
                    ))}
                  </Select>
                )}
              </FormField>
              <FormField label="Pickup time" required error={errors.pickupTime}>
                {(a) => (
                  <Select
                    {...a}
                    data-field="pickupTime"
                    value={f.pickupTime}
                    onChange={(e) => set("pickupTime", e.target.value)}
                  >
                    <option value="">Choose a time</option>
                    {pickupDay?.times.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </Select>
                )}
              </FormField>
            </div>
          )}
        </Section>

        <Section n={3} title="Gift (optional)">
          <Checkbox
            label="This is a gift"
            checked={f.gift}
            onChange={(e) => set("gift", e.target.checked)}
          />
          {f.gift && (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField label="Recipient's name" required error={errors.recipientName}>
                  {(a) => (
                    <Input
                      {...a}
                      data-field="recipientName"
                      value={f.recipientName}
                      onChange={(e) => set("recipientName", e.target.value)}
                    />
                  )}
                </FormField>
                <FormField label="Recipient's mobile (optional)" error={errors.recipientPhone}>
                  {(a) => (
                    <Input
                      {...a}
                      data-field="recipientPhone"
                      type="tel"
                      value={f.recipientPhone}
                      onChange={(e) => set("recipientPhone", e.target.value)}
                    />
                  )}
                </FormField>
              </div>
              <FormField
                label="Gift message"
                error={errors.giftMessage}
                hint={`${f.giftMessage.length} / 200`}
              >
                {(a) => (
                  <Textarea
                    {...a}
                    rows={3}
                    maxLength={200}
                    value={f.giftMessage}
                    onChange={(e) => set("giftMessage", e.target.value)}
                  />
                )}
              </FormField>
            </>
          )}
        </Section>

        <Section n={4} title="Payment">
          {paymentOptions.length === 0 ? (
            <p className="text-danger">
              No payment option is available for this choice. Please contact the shop.
            </p>
          ) : (
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Payment">
              {paymentOptions.map((p) => (
                <label
                  key={p}
                  className={cn(
                    "flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] border px-4",
                    payment === p ? "border-primary bg-surface-sage/30" : "border-border-strong",
                  )}
                >
                  <input
                    type="radio"
                    name="payment"
                    data-field="payment"
                    className="size-5 accent-[var(--forest-black)]"
                    checked={payment === p}
                    onChange={() => set("payment", p)}
                  />
                  <span>
                    <span className="font-ui font-semibold">{PAYMENT_LABELS[p]}</span>
                    {p === "bank-transfer" && (
                      <span className="block text-sm text-text-muted">
                        Bank details are shown after you order.
                      </span>
                    )}
                  </span>
                </label>
              ))}
              {errors.payment && <p className="text-sm text-danger">{errors.payment}</p>}
            </div>
          )}
        </Section>

        <Section n={5} title="Review and place order">
          <FormField label="Notes for the shop (optional)">
            {(a) => (
              <Textarea
                {...a}
                rows={2}
                maxLength={500}
                value={f.notes}
                onChange={(e) => set("notes", e.target.value)}
              />
            )}
          </FormField>
          <div>
            <Checkbox
              data-field="acceptTerms"
              label={
                <>
                  I accept the{" "}
                  <Link href="/policies/terms" target="_blank" className="underline">
                    terms of sale
                  </Link>
                </>
              }
              checked={f.acceptTerms}
              onChange={(e) => set("acceptTerms", e.target.checked)}
            />
            {errors.acceptTerms && <p className="text-sm text-danger">{errors.acceptTerms}</p>}
          </div>
        </Section>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start" aria-label="Order summary">
        <div className="rounded-[var(--radius-md)] border border-border bg-surface p-4 md:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl">Your order</h2>
            <Button type="button" variant="ghost" size="sm" onClick={() => setCartOpen(true)}>
              Edit cart
            </Button>
          </div>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {priced.lines.map((l) => (
              <li key={l.packId} className="flex justify-between gap-3">
                <span>
                  {l.quantity} × {l.name} <span className="text-text-muted">({l.packLabel})</span>
                </span>
                <span className="font-medium whitespace-nowrap">{formatLKR(l.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 flex flex-col gap-1 border-t border-border pt-3">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{formatLKR(totals.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>{f.method === "pickup" ? "Pickup" : "Delivery"}</dt>
              <dd>
                {f.method === "pickup"
                  ? "Free"
                  : zone
                    ? totals.deliveryFee === 0
                      ? "Free"
                      : formatLKR(totals.deliveryFee)
                    : "Choose an area"}
              </dd>
            </div>
            <div className="mt-2 flex justify-between border-t border-border pt-2 text-lg font-bold">
              <dt>Total</dt>
              <dd data-testid="checkout-total">{formatLKR(totals.total)}</dd>
            </div>
          </dl>
          {f.method === "delivery" && zone?.freeOver && totals.deliveryFee > 0 && (
            <p className="mt-2 text-sm text-success">
              Free delivery to {zone.name} from {formatLKR(zone.freeOver)}.
            </p>
          )}
          {totals.belowMinimum > 0 && (
            <p
              role="alert"
              className="mt-3 rounded-[var(--radius-sm)] bg-warning/10 p-3 text-sm text-warning"
            >
              The minimum order for {zone?.name} is {formatLKR(zone?.minOrder ?? 0)}. Add{" "}
              {formatLKR(totals.belowMinimum)} more.
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            className="mt-4 w-full"
            loading={pending}
            disabled={
              totals.belowMinimum > 0 ||
              paymentOptions.length === 0 ||
              (f.method === "delivery" && !zone)
            }
          >
            Place order · {formatLKR(totals.total)}
          </Button>
          <p className="mt-2 text-center text-xs text-text-muted">
            We confirm every order by WhatsApp or phone.
          </p>
        </div>
      </aside>
    </form>
  );
}
