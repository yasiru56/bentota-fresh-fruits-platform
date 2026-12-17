import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/data/auth";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { ZoneForm } from "@/features/admin/delivery/components/zone-form";

export const metadata: Metadata = { title: "New delivery area" };

export default function NewZonePage() {
  return (
    <>
      <AdminPageHeader
        title="New delivery area"
        description={
          <Link href="/admin/delivery" className="underline">
            Back to delivery areas
          </Link>
        }
      />
      <Suspense fallback={<AdminSkeleton />}>
        <NewZone />
      </Suspense>
    </>
  );
}

async function NewZone() {
  await requireAdmin();
  return <ZoneForm zone={null} />;
}
