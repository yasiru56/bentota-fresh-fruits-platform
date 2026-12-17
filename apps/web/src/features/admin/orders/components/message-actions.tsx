"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setMessageStatus } from "../actions";

export function MessageActions({
  id,
  status,
}: {
  id: string;
  status: "new" | "read" | "archived";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (next: "new" | "read" | "archived") =>
    startTransition(async () => {
      const res = await setMessageStatus(id, next);
      if (res.ok) {
        toast.success(res.message ?? "Saved.");
        router.refresh();
      } else toast.error(res.error);
    });

  return (
    <>
      {status === "new" ? (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => run("read")}>
          Mark as read
        </Button>
      ) : (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run("new")}>
          Mark as new
        </Button>
      )}
      {status === "archived" ? (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run("read")}>
          Move to inbox
        </Button>
      ) : (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run("archived")}>
          Archive
        </Button>
      )}
    </>
  );
}
