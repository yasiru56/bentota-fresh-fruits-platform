import { cn } from "@/lib/cn";
import { type OrderStatus, STATUS_LABELS } from "../queries";

const STYLE: Record<OrderStatus, string> = {
  placed: "bg-accent text-on-accent",
  confirmed: "bg-surface-sage",
  packed: "bg-surface-sage",
  "out-for-delivery": "bg-primary text-on-primary",
  "ready-for-pickup": "bg-primary text-on-primary",
  delivered: "bg-success/10 text-success",
  "picked-up": "bg-success/10 text-success",
  cancelled: "bg-text-muted/15 text-text-muted line-through",
};

export function StatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-block rounded-full px-2 py-0.5 text-sm font-semibold",
        STYLE[status],
        className,
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
