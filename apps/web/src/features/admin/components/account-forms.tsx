"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormField, FormMessage, Input, Panel } from "@/components/ui/form";
import { changePassword, updateMyName } from "../auth-actions";

export function AccountForms({ name, email }: { name: string; email: string }) {
  const [nameState, nameAction, namePending] = useActionState(updateMyName, null);
  const [pwState, pwAction, pwPending] = useActionState(changePassword, null);
  const pwErrors = (pwState && !pwState.ok && pwState.fieldErrors) || {};

  return (
    <div className="grid max-w-2xl gap-6">
      <Panel title="Your details" description={`You log in as ${email}.`}>
        <form action={nameAction} className="flex flex-col gap-4">
          <FormMessage result={nameState} />
          <FormField label="Your name" required>
            {(f) => <Input {...f} name="name" defaultValue={name} maxLength={80} required />}
          </FormField>
          <div>
            <Button type="submit" loading={namePending}>
              Save name
            </Button>
          </div>
        </form>
      </Panel>

      <Panel
        title="Change password"
        description="Use at least 10 characters. A short sentence works well."
      >
        <form action={pwAction} className="flex flex-col gap-4">
          <FormMessage result={pwState} />
          <FormField label="New password" required error={pwErrors.password}>
            {(f) => (
              <Input
                {...f}
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={10}
                required
              />
            )}
          </FormField>
          <FormField label="Type it again" required error={pwErrors.confirm}>
            {(f) => (
              <Input {...f} name="confirm" type="password" autoComplete="new-password" required />
            )}
          </FormField>
          <div>
            <Button type="submit" loading={pwPending}>
              Change password
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
