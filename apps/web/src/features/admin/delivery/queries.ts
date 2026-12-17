import "server-only";
import { ApiError, api } from "@/data/api";
import type { ZoneFormValue } from "./components/zone-form";

type Zone = ZoneFormValue & { id: string };

export async function listZones(): Promise<Zone[]> {
  const { zones } = await api<{ zones: Zone[] }>("/v1/admin/delivery-zones", { auth: true });
  return zones;
}

export async function getZone(id: string): Promise<Zone | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const { zone } = await api<{ zone: Zone }>(`/v1/admin/delivery-zones/${id}`, { auth: true });
    return zone;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
