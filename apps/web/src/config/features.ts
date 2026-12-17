/**
 * Feature switches (plan v3 §15 rule): a feature that is not ready is hidden,
 * never shown as a dead or "coming soon" button.
 */
export const features = {
  // Phase 1
  productPages: true, // Sprint 2 (/shop/[slug])
  cart: true, // Sprint 3
  checkout: true, // Sprint 3
  basketRequest: true, // Sprint 4
  contactForm: true, // Sprint 4
  analytics: true, // Sprint 4

  // Phase 2
  offers: false,
  promoCodes: false,
  basketsCatalogue: false,
  trackOrder: false,
  wholesale: false,
  customerReceipts: false,
} as const;

export type FeatureName = keyof typeof features;

export function isEnabled(name: FeatureName): boolean {
  return features[name];
}
