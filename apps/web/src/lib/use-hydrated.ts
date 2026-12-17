"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** false on the server and during hydration, true once the page is interactive. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
