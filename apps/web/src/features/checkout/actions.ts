"use server";

import { updateTag } from "next/cache";
import { ApiError, api } from "@/data/api";
import { CATALOGUE_TAG } from "@/data/products";
import { fieldErrorsFrom } from "@/features/admin/products/schemas";
import { type CheckoutInput, type PlaceOrderResult, checkoutSchema } from "./schema";

const CODES = ["VALIDATION", "RULE", "PRICE_CHANGED", "CONFLICT"] as const;

/**
 * Places an order. The form is checked here first for quick feedback; the
 * API then checks everything again with live prices, stock, dates and slots,
 * and saves the order in one transaction.
 */
export async function placeOrder(input: CheckoutInput): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      error: "Please check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  try {
    const order = await api<{ orderNo: string; token: string; stockChanged: boolean }>(
      "/v1/orders",
      { body: input, timeoutMs: 20_000 },
    );
    // Counted stock went down: refresh the shop's availability.
    if (order.stockChanged) updateTag(CATALOGUE_TAG);
    return { ok: true, orderNo: order.orderNo, token: order.token };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.body.stockChanged || error.code === "PRICE_CHANGED") updateTag(CATALOGUE_TAG);
      const code = (CODES as readonly string[]).includes(error.code)
        ? (error.code as (typeof CODES)[number])
        : "UNKNOWN";
      return {
        ok: false,
        code,
        error:
          code === "UNKNOWN"
            ? "Sorry, we couldn't place your order. Please try again."
            : error.message,
        fieldErrors: error.fieldErrors,
      };
    }
    console.error("placeOrder failed", error);
    return {
      ok: false,
      code: "UNKNOWN",
      error: "Sorry, we couldn't place your order. Please try again.",
    };
  }
}
