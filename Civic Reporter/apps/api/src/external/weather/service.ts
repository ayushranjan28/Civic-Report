import { WeatherContext } from './schemas';
import { WeatherProvider, OpenMeteoProvider } from './provider';
import { WeatherCache } from './cache';

export class WeatherService {
  private provider: WeatherProvider;
  private cache: WeatherCache;
  private providerName: string = 'OpenMeteo';

  constructor() {
    this.provider = new OpenMeteoProvider(); // Easily swappable later
    this.cache = new WeatherCache();
  }

  /**
   * Deterministic function to generate a risk signal based purely on weather metrics.
   * This is NOT an ML prediction, just a context enricher.
   */
  private generateRiskSignal(context: WeatherContext): Pick<WeatherContext, 'riskSignal' | 'riskReason'> {
    if (context.precipitation > 20 || context.precipitationProbability! > 90) {
        return { riskSignal: 'HIGH', riskReason: 'Heavy rainfall' };
    }
    if (context.windSpeed > 60) {
        return { riskSignal: 'HIGH', riskReason: 'High wind' };
    }
    if (context.precipitation > 5 || context.precipitationProbability! > 50) {
        return { riskSignal: 'MEDIUM', riskReason: 'Moderate rainfall' };
    }
    if (context.windSpeed > 40) {
        return { riskSignal: 'MEDIUM', riskReason: 'Moderate wind' };
    }
    
    // No significant risk detected
    return { riskSignal: 'NONE' };
  }

  /**
   * Fetches weather context for a location, utilizing the cache.
   * Gracefully fails by returning null instead of throwing, to ensure main application flow isn't interrupted.
   */
  public async getContext(lat: number, lng: number): Promise<WeatherContext | null> {
    // 1. Check cache
    const cached = this.cache.get(this.providerName, lat, lng);
    if (cached) {
      return cached;
    }

    try {
      // 2. Fetch from provider
      const context = await this.provider.getWeather(lat, lng);
      
      // 3. Enrich with deterministic risk signal
      const risk = this.generateRiskSignal(context);
      context.riskSignal = risk.riskSignal;
      context.riskReason = risk.riskReason;

      // 4. Update cache
      this.cache.set(this.providerName, lat, lng, context);

      return context;
    } catch (error) {
      console.warn(`[WeatherService] Failed to fetch weather context: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  // Exposed for testing
  public clearCache(): void {
    this.cache.clear();
  }
}

// Export a singleton instance for standard use
export const weatherService = new WeatherService();
