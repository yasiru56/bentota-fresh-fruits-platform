"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { isEnabled } from "@/config/features";
import { deleteProduct, duplicateProduct, setArchived } from "../actions";

/** Archive / restore / duplicate / delete buttons on the product edit page. */
export function ProductActions({
  productId,
  slug,
  archived,
  active,
}: {
  productId: string;
  slug: string;
  archived: boolean;
  active: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function run<T>(
    action: () => Promise<{ ok: boolean; error?: string; message?: string; data?: T }>,
    after?: (data?: T) => void,
  ) {
    startTransition(async () => {
      const res = await action();
      if (!res.ok) {
        toast.error(res.error ?? "Something went wrong.");
        return;
      }
      if (res.message) toast.success(res.message);
      if (after) after(res.data);
      else router.refresh();
    });
  }

  return (
    <>
      {isEnabled("productPages") && active && !archived && (
        <Button asChild variant="secondary" size="sm">
          <a href={`/shop/${slug}`} target="_blank" rel="noreferrer">
            View on site
          </a>
        </Button>
      )}
      <Button
        variant="secondary"
        size="sm"
        disabled={pending}
        onClick={() =>
          run<{ id: string }>(
            () => duplicateProduct(productId),
            (data) => data && router.push(`/admin/products/${data.id}`),
          )
        }
      >
        Duplicate
      </Button>
      {archived ? (
        <>
          <Button
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => run(() => setArchived(productId, false))}
          >
            Restore
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={pending}
            onClick={() => {
              if (confirm("Delete this product and its photos for good? This cannot be undone.")) {
                run(
                  () => deleteProduct(productId),
                  () => router.push("/admin/products?status=archived"),
                );
              }
            }}
          >
            Delete permanently
          </Button>
        </>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          disabled={pending}
          onClick={() => {
            if (
              confirm(
                "Archive this product? It will be hidden from the shop. You can restore it later.",
              )
            ) {
              run(() => setArchived(productId, true));
            }
          }}
        >
          Archive
        </Button>
      )}
    </>
  );
}
