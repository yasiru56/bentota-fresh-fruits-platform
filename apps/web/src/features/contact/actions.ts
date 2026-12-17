"use server";

import { ApiError, api } from "@/data/api";
import { fieldErrorsFrom } from "@/features/admin/products/schemas";
import {
  type BasketRequestInput,
  type ContactInput,
  type SendResult,
  basketRequestSchema,
  contactSchema,
} from "./schema";

/** Sends a form to the API, which runs the spam checks and saves it to Admin → Messages. */
async function send(path: string, input: unknown): Promise<SendResult> {
  try {
    const { refNo } = await api<{ refNo: string }>(path, { body: input });
    return { ok: true, refNo };
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) {
      return { ok: false, error: error.message, fieldErrors: error.fieldErrors };
    }
    return { ok: false, error: "Sorry, we couldn't send your message. Please try again." };
  }
}

export async function sendContactMessage(input: ContactInput): Promise<SendResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }
  return send("/v1/messages/contact", input);
}

export async function sendBasketRequest(input: BasketRequestInput): Promise<SendResult> {
  const parsed = basketRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }
  return send("/v1/messages/basket-request", input);
}
