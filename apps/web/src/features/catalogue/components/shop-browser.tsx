"use client";

import { useHydrated } from "@/lib/use-hydrated";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger, SheetContent } from "@/components/ui/dialog";
import type { CategorySummary } from "@/data/products";
import type { Product } from "@/data/types";
import { cn } from "@/lib/cn";
import {
  DEFAULT_FILTERS,
  SORTS,
  type ShopFilters,
  type SortKey,
  applyFilters,
  categoryCounts,
  isInStock,
  isOnSale,
  parseFilters,
  serializeFilters,
  sortProducts,
} from "@/lib/shop-filters";
import { setLocationSearch, useLocationSearch } from "@/lib/use-location-search";
import { ProductCard } from "./product-card";

const ORIGINS = [
  { value: "", label: "All" },
  { value: "local", label: "Local" },
  { value: "imported", label: "Imported" },
] as const;

function FilterPanel({
  filters,
  categories,
  counts,
  products,
  onChange,
}: {
  filters: ShopFilters;
  categories: CategorySummary[];
  counts: Map<string, number>;
  products: Product[];
  onChange: (next: Partial<ShopFilters>) => void;
}) {
  const others = applyFilters(products, { ...filters, stock: false, sale: false });
  const stockCount = others.filter(isInStock).length;
  const saleCount = others.filter(isOnSale).length;

  return (
    <div className="flex flex-col gap-6">
      <fieldset>
        <legend className="mb-2 font-ui font-bold">Fruit type</legend>
        <ul className="flex flex-col">
          {categories.map((c) => {
            const count = counts.get(c.slug) ?? 0;
            const checked = filters.cat.includes(c.slug);
            return (
              <li key={c.slug}>
                <label
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-3",
                    count === 0 && !checked && "cursor-not-allowed opacity-50",
                  )}
                >
                  <input
                    type="checkbox"
                    className="size-5 accent-[var(--forest-black)]"
                    checked={checked}
                    disabled={count === 0 && !checked}
                    onChange={(e) =>
                      onChange({
                        cat: e.target.checked
                          ? [...filters.cat, c.slug]
                          : filters.cat.filter((x) => x !== c.slug),
                      })
                    }
                  />
                  <span className="flex-1">{c.name}</span>
                  <span className="text-sm text-text-muted">{count}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-ui font-bold">Origin</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {ORIGINS.map((o) => {
            const active = filters.origin === o.value;
            return (
              <button
                key={o.label}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange({ origin: o.value })}
                className={cn(
                  "min-h-11 rounded-full border px-4 font-ui font-semibold",
                  active
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border-strong bg-surface hover:bg-bg",
                )}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="flex flex-col">
        <legend className="mb-2 font-ui font-bold">Show only</legend>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            role="switch"
            className="size-5 accent-[var(--forest-black)]"
            checked={filters.stock}
            onChange={(e) => onChange({ stock: e.target.checked })}
          />
          <span className="flex-1">In stock</span>
          <span className="text-sm text-text-muted">{stockCount}</span>
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            role="switch"
            className="size-5 accent-[var(--forest-black)]"
            checked={filters.sale}
            onChange={(e) => onChange({ sale: e.target.checked })}
          />
          <span className="flex-1">On offer</span>
          <span className="text-sm text-text-muted">{saleCount}</span>
        </label>
      </fieldset>
    </div>
  );
}

/**
 * The shop list with search, filters and sort kept in the URL (plan v3 §12.4):
 * links can be shared, Back undoes the last filter, and typing replaces the
 * URL instead of adding history steps.
 */
export function ShopBrowser({
  products,
  categories,
  whatsappHref,
}: {
  products: Product[];
  categories: CategorySummary[];
  whatsappHref: string | null;
}) {
  const search = useLocationSearch();
  const validCats = useMemo(() => categories.map((c) => c.slug), [categories]);
  const filters = useMemo(
    () => parseFilters(new URLSearchParams(search), validCats),
    [search, validCats],
  );
  const [query, setQuery] = useState(filters.q);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Marks the list as interactive (used by tests; filters work from here on).
  const ready = useHydrated();
  const typing = useRef(false);

  // Keep the box in step when Back/Forward changes the URL.
  useEffect(() => {
    if (!typing.current) setQuery(filters.q);
  }, [filters.q]);

  // Filters change the URL instantly (no server round trip). "push" adds a
  // Back step; "replace" (typing in search) doesn't.
  function go(next: ShopFilters, mode: "push" | "replace") {
    setLocationSearch(serializeFilters(next), mode);
  }

  const update = (patch: Partial<ShopFilters>) => go({ ...filters, ...patch }, "push");

  // Search: wait 300 ms after typing, and replace (no extra history steps).
  useEffect(() => {
    if (query.trim() === filters.q) return;
    typing.current = true;
    const t = setTimeout(() => {
      go({ ...filters, q: query.trim() }, "replace");
      typing.current = false;
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run on typing only
  }, [query]);

  const counts = useMemo(() => categoryCounts(products, filters), [products, filters]);
  const results = useMemo(
    () => sortProducts(applyFilters(products, filters), filters.sort),
    [products, filters],
  );

  const chips = [
    ...filters.cat.map((slug) => ({
      key: `cat-${slug}`,
      label: categories.find((c) => c.slug === slug)?.name ?? slug,
      remove: () => update({ cat: filters.cat.filter((c) => c !== slug) }),
    })),
    ...(filters.origin
      ? [
          {
            key: "origin",
            label: filters.origin === "local" ? "Local" : "Imported",
            remove: () => update({ origin: "" }),
          },
        ]
      : []),
    ...(filters.stock
      ? [{ key: "stock", label: "In stock", remove: () => update({ stock: false }) }]
      : []),
    ...(filters.sale
      ? [{ key: "sale", label: "On offer", remove: () => update({ sale: false }) }]
      : []),
  ];
  const activeCount = chips.length;
  const clearFilters = () => update({ ...DEFAULT_FILTERS, q: filters.q, sort: filters.sort });

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[240px_1fr]" data-shop-ready={ready || undefined}>
      <aside className="hidden lg:block" aria-label="Filters">
        <FilterPanel
          filters={filters}
          categories={categories}
          counts={counts}
          products={products}
          onChange={update}
        />
      </aside>

      <div className="min-w-0">
        <div className="flex flex-col gap-3 border-y border-border py-3 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Search fruit</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-text-muted"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search fruit, e.g. mango or thambili"
              className="h-11 w-full rounded-full border border-border-strong bg-surface pr-10 pl-10"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute top-1/2 right-1 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full hover:bg-bg"
                aria-label="Clear search"
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </label>

          <div className="flex items-center gap-2">
            <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
              <DialogTrigger asChild>
                <Button variant="secondary" className="whitespace-nowrap lg:hidden">
                  <SlidersHorizontal className="size-4" aria-hidden />
                  Filters{activeCount > 0 && ` (${activeCount})`}
                </Button>
              </DialogTrigger>
              <SheetContent side="bottom" title="Filters">
                <FilterPanel
                  filters={filters}
                  categories={categories}
                  counts={counts}
                  products={products}
                  onChange={update}
                />
                <div className="sticky bottom-0 mt-6 flex gap-3 bg-surface-raised pt-3">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={clearFilters}
                    disabled={activeCount === 0}
                  >
                    Reset
                  </Button>
                  <Button className="flex-1" onClick={() => setSheetOpen(false)}>
                    Show {results.length} {results.length === 1 ? "result" : "results"}
                  </Button>
                </div>
              </SheetContent>
            </Dialog>

            <label className="flex items-center gap-2 text-sm">
              <span className="font-medium whitespace-nowrap">Sort</span>
              <select
                value={filters.sort}
                onChange={(e) => update({ sort: e.target.value as SortKey })}
                className="h-11 rounded-[var(--radius-sm)] border border-border-strong bg-surface px-2"
              >
                {Object.entries(SORTS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="mr-2 text-sm text-text-muted" aria-live="polite" data-testid="result-count">
            {results.length} {results.length === 1 ? "product" : "products"}
          </p>
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.remove}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-surface-sage px-3 text-sm font-medium hover:brightness-95"
              aria-label={`Remove filter: ${chip.label}`}
            >
              {chip.label} <X className="size-3.5" aria-hidden />
            </button>
          ))}
          {activeCount > 1 && (
            <button type="button" onClick={clearFilters} className="min-h-9 px-2 text-sm underline">
              Clear all
            </button>
          )}
        </div>

        {results.length === 0 ? (
          <div className="mt-6 rounded-[var(--radius-md)] border border-border bg-surface p-8 text-center">
            <h2 className="text-2xl">No fruit matches</h2>
            <p className="mt-2 text-text-muted">Try fewer filters or another word.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <Button
                onClick={() => {
                  setQuery("");
                  go({ ...DEFAULT_FILTERS, sort: filters.sort }, "push");
                }}
              >
                Clear search and filters
              </Button>
              {whatsappHref && (
                <Button asChild variant="secondary">
                  <a href={whatsappHref} target="_blank" rel="noreferrer">
                    Ask us on WhatsApp
                  </a>
                </Button>
              )}
            </div>
          </div>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {results.map((p, i) => (
              <li key={p.id} className="flex">
                <ProductCard product={p} priority={i < 4} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
