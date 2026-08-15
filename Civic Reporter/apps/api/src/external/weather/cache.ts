import { WeatherContext } from './schemas';

interface CacheEntry {
  data: WeatherContext;
  expiresAt: number;
}

export class WeatherCache {
  private cache = new Map<string, CacheEntry>();
  
  // Default TTL: 1 hour in milliseconds
  private readonly ttl: number;
  private readonly maxEntries: number;

  constructor(ttlMs: number = 3600000, maxEntries: number = 1000) {
    this.ttl = ttlMs;
    this.maxEntries = maxEntries;
  }

  /**
   * Generates a spatial/temporal cache key.
   * - Truncates coordinates to 2 decimal places (approx 1.1km grid).
   * - Uses the current hour as a temporal bucket.
   */
  private generateKey(providerName: string, lat: number, lng: number): string {
    const latBucket = lat.toFixed(2);
    const lngBucket = lng.toFixed(2);
    const timeBucket = new Date().toISOString().slice(0, 13); // 'YYYY-MM-DDTHH'
    
    return `weather:${providerName}:${latBucket}:${lngBucket}:${timeBucket}`;
  }

  public get(providerName: string, lat: number, lng: number): WeatherContext | null {
    const key = this.generateKey(providerName, lat, lng);
    const entry = this.cache.get(key);
    
    if (!entry) return null;
    
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    
    return { ...entry.data, source: `${entry.data.source} (Cached)` };
  }

  public set(providerName: string, lat: number, lng: number, data: WeatherContext): void {
    // Basic eviction if cache grows too large
    if (this.cache.size >= this.maxEntries) {
      // Evict first 100 entries to make space
      const keysToDelete = Array.from(this.cache.keys()).slice(0, 100);
      keysToDelete.forEach(k => this.cache.delete(k));
    }

    const key = this.generateKey(providerName, lat, lng);
    this.cache.set(key, {
      data,
      expiresAt: Date.now() + this.ttl
    });
  }

  // Exposed for testing
  public clear(): void {
    this.cache.clear();
  }
}
