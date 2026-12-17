"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormField, FormMessage, Input } from "@/components/ui/form";
import { requestPasswordReset } from "@/features/admin/auth-actions";
import { AuthCard } from "@/features/admin/components/auth-card";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState(requestPasswordReset, null);

  return (
    <AuthCard title="Reset your password">
      <form action={action} className="flex flex-col gap-4">
        <p className="text-sm text-text-muted">
          Enter your staff email. We will send you a link to set a new password.
        </p>
        <FormMessage result={state} />
        <FormField label="Email" required>
          {(f) => <Input {...f} name="email" type="email" autoComplete="email" required />}
        </FormField>
        <Button type="submit" loading={pending}>
          Send reset link
        </Button>
        <Link href="/admin/login" className="text-center text-sm underline">
          Back to log in
        </Link>
      </form>
    </AuthCard>
  );
}
