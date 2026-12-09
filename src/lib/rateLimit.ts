
/**
 * Small fixed-window rate limiter kept in memory.
 *
 * On Vercel each serverless instance has its own memory, so this is a
 * best-effort brake against bursts from one client (spammed emails, scripted
 * uploads), not a global guarantee. A shared store (e.g. Upstash Redis) would
 * be needed for strict limits across instances.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0] : req.headers.get("x-real-ip")) || "unknown";
}

export function rateLimit(req: Request, name: string, limit: number, windowMs: number) {
  const now = Date.now();
  const key = `${name}:${clientIp(req)}`;
  const entry = buckets.get(key);

  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
  }

  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true as const };
  }
  entry.count += 1;
  if (entry.count > limit) {
    return { ok: false as const, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { ok: true as const };
}

export function tooManyRequests(retryAfter: number) {
  return new Response(JSON.stringify({ error: "Too many requests. Please try again shortly." }), {
    status: 429,
    headers: { "Content-Type": "application/json", "Retry-After": String(retryAfter) },
  });
}
