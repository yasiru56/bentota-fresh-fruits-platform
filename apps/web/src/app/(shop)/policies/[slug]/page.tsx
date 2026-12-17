import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { getPolicy } from "@/data/settings";
import { POLICY_SLUGS, type PolicySlug } from "@/features/settings/schemas";

export function generateStaticParams() {
  return POLICY_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const policy = POLICY_SLUGS.includes(slug as PolicySlug)
    ? await getPolicy(slug as PolicySlug)
    : null;
  return policy
    ? { title: policy.title, alternates: { canonical: `/policies/${slug}` } }
    : { title: "Page not found" };
}

/** Policy pages written by the owner in Admin → Policies (plan v3 §12.8). */
export default async function PolicyPage({ params }: PageProps<"/policies/[slug]">) {
  const { slug } = await params;
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
      <Policy slug={slug} />
    </main>
  );
}

const dateFmt = new Intl.DateTimeFormat("en-LK", { dateStyle: "long", timeZone: "Asia/Colombo" });

async function Policy({ slug }: { slug: string }) {
  if (!POLICY_SLUGS.includes(slug as PolicySlug)) notFound();
  const policy = await getPolicy(slug as PolicySlug);
  if (!policy) notFound();

  return (
    <article>
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
        <Link href="/" className="hover:underline">
          Home
        </Link>{" "}
        › <span aria-current="page">{policy.title}</span>
      </nav>
      <h1 className="mt-2 text-4xl md:text-5xl">{policy.title}</h1>
      <p className="mt-2 text-sm text-text-muted">
        Last updated {dateFmt.format(new Date(policy.updatedAt))}
      </p>
      <div className="mt-8">
        <Markdown source={policy.body} />
      </div>
    </article>
  );
}
