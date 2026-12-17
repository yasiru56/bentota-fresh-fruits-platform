import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/data/auth";
import { parseSettings } from "@/data/settings";
import { api } from "@/data/api";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { SettingsForms } from "@/features/admin/settings/components/settings-forms";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <AdminPageHeader
        title="Settings"
        description="Shop details, opening hours, payment and order rules. Changes show on the site within seconds."
      />
      <Suspense fallback={<AdminSkeleton />}>
        <SettingsLoader />
      </Suspense>
    </>
  );
}

async function SettingsLoader() {
  await requireAdmin();
  const { settings } = await api<{ settings: { key: string; value: unknown }[] }>(
    "/v1/admin/settings",
    { auth: true },
  );
  return <SettingsForms settings={parseSettings(settings)} />;
}
