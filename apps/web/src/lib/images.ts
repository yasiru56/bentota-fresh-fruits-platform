export const MAX_PRODUCT_IMAGES = 8;

/**
 * Web address of a product photo. Photos are served through the web app at
 * /media/... (see src/app/media/[...path]/route.ts), so browsers never need
 * to reach the API directly.
 */
export function storageUrl(path: string): string {
  return `/media/${path.split("/").map(encodeURIComponent).join("/")}`;
}
