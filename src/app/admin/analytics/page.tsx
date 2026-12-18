"use client";

import React, { useState, useEffect } from "react";
import AdminTopbar from "@/components/admin/AdminTopbar";
import { 
  TrendingUp, 
  Database, 
  HardDrive, 
  Activity, 
  Users, 
  Eye,
  ShoppingCart,
  DollarSign,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Download,
  Server,
  Zap
} from "lucide-react";

interface AnalyticsData {
  // Bandwidth metrics
  totalEgress: number; // in MB
  cacheHitRate: number; // percentage
  cacheMisses: number;
  cacheHits: number;
  
  // Database metrics
  dbSize: number; // in MB
  storageUsed: number; // in MB
  apiCalls: number;
  
  // Traffic metrics
  pageViews: number;
  uniqueVisitors: number;
  
  // E-commerce metrics
  orders: number;
  revenue: number;
  conversionRate: number;
  
  // Timestamps
  lastUpdated: string;
  periodStart: string;
  periodEnd: string;
}

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [timeRange, setTimeRange] = useState<"today" | "week" | "month">("today");
  const [autoRefresh, setAutoRefresh] = useState(true);

  useEffect(() => {
    fetchAnalytics();
    
    // Auto-refresh every 5 minutes
    if (autoRefresh) {
      const interval = setInterval(fetchAnalytics, 300000);
      return () => clearInterval(interval);
    }
  }, [timeRange, autoRefresh]);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/analytics?range=${timeRange}`);
      const data = await response.json();
      setAnalytics(data);
    } catch (error) {
      console.error("Error fetching analytics:", error);
    } finally {
      setLoading(false);
    }
  };

  const exportData = () => {
    if (!analytics) return;
    
    const dataStr = JSON.stringify(analytics, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `analytics-${timeRange}-${Date.now()}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  // Calculate limits and warnings
  const supabaseBandwidthLimit = 5 * 1024; // 5 GB in MB
  const supabaseStorageLimit = 1024; // 1 GB in MB
  const bandwidthUsagePercent = analytics ? (analytics.totalEgress / supabaseBandwidthLimit) * 100 : 0;
  const storageUsagePercent = analytics ? (analytics.storageUsed / supabaseStorageLimit) * 100 : 0;

  const getStatusColor = (percentage: number) => {
    if (percentage < 50) return "text-emerald-600 bg-emerald-50";
    if (percentage < 80) return "text-yellow-600 bg-yellow-50";
    return "text-red-600 bg-red-50";
  };

  const getProgressColor = (percentage: number) => {
    if (percentage < 50) return "bg-emerald-500";
    if (percentage < 80) return "bg-yellow-500";
    return "bg-red-500";
  };

  if (loading && !analytics) {
    return (
      <div className="flex flex-col flex-1 min-h-0">
        <AdminTopbar title="Analytics" />
        <main className="flex-1 overflow-y-auto p-8 flex items-center justify-center">
          <div className="text-center">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#C9956A] mb-4" />
            <p className="text-[#8C8682]">Loading analytics...</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <AdminTopbar title="Analytics Dashboard" />

      <main className="flex-1 overflow-y-auto p-8 space-y-6">
        {/* Controls */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTimeRange("today")}
              className={`px-4 py-2 rounded-lg text-sm font-sans font-medium transition-colors ${
                timeRange === "today"
                  ? "bg-[#1C1007] text-white"
                  : "bg-white text-[#8C8682] border border-gray-200 hover:border-[#C9956A]"
              }`}
            >
              Today
            </button>
            <button
              onClick={() => setTimeRange("week")}
              className={`px-4 py-2 rounded-lg text-sm font-sans font-medium transition-colors ${
                timeRange === "week"
                  ? "bg-[#1C1007] text-white"
                  : "bg-white text-[#8C8682] border border-gray-200 hover:border-[#C9956A]"
              }`}
            >
              This Week
            </button>
            <button
              onClick={() => setTimeRange("month")}
              className={`px-4 py-2 rounded-lg text-sm font-sans font-medium transition-colors ${
                timeRange === "month"
                  ? "bg-[#1C1007] text-white"
                  : "bg-white text-[#8C8682] border border-gray-200 hover:border-[#C9956A]"
              }`}
            >
              This Month
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-[#8C8682]">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-[#C9956A] focus:ring-[#C9956A]"
              />
              Auto-refresh
            </label>
            
            <button
              onClick={fetchAnalytics}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-sans font-medium text-[#8C8682] hover:border-[#C9956A] transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <button
              onClick={exportData}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-sans font-medium text-[#8C8682] hover:border-[#C9956A] transition-colors"
            >
              <Download className="w-4 h-4" />
              Export
            </button>
          </div>
        </div>

        {/* Critical Alerts */}
        {analytics && (bandwidthUsagePercent > 80 || storageUsagePercent > 80) && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6">
            <h3 className="font-serif text-lg font-bold text-red-800 mb-2">⚠️ Critical Alert</h3>
            <div className="space-y-1 text-sm text-red-700">
              {bandwidthUsagePercent > 80 && (
                <p>• Bandwidth usage at {bandwidthUsagePercent.toFixed(1)}% - Consider enabling Cloudflare CDN</p>
              )}
              {storageUsagePercent > 80 && (
                <p>• Storage usage at {storageUsagePercent.toFixed(1)}% - Run image compression script</p>
              )}
            </div>
          </div>
        )}

        {/* Bandwidth & Cache Section */}
        <div className="space-y-4">
          <h2 className="font-serif text-xl font-bold text-[#1C1512]">Bandwidth & Cache Performance</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Egress */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <Server className="w-8 h-8 text-[#C9956A]" />
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${getStatusColor(bandwidthUsagePercent)}`}>
                  {bandwidthUsagePercent.toFixed(1)}%
                </span>
              </div>
              <p className="font-serif text-3xl font-bold text-[#1C1512]">
                {analytics?.totalEgress.toFixed(0) || 0} MB
              </p>
              <p className="font-sans text-xs text-[#8C8682] mt-1">Total Bandwidth Used</p>
              <div className="mt-3 bg-gray-100 rounded-full h-2 overflow-hidden">
                <div 
                  className={`h-full ${getProgressColor(bandwidthUsagePercent)} transition-all duration-500`}
                  style={{ width: `${Math.min(bandwidthUsagePercent, 100)}%` }}
                />
              </div>
              <p className="text-xs text-[#8C8682] mt-2">
                Limit: {supabaseBandwidthLimit} MB/month
              </p>
            </div>

            {/* Cache Hit Rate */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <Zap className="w-8 h-8 text-emerald-500" />
                {analytics && analytics.cacheHitRate > 70 && (
                  <ArrowUp className="w-5 h-5 text-emerald-500" />
                )}
              </div>
              <p className="font-serif text-3xl font-bold text-[#1C1512]">
                {analytics?.cacheHitRate.toFixed(1) || 0}%
              </p>
              <p className="font-sans text-xs text-[#8C8682] mt-1">Cache Hit Rate</p>
              <div className="mt-3 bg-gray-100 rounded-full h-2 overflow-hidden">
                <div 
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${analytics?.cacheHitRate || 0}%` }}
                />
              </div>
              <p className="text-xs text-[#8C8682] mt-2">
                Target: 80%+ (Excellent)
              </p>
            </div>

            {/* Cache Hits */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <Activity className="w-8 h-8 text-blue-500" />
              </div>
              <p className="font-serif text-3xl font-bold text-[#1C1512]">
                {analytics?.cacheHits.toLocaleString() || 0}
              </p>
              <p className="font-sans text-xs text-[#8C8682] mt-1">Cache Hits</p>
              <p className="text-xs text-emerald-600 mt-3">
                ✓ Served from cache (no bandwidth used)
              </p>
            </div>

            {/* Cache Misses */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <Activity className="w-8 h-8 text-orange-500" />
              </div>
              <p className="font-serif text-3xl font-bold text-[#1C1512]">
                {analytics?.cacheMisses.toLocaleString() || 0}
              </p>
              <p className="font-sans text-xs text-[#8C8682] mt-1">Cache Misses</p>
              <p className="text-xs text-orange-600 mt-3">
                ⚠ Requested from origin (bandwidth used)
              </p>
            </div>
          </div>
        </div>

        {/* Storage & Database */}
        <div className="space-y-4">
          <h2 className="font-serif text-xl font-bold text-[#1C1512]">Storage & Database</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Storage Used */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <HardDrive className="w-8 h-8 text-purple-500" />
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${getStatusColor(storageUsagePercent)}`}>
                  {storageUsagePercent.toFixed(1)}%
                </span>
              </div>
              <p className="font-serif text-3xl font-bold text-[#1C1512]">
                {analytics?.storageUsed.toFixed(0) || 0} MB
              </p>
              <p className="font-sans text-xs text-[#8C8682] mt-1">Storage Used</p>
              <div className="mt-3 bg-gray-100 rounded-full h-2 overflow-hidden">
                <div 
                  className={`h-full ${getProgressColor(storageUsagePercent)} transition-all duration-500`}
                  style={{ width: `${Math.min(storageUsagePercent, 100)}%` }}
                />
              </div>
              <p className="text-xs text-[#8C8682] mt-2">
                Limit: {supabaseStorageLimit} MB
              </p>
            </div>

            {/* Database Size */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <Database className="w-8 h-8 text-indigo-500" />
              </div>
              <p className="font-serif text-3xl font-bold text-[#1C1512]">
                {analytics?.dbSize.toFixed(0) || 0} MB
              </p>
              <p className="font-sans text-xs text-[#8C8682] mt-1">Database Size</p>
              <p className="text-xs text-[#8C8682] mt-3">
                Limit: 500 MB
              </p>
            </div>

            {/* API Calls */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <Activity className="w-8 h-8 text-pink-500" />
              </div>
              <p className="font-serif text-3xl font-bold text-[#1C1512]">
                {analytics?.apiCalls.toLocaleString() || 0}
              </p>
              <p className="font-sans text-xs text-[#8C8682] mt-1">API Calls</p>
              <p className="text-xs text-[#8C8682] mt-3">
                Database requests made
              </p>
            </div>
          </div>
        </div>

        {/* Traffic & E-commerce */}
        <div className="space-y-4">
          <h2 className="font-serif text-xl font-bold text-[#1C1512]">Traffic & Sales</h2>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <Eye className="w-8 h-8 text-blue-500 mb-4" />
              <p className="font-serif text-3xl font-bold text-[#1C1512]">
                {analytics?.pageViews.toLocaleString() || 0}
              </p>
              <p className="font-sans text-xs text-[#8C8682] mt-1">Page Views</p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <Users className="w-8 h-8 text-green-500 mb-4" />
              <p className="font-serif text-3xl font-bold text-[#1C1512]">
                {analytics?.uniqueVisitors.toLocaleString() || 0}
              </p>
              <p className="font-sans text-xs text-[#8C8682] mt-1">Unique Visitors</p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <ShoppingCart className="w-8 h-8 text-orange-500 mb-4" />
              <p className="font-serif text-3xl font-bold text-[#1C1512]">
                {analytics?.orders || 0}
              </p>
              <p className="font-sans text-xs text-[#8C8682] mt-1">Orders</p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <DollarSign className="w-8 h-8 text-emerald-500 mb-4" />
              <p className="font-serif text-3xl font-bold text-[#1C1512]">
                ₦{analytics?.revenue.toLocaleString() || 0}
              </p>
              <p className="font-sans text-xs text-[#8C8682] mt-1">Revenue</p>
            </div>
          </div>
        </div>

        {/* Recommendations */}
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6">
          <h3 className="font-serif text-lg font-bold text-blue-800 mb-3">💡 Optimization Recommendations</h3>
          <ul className="space-y-2 text-sm text-blue-700">
            {analytics && analytics.cacheHitRate < 70 && (
              <li>• Cache hit rate is below 70% - Consider setting up Cloudflare CDN for better caching</li>
            )}
            {analytics && bandwidthUsagePercent > 60 && (
              <li>• Bandwidth usage is high - Run the image compression script to reduce file sizes</li>
            )}
            {analytics && storageUsagePercent > 60 && (
              <li>• Storage usage increasing - Consider compressing product images</li>
            )}
            {analytics && analytics.cacheHitRate >= 80 && bandwidthUsagePercent < 50 && (
              <li>✓ Excellent performance! Your optimization is working well</li>
            )}
          </ul>
        </div>

        {/* Last Updated */}
        {analytics && (
          <div className="text-center text-sm text-[#8C8682]">
            Last updated: {new Date(analytics.lastUpdated).toLocaleString()}
          </div>
        )}
      </main>
    </div>
  );
}
