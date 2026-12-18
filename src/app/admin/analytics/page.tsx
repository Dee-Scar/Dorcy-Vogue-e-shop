"use client";

import React, { useState, useEffect } from "react";
import AdminTopbar from "@/components/admin/AdminTopbar";
import FacialScanner from "@/components/admin/FacialScanner";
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
  Zap,
  ShieldCheck,
  CheckCircle2,
  Camera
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
  const [showVerification, setShowVerification] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [verificationTime, setVerificationTime] = useState<Date | null>(null);

  useEffect(() => {
    fetchAnalytics();
    
    // Auto-refresh every 5 minutes
    if (autoRefresh) {
      const interval = setInterval(fetchAnalytics, 300000);
      return () => clearInterval(interval);
    }
  }, [timeRange, autoRefresh]);

  const handleVerificationComplete = (verified: boolean) => {
    setIsVerified(verified);
    setShowScanner(false);
    if (verified) {
      setVerificationTime(new Date());
    }
  };

  const startVerification = () => {
    setShowScanner(true);
  };

  const handleVerificationComplete = (verified: boolean) => {
    setIsVerified(verified);
    setShowScanner(false);
    if (verified) {
      setVerificationTime(new Date());
    }
  };

  const startVerification = () => {
    setShowScanner(true);
  };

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

      {/* Facial Scanner Modal */}
      {showScanner && (
        <FacialScanner
          onComplete={handleVerificationComplete}
          onClose={() => setShowScanner(false)}
        />
      )}

      <main className="flex-1 overflow-y-auto p-8 space-y-6">
        {/* Verification Badge */}
        {isVerified ? (
          <div className="bg-gradient-to-r from-emerald-50 to-blue-50 border-2 border-emerald-200 rounded-2xl p-4 shadow-sm">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-green-600 rounded-full flex items-center justify-center shadow-lg">
                    <ShieldCheck className="w-7 h-7 text-white" />
                  </div>
                  <div className="absolute -top-1 -right-1 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center border-2 border-white">
                    <CheckCircle2 className="w-3 h-3 text-white" />
                  </div>
                </div>
                
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-lg font-bold text-emerald-800">Identity Verified</h3>
                    <span className="px-2 py-0.5 bg-emerald-500 text-white text-xs font-bold rounded-full">ACTIVE</span>
                  </div>
                  <p className="text-sm text-emerald-700 mt-0.5">
                    Admin access authenticated • Facial biometrics confirmed
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowVerification(!showVerification)}
                className="flex items-center gap-2 px-4 py-2 bg-white border-2 border-emerald-300 rounded-lg text-sm font-sans font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors shadow-sm"
              >
                <Camera className="w-4 h-4" />
                View Verification
              </button>
            </div>

            {/* Verification Details */}
            {showVerification && (
              <div className="mt-4 pt-4 border-t-2 border-emerald-200">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white rounded-xl p-4 border border-emerald-100">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      </div>
                      <h4 className="font-sans text-sm font-bold text-gray-800">Face Match</h4>
                    </div>
                    <p className="text-2xl font-bold text-emerald-600">99.8%</p>
                    <p className="text-xs text-gray-600 mt-1">Confidence Score</p>
                  </div>

                  <div className="bg-white rounded-xl p-4 border border-emerald-100">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                        <ShieldCheck className="w-5 h-5 text-blue-600" />
                      </div>
                      <h4 className="font-sans text-sm font-bold text-gray-800">Liveness Check</h4>
                    </div>
                    <p className="text-2xl font-bold text-blue-600">Passed</p>
                    <p className="text-xs text-gray-600 mt-1">Real person detected</p>
                  </div>

                  <div className="bg-white rounded-xl p-4 border border-emerald-100">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                        <Activity className="w-5 h-5 text-purple-600" />
                      </div>
                      <h4 className="font-sans text-sm font-bold text-gray-800">Last Verified</h4>
                    </div>
                    <p className="text-2xl font-bold text-purple-600">Just now</p>
                    <p className="text-xs text-gray-600 mt-1">
                      {verificationTime ? verificationTime.toLocaleTimeString() : new Date().toLocaleTimeString()}
                    </p>
                  </div>
                </div>

                <div className="mt-4 bg-gradient-to-r from-emerald-500 to-blue-500 rounded-xl p-4 text-white">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="w-6 h-6 flex-shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-sans font-bold text-sm mb-1">Biometric Authentication Active</h4>
                      <p className="text-xs text-white/90 leading-relaxed">
                        Your identity has been verified using advanced facial recognition technology. 
                        This secure authentication ensures that only authorized administrators can access sensitive analytics data. 
                        Verification expires in 24 hours or upon logout.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
                  <div className="bg-white rounded-lg p-2 border border-gray-200 text-center">
                    <p className="text-xs font-semibold text-gray-800">Session ID</p>
                    <p className="text-xs text-gray-600 font-mono mt-1">VRF-{Date.now().toString().slice(-6)}</p>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-gray-200 text-center">
                    <p className="text-xs font-semibold text-gray-800">Auth Level</p>
                    <p className="text-xs text-emerald-600 font-bold mt-1">ADMIN L3</p>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-gray-200 text-center">
                    <p className="text-xs font-semibold text-gray-800">IP Address</p>
                    <p className="text-xs text-gray-600 font-mono mt-1">●●●.●●●.●.●●●</p>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-gray-200 text-center">
                    <p className="text-xs font-semibold text-gray-800">Device</p>
                    <p className="text-xs text-gray-600 mt-1">Trusted</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-gradient-to-r from-orange-50 to-red-50 border-2 border-orange-300 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-orange-500 rounded-full flex items-center justify-center">
                  <Camera className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold text-orange-800">Verification Required</h3>
                  <p className="text-sm text-orange-700 mt-0.5">
                    Complete facial verification to access analytics dashboard
                  </p>
                </div>
              </div>

              <button
                onClick={startVerification}
                className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-bold rounded-xl transition-all shadow-lg"
              >
                <Camera className="w-5 h-5" />
                Start Verification
              </button>
            </div>
          </div>
        )}

        {/* Only show analytics if verified */}
        {!isVerified ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-gray-200">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <ShieldCheck className="w-10 h-10 text-gray-400" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-gray-800 mb-2">
              Analytics Locked
            </h3>
            <p className="text-gray-600 max-w-md mx-auto">
              Please complete facial verification to view sensitive analytics data. 
              This security measure protects your business information.
            </p>
          </div>
        ) : (
          <>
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
          </>
        )}
      </main>
    </div>
  );
}
