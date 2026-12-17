"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox, FormField, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { useHydrated } from "@/lib/use-hydrated";
import { sendBasketRequest, sendContactMessage } from "../actions";
import { type SendResult, TOPICS } from "../schema";

/** Time the form was opened (for the server's "too fast" spam check). */
function useStartedAt() {
  const started = useRef(0);
  useEffect(() => {
    started.current = Date.now();
  }, []);
  return () => started.current || Date.now();
}

/** Hidden from people; bots fill it in and get rejected. */
function Honeypot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Website
        <input
          tabIndex={-1}
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  );
}

function Sent({ refNo, onAgain }: { refNo: string; onAgain: () => void }) {
  return (
    <div
      role="status"
      className="rounded-[var(--radius-md)] border border-border bg-surface p-6 text-center"
    >
      <CheckCircle2 className="mx-auto size-10 text-success" aria-hidden />
      <h2 className="mt-2 text-2xl">Thank you! Your message is sent.</h2>
      <p className="mt-1 text-text-muted">
        Your reference number is <strong data-testid="message-ref">{refNo}</strong>. We&apos;ll
        reply soon.
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <Button variant="secondary" onClick={onAgain}>
          Send another message
        </Button>
        <Button asChild variant="ghost">
          <Link href="/shop">Browse fruit</Link>
        </Button>
      </div>
    </div>
  );
}

const EMPTY_CONTACT = {
  name: "",
  phone: "",
  email: "",
  topic: "general" as keyof typeof TOPICS,
  message: "",
  consent: false,
  website: "",
};

