"use client";

/** Orders placed on this device (plan v3 §12.6): keeps the private links. */
const KEY = "bff:orders:v1";

export interface RememberedOrder {
  orderNo: string;
  token: string;
  placedAt: string;
}

export function rememberOrder(order: RememberedOrder) {
  try {
    const list: RememberedOrder[] = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    const next = [order, ...list.filter((o) => o.orderNo !== order.orderNo)].slice(0, 20);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the confirmation page still shows the link.
  }
}
