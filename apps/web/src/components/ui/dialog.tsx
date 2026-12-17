"use client";

import { Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * One accessible base for every popup (plan v3 §12.5): Esc and outside click
 * close it, focus is trapped and returned to the opener, and the page behind
 * does not scroll. All of this comes from Radix Dialog.
 */
export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

// Each overlay shares its content's layer; the content comes later in the
// DOM, so it sits on top of its own overlay.
const dialogOverlay = "fixed inset-0 z-[var(--z-dialog)] bg-black/40";
const sheetOverlay = "fixed inset-0 z-[var(--z-drawer)] bg-black/40";

function CloseButton() {
  return (
    <D.Close
      className="absolute top-3 right-3 inline-flex size-11 items-center justify-center rounded-full text-current hover:bg-current/10"
      aria-label="Close"
    >
      <X className="size-5" aria-hidden />
    </D.Close>
  );
}

interface ContentProps extends ComponentProps<typeof D.Content> {
  title: string;
  description?: string;
  /** Hide the title visually but keep it for screen readers. */
  hideTitle?: boolean;
  children?: ReactNode;
}

export function DialogContent({
  title,
  description,
  hideTitle,
  className,
  children,
  ...props
}: ContentProps) {
  return (
    <D.Portal>
      <D.Overlay className={dialogOverlay} />
      <D.Content
        className={cn(
          "fixed top-1/2 left-1/2 z-[var(--z-dialog)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2",
          "rounded-[var(--radius-md)] bg-surface-raised p-6 shadow-xl",
          className,
        )}
        {...(description ? {} : { "aria-describedby": undefined })}
        {...props}
      >
        <D.Title className={cn("pr-10 text-xl", hideTitle && "sr-only")}>{title}</D.Title>
        {description && (
          <D.Description className="mt-1 text-text-muted">{description}</D.Description>
        )}
        <div className="mt-4">{children}</div>
        <CloseButton />
      </D.Content>
    </D.Portal>
  );
}

interface SheetProps extends ContentProps {
  side?: "right" | "bottom" | "left";
}

/** A dialog that slides in from a side (cart drawer, mobile menu, filter sheet). */
export function SheetContent({
  side = "right",
  title,
  description,
  hideTitle,
  className,
  children,
  ...props
}: SheetProps) {
  const position = {
    right: "inset-y-0 right-0 h-full w-full max-w-[450px]",
    left: "inset-y-0 left-0 h-full w-full max-w-[360px]",
    bottom: "inset-x-0 bottom-0 max-h-[85vh] w-full rounded-t-[var(--radius-md)]",
  }[side];

  return (
    <D.Portal>
      <D.Overlay className={sheetOverlay} />
      <D.Content
        className={cn(
          "fixed z-[var(--z-drawer)] flex flex-col overflow-y-auto bg-surface-raised p-6 shadow-xl",
          position,
          className,
        )}
        {...(description ? {} : { "aria-describedby": undefined })}
        {...props}
      >
        <D.Title className={cn("pr-10 text-xl", hideTitle && "sr-only")}>{title}</D.Title>
        {description && (
          <D.Description className="mt-1 text-text-muted">{description}</D.Description>
        )}
        <div className="mt-4 flex-1">{children}</div>
        <CloseButton />
      </D.Content>
    </D.Portal>
  );
}
