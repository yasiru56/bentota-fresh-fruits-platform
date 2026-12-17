import type { Metadata } from "next";
import { Suspense } from "react";
import { requireStaff } from "@/data/auth";
import { AccountForms } from "@/features/admin/components/account-forms";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";

export const metadata: Metadata = { title: "My account" };

export default function AccountPage() {
  return (
    <>
      <AdminPageHeader title="My account" />
      <Suspense fallback={<AdminSkeleton />}>
        <Account />
      </Suspense>
    </>
  );
}

async function Account() {
  const staff = await requireStaff();
  return <AccountForms name={staff.name} email={staff.email} />;
}
