import type { ReactNode } from "react";

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl">{title}</h1>
        {description && <p className="mt-1 text-text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function AdminSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      <div className="h-9 w-56 animate-pulse rounded bg-border" />
      <div className="h-64 animate-pulse rounded-[var(--radius-md)] bg-border/60" />
    </div>
  );
}
