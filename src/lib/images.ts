/**
 * Image URL helpers shared by the Next.js image loader, admin thumbnails and
 * the upload code.
 *
 * Supabase egress is mostly product photos. Originals average ~900 KB; a 640px
 * WebP of the same photo is ~50 KB. Every image that lives in our Supabase
 * Storage is therefore served through one of three modes, picked with the
 * NEXT_PUBLIC_IMAGE_MODE environment variable:
 *
 *   original   serve the stored file as-is (the old behaviour)
 *   variants   serve pre-generated WebP copies stored next to the original
 *              under variants/w{width}/… (works on every Supabase plan,
 *              generated at upload time and by scripts/generate-image-variants.mjs)
 *   transform  use Supabase Image Transformations (/render/image), Pro plan only
 *
 * Widths are snapped to a small fixed set so that every visitor asks for the
 * same handful of URLs, which keeps the CDN and browser cache hit rate high.
 */

export type ImageMode = "original" | "variants" | "transform";

const RAW_MODE = process.env.NEXT_PUBLIC_IMAGE_MODE;
export const IMAGE_MODE: ImageMode =
  RAW_MODE === "variants" || RAW_MODE === "transform" ? RAW_MODE : "original";

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");

/** Widths we generate. Keep in sync with scripts/generate-image-variants.mjs. */
export const VARIANT_WIDTHS = [320, 640, 1080, 1600] as const;
export const VARIANT_QUALITY = 74;
export const VARIANT_PREFIX = "variants";

/** Buckets whose images are public product/marketing photos we may resize. */
const RESIZABLE_BUCKETS = new Set(["product-images"]);

const OBJECT_SEGMENT = "/storage/v1/object/public/";

export function parseStorageUrl(src: string): { bucket: string; path: string } | null {
  if (!src || !SUPABASE_URL || !src.startsWith(SUPABASE_URL + OBJECT_SEGMENT)) return null;
  const rest = src.slice((SUPABASE_URL + OBJECT_SEGMENT).length).split("?")[0];
  const slash = rest.indexOf("/");
  if (slash <= 0) return null;
  const bucket = rest.slice(0, slash);
  const path = decodeURIComponent(rest.slice(slash + 1));
  if (!RESIZABLE_BUCKETS.has(bucket)) return null;
  if (!/\.(jpe?g|png|webp|avif)$/i.test(path)) return null;
  if (path.startsWith(VARIANT_PREFIX + "/")) return null; // already a variant
  return { bucket, path };
}

/** Storage path of the WebP variant for an original object path. */
export function variantPath(originalPath: string, width: number): string {
  return `${VARIANT_PREFIX}/w${width}/${originalPath.replace(/\.[^./]+$/, "")}.webp`;
}

/** Smallest generated width that covers the requested one. */
export function snapWidth(width: number): number {
  for (const w of VARIANT_WIDTHS) if (w >= width) return w;
  return VARIANT_WIDTHS[VARIANT_WIDTHS.length - 1];
}

function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

/**
 * URL to request for `src` displayed at roughly `width` device pixels.
 * Anything that is not a resizable Supabase Storage image is returned
 * unchanged (local /public files, Unsplash fallbacks, receipts, …).
 */
export function optimizedImageUrl(src: string, width: number, mode: ImageMode = IMAGE_MODE): string {
  if (mode === "original") return src;
  const parsed = parseStorageUrl(src);
  if (!parsed) return src;
  const w = snapWidth(width);

  if (mode === "transform") {
    return `${SUPABASE_URL}/storage/v1/render/image/public/${parsed.bucket}/${encodePath(parsed.path)}?width=${w}&quality=${VARIANT_QUALITY}&resize=contain`;
  }
  return `${SUPABASE_URL}${OBJECT_SEGMENT}${parsed.bucket}/${encodePath(variantPath(parsed.path, w))}`;
}

/** True when `optimizedImageUrl` would rewrite this src (used for fallbacks). */
export function isOptimizable(src: string): boolean {
  return IMAGE_MODE !== "original" && parseStorageUrl(src) !== null;
}
