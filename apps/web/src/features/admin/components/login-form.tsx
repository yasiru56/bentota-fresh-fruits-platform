"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormField, FormMessage, Input } from "@/components/ui/form";
import { useHydrated } from "@/lib/use-hydrated";
import { login } from "../auth-actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, null);
  const ready = useHydrated();

  return (
    <form action={action} data-ready={ready || undefined} className="flex flex-col gap-4">
      <FormMessage result={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <FormField label="Email" required>
        {(f) => <Input {...f} name="email" type="email" autoComplete="username" required />}
      </FormField>
      <FormField label="Password" required>
        {(f) => (
          <Input {...f} name="password" type="password" autoComplete="current-password" required />
        )}
      </FormField>
      <Button type="submit" loading={pending}>
        Log in
      </Button>
      <Link href="/admin/forgot-password" className="text-center text-sm underline">
        Forgot your password?
      </Link>
    </form>
  );
}
