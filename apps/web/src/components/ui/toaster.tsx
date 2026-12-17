"use client";

import { Toaster as Sonner } from "sonner";

/**
 * App-wide toasts (plan v3 §12.5). Call `toast("Added — View cart")` from
 * `sonner` anywhere in client code; use `action` for Undo.
 */
export function Toaster() {
  return (
    <Sonner
      position="top-center"
      duration={5000}
      style={{ zIndex: 70 }}
      toastOptions={{
        style: {
          background: "var(--surface-raised)",
          color: "var(--text)",
          border: "1px solid var(--border)",
        },
      }}
    />
  );
}
