"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** Error page with "Try again" (plan v3 §12.5). Header and footer stay visible. */
export default function ShopError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-4 px-4 py-16 text-center"
    >
      <h1 className="text-3xl md:text-4xl">Something went wrong</h1>
      <p className="text-text-muted">
        Sorry, this part of the page didn&apos;t load. Please try again in a moment.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => retry()}>Try again</Button>
        <Button asChild variant="secondary">
          <Link href="/">Go to Home</Link>
        </Button>
      </div>
    </main>
  );
}
