import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { requireStaff } from "@/data/auth";
import { api } from "@/data/api";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { MessageActions } from "@/features/admin/orders/components/message-actions";
import { cn } from "@/lib/cn";
import { formatLkMobile, normalizeLkMobile } from "@/lib/phone";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Messages" };

const TOPICS: Record<string, string> = {
  general: "General",
  order: "About an order",
  wholesale: "Wholesale",
  "gift-basket": "Gift basket",
  feedback: "Feedback",
};

const TABS = [
  { value: "new", label: "New" },
  { value: "read", label: "Read" },
  { value: "archived", label: "Archived" },
] as const;

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Colombo",
});

export default function MessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  return (
    <>
      <AdminPageHeader
        title="Messages"
        description="From the contact and gift-basket forms. Reply by WhatsApp or email."
      />
      <Suspense fallback={<AdminSkeleton />}>
        <Messages searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Messages({ searchParams }: Pick<PageProps<"/admin/messages">, "searchParams">) {
  await requireStaff();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.value === sp.show)?.value ?? "new";
  const { messages } = await api<{
    messages: {
      id: string;
      ref_no: string;
      topic: string;
      name: string;
      phone: string | null;
      email: string | null;
      body: string;
      status: "new" | "read" | "archived";
      created_at: string;
    }[];
  }>(`/v1/admin/messages?status=${tab}`, { auth: true });

  return (
    <>
      <nav aria-label="Message folders" className="mb-4 flex gap-2">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={`/admin/messages?show=${t.value}`}
            aria-current={t.value === tab ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full border px-4 font-ui font-semibold",
              t.value === tab
                ? "border-primary bg-primary text-on-primary"
                : "border-border-strong bg-surface",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {messages.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-border bg-surface p-8 text-center text-text-muted">
          No {tab === "new" ? "new " : tab === "archived" ? "archived " : ""}messages.
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {messages.map((m) => {
            const mobile = m.phone ? normalizeLkMobile(m.phone) : null;
            const wa = mobile
              ? whatsappLink(
                  mobile.replace("+", ""),
                  `Hello ${m.name}, thank you for your message (${m.ref_no}).`,
                )
              : null;
            return (
              <li
                key={m.id}
                className="rounded-[var(--radius-md)] border border-border bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-ui font-bold">{m.name}</p>
                    <p className="text-sm text-text-muted">
                      {[mobile ? formatLkMobile(mobile) : m.phone, m.email]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <p className="text-right text-sm text-text-muted">
                    <span className="rounded-full bg-surface-sage px-2 py-0.5 text-text">
                      {TOPICS[m.topic]}
                    </span>
                    <br />
                    {m.ref_no} · {timeFmt.format(new Date(m.created_at))}
                  </p>
                </div>
                <p className="mt-3 whitespace-pre-line">{m.body}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {wa && (
                    <Button asChild size="sm" variant="whatsapp">
                      <a href={wa} target="_blank" rel="noreferrer">
                        Reply on WhatsApp
                      </a>
                    </Button>
                  )}
                  {m.email && (
                    <Button asChild size="sm" variant="secondary">
                      <a
                        href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: your message ${m.ref_no}`)}`}
                      >
                        Reply by email
                      </a>
                    </Button>
                  )}
                  <MessageActions id={m.id} status={m.status} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
