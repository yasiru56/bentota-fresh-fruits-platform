"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { api } from "@/data/api";
import { type ActionResult, authorize, failed } from "@/data/auth";
import { CATALOGUE_TAG } from "@/data/products";

const statusSchema = z.enum([
  "placed",
  "confirmed",
  "packed",
  "out-for-delivery",
  "ready-for-pickup",
  "delivered",
  "picked-up",
  "cancelled",
]);

/** Admin and Manager: change an order's status with an optional note. */
export async function updateOrderStatus(
  orderId: string,
  status: z.infer<typeof statusSchema>,
  note: string,
): Promise<ActionResult> {
  const auth = await authorize();
  if ("error" in auth) return auth.error;
  if (!z.uuid().safeParse(orderId).success || !statusSchema.safeParse(status).success) {
    return { ok: false, error: "Invalid change." };
  }
  try {
    const res = await api<{ message: string; stockChanged: boolean }>(
      `/v1/admin/orders/${orderId}/status`,
      { body: { status, note: note.trim().slice(0, 300) }, auth: true },
    );
    if (res.stockChanged) updateTag(CATALOGUE_TAG); // counted stock went back
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true, message: res.message };
  } catch (error) {
    return failed(error);
  }
}

export async function setPaymentStatus(orderId: string, paid: boolean): Promise<ActionResult> {
  const auth = await authorize();
  if ("error" in auth) return auth.error;
  if (!z.uuid().safeParse(orderId).success) return { ok: false, error: "Unknown order." };
  try {
    const res = await api<{ message: string }>(`/v1/admin/orders/${orderId}/payment`, {
      body: { paid },
      auth: true,
    });
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true, message: res.message };
  } catch (error) {
    return failed(error);
  }
}

export async function setMessageStatus(
  messageId: string,
  status: "new" | "read" | "archived",
): Promise<ActionResult> {
  const auth = await authorize();
  if ("error" in auth) return auth.error;
  if (!z.uuid().safeParse(messageId).success || !["new", "read", "archived"].includes(status)) {
    return { ok: false, error: "Invalid change." };
  }
  try {
    const res = await api<{ message: string }>(`/v1/admin/messages/${messageId}/status`, {
      body: { status },
      auth: true,
    });
    revalidatePath("/admin/messages");
    return { ok: true, message: res.message };
  } catch (error) {
    return failed(error);
  }
}
