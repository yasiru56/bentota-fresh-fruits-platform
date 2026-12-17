"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox, FormField, FormMessage, Input, Panel } from "@/components/ui/form";
import type { ActionResult } from "@/data/auth";
import { DAY_NAMES } from "@/features/settings/schemas";
import { deleteZone, saveZone } from "../actions";

export interface ZoneFormValue {
  id?: string;
  name: string;
  fee: number;
  minOrder: number;
  freeOver: number | null;
  days: number[];
  active: boolean;
  slots: {
    id?: string;
    label: string;
    start: string;
    end: string;
    cutoffHours: number;
    active: boolean;
  }[];
}

type SlotState = {
  key: string;
  id?: string;
  label: string;
  start: string;
  end: string;
  cutoffHours: string;
  active: boolean;
};

let seq = 0;
const key = () => `slot-${++seq}`;

export function ZoneForm({ zone }: { zone: ZoneFormValue | null }) {
  const router = useRouter();
  const [name, setName] = useState(zone?.name ?? "");
  const [fee, setFee] = useState(zone ? String(zone.fee) : "");
  const [minOrder, setMinOrder] = useState(zone ? String(zone.minOrder) : "0");
  const [freeOver, setFreeOver] = useState(zone?.freeOver ? String(zone.freeOver) : "");
  const [days, setDays] = useState<number[]>(zone?.days ?? [1, 2, 3, 4, 5, 6]);
  const [active, setActive] = useState(zone?.active ?? true);
  const [slots, setSlots] = useState<SlotState[]>(
    zone?.slots.map((s) => ({ ...s, key: key(), cutoffHours: String(s.cutoffHours) })) ?? [
      {
        key: key(),
        label: "9:00 – 12:00",
        start: "09:00",
        end: "12:00",
        cutoffHours: "2",
        active: true,
      },
    ],
  );
  const [result, setResult] = useState<ActionResult<{ id: string }> | null>(null);
  const [pending, startTransition] = useTransition();
  const errors = (result && !result.ok && result.fieldErrors) || {};

  const setSlot = (i: number, patch: Partial<SlotState>) =>
    setSlots((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const n = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(/,/g, "")));

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await saveZone(zone?.id ?? null, {
            name,
            fee: n(fee),
            minOrder: n(minOrder),
            freeOver: freeOver.trim() === "" ? null : n(freeOver),
            days,
            active,
            slots: slots.map((s) => ({
              id: s.id,
              label: s.label,
              start: s.start,
              end: s.end,
              cutoffHours: n(s.cutoffHours),
              active: s.active,
            })),
          });
          setResult(res);
          if (!res.ok) return void toast.error(res.error);
          toast.success(res.message ?? "Saved.");
          if (!zone && res.data) router.push(`/admin/delivery/${res.data.id}`);
          else router.refresh();
        });
      }}
    >
      <FormMessage result={result && !result.ok ? result : null} />
      <Panel title="Area">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <FormField label="Area name" required error={errors.name}>
            {(f) => (
              <Input {...f} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            )}
          </FormField>
          <FormField label="Delivery fee (LKR)" required error={errors.fee}>
            {(f) => (
              <Input
                {...f}
                inputMode="numeric"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
              />
            )}
          </FormField>
          <FormField
            label="Minimum order (LKR)"
            required
            error={errors.minOrder}
            hint="0 = no minimum"
          >
            {(f) => (
              <Input
                {...f}
                inputMode="numeric"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
              />
            )}
          </FormField>
          <FormField
            label="Free delivery from (LKR)"
            error={errors.freeOver}
            hint="Empty = never free"
          >
            {(f) => (
              <Input
                {...f}
                inputMode="numeric"
                value={freeOver}
                onChange={(e) => setFreeOver(e.target.value)}
              />
            )}
          </FormField>
        </div>
        <fieldset className="mt-4">
          <legend className="mb-1 text-sm font-medium">Delivery days</legend>
          <div className="flex flex-wrap gap-x-4">
            {DAY_NAMES.map((d, i) => (
              <Checkbox
                key={d}
                label={d}
                checked={days.includes(i)}
                onChange={(e) =>
                  setDays(e.target.checked ? [...days, i] : days.filter((x) => x !== i))
                }
              />
            ))}
          </div>
          {errors.days && <p className="text-sm text-danger">{errors.days}</p>}
        </fieldset>
        <Checkbox
          className="mt-2"
          label="Deliver to this area (turn off to hide it at checkout)"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
        />
      </Panel>

      <Panel
        title="Time slots"
        description="Cut-off: how many hours before the slot starts customers must order (Sri Lanka time)."
      >
        {errors.slots && <p className="mb-2 text-sm text-danger">{errors.slots}</p>}
        <ul className="flex flex-col gap-3">
          {slots.map((s, i) => (
            <li
              key={s.key}
              className="flex flex-wrap items-end gap-3 rounded-[var(--radius-sm)] border border-border p-3"
            >
              <FormField label="Label" error={errors[`slots.${i}.label`]} className="w-44">
                {(f) => (
                  <Input
                    {...f}
                    value={s.label}
                    maxLength={40}
                    onChange={(e) => setSlot(i, { label: e.target.value })}
                  />
                )}
              </FormField>
              <FormField label="Starts" error={errors[`slots.${i}.start`]} className="w-40">
                {(f) => (
                  <Input
                    {...f}
                    type="time"
                    value={s.start}
                    onChange={(e) => setSlot(i, { start: e.target.value })}
                  />
                )}
              </FormField>
              <FormField label="Ends" error={errors[`slots.${i}.end`]} className="w-40">
                {(f) => (
                  <Input
                    {...f}
                    type="time"
                    value={s.end}
                    onChange={(e) => setSlot(i, { end: e.target.value })}
                  />
                )}
              </FormField>
              <FormField
                label="Cut-off (hours)"
                error={errors[`slots.${i}.cutoffHours`]}
                className="w-32"
              >
                {(f) => (
                  <Input
                    {...f}
                    inputMode="numeric"
                    value={s.cutoffHours}
                    onChange={(e) => setSlot(i, { cutoffHours: e.target.value })}
                  />
                )}
              </FormField>
              <Checkbox
                label="Offer this slot"
                checked={s.active}
                onChange={(e) => setSlot(i, { active: e.target.checked })}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={slots.length === 1}
                onClick={() => setSlots((all) => all.filter((_, j) => j !== i))}
                aria-label={`Remove slot ${s.label || i + 1}`}
              >
                <Trash2 className="size-4" aria-hidden /> Remove
              </Button>
            </li>
          ))}
        </ul>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-3"
          disabled={slots.length >= 8}
          onClick={() =>
            setSlots((all) => [
              ...all,
              {
                key: key(),
                label: "14:00 – 17:00",
                start: "14:00",
                end: "17:00",
                cutoffHours: "2",
                active: true,
              },
            ])
          }
        >
          <Plus className="size-4" aria-hidden /> Add time slot
        </Button>
      </Panel>

      <div className="flex flex-wrap justify-between gap-3">
        <Button type="submit" loading={pending}>
          {zone ? "Save area" : "Create area"}
        </Button>
        {zone?.id && (
          <Button
            type="button"
            variant="danger"
            disabled={pending}
            onClick={() => {
              if (!confirm(`Delete the delivery area “${zone.name}”?`)) return;
              startTransition(async () => {
                const res = await deleteZone(zone.id!);
                if (!res.ok) return void toast.error(res.error);
                toast.success(res.message ?? "Deleted.");
                router.push("/admin/delivery");
              });
            }}
          >
            Delete area
          </Button>
        )}
      </div>
    </form>
  );
}
