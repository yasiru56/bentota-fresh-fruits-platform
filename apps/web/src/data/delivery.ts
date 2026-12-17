import { cacheTag } from "next/cache";
import { DELIVERY_TAG } from "@/features/admin/delivery/schemas";
import { publicData } from "./api";

export interface DeliveryArea {
  id: string;
  name: string;
  fee: number;
  minOrder: number;
  freeOver: number | null;
  /** 0 = Sunday */
  days: number[];
  slots: { id: string; label: string; start: string; end: string; cutoffHours: number }[];
}

/** Active delivery areas with their active slots (public, cached). */
export async function listDeliveryAreas(): Promise<DeliveryArea[]> {
  "use cache";
  cacheTag(DELIVERY_TAG);
  const data = await publicData<{ areas: DeliveryArea[] }>("/v1/delivery-areas", { areas: [] });
  return data.areas;
}
