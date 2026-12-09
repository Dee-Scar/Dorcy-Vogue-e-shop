"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Lightweight, sampled performance & traffic beacon.
 *
 * - Only a fraction of page views report (NEXT_PUBLIC_METRICS_SAMPLE_RATE,
 *   default 0.25), so monitoring itself costs ~1 small request per 4 views.
 * - One request per page view, sent with navigator.sendBeacon when the page
 *   is hidden or the route changes. No polling.
 * - Admin pages are not measured.
 */

const SAMPLE_RATE = Math.min(1, Math.max(0, Number(process.env.NEXT_PUBLIC_METRICS_SAMPLE_RATE ?? "0.25")));
const SUPABASE_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "").host;
  } catch {
    return "";
  }
})();

interface Vitals {
  lcp?: number;
  cls: number;
  inp?: number;
}

function imageClass(url: string): string {
  if (url.includes("/render/image/")) return "transform";
  const m = url.match(/\/variants\/w(\d+)\//);
  if (m) return `w${m[1]}`;
  return "original";
}

export function PerfBeacon() {
  const pathname = usePathname();
  const sampled = useRef<boolean | null>(null);
  const vitals = useRef<Vitals>({ cls: 0 });
  const resourceOffset = useRef(0);
  const currentPath = useRef<string | null>(null);
  const isFirstView = useRef(true);
  const sent = useRef(false);

  // Decide once per session whether this visitor is sampled.
  if (sampled.current === null && typeof window !== "undefined") {
    const stored = sessionStorage.getItem("dv_perf_sampled");
    sampled.current = stored !== null ? stored === "1" : Math.random() < SAMPLE_RATE;
    sessionStorage.setItem("dv_perf_sampled", sampled.current ? "1" : "0");
  }

  // Web vitals observers (hard navigation only for LCP/CLS; INP approximated
  // as the slowest interaction seen on the page).
  useEffect(() => {
    if (!sampled.current || typeof PerformanceObserver === "undefined") return;
    const observers: PerformanceObserver[] = [];
    const observe = (type: string, cb: (entries: PerformanceEntryList) => void, extra: Record<string, unknown> = {}) => {
      try {
        const po = new PerformanceObserver((list) => cb(list.getEntries()));
        po.observe({ type, buffered: true, ...extra } as PerformanceObserverInit);
        observers.push(po);
      } catch {
        /* unsupported entry type */
      }
    };
    observe("largest-contentful-paint", (entries) => {
      const last = entries[entries.length - 1];
      if (last && isFirstView.current) vitals.current.lcp = last.startTime;
    });
    observe("layout-shift", (entries) => {
      for (const e of entries as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!e.hadRecentInput) vitals.current.cls += e.value;
      }
    });
    observe(
      "event",
      (entries) => {
        for (const e of entries as (PerformanceEntry & { interactionId?: number })[]) {
          if (e.interactionId) vitals.current.inp = Math.max(vitals.current.inp ?? 0, e.duration);
        }
      },
      { durationThreshold: 40 }
    );
    return () => observers.forEach((o) => o.disconnect());
  }, []);

  useEffect(() => {
    if (!sampled.current) return;

    const flush = () => {
      const path = currentPath.current;
      if (!path || sent.current || path.startsWith("/admin")) return;
      sent.current = true;

      const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
      const fresh = resources.slice(resourceOffset.current);
      resourceOffset.current = resources.length;

      const images: Record<string, number> = {};
      let api = 0;
      let failed = 0;
      for (const r of fresh) {
        let host = "";
        try {
          host = new URL(r.name).host;
        } catch {
          continue;
        }
        const status = (r as PerformanceResourceTiming & { responseStatus?: number }).responseStatus;
        if (status && status >= 400) failed++;
        if (host !== SUPABASE_HOST) continue;
        if (r.name.includes("/storage/v1/")) {
          const c = imageClass(r.name);
          images[c] = (images[c] || 0) + 1;
        } else if (r.name.includes("/rest/v1/") || r.name.includes("/auth/v1/")) {
          api++;
        }
      }

      let newVisitor = false;
      if (isFirstView.current) {
        const today = new Date().toISOString().slice(0, 10);
        if (localStorage.getItem("dv_seen_day") !== today) {
          localStorage.setItem("dv_seen_day", today);
          newVisitor = true;
        }
      }

      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      const payload = {
        path,
        rate: SAMPLE_RATE,
        visitor: newVisitor,
        images,
        api,
        failed,
        lcp: isFirstView.current ? vitals.current.lcp : undefined,
        cls: isFirstView.current ? vitals.current.cls : undefined,
        inp: vitals.current.inp,
        ttfb: isFirstView.current && nav ? nav.responseStart : undefined,
      };
      try {
        const body = new Blob([JSON.stringify(payload)], { type: "application/json" });
        if (!navigator.sendBeacon?.("/api/metrics", body)) {
          fetch("/api/metrics", { method: "POST", body, keepalive: true }).catch(() => {});
        }
      } catch {
        /* never let monitoring break the page */
      }
    };

    // Route changed: report the previous page, start measuring the new one.
    if (currentPath.current && currentPath.current !== pathname) {
      flush();
      isFirstView.current = false;
      vitals.current = { cls: 0 };
    }
    currentPath.current = pathname;
    sent.current = false;

    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, [pathname]);

  return null;
}
