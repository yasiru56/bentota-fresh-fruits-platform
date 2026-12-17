"use client";

import { useHydrated } from "@/lib/use-hydrated";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox, FormField, FormMessage, Input, Panel, Textarea } from "@/components/ui/form";
import type { ActionResult } from "@/data/auth";
import { DAY_NAMES, type Settings, type SettingsKey } from "@/features/settings/schemas";
import { saveSettings } from "../actions";

/** Wraps one settings section: submit → save → toast, with field errors. */
function useSection(key: SettingsKey) {
  const router = useRouter();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const errors = (result && !result.ok && result.fieldErrors) || {};

  function save(value: unknown) {
    startTransition(async () => {
      const res = await saveSettings(key, value);
      setResult(res);
      if (res.ok) {
        toast.success(res.message ?? "Saved.");
        router.refresh();
      } else toast.error(res.error);
    });
  }
  return { result, pending, errors, save };
}

function SectionForm({
  title,
  description,
  onSubmit,
  pending,
  result,
  children,
}: {
  title: string;
  description?: string;
  onSubmit: () => void;
  pending: boolean;
  result: ActionResult | null;
  children: ReactNode;
}) {
  // Lets tests (and slow phones) know the form is interactive.
  const ready = useHydrated();
  return (
    <Panel title={title} description={description}>
      <form
        noValidate
        data-ready={ready || undefined}
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onSubmit();
        }}
        className="flex flex-col gap-4"
      >
        <FormMessage result={result && !result.ok ? result : null} />
        {children}
        <div>
          <Button type="submit" loading={pending}>
            Save {title.toLowerCase()}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function StoreForm({ initial }: { initial: Settings["store"] }) {
  const s = useSection("store");
  const [v, setV] = useState({ ...initial, phones: initial.phones.join("\n") });
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) =>
    setV({ ...v, [k]: e.target.value });

  return (
    <SectionForm
      title="Shop details"
      description="Shown in the header, footer, Store and Contact pages, and used for WhatsApp buttons."
      pending={s.pending}
      result={s.result}
      onSubmit={() =>
        s.save({
          ...v,
          phones: v.phones
            .split("\n")
            .map((p) => p.trim())
            .filter(Boolean),
        })
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <FormField label="Shop name" required error={s.errors.name}>
          {(f) => <Input {...f} value={v.name} onChange={set("name")} maxLength={80} />}
        </FormField>
        <FormField
          label="Short description"
          error={s.errors.tagline}
          hint="One line for Google and the home page."
        >
          {(f) => <Input {...f} value={v.tagline} onChange={set("tagline")} maxLength={160} />}
        </FormField>
        <FormField
          label="Phone numbers"
          hint="One per line, e.g. 077 123 4567"
          error={Object.entries(s.errors).find(([k]) => k.startsWith("phones"))?.[1]}
        >
          {(f) => <Textarea {...f} rows={2} value={v.phones} onChange={set("phones")} />}
        </FormField>
        <FormField
          label="WhatsApp number"
          hint="94 followed by 9 digits, no + or spaces, e.g. 94771234567"
          error={s.errors.whatsapp}
        >
          {(f) => (
            <Input {...f} inputMode="numeric" value={v.whatsapp} onChange={set("whatsapp")} />
          )}
        </FormField>
        <FormField label="Email" error={s.errors.email}>
          {(f) => <Input {...f} type="email" value={v.email} onChange={set("email")} />}
        </FormField>
        <FormField label="Address" error={s.errors.address}>
          {(f) => (
            <Textarea {...f} rows={2} value={v.address} onChange={set("address")} maxLength={300} />
          )}
        </FormField>
        <FormField
          label="Google Maps link"
          error={s.errors.mapUrl}
          hint="Open your shop in Google Maps → Share → Copy link."
        >
          {(f) => <Input {...f} type="url" value={v.mapUrl} onChange={set("mapUrl")} />}
        </FormField>
        <FormField label="Facebook page" error={s.errors.facebook}>
          {(f) => <Input {...f} type="url" value={v.facebook} onChange={set("facebook")} />}
        </FormField>
        <FormField label="Instagram" error={s.errors.instagram}>
          {(f) => <Input {...f} type="url" value={v.instagram} onChange={set("instagram")} />}
        </FormField>
        <FormField label="TikTok" error={s.errors.tiktok}>
          {(f) => <Input {...f} type="url" value={v.tiktok} onChange={set("tiktok")} />}
        </FormField>
      </div>
    </SectionForm>
  );
}

