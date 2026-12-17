"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormField, FormMessage, Input, Panel, Textarea } from "@/components/ui/form";
import type { ActionResult } from "@/data/auth";
import type { PolicySlug } from "@/features/settings/schemas";
import { savePolicy } from "../actions";

export function PolicyForm({
  slug,
  title: initialTitle,
  body: initialBody,
}: {
  slug: PolicySlug;
  title: string;
  body: string;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState(initialBody);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const errors = (result && !result.ok && result.fieldErrors) || {};

  return (
    <Panel>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const res = await savePolicy(slug, { title, body });
            setResult(res);
            if (res.ok) {
              toast.success(res.message ?? "Saved.");
              router.refresh();
            } else toast.error(res.error);
          });
        }}
      >
        <FormMessage result={result && !result.ok ? result : null} />
        <FormField label="Page title" required error={errors.title}>
          {(f) => (
            <Input {...f} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          )}
        </FormField>
        <FormField
          label="Text"
          required
          error={errors.body}
          hint="Simple formatting: start a line with ## for a heading, - for a list item. Leave an empty line between paragraphs."
        >
          {(f) => (
            <Textarea
              {...f}
              rows={18}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="font-mono text-sm"
            />
          )}
        </FormField>
        <div>
          <Button type="submit" loading={pending}>
            Save policy
          </Button>
        </div>
      </form>
    </Panel>
  );
}
