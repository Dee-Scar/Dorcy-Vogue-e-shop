"use client";

import { supabase } from "./supabase";
import { VARIANT_QUALITY, VARIANT_WIDTHS } from "./images";

/** fetch() that sends the admin's Supabase access token. */
export async function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const { data } = await supabase.auth.getSession();
  const headers = new Headers(init.headers);
  if (data.session?.access_token) headers.set("Authorization", `Bearer ${data.session.access_token}`);
  return fetch(input, { ...init, headers });
}

/** Ask the server to refresh cached storefront pages after an admin edit. */
export function triggerRevalidate(): void {
  adminFetch("/api/revalidate", { method: "POST" }).catch(() => {});
}

// Stored files get unique names and are never overwritten, so browsers and the
// CDN may keep them for a year.
const IMMUTABLE_CACHE = "31536000";

/** Upload a file straight to Supabase Storage through a signed URL. */
export async function uploadToStorage(bucket: string, file: File | Blob, ext: string): Promise<{ path: string; publicUrl: string }> {
  const signRes = await adminFetch("/api/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bucket, ext }),
  });
  const sign = await signRes.json();
  if (!signRes.ok) throw new Error(sign.error || "Could not start upload");

  const { error } = await supabase.storage
    .from(bucket)
    .uploadToSignedUrl(sign.path, sign.token, file, { contentType: file.type, cacheControl: IMMUTABLE_CACHE });
  if (error) throw new Error(error.message);

  return { path: sign.path as string, publicUrl: sign.publicUrl as string };
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image"));
    };
    img.src = url;
  });
}

function resizeToBlob(img: HTMLImageElement, maxWidth: number, quality: number): Promise<Blob | null> {
  const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
}

/**
 * Shrinks a photo to at most 1600px wide WebP (the stored "original"). Falls
 * back to the untouched file if the browser can't encode it.
 */
export async function compressImage(file: File, maxWidth = 1600, quality = 0.82): Promise<File> {
  try {
    const img = await loadImage(file);
    const blob = await resizeToBlob(img, maxWidth, quality);
    if (!blob || blob.size >= file.size) return file;
    const ext = blob.type === "image/webp" ? "webp" : blob.type.split("/")[1] || "jpg";
    return new File([blob], file.name.replace(/\.\w+$/, "") + "." + ext, { type: blob.type, lastModified: Date.now() });
  } catch {
    return file;
  }
}

/**
 * Upload resized WebP copies (320/640/1080/1600px) next to an uploaded
 * product-images file so pages can show small images. Failures are logged and
 * ignored: the site falls back to the original when a copy is missing.
 */
export async function uploadVariants(originalPath: string, source: Blob): Promise<void> {
  try {
    const signRes = await adminFetch("/api/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bucket: "product-images", variantsFor: originalPath }),
    });
    const sign = await signRes.json();
    if (!signRes.ok) throw new Error(sign.error || "Could not sign variant uploads");

    const img = await loadImage(source);
    for (const v of sign.variants as { width: number; path: string; token: string }[]) {
      const blob = await resizeToBlob(img, v.width, VARIANT_QUALITY / 100);
      if (!blob) continue;
      const { error } = await supabase.storage
        .from("product-images")
        .uploadToSignedUrl(v.path, v.token, blob, { contentType: blob.type, cacheControl: IMMUTABLE_CACHE, upsert: true });
      if (error) console.warn(`Variant w${v.width} upload failed:`, error.message);
    }
  } catch (err) {
    console.warn("Image variants were not generated:", err);
  }
}

/** Compress, upload, and generate resized copies. Returns the public URL. */
export async function uploadProductImage(file: File): Promise<string> {
  const compressed = await compressImage(file);
  if (compressed.size > 10 * 1024 * 1024) {
    throw new Error(`"${file.name}" is larger than 10MB even after compression.`);
  }
  const ext = compressed.name.split(".").pop() || "jpg";
  const { path, publicUrl } = await uploadToStorage("product-images", compressed, ext);
  await uploadVariants(path, compressed);
  return publicUrl;
}

// Re-exported so callers can show what widths exist.
export { VARIANT_WIDTHS };
