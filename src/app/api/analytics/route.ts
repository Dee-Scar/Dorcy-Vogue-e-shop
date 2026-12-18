import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const runtime = 'edge';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const range = searchParams.get("range") || "today";

    // Calculate date range
    const now = new Date();
    let startDate = new Date();
    
    switch (range) {
      case "today":
        startDate.setHours(0, 0, 0, 0);
        break;
      case "week":
        startDate.setDate(now.getDate() - 7);
        break;
      case "month":
        startDate.setMonth(now.getMonth() - 1);
        break;
    }

    // Fetch orders data
    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select("*")
      .gte("created_at", startDate.toISOString());

    if (ordersError) {
      console.error("Error fetching orders:", ordersError);
    }

    // Fetch products data for storage calculation
    const { data: products, error: productsError } = await supabase
      .from("products")
      .select("*");

    if (productsError) {
      console.error("Error fetching products:", productsError);
    }

    // Calculate storage used (approximate based on product images)
    // Average product image is ~200KB after compression
    const estimatedImageSize = 0.2; // MB per image
    const productCount = products?.length || 0;
    const storageUsed = productCount * estimatedImageSize * 4; // Assuming 4 images per product

    // Calculate bandwidth (approximate)
    // Each page view loads ~2MB of content (images, CSS, JS)
    const avgPageSize = 2; // MB
    const orderCount = orders?.length || 0;
    
    // Estimate page views based on orders (assume 1 order per 20 visitors)
    const estimatedPageViews = orderCount * 20;
    const totalEgress = estimatedPageViews * avgPageSize;

    // Simulate cache metrics (you can integrate with Cloudflare API later)
    // For now, we'll estimate based on typical patterns
    const cacheHitRate = 0; // 0% until Cloudflare is set up
    const totalRequests = estimatedPageViews * 10; // ~10 requests per page view
    const cacheHits = Math.floor(totalRequests * (cacheHitRate / 100));
    const cacheMisses = totalRequests - cacheHits;

    // Calculate revenue
    const revenue = orders?.reduce((sum, order) => sum + (parseFloat(order.total) || 0), 0) || 0;

    // Calculate database size (approximate)
    // Orders + Products + Categories + Customers
    const dbSize = (
      (orders?.length || 0) * 0.01 + // ~10KB per order
      (products?.length || 0) * 0.02 + // ~20KB per product
      5 // Other tables
    );

    // Count unique visitors (using email as proxy)
    const uniqueEmails = new Set(orders?.map(o => o.customer_email) || []);
    const uniqueVisitors = uniqueEmails.size || Math.floor(orderCount * 1.5);

    const analyticsData = {
      // Bandwidth metrics
      totalEgress: totalEgress,
      cacheHitRate: cacheHitRate,
      cacheMisses: cacheMisses,
      cacheHits: cacheHits,
      
      // Database metrics
      dbSize: dbSize,
      storageUsed: storageUsed,
      apiCalls: totalRequests,
      
      // Traffic metrics
      pageViews: estimatedPageViews,
      uniqueVisitors: uniqueVisitors,
      
      // E-commerce metrics
      orders: orderCount,
      revenue: revenue,
      conversionRate: uniqueVisitors > 0 ? (orderCount / uniqueVisitors) * 100 : 0,
      
      // Timestamps
      lastUpdated: new Date().toISOString(),
      periodStart: startDate.toISOString(),
      periodEnd: now.toISOString(),
    };

    return NextResponse.json(analyticsData, {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });

  } catch (error) {
    console.error("Error generating analytics:", error);
    return NextResponse.json(
      { error: "Failed to generate analytics" },
      { status: 500 }
    );
  }
}
