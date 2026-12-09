import { NextResponse } from "next/server";
import { isAdminRequest, supabaseAdmin } from "@/lib/serverAuth";

export const dynamic = "force-dynamic";

/** Admin-only: last 62 days of daily counters for the performance dashboard. */
export async function GET(req: Request) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const since = new Date(Date.now() - 62 * 86400_000).toISOString().slice(0, 10);
  const { data, error } = await supabaseAdmin()
    .from("site_metrics_daily")
    .select("day,metric,value")
    .gte("day", since)
    .order("day", { ascending: true })
    .limit(20000);

  if (error) {
    const missing = /site_metrics_daily|does not exist|schema cache/i.test(error.message);
    return NextResponse.json(
      { rows: [], setupRequired: missing, error: missing ? undefined : error.message },
      { status: missing ? 200 : 500 }
    );
  }
  return NextResponse.json({ rows: data || [] }, { headers: { "Cache-Control": "no-store" } });
}