export function ContactForm({ defaultTopic = "general" }: { defaultTopic?: keyof typeof TOPICS }) {
  const startedAt = useStartedAt();
  const ready = useHydrated();
  const [f, setF] = useState({ ...EMPTY_CONTACT, topic: defaultTopic });
  const [result, setResult] = useState<SendResult | null>(null);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const errors = (result && !result.ok && result.fieldErrors) || {};

  if (result?.ok)
    return (
      <Sent
        refNo={result.refNo}
        onAgain={() => (setResult(null), setF({ ...EMPTY_CONTACT, topic: defaultTopic }))}
      />
    );

  return (
    <form
      noValidate
      data-ready={ready || undefined}
      className="relative flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await sendContactMessage({
            ...f,
            consent: f.consent as true,
            startedAt: startedAt(),
          });
          setResult(res);
          if (!res.ok) toast.error(res.error);
        });
      }}
    >
      <FormMessage result={result && !result.ok ? result : null} />
      <Honeypot value={f.website} onChange={(v) => set("website", v)} />
      <div className="grid gap-4 md:grid-cols-2">
        <FormField label="Your name" required error={errors.name}>
          {(a) => (
            <Input
              {...a}
              autoComplete="name"
              value={f.name}
              onChange={(e) => set("name", e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Topic">
          {(a) => (
            <Select
              {...a}
              value={f.topic}
              onChange={(e) => set("topic", e.target.value as keyof typeof TOPICS)}
            >
              {Object.entries(TOPICS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField
          label="Mobile number"
          error={errors.phone}
          hint="Phone or email — at least one, so we can reply."
        >
          {(a) => (
            <Input
              {...a}
              type="tel"
              autoComplete="tel"
              value={f.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Email" error={errors.email}>
          {(a) => (
            <Input
              {...a}
              type="email"
              autoComplete="email"
              value={f.email}
              onChange={(e) => set("email", e.target.value)}
            />
          )}
        </FormField>
      </div>
      <FormField
        label="Message"
        required
        error={errors.message}
        hint={`${f.message.length} / 1000`}
      >
        {(a) => (
          <Textarea
            {...a}
            rows={5}
            maxLength={1000}
            value={f.message}
            onChange={(e) => set("message", e.target.value)}
          />
        )}
      </FormField>
      <div>
        <Checkbox
          label="I agree that the shop may use these details to reply to me."
          checked={f.consent}
          onChange={(e) => set("consent", e.target.checked)}
        />
        {errors.consent && <p className="text-sm text-danger">{errors.consent}</p>}
      </div>
      <div>
        <Button type="submit" size="lg" loading={pending}>
          Send message
        </Button>
      </div>
    </form>
  );
}

const EMPTY_BASKET = {
  name: "",
  phone: "",
  email: "",
  occasion: "",
  budget: "",
  date: "",
  area: "",
  recipientName: "",
  message: "",
  consent: false,
  website: "",
};

export function BasketRequestForm({ areas }: { areas: string[] }) {
  const startedAt = useStartedAt();
  const ready = useHydrated();
  const [f, setF] = useState(EMPTY_BASKET);
  const [result, setResult] = useState<SendResult | null>(null);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const errors = (result && !result.ok && result.fieldErrors) || {};

  if (result?.ok)
    return <Sent refNo={result.refNo} onAgain={() => (setResult(null), setF(EMPTY_BASKET))} />;

  return (
    <form
      noValidate
      data-ready={ready || undefined}
      className="relative flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await sendBasketRequest({
            ...f,
            consent: f.consent as true,
            startedAt: startedAt(),
          });
          setResult(res);
          if (!res.ok) toast.error(res.error);
        });
      }}
    >
      <FormMessage result={result && !result.ok ? result : null} />
      <Honeypot value={f.website} onChange={(v) => set("website", v)} />
      <div className="grid gap-4 md:grid-cols-2">
        <FormField label="Occasion">
          {(a) => (
            <Select {...a} value={f.occasion} onChange={(e) => set("occasion", e.target.value)}>
              <option value="">Choose…</option>
              {[
                "Birthday",
                "Get well",
                "Thank you",
                "Anniversary",
                "Festival",
                "Corporate gift",
                "Visit / sympathy",
                "Other",
              ].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label="Budget">
          {(a) => (
            <Select {...a} value={f.budget} onChange={(e) => set("budget", e.target.value)}>
              <option value="">Choose…</option>
              {[
                "Up to LKR 5,000",
                "LKR 5,000 – 10,000",
                "LKR 10,000 – 20,000",
                "Over LKR 20,000",
              ].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label="Delivery date">
          {(a) => (
            <Input
              {...a}
              type="date"
              value={f.date}
              onChange={(e) => set("date", e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Delivery area">
          {(a) => (
            <Select {...a} value={f.area} onChange={(e) => set("area", e.target.value)}>
              <option value="">Choose…</option>
              {areas.map((o) => (
                <option key={o}>{o}</option>
              ))}
              <option>Pickup from the shop</option>
              <option>Somewhere else</option>
            </Select>
          )}
        </FormField>
        <FormField label="Who is it for? (optional)">
          {(a) => (
            <Input
              {...a}
              value={f.recipientName}
              onChange={(e) => set("recipientName", e.target.value)}
            />
          )}
        </FormField>
      </div>
      <FormField
        label="Tell us about the basket"
        required
        error={errors.message}
        hint="Favourite fruits, size, a message for the card…"
      >
        {(a) => (
          <Textarea
            {...a}
            rows={4}
            maxLength={800}
            value={f.message}
            onChange={(e) => set("message", e.target.value)}
          />
        )}
      </FormField>
      <div className="grid gap-4 md:grid-cols-3">
        <FormField label="Your name" required error={errors.name}>
          {(a) => (
            <Input
              {...a}
              autoComplete="name"
              value={f.name}
              onChange={(e) => set("name", e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Mobile number" error={errors.phone}>
          {(a) => (
            <Input
              {...a}
              type="tel"
              autoComplete="tel"
              value={f.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Email" error={errors.email}>
          {(a) => (
            <Input
              {...a}
              type="email"
              autoComplete="email"
              value={f.email}
              onChange={(e) => set("email", e.target.value)}
            />
          )}
        </FormField>
      </div>
      <div>
        <Checkbox
          label="I agree that the shop may use these details to reply to me."
          checked={f.consent}
          onChange={(e) => set("consent", e.target.checked)}
        />
        {errors.consent && <p className="text-sm text-danger">{errors.consent}</p>}
      </div>
      <div>
        <Button type="submit" size="lg" loading={pending}>
          Send basket request
        </Button>
      </div>
    </form>
  );
}
