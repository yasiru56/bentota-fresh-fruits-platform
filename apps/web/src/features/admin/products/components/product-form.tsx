"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Checkbox,
  FormField,
  FormMessage,
  Input,
  Panel,
  Select,
  Textarea,
} from "@/components/ui/form";
import type { ActionResult } from "@/data/auth";
import { formatLKR } from "@/lib/money";
import { saveProduct } from "../actions";
import type { AdminCategory, AdminProduct } from "../queries";
import { slugify } from "../schemas";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Form state keeps numbers as text so fields can be empty while typing. */
interface PackState {
  key: string;
  id?: string;
  label: string;
  weightGrams: string;
  weightIsApprox: boolean;
  price: string;
  compareAtPrice: string;
  trackStock: boolean;
  stockQty: string;
  availability: "in-stock" | "low" | "out";
  active: boolean;
}

interface FormState {
  name: string;
  slug: string;
  categoryId: string;
  origin: "imported" | "local";
  channel: "online" | "store" | "both";
  tags: string;
  description: string;
  originStory: string;
  storageTips: string;
  nutrition: string;
  seasonMonths: number[];
  featured: boolean;
  active: boolean;
  packs: PackState[];
}

let keySeq = 0;
const newKey = () => `pack-${++keySeq}`;

function emptyPack(): PackState {
  return {
    key: newKey(),
    label: "",
    weightGrams: "",
    weightIsApprox: false,
    price: "",
    compareAtPrice: "",
    trackStock: false,
    stockQty: "",
    availability: "in-stock",
    active: true,
  };
}

function initialState(product: AdminProduct | null, categories: AdminCategory[]): FormState {
  if (!product) {
    return {
      name: "",
      slug: "",
      categoryId: categories[0]?.id ?? "",
      origin: "local",
      channel: "both",
      tags: "",
      description: "",
      originStory: "",
      storageTips: "",
      nutrition: "",
      seasonMonths: [],
      featured: false,
      active: true,
      packs: [emptyPack()],
    };
  }
  return {
    name: product.name,
    slug: product.slug,
    categoryId: product.categoryId,
    origin: product.origin,
    channel: product.channel,
    tags: product.tags.join(", "),
    description: product.description,
    originStory: product.originStory,
    storageTips: product.storageTips,
    nutrition: product.nutrition.join("\n"),
    seasonMonths: product.seasonMonths,
    featured: product.featured,
    active: product.active,
    packs: product.packs.map((p) => ({
      key: newKey(),
      id: p.id,
      label: p.label,
      weightGrams: String(p.weightGrams),
      weightIsApprox: p.weightIsApprox,
      price: p.price === null ? "" : String(p.price),
      compareAtPrice: p.compareAtPrice === null ? "" : String(p.compareAtPrice),
      trackStock: p.trackStock,
      stockQty: p.stockQty === null ? "" : String(p.stockQty),
      availability: p.availability === "coming-soon" ? "in-stock" : p.availability,
      active: p.active,
    })),
  };
}

/** "" → null, otherwise a number (NaN is caught by validation on the server). */
function num(value: string): number | null {
  const t = value.trim().replace(/,/g, "");
  return t === "" ? null : Number(t);
}

