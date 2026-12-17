import { Slot } from "radix-ui";
import { Loader2 } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const variants = {
  /** Forest Black with lime text: main action on cream or white. */
  primary: "bg-primary text-on-primary hover:brightness-125",
  /** Lime with Forest Black text: main action on Forest Black bands. */
  accent: "bg-accent text-on-accent hover:brightness-95",
  secondary: "border border-border-strong bg-surface text-text hover:bg-bg",
  ghost: "text-text hover:bg-surface",
  danger: "bg-danger text-white hover:brightness-110",
  whatsapp: "bg-[#1f7a4d] text-white hover:brightness-110",
} as const;

const sizes = {
  sm: "h-9 px-3 text-sm",
  // 44px minimum height for main mobile buttons (plan v3 §12.5).
  md: "h-11 px-5 text-base",
  lg: "h-12 px-6 text-base",
} as const;

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  /** Shows a spinner and disables the button. */
  loading?: boolean;
  /** Render the child element (e.g. a Link) with button styles. */
  asChild?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  asChild = false,
  className,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-ui font-bold transition",
    "disabled:cursor-not-allowed disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );

  if (asChild) {
    return (
      <Slot.Root className={classes} {...props}>
        {children}
      </Slot.Root>
    );
  }

  return (
    <button
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
