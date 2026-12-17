"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormField, Panel, Select, Textarea } from "@/components/ui/form";
import { setPaymentStatus, updateOrderStatus } from "../actions";
import type { OrderStatus } from "../queries";

const LABELS: Record<OrderStatus, string> = {
  placed: "New",
  confirmed: "Confirmed",
  packed: "Packed",
  "out-for-delivery": "Out for delivery",
  "ready-for-pickup": "Ready for pickup",
  delivered: "Delivered",
  "picked-up": "Picked up",
  cancelled: "Cancelled",
};

/** Status change with a note, and paid / not paid (plan v3 §12.9). */
export function OrderControls({
  orderId,
  status,
  flow,
  paid,
}: {
  orderId: string;
  status: OrderStatus;
  flow: OrderStatus[];
  paid: boolean;
}) {
  const router = useRouter();
  const index = flow.indexOf(status);
  const next = index >= 0 && index < flow.length - 1 ? flow[index + 1] : status;
  const [value, setValue] = useState<OrderStatus>(next);
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();
  const cancelled = status === "cancelled";

  function run(action: () => Promise<{ ok: boolean; error?: string; message?: string }>) {
    startTransition(async () => {
      const res = await action();
      if (res.ok) {
        toast.success(res.message ?? "Saved.");
        setNote("");
        router.refresh();
      } else toast.error(res.error ?? "Something went wrong.");
    });
  }

  return (
    <Panel title="Update order" className="print:hidden">
      {cancelled ? (
        <p className="text-text-muted">This order is cancelled.</p>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (
              value === "cancelled" &&
              !confirm("Cancel this order? Counted stock will be put back.")
            )
              return;
            run(() => updateOrderStatus(orderId, value, note));
          }}
        >
          <FormField label="Status">
            {(a) => (
              <Select
                {...a}
                value={value}
                onChange={(e) => setValue(e.target.value as OrderStatus)}
              >
                {[...flow, "cancelled" as const].map((s) => (
                  <option key={s} value={s}>
                    {LABELS[s]}
                    {s === status ? " (now)" : ""}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
          <FormField
            label="Note (optional)"
            hint="e.g. Confirmed by phone, customer asked for afternoon"
          >
            {(a) => (
              <Textarea
                {...a}
                rows={2}
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={pending} disabled={value === status}>
              Save status
            </Button>
          </div>
        </form>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <span>
          Payment: <strong>{paid ? "Paid" : "Not paid yet"}</strong>
        </span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={pending}
          onClick={() => run(() => setPaymentStatus(orderId, !paid))}
        >
          {paid ? "Mark as not paid" : "Mark as paid"}
        </Button>
      </div>
    </Panel>
  );
}
