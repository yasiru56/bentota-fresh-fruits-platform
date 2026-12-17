"use client";

import { useCallback, useEffect, useState } from "react";
import type { DeliveryArea } from "@/data/delivery";
import type { Product } from "@/data/types";
import type { Settings } from "@/features/settings/schemas";

export interface Catalogue {
  products: Product[];
  areas: DeliveryArea[];
  settings: {
    store: Pick<Settings["store"], "name" | "whatsapp">;
    hours: Settings["hours"];
    payment: Settings["payment"];
    orders: Pick<
      Settings["orders"],
      "maxQtyPerLine" | "bookingDaysAhead" | "pickupEnabled" | "pickupLeadMinutes"
    >;
  };
}

let cached: { at: number; data: Promise<Catalogue> } | null = null;
const FRESH_MS = 60_000;

function fetchCatalogue(force = false): Promise<Catalogue> {
  if (!force && cached && Date.now() - cached.at < FRESH_MS) return cached.data;
  const data = fetch("/api/catalogue", { cache: "no-store" }).then((r) => {
    if (!r.ok) throw new Error(`Catalogue ${r.status}`);
    return r.json() as Promise<Catalogue>;
  });
  cached = { at: Date.now(), data };
  data.catch(() => {
    cached = null;
  });
  return data;
}

/**
 * Live prices and availability for the cart (plan v3 §12.6): the cart only
 * stores IDs and quantities; names and prices always come from here.
 */
export function useCatalogue(enabled = true) {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    fetchCatalogue().then(
      (data) => live && setCatalogue(data),
      () => live && setError(true),
    );
    return () => {
      live = false;
    };
  }, [enabled]);

  const retry = useCallback(() => {
    setError(false);
    fetchCatalogue(true).then(setCatalogue, () => setError(true));
  }, []);

  return { catalogue, error, retry };
}
