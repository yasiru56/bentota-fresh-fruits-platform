import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/data/auth";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { ZoneForm } from "@/features/admin/delivery/components/zone-form";
import { getZone } from "@/features/admin/delivery/queries";

export const metadata: Metadata = { title: "Edit delivery area" };

export default function EditZonePage({ params }: PageProps<"/admin/delivery/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <EditZone params={params} />
    </Suspense>
  );
}

async function EditZone({ params }: Pick<PageProps<"/admin/delivery/[id]">, "params">) {
  await requireAdmin();
  const { id } = await params;
  const zone = await getZone(id);
  if (!zone) notFound();
  return (
    <>
      <AdminPageHeader
        title={zone.name}
        description={
          <Link href="/admin/delivery" className="underline">
            Back to delivery areas
          </Link>
        }
      />
      <ZoneForm key={JSON.stringify(zone)} zone={zone} />
    </>
  );
}
