"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartLine } from "@/lib/pricing";

/**
 * The cart (plan v3 §17.4): IDs and quantities only, saved in this browser.
 * Prices are never stored; they come from the live catalogue.
 */
interface CartState {
  lines: CartLine[];
  open: boolean;
  setOpen: (open: boolean) => void;
  add: (line: CartLine, max: number) => void;
  setQuantity: (packId: string, quantity: number) => void;
  /** Removes a line and returns it with its position, for Undo. */
  remove: (packId: string) => { line: CartLine; index: number } | null;
  restore: (line: CartLine, index: number) => void;
  /** Replace lines after the catalogue check (dropped / reduced items). */
  replace: (lines: CartLine[]) => void;
  clear: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      open: false,
      setOpen: (open) => set({ open }),
      add: (line, max) =>
        set((s) => {
          const existing = s.lines.find((l) => l.packId === line.packId);
          if (existing) {
            return {
              lines: s.lines.map((l) =>
                l.packId === line.packId
                  ? { ...l, quantity: Math.min(max, l.quantity + line.quantity) }
                  : l,
              ),
            };
          }
          return { lines: [...s.lines, { ...line, quantity: Math.min(max, line.quantity) }] };
        }),
      setQuantity: (packId, quantity) =>
        set((s) => ({
          lines: s.lines.map((l) => (l.packId === packId ? { ...l, quantity } : l)),
        })),
      remove: (packId) => {
        const index = get().lines.findIndex((l) => l.packId === packId);
        if (index < 0) return null;
        const line = get().lines[index];
        set((s) => ({ lines: s.lines.filter((l) => l.packId !== packId) }));
        return { line, index };
      },
      restore: (line, index) =>
        set((s) => {
          if (s.lines.some((l) => l.packId === line.packId)) return s;
          const lines = [...s.lines];
          lines.splice(Math.min(index, lines.length), 0, line);
          return { lines };
        }),
      replace: (lines) => set({ lines }),
      clear: () => set({ lines: [] }),
    }),
    {
      name: "bff:cart:v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ lines: s.lines }),
    },
  ),
);

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
