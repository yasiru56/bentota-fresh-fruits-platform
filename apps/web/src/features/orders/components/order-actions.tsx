"use client";

import { Copy, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function CopyButton({ text, label }: { text: string; label: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          toast.success(`${label} copied`);
        } catch {
          toast.error("Could not copy. Please write it down.");
        }
      }}
      aria-label={`Copy ${label.toLowerCase()}`}
    >
      <Copy className="size-4" aria-hidden /> Copy
    </Button>
  );
}

export function PrintButton() {
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={() => window.print()}
      className="print:hidden"
    >
      <Printer className="size-4" aria-hidden /> Print
    </Button>
  );
}
