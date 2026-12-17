import "server-only";
import { ApiError, api } from "@/data/api";
import type { OrderWithItems } from "@/data/order-types";

export type { OrderWithItems };

/**
 * An order for its confirmation page, only when the secret token matches.
 * Order numbers are guessable; tokens are not.
 */
export async function getOrderForCustomer(
  orderNo: string,
  token: string,
): Promise<OrderWithItems | null> {
  if (!/^[A-Z]{2,5}-\d{6}-\d{4}$/.test(orderNo) || !/^[0-9a-f]{64}$/.test(token)) return null;
  try {
    const { order } = await api<{ order: OrderWithItems }>(`/v1/orders/${orderNo}?token=${token}`);
    return order;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
