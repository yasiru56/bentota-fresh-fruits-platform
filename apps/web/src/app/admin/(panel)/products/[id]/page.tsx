import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireStaff } from "@/data/auth";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { PhotoManager } from "@/features/admin/products/components/photo-manager";
import { ProductActions } from "@/features/admin/products/components/product-actions";
import { ProductForm } from "@/features/admin/products/components/product-form";
import { getAdminProduct, listCategories } from "@/features/admin/products/queries";

export const metadata: Metadata = { title: "Edit product" };

export default function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <EditProduct params={params} />
    </Suspense>
  );
}

async function EditProduct({ params }: Pick<PageProps<"/admin/products/[id]">, "params">) {
  await requireStaff();
  const { id } = await params;
  const [product, categories] = await Promise.all([getAdminProduct(id), listCategories()]);
  if (!product) notFound();

  return (
    <>
      <AdminPageHeader
        title={product.name}
        description={
          <>
            {product.archivedAt
              ? "Archived: hidden from the shop."
              : product.active
                ? "On the shop."
                : "Hidden from the shop."}{" "}
            <Link href="/admin/products" className="underline">
              Back to products
            </Link>
          </>
        }
        actions={
          <ProductActions
            productId={product.id}
            slug={product.slug}
            archived={Boolean(product.archivedAt)}
            active={product.active}
          />
        }
      />
      <div className="flex flex-col gap-6">
        <PhotoManager productId={product.id} productName={product.name} images={product.images} />
        <ProductForm key={product.updatedAt} product={product} categories={categories} />
      </div>
    </>
  );
}
