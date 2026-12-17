import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Product not found (plan v3 §12.5): friendly message and ways back. */
export default function ProductNotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 py-16 text-center">
      <p className="font-heading text-6xl font-bold text-text-muted" aria-hidden>
        ?
      </p>
      <h1 className="text-3xl md:text-4xl">This fruit isn&apos;t available any more</h1>
      <p className="text-text-muted">
        It may be out of season or the link may be old. Have a look at what&apos;s fresh today.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/shop">Browse fruit</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/">Go to Home</Link>
        </Button>
      </div>
    </div>
  );
}
