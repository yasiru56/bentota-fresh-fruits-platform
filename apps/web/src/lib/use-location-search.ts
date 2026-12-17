"use client";

import { useSyncExternalStore } from "react";

/**
 * The current `?query` string, read straight from the browser.
 *
 * Unlike `useSearchParams`, this never forces a pre-built page to fall back
 * to client rendering: the server snapshot is "" (no filters), so the full
 * list is in the HTML, and the real filters apply as soon as the page is
 * interactive. Updates come from Back/Forward (popstate) and from
 * `setLocationSearch` below.
 */
const EVENT = "location-search-change";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

export function useLocationSearch(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
}

/** Changes the query string without a server round trip. "push" adds a Back step. */
export function setLocationSearch(query: string, mode: "push" | "replace") {
  const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
  window.history[mode === "push" ? "pushState" : "replaceState"](window.history.state, "", url);
  window.dispatchEvent(new Event(EVENT));
}
