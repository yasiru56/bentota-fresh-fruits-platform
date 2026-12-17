"use client";

import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/form";
import { MAX_PRODUCT_IMAGES, storageUrl } from "@/lib/images";
import { deleteImage, moveImage, updateImageAlt, uploadProductImage } from "../actions";
import type { AdminImage } from "../queries";

const MAX_SIDE = 1600;
const MAX_INPUT_BYTES = 20 * 1024 * 1024;

/**
 * Resize in the browser (max 1600 px) and convert to WebP (plan v3 §12.9).
 * Safari cannot encode WebP from a canvas, so it falls back to JPEG there.
 */
async function resizePhoto(file: File): Promise<{ blob: Blob; ext: "webp" | "jpg" }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  const webp = await encode("image/webp");
  if (webp?.type === "image/webp") return { blob: webp, ext: "webp" };
  const jpeg = await encode("image/jpeg");
  if (!jpeg) throw new Error("This browser could not convert the photo.");
  return { blob: jpeg, ext: "jpg" };
}

export function PhotoManager({
  productId,
  productName,
  images,
}: {
  productId: string;
  productName: string;
  images: AdminImage[];
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [pending, startTransition] = useTransition();
  const room = MAX_PRODUCT_IMAGES - images.length;

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, room);
    if (files.length > room)
      toast.warning(`Only ${room} more photo(s) fit (max ${MAX_PRODUCT_IMAGES}).`);

    setUploading(list.length);
    for (const [n, file] of list.entries()) {
      try {
        if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not a photo.`);
        if (file.size > MAX_INPUT_BYTES) throw new Error(`${file.name} is larger than 20 MB.`);
        const { blob, ext } = await resizePhoto(file);
        const alt =
          images.length + n === 0 ? productName : `${productName}, photo ${images.length + n + 1}`;
        const form = new FormData();
        form.set("alt", alt);
        form.set("file", blob, `photo.${ext}`);
        const res = await uploadProductImage(productId, form);
        if (!res.ok) throw new Error(res.error);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Upload failed.");
      } finally {
        setUploading((u) => u - 1);
      }
    }
    if (input.current) input.current.value = "";
    toast.success("Photos uploaded. Check each description below.");
    router.refresh();
  }

  function run(action: () => Promise<{ ok: boolean; error?: string; message?: string }>) {
    startTransition(async () => {
      const res = await action();
      if (res.ok) {
        if (res.message) toast.success(res.message);
        router.refresh();
      } else toast.error(res.error ?? "Something went wrong.");
    });
  }

  return (
    <Panel
      title="Photos"
      description={`Up to ${MAX_PRODUCT_IMAGES}. The first photo is the main one. Photos are resized automatically.`}
      actions={
        <>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/heic"
            multiple
            className="sr-only"
            id="photo-upload"
            onChange={(e) => upload(e.target.files)}
            disabled={room <= 0 || uploading > 0}
          />
          <Button
            type="button"
            onClick={() => input.current?.click()}
            disabled={room <= 0}
            loading={uploading > 0}
          >
            <ImagePlus className="size-4" aria-hidden />
            {uploading > 0 ? `Uploading ${uploading}…` : "Add photos"}
          </Button>
        </>
      }
    >
      <div id="photos" />
      {images.length === 0 ? (
        <p className="rounded-[var(--radius-sm)] border border-dashed border-border-strong p-6 text-center text-text-muted">
          No photos yet. Products need at least one photo before launch.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {images.map((img, i) => (
            <li
              key={img.id}
              className="flex flex-col gap-2 rounded-[var(--radius-sm)] border border-border p-2"
            >
              <div className="relative aspect-square overflow-hidden rounded-[var(--radius-sm)] bg-bg">
                {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
                <img src={storageUrl(img.path)} alt={img.alt} className="size-full object-cover" />
                {i === 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
                    Main photo
                  </span>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const alt = String(new FormData(e.currentTarget).get("alt") ?? "");
                  run(() => updateImageAlt(img.id, alt));
                }}
                className="flex flex-col gap-1"
              >
                <label className="text-xs font-medium" htmlFor={`alt-${img.id}`}>
                  Description (for screen readers and Google)
                </label>
                <div className="flex gap-1">
                  <input
                    id={`alt-${img.id}`}
                    name="alt"
                    defaultValue={img.alt}
                    maxLength={200}
                    className="h-10 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-border-strong px-2 text-sm"
                  />
                  <Button type="submit" size="sm" variant="secondary" disabled={pending}>
                    Save
                  </Button>
                </div>
              </form>
              <div className="flex justify-between gap-1">
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={i === 0 || pending}
                    onClick={() => run(() => moveImage(img.id, -1))}
                    aria-label="Move photo left"
                  >
                    <ArrowLeft className="size-4" aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={i === images.length - 1 || pending}
                    onClick={() => run(() => moveImage(img.id, 1))}
                    aria-label="Move photo right"
                  >
                    <ArrowRight className="size-4" aria-hidden />
                  </Button>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => {
                    if (confirm("Delete this photo? This cannot be undone."))
                      run(() => deleteImage(img.id));
                  }}
                  aria-label="Delete photo"
                >
                  <Trash2 className="size-4 text-danger" aria-hidden /> Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
