import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/form";
import { requireAdmin } from "@/data/auth";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { listZones } from "@/features/admin/delivery/queries";
import { DAY_NAMES } from "@/features/settings/schemas";
import { formatLKR } from "@/lib/money";

export const metadata: Metadata = { title: "Delivery areas" };

export default function DeliveryPage() {
  return (
    <>
      <AdminPageHeader
        title="Delivery areas"
        description="Where you deliver, the fee, minimum order, free-delivery limit, days and time slots."
        actions={
          <Button asChild>
            <Link href="/admin/delivery/new">
              <Plus className="size-4" aria-hidden /> New area
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<AdminSkeleton />}>
        <Zones />
      </Suspense>
    </>
  );
}

async function Zones() {
  await requireAdmin();
  const zones = await listZones();
  if (zones.length === 0) {
    return (
      <Panel>
        <p className="text-text-muted">
          No delivery areas yet. Customers can only pick up until you add one.
        </p>
      </Panel>
    );
  }
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {zones.map((z) => (
        <li key={z.id}>
          <Panel>
            <div className="flex items-start justify-between gap-2">
              <Link
                href={`/admin/delivery/${z.id}`}
                className="font-ui text-lg font-semibold underline"
              >
                {z.name}
              </Link>
              {!z.active && (
                <span className="rounded-full bg-text-muted/15 px-2 py-0.5 text-sm">Off</span>
              )}
            </div>
            <p className="mt-1 text-sm">
              Fee {formatLKR(z.fee)} · minimum {formatLKR(z.minOrder)}
              {z.freeOver ? ` · free from ${formatLKR(z.freeOver)}` : ""}
            </p>
            <p className="text-sm text-text-muted">
              {z.days.length === 7
                ? "Every day"
                : z.days.map((d) => DAY_NAMES[d].slice(0, 3)).join(", ")}{" "}
              ·{" "}
              {z.slots
                .filter((s) => s.active)
                .map((s) => s.label)
                .join(", ")}
            </p>
          </Panel>
        </li>
      ))}
    </ul>
  );
}
