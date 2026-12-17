/**
 * Fixed site constants. Everything the owner can change (shop details,
 * contacts, opening hours, payment, order rules, policies) lives in the
 * database and is edited in Admin → Settings (plan v3 §16.1, decision 3.2).
 * The `stock` values here are only fallbacks used before settings load.
 */
export const site = {
  name: "Benthota Fresh Fruits",
  shortName: "BFF",
  description:
    "Fresh imported fruit, delivered from Aluthgama across the south and west coast of Sri Lanka.",
  locale: "en-LK",
  timeZone: "Asia/Colombo",
  currency: "LKR",
  orderNumberPrefix: "BFF",
  stock: {
    lowStockLimit: 5,
    maxQtyPerLine: 10,
  },
} as const;

export type Site = typeof site;
