"use client";

import { ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import type { Image as ProductImage } from "@/data/types";
import { cn } from "@/lib/cn";
import { storageUrl } from "@/lib/images";

/**
 * Product photos (plan v3 §12.2): swipe on phones (scroll-snap), arrows and
 * thumbnails everywhere, arrow keys when focused, and a zoom view.
 */
export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  if (images.length === 0) {
    return (
      <div
        className="flex aspect-square items-center justify-center rounded-[var(--radius-md)] bg-surface font-heading text-8xl font-bold text-text-muted/80"
        aria-hidden
      >
        {name.charAt(0)}
      </div>
    );
  }

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(images.length - 1, i));
    setIndex(next);
    track.current?.children[next]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "start",
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <div
          ref={track}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label={`Photos of ${name}`}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") goTo(index + 1);
            if (e.key === "ArrowLeft") goTo(index - 1);
          }}
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(el.scrollLeft / el.clientWidth);
            if (i !== index) setIndex(i);
          }}
          className="flex aspect-square snap-x snap-mandatory overflow-x-auto overflow-y-hidden rounded-[var(--radius-md)] bg-surface [scrollbar-width:none]"
        >
          {images.map((img, i) => (
            <Dialog key={img.path}>
              <DialogTrigger
                className="relative size-full shrink-0 snap-start cursor-zoom-in"
                aria-label={`Zoom photo ${i + 1} of ${images.length}`}
              >
                <Image
                  src={storageUrl(img.path)}
                  alt={img.alt}
                  fill
                  priority={i === 0}
                  sizes="(min-width: 1024px) 45vw, 100vw"
                  className="object-cover"
                />
              </DialogTrigger>
              <DialogContent title={img.alt} hideTitle className="max-w-4xl p-2">
                <div className="relative aspect-square w-full overflow-auto">
                  <Image
                    src={storageUrl(img.path)}
                    alt={img.alt}
                    fill
                    sizes="90vw"
                    className="object-contain"
                  />
                </div>
              </DialogContent>
            </Dialog>
          ))}
        </div>

        <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-surface/90 px-2 py-1 text-xs font-medium">
          <ZoomIn className="size-3.5" aria-hidden /> {index + 1} / {images.length}
        </span>

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              className="absolute top-1/2 left-2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 shadow disabled:opacity-0 md:inline-flex"
              aria-label="Previous photo"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              disabled={index === images.length - 1}
              className="absolute top-1/2 right-2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 shadow disabled:opacity-0 md:inline-flex"
              aria-label="Next photo"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </>
        )}
      </div>

      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto" aria-label="Choose a photo">
          {images.map((img, i) => (
            <li key={img.path}>
              <button
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === index}
                className={cn(
                  "relative block size-16 overflow-hidden rounded-[var(--radius-sm)] border-2",
                  i === index
                    ? "border-primary"
                    : "border-transparent opacity-80 hover:opacity-100",
                )}
              >
                <Image
                  src={storageUrl(img.path)}
                  alt=""
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