export function ProductForm({
  product,
  categories,
}: {
  product: AdminProduct | null;
  categories: AdminCategory[];
}) {
  const router = useRouter();
  const [state, setState] = useState(() => initialState(product, categories));
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [dirty, setDirty] = useState(false);
  const [result, setResult] = useState<ActionResult<{ id: string }> | null>(null);
  const [pending, startTransition] = useTransition();
  const errors = (result && !result.ok && result.fieldErrors) || {};

  // Warn before leaving with unsaved changes (plan v3 §12.9).
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setDirty(true);
    setState((s) => {
      const next = { ...s, [key]: value };
      if (key === "name" && !slugTouched) next.slug = slugify(String(value));
      return next;
    });
  }

  function updatePack(index: number, patch: Partial<PackState>) {
    setDirty(true);
    setState((s) => ({
      ...s,
      packs: s.packs.map((p, i) => (i === index ? { ...p, ...patch } : p)),
    }));
  }

  function movePack(index: number, direction: -1 | 1) {
    setDirty(true);
    setState((s) => {
      const packs = [...s.packs];
      const to = index + direction;
      if (to < 0 || to >= packs.length) return s;
      [packs[index], packs[to]] = [packs[to], packs[index]];
      return { ...s, packs };
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const input = {
      name: state.name,
      slug: state.slug,
      categoryId: state.categoryId,
      origin: state.origin,
      channel: state.channel,
      tags: state.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      description: state.description,
      originStory: state.originStory,
      storageTips: state.storageTips,
      nutrition: state.nutrition
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean),
      seasonMonths: [...state.seasonMonths].sort((a, b) => a - b),
      featured: state.featured,
      active: state.active,
      packs: state.packs.map((p) => ({
        id: p.id,
        label: p.label,
        weightGrams: num(p.weightGrams) ?? 0,
        weightIsApprox: p.weightIsApprox,
        price: num(p.price),
        compareAtPrice: num(p.compareAtPrice),
        trackStock: p.trackStock,
        stockQty: p.trackStock ? (num(p.stockQty) ?? null) : null,
        availability: p.availability,
        active: p.active,
      })),
    };

    startTransition(async () => {
      const res = await saveProduct(product?.id ?? null, input);
      setResult(res);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setDirty(false);
      if (!product && res.data) {
        toast.success("Product created. Now add photos.");
        router.push(`/admin/products/${res.data.id}#photos`);
      } else {
        toast.success("Product saved.");
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6 pb-24">
      <FormMessage result={result && !result.ok ? result : null} />

      <Panel title="Details">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Product name" required error={errors.name}>
            {(f) => (
              <Input
                {...f}
                value={state.name}
                onChange={(e) => update("name", e.target.value)}
                maxLength={80}
              />
            )}
          </FormField>
          <FormField
            label="Web address"
            required
            error={errors.slug}
            hint={`The page will be /shop/${state.slug || "…"}`}
          >
            {(f) => (
              <Input
                {...f}
                value={state.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  update("slug", e.target.value.toLowerCase());
                }}
                maxLength={60}
              />
            )}
          </FormField>
          <FormField label="Fruit type" required error={errors.categoryId}>
            {(f) => (
              <Select
                {...f}
                value={state.categoryId}
                onChange={(e) => update("categoryId", e.target.value)}
              >
                {categories.length === 0 && <option value="">Add a fruit type first</option>}
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
          <FormField label="Origin" required>
            {(f) => (
              <Select
                {...f}
                value={state.origin}
                onChange={(e) => update("origin", e.target.value as FormState["origin"])}
              >
                <option value="local">Local</option>
                <option value="imported">Imported</option>
              </Select>
            )}
          </FormField>
          <FormField
            label="Where it is sold"
            hint="“In store only” shows the product without an Add button."
          >
            {(f) => (
              <Select
                {...f}
                value={state.channel}
                onChange={(e) => update("channel", e.target.value as FormState["channel"])}
              >
                <option value="both">Online and in the store</option>
                <option value="online">Online only</option>
                <option value="store">In store only</option>
              </Select>
            )}
          </FormField>
          <FormField
            label="Search words"
            hint="Separate with commas, e.g. local names: thambili, ambul kesel"
            error={errors.tags}
          >
            {(f) => (
              <Input {...f} value={state.tags} onChange={(e) => update("tags", e.target.value)} />
            )}
          </FormField>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6">
          <Checkbox
            label="Show on the shop"
            checked={state.active}
            onChange={(e) => update("active", e.target.checked)}
          />
          <Checkbox
            label="Featured on the home page"
            checked={state.featured}
            onChange={(e) => update("featured", e.target.checked)}
          />
        </div>
      </Panel>

      <Panel
        title="Packs and prices"
        description="What customers buy. Every pack has a fixed price. Leave the price empty to show “Coming soon”."
      >
        {errors.packs && (
          <p className="mb-3 text-sm text-danger" role="alert">
            {errors.packs}
          </p>
        )}
        <ol className="flex flex-col gap-4">
          {state.packs.map((pack, i) => {
            const e = (field: string) => errors[`packs.${i}.${field}`];
            const price = num(pack.price);
            const grams = num(pack.weightGrams);
            const perKg =
              price && grams && Number.isFinite(price) && grams > 0
                ? Math.round((price * 1000) / grams)
                : null;
            return (
              <li key={pack.key} className="rounded-[var(--radius-sm)] border border-border p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-ui text-base font-semibold">
                    Pack {i + 1}
                    {pack.label && `: ${pack.label}`}
                  </h3>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => movePack(i, -1)}
                      disabled={i === 0}
                      aria-label={`Move pack ${i + 1} up`}
                    >
                      <ArrowUp className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => movePack(i, 1)}
                      disabled={i === state.packs.length - 1}
                      aria-label={`Move pack ${i + 1} down`}
                    >
                      <ArrowDown className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={state.packs.length === 1}
                      onClick={() => {
                        setDirty(true);
                        setState((s) => ({ ...s, packs: s.packs.filter((_, j) => j !== i) }));
                      }}
                      aria-label={`Remove pack ${i + 1}`}
                    >
                      <Trash2 className="size-4" aria-hidden /> Remove
                    </Button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <FormField
                    label="Pack name"
                    required
                    error={e("label")}
                    hint="e.g. 500 g, 1 kg, Box of 12"
                  >
                    {(f) => (
                      <Input
                        {...f}
                        value={pack.label}
                        maxLength={40}
                        onChange={(ev) => updatePack(i, { label: ev.target.value })}
                      />
                    )}
                  </FormField>
                  <FormField
                    label="Weight (grams)"
                    required
                    error={e("weightGrams")}
                    hint="Average for pieces"
                  >
                    {(f) => (
                      <Input
                        {...f}
                        inputMode="numeric"
                        value={pack.weightGrams}
                        onChange={(ev) => updatePack(i, { weightGrams: ev.target.value })}
                      />
                    )}
                  </FormField>
                  <FormField
                    label="Price (LKR)"
                    error={e("price")}
                    hint={
                      perKg
                        ? `${pack.weightIsApprox ? "≈ " : ""}${formatLKR(perKg)} / kg`
                        : "Empty = Coming soon"
                    }
                  >
                    {(f) => (
                      <Input
                        {...f}
                        inputMode="numeric"
                        value={pack.price}
                        onChange={(ev) => updatePack(i, { price: ev.target.value })}
                      />
                    )}
                  </FormField>
                  <FormField
                    label="Old price (LKR)"
                    error={e("compareAtPrice")}
                    hint="Optional. Shows a sale badge"
                  >
                    {(f) => (
                      <Input
                        {...f}
                        inputMode="numeric"
                        value={pack.compareAtPrice}
                        onChange={(ev) => updatePack(i, { compareAtPrice: ev.target.value })}
                      />
                    )}
                  </FormField>
                </div>

                <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2">
                  <Checkbox
                    label="Weight is approximate (sold by the piece)"
                    checked={pack.weightIsApprox}
                    onChange={(ev) => updatePack(i, { weightIsApprox: ev.target.checked })}
                  />
                  <Checkbox
                    label="Count stock"
                    checked={pack.trackStock}
                    onChange={(ev) => updatePack(i, { trackStock: ev.target.checked })}
                  />
                  {pack.trackStock ? (
                    <FormField label="In stock" error={e("stockQty")} className="w-32">
                      {(f) => (
                        <Input
                          {...f}
                          inputMode="numeric"
                          value={pack.stockQty}
                          onChange={(ev) => updatePack(i, { stockQty: ev.target.value })}
                        />
                      )}
                    </FormField>
                  ) : (
                    <FormField label="Availability" className="w-40">
                      {(f) => (
                        <Select
                          {...f}
                          value={pack.availability}
                          disabled={pack.price.trim() === ""}
                          onChange={(ev) =>
                            updatePack(i, {
                              availability: ev.target.value as PackState["availability"],
                            })
                          }
                        >
                          <option value="in-stock">In stock</option>
                          <option value="low">Low</option>
                          <option value="out">Sold out</option>
                        </Select>
                      )}
                    </FormField>
                  )}
                  <Checkbox
                    label="Show this pack"
                    checked={pack.active}
                    onChange={(ev) => updatePack(i, { active: ev.target.checked })}
                  />
                </div>
              </li>
            );
          })}
        </ol>
        <Button
          type="button"
          variant="secondary"
          className="mt-4"
          disabled={state.packs.length >= 10}
          onClick={() => {
            setDirty(true);
            setState((s) => ({ ...s, packs: [...s.packs, emptyPack()] }));
          }}
        >
          <Plus className="size-4" aria-hidden /> Add pack
        </Button>
      </Panel>

      <Panel title="Description" description="Shown on the product page.">
        <div className="grid gap-4">
          <FormField
            label="Description"
            error={errors.description}
            hint="A few sentences about taste and use."
          >
            {(f) => (
              <Textarea
                {...f}
                rows={4}
                maxLength={2000}
                value={state.description}
                onChange={(e) => update("description", e.target.value)}
              />
            )}
          </FormField>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              label="Origin story"
              error={errors.originStory}
              hint="Where it comes from (optional)."
            >
              {(f) => (
                <Textarea
                  {...f}
                  rows={3}
                  maxLength={2000}
                  value={state.originStory}
                  onChange={(e) => update("originStory", e.target.value)}
                />
              )}
            </FormField>
            <FormField label="Storage tips" error={errors.storageTips}>
              {(f) => (
                <Textarea
                  {...f}
                  rows={3}
                  maxLength={1000}
                  value={state.storageTips}
                  onChange={(e) => update("storageTips", e.target.value)}
                />
              )}
            </FormField>
          </div>
          <FormField label="Nutrition highlights" hint="One per line, e.g. High in vitamin C">
            {(f) => (
              <Textarea
                {...f}
                rows={3}
                value={state.nutrition}
                onChange={(e) => update("nutrition", e.target.value)}
              />
            )}
          </FormField>
          <fieldset>
            <legend className="mb-1 text-sm font-medium">In season</legend>
            <div className="flex flex-wrap gap-x-4">
              {MONTHS.map((m, i) => (
                <Checkbox
                  key={m}
                  label={m}
                  checked={state.seasonMonths.includes(i + 1)}
                  onChange={(e) =>
                    update(
                      "seasonMonths",
                      e.target.checked
                        ? [...state.seasonMonths, i + 1]
                        : state.seasonMonths.filter((x) => x !== i + 1),
                    )
                  }
                />
              ))}
            </div>
          </fieldset>
        </div>
      </Panel>

      <div className="fixed inset-x-0 bottom-0 z-[var(--z-header)] border-t border-border bg-surface/95 px-4 py-3 backdrop-blur lg:left-64">
        <div className="flex items-center justify-end gap-3">
          {dirty && <span className="text-sm text-text-muted">Unsaved changes</span>}
          <Button type="submit" loading={pending}>
            {product ? "Save changes" : "Create product"}
          </Button>
        </div>
      </div>
    </form>
  );
}
