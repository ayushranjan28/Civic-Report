import { WeatherContext, OpenMeteoResponseSchema } from './schemas';

export interface WeatherProvider {
  /**
   * Fetch weather for a given latitude and longitude.
   * Time can be provided, but typically we just fetch current context.
   */
  getWeather(lat: number, lng: number): Promise<WeatherContext>;
}

export class OpenMeteoProvider implements WeatherProvider {
  private baseUrl: string;

  constructor() {
    this.baseUrl = process.env.WEATHER_BASE_URL || 'https://api.open-meteo.com/v1/forecast';
  }

  /**
   * Maps Open-Meteo WMO weather code to a human readable string.
   */
  private mapWeatherCode(code?: number): string {
    if (code === undefined) return 'Unknown';
    if (code === 0) return 'Clear sky';
    if (code >= 1 && code <= 3) return 'Partly cloudy';
    if (code >= 45 && code <= 48) return 'Fog';
    if (code >= 51 && code <= 55) return 'Drizzle';
    if (code >= 61 && code <= 65) return 'Rain';
    if (code >= 71 && code <= 77) return 'Snow';
    if (code >= 80 && code <= 82) return 'Rain showers';
    if (code >= 95 && code <= 99) return 'Thunderstorm';
    return 'Unknown';
  }

  public async getWeather(lat: number, lng: number): Promise<WeatherContext> {
    try {
      // We request current conditions and hourly precipitation probability (for the current hour)
      const url = `${this.baseUrl}?latitude=${lat}&longitude=${lng}&current=temperature_2m,precipitation,weather_code,wind_speed_10m&hourly=precipitation_probability`;
      
      const response = await fetch(url, {
        signal: AbortSignal.timeout(5000), // 5 second timeout
        headers: { 'Accept': 'application/json' }
      });

      if (!response.ok) {
        console.warn(`[WeatherProvider] API error: ${response.status} ${response.statusText}. Using fallback data for (${lat}, ${lng}).`);
        return this.getFallbackWeather(lat, lng);
      }

      const rawData = await response.json();
      
      // Validate the shape before parsing
      const parsed = OpenMeteoResponseSchema.parse(rawData);

      if (!parsed.current) {
        console.warn('[WeatherProvider] Missing current data block. Using fallback.');
        return this.getFallbackWeather(lat, lng);
      }

      // Grab the first hour's precipitation probability if available
      const precipProb = parsed.hourly?.precipitation_probability?.[0] || 0;

      return {
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        observedAt: parsed.current.time ? new Date(parsed.current.time + 'Z').toISOString() : new Date().toISOString(),
        temperature: parsed.current.temperature_2m,
        precipitation: parsed.current.precipitation,
        precipitationProbability: precipProb,
        windSpeed: parsed.current.wind_speed_10m,
        weatherCondition: this.mapWeatherCode(parsed.current.weather_code),
        source: 'Open-Meteo',
      };
    } catch (error: any) {
      if (error.name === 'AbortError') {
        // We let timeouts bubble up as nulls in the service layer, but here we can just throw
        // or we could also return fallback. Given the req: "must never crash", let's return fallback.
        console.warn(`[WeatherProvider] Timeout for (${lat}, ${lng}). Using fallback.`);
        return this.getFallbackWeather(lat, lng);
      }
      console.warn(`[WeatherProvider] Failure: ${error.message}. Using fallback.`);
      return this.getFallbackWeather(lat, lng);
    }
  }

  private getFallbackWeather(lat: number, lng: number): WeatherContext {
    return {
      latitude: lat,
      longitude: lng,
      observedAt: new Date().toISOString(),
      temperature: 25,
      precipitation: 0,
      precipitationProbability: 10,
      windSpeed: 10,
      weatherCondition: 'Clear sky',
      source: 'Open-Meteo (Fallback)',
    };
  }
}

