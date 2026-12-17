"use client";

import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormField, Input, Panel } from "@/components/ui/form";
import type { ActionResult } from "@/data/auth";
import { deleteCategory, moveCategory, saveCategory } from "../actions";
import type { AdminCategory } from "../queries";
import { slugify } from "../schemas";

function CategoryForm({ category, onDone }: { category?: AdminCategory; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const errors = (result && !result.ok && result.fieldErrors) || {};

  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await saveCategory(category?.id ?? null, {
            name,
            slug: slug || slugify(name),
          });
          setResult(res);
          if (!res.ok) return void toast.error(res.error);
          toast.success(res.message ?? "Saved.");
          if (!category) {
            setName("");
            setSlug("");
          }
          onDone();
          router.refresh();
        });
      }}
    >
      <FormField label="Name" required error={errors.name} className="min-w-48 flex-1">
        {(f) => (
          <Input
            {...f}
            value={name}
            maxLength={60}
            onChange={(e) => {
              setName(e.target.value);
              if (!category) setSlug(slugify(e.target.value));
            }}
          />
        )}
      </FormField>
      <FormField label="Web address" error={errors.slug} className="min-w-48 flex-1">
        {(f) => (
          <Input
            {...f}
            value={slug}
            maxLength={60}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
          />
        )}
      </FormField>
      <Button type="submit" loading={pending}>
        {category ? "Save" : "Add fruit type"}
      </Button>
      {category && (
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      )}
    </form>
  );
}

export function CategoryManager({ categories }: { categories: AdminCategory[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>) {
    startTransition(async () => {
      const res = await action();
      if (res.ok) {
        if (res.message) toast.success(res.message);
        router.refresh();
      } else toast.error(res.error);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Panel title="Add a fruit type">
        <CategoryForm onDone={() => undefined} />
      </Panel>

      <Panel title="Fruit types" description="The order here is the order on the shop.">
        {categories.length === 0 ? (
          <p className="text-text-muted">No fruit types yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {categories.map((c, i) => (
              <li key={c.id} className="py-3">
                {editing === c.id ? (
                  <CategoryForm category={c} onDone={() => setEditing(null)} />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-ui font-semibold">{c.name}</p>
                      <p className="text-sm text-text-muted">
                        /{c.slug} · {c.productCount} {c.productCount === 1 ? "product" : "products"}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={i === 0 || pending}
                        onClick={() => run(() => moveCategory(c.id, -1))}
                        aria-label={`Move ${c.name} up`}
                      >
                        <ArrowUp className="size-4" aria-hidden />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={i === categories.length - 1 || pending}
                        onClick={() => run(() => moveCategory(c.id, 1))}
                        aria-label={`Move ${c.name} down`}
                      >
                        <ArrowDown className="size-4" aria-hidden />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditing(c.id)}>
                        <Pencil className="size-4" aria-hidden /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending || c.productCount > 0}
                        title={c.productCount > 0 ? "Move or delete its products first" : undefined}
                        onClick={() => {
                          if (confirm(`Delete “${c.name}”?`)) run(() => deleteCategory(c.id));
                        }}
                      >
                        <Trash2 className="size-4 text-danger" aria-hidden /> Delete
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
