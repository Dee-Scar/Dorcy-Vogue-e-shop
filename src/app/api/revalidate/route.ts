import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { CATALOG_TAG } from "@/lib/catalog";
import { isAdminRequest } from "@/lib/serverAuth";

export const dynamic = "force-dynamic";

// Called by admin actions to refresh customer-facing pages after an edit.
// Admin-only: anyone could otherwise force the site to re-query Supabase.
export async function POST(req: Request) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    revalidateTag(CATALOG_TAG, { expire: 0 });
    revalidatePath("/");
    revalidatePath("/shop");
    revalidatePath("/faq");
    revalidatePath("/product/[id]", "page");
    revalidatePath("/api/products");
    return NextResponse.json({ revalidated: true });
  } catch (err: unknown) {
    console.error("Revalidate failed:", err);
    return NextResponse.json({ error: "Revalidation failed" }, { status: 500 });
  }
}
