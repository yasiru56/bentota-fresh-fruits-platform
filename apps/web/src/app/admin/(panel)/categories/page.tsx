import type { Metadata } from "next";
import { Suspense } from "react";
import { requireStaff } from "@/data/auth";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { CategoryManager } from "@/features/admin/products/components/category-manager";
import { listCategories } from "@/features/admin/products/queries";

export const metadata: Metadata = { title: "Fruit types" };

export default function CategoriesPage() {
  return (
    <>
      <AdminPageHeader
        title="Fruit types"
        description="Groups for the shop filters, e.g. Citrus, Tropical, Local favourites."
      />
      <Suspense fallback={<AdminSkeleton />}>
        <Categories />
      </Suspense>
    </>
  );
}

async function Categories() {
  await requireStaff();
  return <CategoryManager categories={await listCategories()} />;
}
