"use client";

import React, { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { isOptimizable, optimizedImageUrl } from "@/lib/images";

/**
 * Drop-in replacement for next/image. Images are resized by the global loader;
 * if a resized copy is missing (e.g. an old photo whose variants have not been
 * generated yet) we fall back to the original file once instead of showing a
 * broken image.
 */
export default function SmartImage(props: ImageProps) {
  const src = typeof props.src === "string" ? props.src : "";
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src && src !== "";

  return (
    <Image
      {...props}
      unoptimized={failed || props.unoptimized}
      onError={(e) => {
        if (!failed && src && isOptimizable(src)) setFailedSrc(src);
        props.onError?.(e);
      }}
    />
  );
}

/**
 * Plain <img> for admin lists: asks for a small thumbnail and falls back to the
 * original if the thumbnail does not exist.
 */
export function ThumbImg({
  src,
  width = 320,
  alt = "",
  ...rest
}: React.ImgHTMLAttributes<HTMLImageElement> & { src: string; width?: number }) {
  const small = optimizedImageUrl(src, width);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...rest}
      alt={alt}
      src={small}
      loading={rest.loading ?? "lazy"}
      decoding="async"
      onError={(e) => {
        if (e.currentTarget.src !== src) e.currentTarget.src = src;
      }}
    />
  );
}
