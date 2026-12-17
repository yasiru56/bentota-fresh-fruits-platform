import { listDeliveryAreas } from "@/data/delivery";
import { listProducts } from "@/data/products";
import { loadSettings } from "@/data/settings";

/**
 * Light catalogue for the cart and checkout (plan v3 §17.3): live products,
 * delivery areas and the settings checkout needs. Cached and refreshed by the
 * same tags as the pages, so prices here match the shop.
 */
export async function GET() {
  const [products, areas, settings] = await Promise.all([
    listProducts(),
    listDeliveryAreas(),
    loadSettings(),
  ]);
  return Response.json({
    products,
    areas,
    settings: {
      store: { name: settings.store.name, whatsapp: settings.store.whatsapp },
      hours: settings.hours,
      payment: settings.payment,
      orders: {
        maxQtyPerLine: settings.orders.maxQtyPerLine,
        bookingDaysAhead: settings.orders.bookingDaysAhead,
        pickupEnabled: settings.orders.pickupEnabled,
        pickupLeadMinutes: settings.orders.pickupLeadMinutes,
      },
    },
  });
}
