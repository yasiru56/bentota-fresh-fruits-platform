import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/data/auth";
import { api } from "@/data/api";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { StaffManager } from "@/features/admin/staff/components/staff-manager";

export const metadata: Metadata = { title: "Staff" };

export default function StaffPage() {
  return (
    <>
      <AdminPageHeader
        title="Staff"
        description="Who can log in to the admin, and what they can do."
      />
      <Suspense fallback={<AdminSkeleton />}>
        <Staff />
      </Suspense>
    </>
  );
}

async function Staff() {
  const me = await requireAdmin();
  const { staff: data } = await api<{
    staff: { id: string; name: string; email: string; role: "admin" | "manager" }[];
  }>("/v1/admin/staff", { auth: true });
  return (
    <StaffManager
      meId={me.id}
      staff={data.map((p) => ({
        userId: p.id,
        name: p.name,
        email: p.email ?? "",
        role: p.role,
      }))}
    />
  );
}
