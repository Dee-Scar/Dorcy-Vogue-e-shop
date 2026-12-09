"use client";

import React, { useEffect, useMemo, useState } from "react";
import AdminTopbar from "@/components/admin/AdminTopbar";
import { supabase } from "@/lib/supabase";
import { adminFetch } from "@/lib/adminClient";
import { AlertTriangle, CheckCircle, Loader2, RefreshCw, Save } from "lucide-react";

/**
 * Performance & bandwidth dashboard.
 *
 * Data source: sampled page-view beacons (see PerfBeacon / api/metrics), so all
 * numbers are ESTIMATES. Supabase does not expose egress through the public
 * API; for the exact figure, copy it from Supabase → Organization → Usage into
 * "Reported usage" below and warnings will use whichever is higher.
 */

interface PerfConfig {
  cycleStartDay: number;
  cachedAllowanceGB: number;
  uncachedAllowanceGB: number;
  thresholds: number[];
  imageKB: Record<string, number>;
  apiKB: number;
  reportedCachedGB?: number;
  reportedUncachedGB?: number;
  reportedAt?: string;
}

const DEFAULT_CONFIG: PerfConfig = {
  cycleStartDay: 1,
  cachedAllowanceGB: 5,
  uncachedAllowanceGB: 5,
  thresholds: [70, 85, 95],
  // Average download size per image kind (measured 2026-12-08 on live photos).
  imageKB: { w320: 22, w640: 81, w1080: 193, w1600: 227, transform: 80, original: 900 },
  apiKB: 4,
};

type Row = { day: string; metric: string; value: number };

function cycleStart(startDay: number): Date {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), startDay));
  if (d > now) d.setUTCMonth(d.getUTCMonth() - 1);
  return d;
}

const fmtGB = (kb: number) => (kb / 1024 / 1024).toFixed(2) + " GB";
const fmtN = (n: number) => Math.round(n).toLocaleString();

