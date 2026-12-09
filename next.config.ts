import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Vercel's own image optimizer is not used (its quota ran out and returned
    // 402s). A custom loader instead points next/image at small WebP copies
    // in Supabase Storage, or at Supabase Image Transformations — see
    // src/lib/images.ts and NEXT_PUBLIC_IMAGE_MODE. Non-Supabase images are
    // served unchanged.
    loader: "custom",
    loaderFile: "./src/lib/imageLoader.ts",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
    ],
    // Widths next/image puts in srcset. The loader snaps these to the
    // 320/640/1080/1600 copies that actually exist.
    deviceSizes: [360, 640, 828, 1080, 1280, 1600],
    imageSizes: [64, 128, 256, 320],
  },
  // Enable static page generation for better performance
  output: 'standalone',
  // Optimize production builds
  compress: true,
  poweredByHeader: false,
  experimental: {
    serverActions: {
      bodySizeLimit: "100mb",
    },
    // Optimize CSS
    optimizeCss: true,
    // Only bundle the icons/animation pieces each page actually uses.
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
          },
        ],
      },
      // Images in /public keep the same name when replaced, so browsers keep
      // them for a week (and refresh in the background) while Vercel's CDN,
      // which is purged on every deploy, keeps them for a year.
      {
        source: "/:all*(jpg|jpeg|png|webp|gif|svg|ico)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, s-maxage=31536000, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
