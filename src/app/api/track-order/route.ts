import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/serverAuth";
import { rateLimit, tooManyRequests } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * Order tracking lookup done on the server, returning only what the tracking
 * page displays (no name, email, phone or address).
 *
 * The tracking page used to query the orders table directly from the browser,
 * which required orders to be readable with the public key. Moving the lookup
 * here lets the orders table be locked down to its owner and the admin.
 */
export async function POST(req: Request) {
  const limited = rateLimit(req, "track-order", 15, 60_000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let body: { ref?: unknown; phone?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const ref = String(body.ref || "").trim().toUpperCase();
  const phone = String(body.phone || "").trim();
  if (!/^[A-Z0-9-]{3,40}$/.test(ref)) {
    return NextResponse.json({ order: null });
  }

  let query = supabaseAdmin()
    .from("orders")
    .select("id, created_at, total_amount, payment_status, status, order_items(id)")
    .eq("id", ref);
  if (phone) query = query.eq("phone", phone.slice(0, 30));

  const { data, error } = await query.maybeSingle();
  if (error) {
    console.error("track-order error:", error.message);
    return NextResponse.json({ error: "Lookup failed" }, { status: 500 });
  }
  if (!data) return NextResponse.json({ order: null });

  return NextResponse.json({
    order: {
      id: data.id,
      created_at: data.created_at,
      total_amount: data.total_amount,
      payment_status: data.payment_status,
      status: data.status,
      item_count: Array.isArray(data.order_items) ? data.order_items.length : 0,
    },
  });
}
