import { NextResponse } from "next/server";
import { getProductRows } from "@/lib/catalog";

/**
 * Public product list (non-draft). Served from Next's data cache, and the
 * response itself may be cached by Vercel's CDN for a minute, so bursts of
 * visitors no longer translate into bursts of Supabase queries. Admin saves
 * call /api/revalidate, which refreshes the underlying cache immediately.
 */
export async function GET() {
  try {
    const products = await getProductRows();
    const response = NextResponse.json({ products });
    response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    return response;
  } catch (err: unknown) {
    console.error("Error fetching products:", err);
    return NextResponse.json(
      { products: [], error: "Could not load products" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
