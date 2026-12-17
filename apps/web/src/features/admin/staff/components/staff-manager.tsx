"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormField, FormMessage, Input, Panel, Select } from "@/components/ui/form";
import type { ActionResult } from "@/data/auth";
import { addStaff, removeStaff, setStaffPassword, setStaffRole } from "../actions";

export interface StaffRow {
  userId: string;
  name: string;
  email: string;
  role: "admin" | "manager";
}

function AddStaffForm() {
  const router = useRouter();
  const [v, setV] = useState({
    name: "",
    email: "",
    role: "manager" as "admin" | "manager",
    password: "",
  });
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const errors = (result && !result.ok && result.fieldErrors) || {};

  return (
    <Panel
      title="Add staff"
      description="Managers handle products, photos, availability, orders and messages. Admins can also change settings and staff."
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const res = await addStaff(v);
            setResult(res);
            if (!res.ok) return void toast.error(res.error);
            toast.success("Staff member added.");
            setV({ name: "", email: "", role: "manager", password: "" });
            router.refresh();
          });
        }}
      >
        <FormMessage result={result} />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <FormField label="Name" required error={errors.name}>
            {(f) => (
              <Input {...f} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
            )}
          </FormField>
          <FormField label="Email (their login)" required error={errors.email}>
            {(f) => (
              <Input
                {...f}
                type="email"
                value={v.email}
                onChange={(e) => setV({ ...v, email: e.target.value })}
              />
            )}
          </FormField>
          <FormField label="Role" required>
            {(f) => (
              <Select
                {...f}
                value={v.role}
                onChange={(e) => setV({ ...v, role: e.target.value as "admin" | "manager" })}
              >
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
              </Select>
            )}
          </FormField>
          <FormField
            label="Temporary password"
            required
            error={errors.password}
            hint="At least 10 characters. They change it after logging in."
          >
            {(f) => (
              <Input
                {...f}
                type="text"
                autoComplete="off"
                value={v.password}
                onChange={(e) => setV({ ...v, password: e.target.value })}
              />
            )}
          </FormField>
        </div>
        <div>
          <Button type="submit" loading={pending}>
            Add staff member
          </Button>
        </div>
      </form>
    </Panel>
  );
}

export function StaffManager({ staff, meId }: { staff: StaffRow[]; meId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>) {
    startTransition(async () => {
      const res = await action();
      if (res.ok) {
        toast.success(res.message ?? "Done.");
        router.refresh();
      } else toast.error(res.error);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Panel title="Staff">
        <ul className="divide-y divide-border">
          {staff.map((s) => {
            const me = s.userId === meId;
            return (
              <li key={s.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-ui font-semibold">
                    {s.name || s.email}{" "}
                    {me && <span className="text-sm font-normal text-text-muted">(you)</span>}
                  </p>
                  <p className="text-sm text-text-muted">{s.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-sm">
                    <span className="sr-only">Role for {s.name || s.email}</span>
                    <select
                      value={s.role}
                      disabled={me || pending}
                      onChange={(e) =>
                        run(() => setStaffRole(s.userId, e.target.value as "admin" | "manager"))
                      }
                      className="h-10 rounded-[var(--radius-sm)] border border-border-strong bg-surface px-2"
                    >
                      <option value="manager">Manager</option>
                      <option value="admin">Admin</option>
                    </select>
                  </label>
                  {!me && (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={pending}
                        onClick={() => {
                          const pw = prompt(
                            `New temporary password for ${s.email} (at least 10 characters):`,
                          );
                          if (pw) run(() => setStaffPassword(s.userId, pw));
                        }}
                      >
                        Set password
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={pending}
                        onClick={() => {
                          if (
                            confirm(
                              `Remove admin access for ${s.email}? They will no longer be able to log in.`,
                            )
                          ) {
                            run(() => removeStaff(s.userId));
                          }
                        }}
                      >
                        Remove
                      </Button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>
      <AddStaffForm />
    </div>
  );
}
