import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/data/auth";
import { api } from "@/data/api";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { PolicyForm } from "@/features/admin/settings/components/policy-form";
import { POLICY_SLUGS, type PolicySlug } from "@/features/settings/schemas";

export const metadata: Metadata = { title: "Edit policy" };

export default function EditPolicyPage({ params }: PageProps<"/admin/policies/[slug]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <EditPolicy params={params} />
    </Suspense>
  );
}

async function EditPolicy({ params }: Pick<PageProps<"/admin/policies/[slug]">, "params">) {
  await requireAdmin();
  const { slug } = await params;
  if (!POLICY_SLUGS.includes(slug as PolicySlug)) notFound();

  const { policies } = await api<{
    policies: { slug: string; title: string; body: string; is_template: boolean }[];
  }>("/v1/admin/policies", { auth: true });
  const data = policies.find((p) => p.slug === slug);
  if (!data) notFound();

  return (
    <>
      <AdminPageHeader
        title={data.title}
        description={
          <>
            {data.is_template && "This is still a template: edit it and remove the TEMPLATE line. "}
            <Link href="/admin/policies" className="underline">
              Back to policies
            </Link>
          </>
        }
      />
      <PolicyForm slug={slug as PolicySlug} title={data.title} body={data.body} />
    </>
  );
}
