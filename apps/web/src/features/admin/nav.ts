import type { Role } from "@/data/auth";

export interface AdminNavItem {
  label: string;
  href: string;
  /** Roles that see this link. Admin sees everything. */
  roles: Role[];
}

/** Admin sidebar (plan v3 §12.9). */
export const adminNav: AdminNavItem[] = [
  { label: "Dashboard", href: "/admin", roles: ["admin", "manager"] },
  { label: "Orders", href: "/admin/orders", roles: ["admin", "manager"] },
  { label: "Messages", href: "/admin/messages", roles: ["admin", "manager"] },
  { label: "Products", href: "/admin/products", roles: ["admin", "manager"] },
  { label: "Fruit types", href: "/admin/categories", roles: ["admin", "manager"] },
  { label: "Delivery areas", href: "/admin/delivery", roles: ["admin"] },
  { label: "Settings", href: "/admin/settings", roles: ["admin"] },
  { label: "Policies", href: "/admin/policies", roles: ["admin"] },
  { label: "Staff", href: "/admin/staff", roles: ["admin"] },
];

export function isActive(pathname: string, href: string): boolean {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}
