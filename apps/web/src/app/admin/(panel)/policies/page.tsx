import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Panel } from "@/components/ui/form";
import { requireAdmin } from "@/data/auth";
import { api } from "@/data/api";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";

export const metadata: Metadata = { title: "Policies" };

export default function PoliciesPage() {
  return (
    <>
      <AdminPageHeader
        title="Policies"
        description="Privacy, terms, delivery and returns pages. Review each template before launch."
      />
      <Suspense fallback={<AdminSkeleton />}>
        <PolicyList />
      </Suspense>
    </>
  );
}

const dateFmt = new Intl.DateTimeFormat("en-LK", { dateStyle: "medium", timeZone: "Asia/Colombo" });

async function PolicyList() {
  await requireAdmin();
  const { policies: data } = await api<{
    policies: { slug: string; title: string; is_template: boolean; updated_at: string }[];
  }>("/v1/admin/policies", { auth: true });

  return (
    <Panel>
      <ul className="divide-y divide-border">
        {(data ?? []).map((p) => (
          <li key={p.slug} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div>
              <Link href={`/admin/policies/${p.slug}`} className="font-ui font-semibold underline">
                {p.title}
              </Link>
              <p className="text-sm text-text-muted">
                Last changed {dateFmt.format(new Date(p.updated_at))}
              </p>
            </div>
            {p.is_template ? (
              <span className="rounded-full bg-warning/10 px-2 py-0.5 text-sm text-warning">
                Template: needs review
              </span>
            ) : (
              <span className="rounded-full bg-success/10 px-2 py-0.5 text-sm text-success">
                Reviewed
              </span>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