function HoursForm({ initial }: { initial: Settings["hours"] }) {
  const s = useSection("hours");
  const [v, setV] = useState(initial);

  const setDay = (i: number, patch: Partial<Settings["hours"]["weekly"][number]>) =>
    setV({ ...v, weekly: v.weekly.map((d, j) => (j === i ? { ...d, ...patch } : d)) });

  return (
    <SectionForm
      title="Opening hours"
      description="Sri Lanka time. Used for the “Open now” badge, pickup times and Google."
      pending={s.pending}
      result={s.result}
      onSubmit={() => s.save(v)}
    >
      <table className="w-full text-left">
        <thead className="text-sm text-text-muted">
          <tr>
            <th className="py-1 font-medium">Day</th>
            <th className="py-1 font-medium">Opens</th>
            <th className="py-1 font-medium">Closes</th>
            <th className="py-1 font-medium">Closed all day</th>
          </tr>
        </thead>
        <tbody>
          {v.weekly.map((d, i) => (
            <tr key={d.day} className="border-t border-border">
              <th scope="row" className="py-2 pr-2 font-medium">
                {DAY_NAMES[d.day]}
              </th>
              <td className="py-2 pr-2">
                <Input
                  type="time"
                  aria-label={`${DAY_NAMES[d.day]} opens`}
                  value={d.open}
                  disabled={d.closed}
                  onChange={(e) => setDay(i, { open: e.target.value })}
                  className="w-40"
                />
              </td>
              <td className="py-2 pr-2">
                <Input
                  type="time"
                  aria-label={`${DAY_NAMES[d.day]} closes`}
                  aria-invalid={s.errors[`weekly.${i}.close`] ? true : undefined}
                  value={d.close}
                  disabled={d.closed}
                  onChange={(e) => setDay(i, { close: e.target.value })}
                  className="w-40"
                />
                {s.errors[`weekly.${i}.close`] && (
                  <p className="text-sm text-danger">{s.errors[`weekly.${i}.close`]}</p>
                )}
              </td>
              <td className="py-2">
                <Checkbox
                  label={<span className="sr-only">{DAY_NAMES[d.day]} closed</span>}
                  checked={d.closed}
                  onChange={(e) => setDay(i, { closed: e.target.checked })}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <fieldset className="mt-2">
        <legend className="mb-2 text-sm font-medium">Closed dates (holidays, Poya days)</legend>
        <ul className="flex flex-col gap-2">
          {v.closedDates.map((c, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                aria-label="Closed date"
                value={c.date}
                onChange={(e) =>
                  setV({
                    ...v,
                    closedDates: v.closedDates.map((x, j) =>
                      j === i ? { ...x, date: e.target.value } : x,
                    ),
                  })
                }
                className="w-44"
              />
              <Input
                aria-label="Reason"
                placeholder="Reason, e.g. Vesak Poya"
                value={c.note}
                maxLength={80}
                onChange={(e) =>
                  setV({
                    ...v,
                    closedDates: v.closedDates.map((x, j) =>
                      j === i ? { ...x, note: e.target.value } : x,
                    ),
                  })
                }
                className="w-64 flex-1"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Remove closed date"
                onClick={() => setV({ ...v, closedDates: v.closedDates.filter((_, j) => j !== i) })}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
              {s.errors[`closedDates.${i}.date`] && (
                <p className="w-full text-sm text-danger">{s.errors[`closedDates.${i}.date`]}</p>
              )}
            </li>
          ))}
        </ul>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-2"
          onClick={() => setV({ ...v, closedDates: [...v.closedDates, { date: "", note: "" }] })}
        >
          <Plus className="size-4" aria-hidden /> Add closed date
        </Button>
      </fieldset>
    </SectionForm>
  );
}

function PaymentForm({ initial }: { initial: Settings["payment"] }) {
  const s = useSection("payment");
  const [v, setV] = useState(initial);

  return (
    <SectionForm
      title="Payment options"
      description="Only the options turned on here appear at checkout."
      pending={s.pending}
      result={s.result}
      onSubmit={() => s.save(v)}
    >
      <div className="flex flex-col">
        <Checkbox
          label="Cash on delivery"
          checked={v.cod}
          onChange={(e) => setV({ ...v, cod: e.target.checked })}
        />
        <Checkbox
          label="Pay at pickup"
          checked={v.payAtPickup}
          onChange={(e) => setV({ ...v, payAtPickup: e.target.checked })}
        />
        <Checkbox
          label="Bank transfer"
          checked={v.bankTransfer}
          onChange={(e) => setV({ ...v, bankTransfer: e.target.checked })}
        />
        {s.errors.cod && <p className="text-sm text-danger">{s.errors.cod}</p>}
      </div>
      <FormField
        label="Bank details"
        hint="Shown after an order when the customer chooses bank transfer: bank, branch, account name and number."
        error={s.errors.bankDetails}
      >
        {(f) => (
          <Textarea
            {...f}
            rows={4}
            maxLength={600}
            value={v.bankDetails}
            onChange={(e) => setV({ ...v, bankDetails: e.target.value })}
          />
        )}
      </FormField>
    </SectionForm>
  );
}

function OrdersForm({ initial }: { initial: Settings["orders"] }) {
  const s = useSection("orders");
  const [v, setV] = useState({
    ...initial,
    lowStockLimit: String(initial.lowStockLimit),
    maxQtyPerLine: String(initial.maxQtyPerLine),
    bookingDaysAhead: String(initial.bookingDaysAhead),
    pickupLeadMinutes: String(initial.pickupLeadMinutes),
  });
  const numField = (
    k: "lowStockLimit" | "maxQtyPerLine" | "bookingDaysAhead" | "pickupLeadMinutes",
  ) => ({
    inputMode: "numeric" as const,
    value: v[k],
    onChange: (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value }),
  });

  return (
    <SectionForm
      title="Order rules"
      pending={s.pending}
      result={s.result}
      onSubmit={() =>
        s.save({
          ...v,
          lowStockLimit: Number(v.lowStockLimit),
          maxQtyPerLine: Number(v.maxQtyPerLine),
          bookingDaysAhead: Number(v.bookingDaysAhead),
          pickupLeadMinutes: Number(v.pickupLeadMinutes),
        })
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <FormField
          label="New-order email"
          hint="Every new order is emailed here."
          error={s.errors.orderEmail}
        >
          {(f) => (
            <Input
              {...f}
              type="email"
              value={v.orderEmail}
              onChange={(e) => setV({ ...v, orderEmail: e.target.value })}
            />
          )}
        </FormField>
        <FormField
          label="“Low stock” at or below"
          hint="For packs that count stock."
          error={s.errors.lowStockLimit}
        >
          {(f) => <Input {...f} {...numField("lowStockLimit")} />}
        </FormField>
        <FormField label="Most of one pack per order" error={s.errors.maxQtyPerLine}>
          {(f) => <Input {...f} {...numField("maxQtyPerLine")} />}
        </FormField>
        <FormField label="Customers can book up to (days ahead)" error={s.errors.bookingDaysAhead}>
          {(f) => <Input {...f} {...numField("bookingDaysAhead")} />}
        </FormField>
        <FormField
          label="Pickup needs this much notice (minutes)"
          error={s.errors.pickupLeadMinutes}
        >
          {(f) => <Input {...f} {...numField("pickupLeadMinutes")} />}
        </FormField>
      </div>
      <Checkbox
        label="Customers can pick up orders from the shop"
        checked={v.pickupEnabled}
        onChange={(e) => setV({ ...v, pickupEnabled: e.target.checked })}
      />
    </SectionForm>
  );
}

export function SettingsForms({ settings }: { settings: Settings }) {
  return (
    <div className="flex flex-col gap-6">
      <StoreForm initial={settings.store} />
      <HoursForm initial={settings.hours} />
      <PaymentForm initial={settings.payment} />
      <OrdersForm initial={settings.orders} />
    </div>
  );
}