export default function PerformancePage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [config, setConfig] = useState<PerfConfig>(DEFAULT_CONFIG);
  const [storeSettings, setStoreSettings] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [metricsRes, cmsRes] = await Promise.all([
        adminFetch("/api/admin/metrics").then((r) => r.json()),
        supabase.from("cms_settings").select("store_settings").eq("id", 1).single(),
      ]);
      if (metricsRes.error) setError(metricsRes.error);
      setSetupRequired(!!metricsRes.setupRequired);
      setRows(metricsRes.rows || []);
      const ss = (cmsRes.data?.store_settings as Record<string, unknown>) || {};
      setStoreSettings(ss);
      const perf = (ss.perf as Partial<PerfConfig>) || {};
      setConfig({ ...DEFAULT_CONFIG, ...perf, imageKB: { ...DEFAULT_CONFIG.imageKB, ...(perf.imageKB || {}) } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load metrics");
    } finally {
      setLoading(false);
    }
  }

  // Loaded on open and on demand only — no polling.
  useEffect(() => {
    load();
  }, []);

  async function saveConfig() {
    setSaving(true);
    try {
      const next = { ...storeSettings, perf: config };
      const { error } = await supabase.from("cms_settings").update({ store_settings: next }).eq("id", 1);
      if (error) throw error;
      setStoreSettings(next);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      alert("Could not save: " + (e instanceof Error ? e.message : "unknown error"));
    } finally {
      setSaving(false);
    }
  }

  const stats = useMemo(() => {
    const start = cycleStart(config.cycleStartDay).toISOString().slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    const sum = (filter: (r: Row) => boolean) => rows.filter(filter).reduce((a, r) => a + Number(r.value), 0);
    const inCycle = (r: Row) => r.day >= start;
    const m = (name: string, f: (r: Row) => boolean = inCycle) => sum((r) => f(r) && r.metric === name);

    const imageClasses = Object.keys(config.imageKB);
    const imgCount = (f: (r: Row) => boolean) => imageClasses.reduce((a, c) => a + m(`img_${c}`, f), 0);
    const imgKB = (f: (r: Row) => boolean) => imageClasses.reduce((a, c) => a + m(`img_${c}`, f) * (config.imageKB[c] || 0), 0);

    const days = Array.from(new Set(rows.map((r) => r.day))).sort();
    const daily = days.slice(-14).map((day) => {
      const f = (r: Row) => r.day === day;
      return {
        day,
        views: m("page_views", f),
        visitors: m("visitors", f),
        images: imgCount(f),
        egressKB: imgKB(f) + m("api_requests", f) * config.apiKB,
      };
    });

    const elapsedDays = Math.max(1, (Date.now() - new Date(start).getTime()) / 86400_000);
    const cachedKB = imgKB(inCycle);
    const uncachedKB = m("api_requests") * config.apiKB;
    const projCachedKB = (cachedKB / elapsedDays) * 30;

    const topPages = Object.entries(
      rows
        .filter((r) => inCycle(r) && r.metric.startsWith("pv:/product/"))
        .reduce<Record<string, number>>((acc, r) => {
          const k = r.metric.slice(3);
          acc[k] = (acc[k] || 0) + Number(r.value);
          return acc;
        }, {})
    )
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    const vital = (name: string) => {
      const count = m(`${name}_count`);
      return count ? { avg: m(`${name}_sum`) / count, good: (m(`${name}_good`) / count) * 100, count } : null;
    };

    const byClass = imageClasses.map((c) => ({ c, n: m(`img_${c}`) }));

    return {
      start,
      todayViews: m("page_views", (r) => r.day === today),
      todayVisitors: m("visitors", (r) => r.day === today),
      views: m("page_views"),
      visitors: m("visitors"),
      images: imgCount(inCycle),
      api: m("api_requests"),
      failed: m("failed_requests"),
      cachedKB,
      uncachedKB,
      projCachedKB,
      daily,
      topPages,
      byClass,
      lcp: vital("lcp"),
      inp: vital("inp"),
      cls: vital("cls"),
      ttfb: vital("ttfb"),
    };
  }, [rows, config]);

  const usage = (estimateKB: number, reportedGB: number | undefined, allowanceGB: number) => {
    const estGB = estimateKB / 1024 / 1024;
    const used = Math.max(estGB, reportedGB || 0);
    const pct = allowanceGB > 0 ? (used / allowanceGB) * 100 : 0;
    const level = [...config.thresholds].sort((a, b) => b - a).find((t) => pct >= t);
    return { used, pct, level };
  };
  const cached = usage(stats.cachedKB, config.reportedCachedGB, config.cachedAllowanceGB);
  const uncached = usage(stats.uncachedKB, config.reportedUncachedGB, config.uncachedAllowanceGB);
  const projectedPct = config.cachedAllowanceGB > 0 ? (stats.projCachedKB / 1024 / 1024 / config.cachedAllowanceGB) * 100 : 0;

  const card = "bg-white rounded-xl border border-gray-100 p-5";
  const label = "font-sans text-xs font-semibold text-[#8C8682] uppercase tracking-wider";

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <AdminTopbar title="Performance & Bandwidth" />
      <main className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="font-sans text-xs text-[#8C8682] max-w-2xl">
            Estimates from a sample of visits since {stats.start} (current billing cycle). For exact egress, copy the figures
            from Supabase → Organization → Usage into &ldquo;Reported usage&rdquo; below.
          </p>
          <button onClick={load} className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-[#C9956A]" /></div>
        ) : (
          <>
            {setupRequired && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-sans">
                Monitoring storage is not set up yet. Run <b>Part B</b> of
                <code className="mx-1">supabase/migrations/20261208_performance_and_security.sql</code>
                in the Supabase SQL editor; visits will start being counted immediately after.
              </div>
            )}
            {error && <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}

            {/* Bandwidth */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {[
                { title: "Cached egress (images via Supabase CDN)", u: cached, allowance: config.cachedAllowanceGB, est: stats.cachedKB, reported: config.reportedCachedGB },
                { title: "Uncached egress (database API)", u: uncached, allowance: config.uncachedAllowanceGB, est: stats.uncachedKB, reported: config.reportedUncachedGB },
              ].map(({ title, u, allowance, est, reported }) => (
                <div key={title} className={card}>
                  <div className="flex items-start justify-between gap-2">
                    <p className={label}>{title}</p>
                    {u.level ? (
                      <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${u.level >= 95 ? "bg-red-100 text-red-700" : u.level >= 85 ? "bg-orange-100 text-orange-700" : "bg-amber-100 text-amber-700"}`}>
                        <AlertTriangle className="w-3 h-3" /> Over {u.level}%
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                        <CheckCircle className="w-3 h-3" /> OK
                      </span>
                    )}
                  </div>
                  <p className="font-sans text-2xl font-bold text-[#1C1512] mt-2">
                    {u.used.toFixed(2)} <span className="text-sm font-semibold text-[#8C8682]">/ {allowance} GB ({u.pct.toFixed(0)}%)</span>
                  </p>
                  <div className="h-2 bg-gray-100 rounded-full mt-3 overflow-hidden">
                    <div className={`h-full ${u.pct >= 95 ? "bg-red-500" : u.pct >= 85 ? "bg-orange-500" : u.pct >= 70 ? "bg-amber-400" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, u.pct)}%` }} />
                  </div>
                  <p className="font-sans text-[11px] text-[#8C8682] mt-2">
                    Estimated {fmtGB(est)}{reported !== undefined ? ` · reported ${reported} GB` : ""}
                  </p>
                </div>
              ))}
            </div>
            {projectedPct >= config.thresholds[0] && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-sans">
                At the current rate, image egress will reach about {projectedPct.toFixed(0)}% of the monthly allowance by the end of this cycle.
              </div>
            )}

            {/* Traffic */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                ["Visitors today", fmtN(stats.todayVisitors)],
                ["Page views today", fmtN(stats.todayViews)],
                ["Visitors (cycle)", fmtN(stats.visitors)],
                ["Page views (cycle)", fmtN(stats.views)],
                ["Image requests", fmtN(stats.images)],
                ["Database API requests", fmtN(stats.api)],
                ["Failed requests", fmtN(stats.failed)],
                ["Original-size images", fmtN(stats.byClass.find((b) => b.c === "original")?.n || 0)],
              ].map(([k, v]) => (
                <div key={k} className={card}>
                  <p className={label}>{k}</p>
                  <p className="font-sans text-xl font-bold text-[#1C1512] mt-1">{v}</p>
                </div>
              ))}
            </div>

            {/* Web vitals */}
            <div className={card}>
              <p className={label}>Loading performance (real visitors)</p>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-3">
                {[
                  ["LCP", stats.lcp, (v: number) => (v / 1000).toFixed(2) + " s", "≤ 2.5 s"],
                  ["INP (approx.)", stats.inp, (v: number) => Math.round(v) + " ms", "≤ 200 ms"],
                  ["CLS", stats.cls, (v: number) => (v / 1000).toFixed(3), "≤ 0.1"],
                  ["TTFB", stats.ttfb, (v: number) => Math.round(v) + " ms", "≤ 800 ms"],
                ].map(([name, s, f, target]) => {
                  const v = s as { avg: number; good: number; count: number } | null;
                  return (
                    <div key={name as string}>
                      <p className="font-sans text-sm font-semibold text-[#1C1512]">{name as string}</p>
                      <p className="font-sans text-lg font-bold text-[#1C1512]">{v ? (f as (n: number) => string)(v.avg) : "—"}</p>
                      <p className="font-sans text-[11px] text-[#8C8682]">
                        {v ? `${v.good.toFixed(0)}% good (${target as string}) · ${v.count} samples` : `target ${target as string}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className={card}>
                <p className={label}>Most viewed products (cycle)</p>
                {stats.topPages.length === 0 ? (
                  <p className="text-sm text-[#8C8682] mt-3">No data yet.</p>
                ) : (
                  <ol className="mt-3 space-y-1.5 text-sm font-sans">
                    {stats.topPages.map(([path, n]) => (
                      <li key={path} className="flex justify-between gap-3">
                        <a href={path} target="_blank" rel="noreferrer" className="text-[#B78A62] hover:underline truncate">{path}</a>
                        <span className="font-semibold">{fmtN(n)}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
              <div className={card}>
                <p className={label}>Last 14 days</p>
                <table className="w-full mt-3 text-xs font-sans">
                  <thead className="text-[#8C8682] text-left">
                    <tr><th className="py-1">Day</th><th>Visitors</th><th>Views</th><th>Images</th><th>Est. egress</th></tr>
                  </thead>
                  <tbody>
                    {stats.daily.map((d) => (
                      <tr key={d.day} className="border-t border-gray-50">
                        <td className="py-1">{d.day}</td><td>{fmtN(d.visitors)}</td><td>{fmtN(d.views)}</td><td>{fmtN(d.images)}</td>
                        <td>{(d.egressKB / 1024).toFixed(1)} MB</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Settings */}
            <div className={card}>
              <p className={label}>Allowance, warnings & reported usage</p>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-3 text-sm font-sans">
                {([
                  ["Cached egress allowance (GB)", "cachedAllowanceGB"],
                  ["Uncached egress allowance (GB)", "uncachedAllowanceGB"],
                  ["Billing cycle starts on day", "cycleStartDay"],
                  ["Avg. API response (KB)", "apiKB"],
                  ["Reported cached egress (GB)", "reportedCachedGB"],
                  ["Reported uncached egress (GB)", "reportedUncachedGB"],
                ] as [string, keyof PerfConfig][]).map(([text, key]) => (
                  <label key={key} className="space-y-1">
                    <span className="block text-xs text-[#8C8682]">{text}</span>
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={(config[key] as number | undefined) ?? ""}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          [key]: e.target.value === "" ? undefined : Number(e.target.value),
                          ...(key.startsWith("reported") ? { reportedAt: new Date().toISOString() } : {}),
                        }))
                      }
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                    />
                  </label>
                ))}
                <label className="space-y-1 col-span-2">
                  <span className="block text-xs text-[#8C8682]">Warning thresholds (%)</span>
                  <input
                    type="text"
                    value={config.thresholds.join(", ")}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        thresholds: e.target.value.split(",").map((s) => Number(s.trim())).filter((n) => n > 0 && n <= 100),
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </label>
              </div>
              {config.reportedAt && (
                <p className="text-[11px] text-[#8C8682] mt-2">Reported usage last updated {new Date(config.reportedAt).toLocaleString()}</p>
              )}
              <button
                onClick={saveConfig}
                disabled={saving}
                className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9956A] text-white rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                {saved ? "Saved" : "Save settings"}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
