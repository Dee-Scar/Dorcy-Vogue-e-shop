import { supabaseAdmin } from "@/lib/serverAuth";
import { rateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const IMAGE_CLASSES = new Set(["original", "transform", "w320", "w640", "w1080", "w1600"]);
const clampInt = (n: unknown, max: number) => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) && v >= 0 ? Math.min(v, max) : null;
};

/** Normalises a path into a small set of page keys (no query strings, no PII). */
function pageKey(path: string): string | null {
  if (path === "/") return "/";
  const product = path.match(/^\/product\/([A-Za-z0-9_-]{1,40})$/);
  if (product) return `/product/${product[1]}`;
  const m = path.match(/^\/(shop|cart|checkout\/upload|checkout\/success|track|faq|contact|login|profile)$/);
  return m ? path : "/other";
}

/**
 * Receives sampled page-view beacons from <PerfBeacon/> and adds them to the
 * daily counters in Supabase (one small RPC per sampled view). Counts are
 * scaled up by 1/sample-rate so the dashboard shows estimated totals.
 * Always answers 204 so monitoring can never affect the visitor.
 */
export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  if (!rateLimit(req, "metrics", 30, 60_000).ok) return done;

  let b: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 4000) return done;
    b = JSON.parse(text);
  } catch {
    return done;
  }

  const rate = Number(b.rate);
  if (!(rate > 0 && rate <= 1)) return done;
  const scale = Math.round(1 / rate);
  const key = pageKey(String(b.path || ""));
  if (!key) return done;

  const m: Record<string, number> = {};
  const add = (k: string, v: number | null) => {
    if (v !== null && v > 0) m[k] = (m[k] || 0) + v;
  };

  add("page_views", scale);
  add(`pv:${key}`, scale);
  if (b.visitor === true) add("visitors", scale);

  if (b.images && typeof b.images === "object") {
    for (const [cls, n] of Object.entries(b.images as Record<string, unknown>)) {
      if (IMAGE_CLASSES.has(cls)) {
        const c = clampInt(n, 500);
        if (c) add(`img_${cls}`, c * scale);
      }
    }
  }
  const api = clampInt(b.api, 500);
  if (api) add("api_requests", api * scale);
  const failed = clampInt(b.failed, 500);
  if (failed) add("failed_requests", failed * scale);

  // Vitals: stored as sums + counts (unscaled) so averages stay correct.
  const vital = (name: string, v: unknown, max: number, good: number, mult = 1) => {
    if (v === undefined || v === null) return;
    const n = Number(v) * mult;
    if (!Number.isFinite(n) || n < 0 || n > max) return;
    m[`${name}_sum`] = (m[`${name}_sum`] || 0) + Math.round(n);
    m[`${name}_count`] = (m[`${name}_count`] || 0) + 1;
    if (n <= good) m[`${name}_good`] = (m[`${name}_good`] || 0) + 1;
  };
  vital("lcp", b.lcp, 60000, 2500);
  vital("inp", b.inp, 60000, 200);
  vital("ttfb", b.ttfb, 60000, 800);
  vital("cls", b.cls, 10000, 100, 1000); // stored ×1000

  try {
    const day = new Date().toISOString().slice(0, 10);
    await supabaseAdmin().rpc("record_site_metrics", { p_day: day, p_metrics: m });
  } catch {
    /* table not created yet, or transient failure: ignore */
  }
  return done;
}
