import { POLICY_SLUGS, type PolicySlug } from "@/features/settings/schemas";
import type { FeatureName } from "./features";

export interface NavItem {
  label: string;
  href: string;
  /** Hidden until this feature is switched on. */
  feature?: FeatureName;
}

/** Header nav (plan v3 §13.1). Pages are added here as they are built. */
export const mainNav: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "Shop", href: "/shop" },
  { label: "Gift baskets", href: "/baskets", feature: "basketRequest" },
  { label: "Store", href: "/store" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact", feature: "contactForm" },
];

/** Footer "Help" links. */
export const helpNav: NavItem[] = [
  { label: "Questions & answers", href: "/faq" },
  { label: "Delivery", href: "/policies/delivery" },
  { label: "Returns & freshness", href: "/policies/returns" },
  { label: "Contact us", href: "/contact", feature: "contactForm" },
];

export const POLICY_LABELS: Record<PolicySlug, string> = {
  privacy: "Privacy",
  terms: "Terms of sale",
  delivery: "Delivery",
  returns: "Returns & freshness",
};

export const policyNav: NavItem[] = POLICY_SLUGS.map((slug) => ({
  label: POLICY_LABELS[slug],
  href: `/policies/${slug}`,
}));

/** `/shop/rambutan` highlights "Shop" (plan v3 §12.5). */
export function isActivePath(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
