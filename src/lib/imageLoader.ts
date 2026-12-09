"use client";

import { optimizedImageUrl } from "./images";

/**
 * Global next/image loader (see next.config.ts). Vercel's own optimizer is not
 * used because its quota ran out; resizing is done by Supabase (variants or
 * transformations) instead. Non-Supabase images are returned untouched.
 */
export default function supabaseImageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  return optimizedImageUrl(src, width);
}
