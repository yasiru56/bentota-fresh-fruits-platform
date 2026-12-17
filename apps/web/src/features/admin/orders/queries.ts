import "server-only";
import { ApiError, api } from "@/data/api";
import type { HistoryRow, ItemRow, OrderRow, OrderStatus } from "@/data/order-types";

export type { OrderStatus };

export const STATUS_LABELS: Record<OrderStatus, string> = {
  placed: "New",
  confirmed: "Confirmed",
  packed: "Packed",
  "out-for-delivery": "Out for delivery",
  "ready-for-pickup": "Ready for pickup",
  delivered: "Delivered",
  "picked-up": "Picked up",
  cancelled: "Cancelled",
};

export const STATUS_FLOW: Record<"delivery" | "pickup", OrderStatus[]> = {
  delivery: ["placed", "confirmed", "packed", "out-for-delivery", "delivered"],
  pickup: ["placed", "confirmed", "packed", "ready-for-pickup", "picked-up"],
};

export type AdminOrderSummary = Pick<
  OrderRow,
  | "id"
  | "order_no"
  | "status"
  | "customer_name"
  | "customer_phone"
  | "fulfilment_method"
  | "fulfilment_date"
  | "slot_label"
  | "pickup_time"
  | "zone_name"
  | "total"
  | "payment_method"
  | "payment_status"
  | "created_at"
>;

export const ORDERS_PAGE_SIZE = 30;

export async function listOrders(filters: {
  status?: string;
  q?: string;
  date?: string;
  page?: number;
}): Promise<{ orders: AdminOrderSummary[]; total: number }> {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.q) params.set("q", filters.q);
  if (filters.date) params.set("date", filters.date);
  params.set("page", String(Math.max(1, filters.page ?? 1)));
  return api<{ orders: AdminOrderSummary[]; total: number }>(`/v1/admin/orders?${params}`, {
    auth: true,
  });
}

export type AdminOrder = OrderRow & { items: ItemRow[]; history: HistoryRow[] };

export async function getAdminOrder(id: string): Promise<AdminOrder | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const { order } = await api<{ order: AdminOrder }>(`/v1/admin/orders/${id}`, { auth: true });
    return order;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export interface Dashboard {
  orders: { newOrders: number; todaysOpen: number; newMessages: number };
  catalogue: {
    liveCount: number;
    hiddenCount: number;
    attention: {
      packId: string;
      label: string;
      availability: "low" | "out";
      stockQty: number | null;
      productId: string;
      productName: string;
    }[];
  };
  /** What an Admin still has to do before launch (empty for Managers). */
  setup: string[];
}

export async function getDashboard(): Promise<Dashboard> {
  return api<Dashboard>("/v1/admin/dashboard", { auth: true });
}
