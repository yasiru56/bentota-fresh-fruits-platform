import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/data/auth";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { ProductForm } from "@/features/admin/products/components/product-form";
import { listCategories } from "@/features/admin/products/queries";

export const metadata: Metadata = { title: "New product" };

export default function NewProductPage() {
  return (
    <>
      <AdminPageHeader
        title="New product"
        description={
          <>
            Fill in the details and packs, then add photos.{" "}
            <Link href="/admin/products" className="underline">
              Back to products
            </Link>
          </>
        }
      />
      <Suspense fallback={<AdminSkeleton />}>
        <NewProduct />
      </Suspense>
    </>
  );
}

async function NewProduct() {
  await requireStaff();
  const categories = await listCategories();
  return <ProductForm product={null} categories={categories} />;
}
