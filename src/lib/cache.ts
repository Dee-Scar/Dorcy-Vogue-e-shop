/**
 * Simple in-memory cache to reduce Supabase database queries
 * Helps stay within rate limits and improves performance
 */

interface CacheEntry<T> {
  data: T;
  expiry: number;
}

class Cache {
  private store = new Map<string, CacheEntry<any>>();
  private maxSize = 100; // Prevent memory bloat

  /**
   * Get cached data or fetch fresh data
   * @param key Unique cache key
   * @param fetcher Function to fetch fresh data
   * @param ttl Time to live in milliseconds (default: 5 minutes)
   */
  async get<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttl: number = 300000 // 5 minutes default
  ): Promise<T> {
    // Check if we have valid cached data
    const cached = this.store.get(key);
    if (cached && Date.now() < cached.expiry) {
      console.log(`[Cache HIT] ${key}`);
      return cached.data as T;
    }

    // Fetch fresh data
    console.log(`[Cache MISS] ${key}`);
    const data = await fetcher();

    // Store in cache
    this.set(key, data, ttl);

    return data;
  }

  /**
   * Manually set cache entry
   */
  set<T>(key: string, data: T, ttl: number = 300000): void {
    // Prevent cache from growing too large
    if (this.store.size >= this.maxSize) {
      const firstKey = this.store.keys().next().value;
      if (firstKey !== undefined) {
        this.store.delete(firstKey);
      }
    }

    this.store.set(key, {
      data,
      expiry: Date.now() + ttl,
    });
  }

  /**
   * Clear specific cache entry
   */
  clear(key: string): void {
    this.store.delete(key);
  }

  /**
   * Clear all cache entries
   */
  clearAll(): void {
    this.store.clear();
  }

  /**
   * Clear expired entries
   */
  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (now >= entry.expiry) {
        this.store.delete(key);
      }
    }
  }
}

// Singleton instance
const cache = new Cache();

// Cleanup expired entries every 10 minutes
if (typeof window === 'undefined') {
  // Only run on server
  setInterval(() => cache.cleanup(), 600000);
}

export default cache;

/**
 * Convenience function for caching
 */
export async function getCached<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl?: number
): Promise<T> {
  return cache.get(key, fetcher, ttl);
}

/**
 * Cache TTL presets
 */
export const CacheTTL = {
  ONE_MINUTE: 60000,
  FIVE_MINUTES: 300000,
  FIFTEEN_MINUTES: 900000,
  THIRTY_MINUTES: 1800000,
  ONE_HOUR: 3600000,
  ONE_DAY: 86400000,
} as const;
