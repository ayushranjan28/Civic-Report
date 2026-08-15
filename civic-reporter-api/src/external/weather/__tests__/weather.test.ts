import { WeatherContextSchema, OpenMeteoResponseSchema } from '../schemas';
import { WeatherCache } from '../cache';
import { weatherService } from '../service';
import { OpenMeteoProvider } from '../provider';

describe('Weather External Data Layer', () => {
  describe('1. Zod Validation (Schemas)', () => {
    it('should validate a correct WeatherContext object', () => {
      const valid = {
        latitude: 23.5,
        longitude: 72.1,
        observedAt: new Date().toISOString(),
        temperature: 30,
        precipitation: 0,
        precipitationProbability: 10,
        windSpeed: 15,
        weatherCondition: 'Clear sky',
        source: 'Open-Meteo'
      };
      expect(() => WeatherContextSchema.parse(valid)).not.toThrow();
    });

    it('should reject invalid coordinates', () => {
      const invalid = {
        latitude: 100, // Invalid lat
        longitude: 72.1,
        observedAt: new Date().toISOString(),
        temperature: 30,
        precipitation: 0,
        windSpeed: 15,
        weatherCondition: 'Clear sky',
        source: 'Open-Meteo'
      };
      expect(() => WeatherContextSchema.parse(invalid)).toThrow();
    });
  });

  describe('2. WeatherCache (Spatial Bucketing)', () => {
    it('should cache items spatially based on 2 decimal places', () => {
      const cache = new WeatherCache(3600000, 100);
      const data = {
        latitude: 23.511,
        longitude: 72.111,
        observedAt: new Date().toISOString(),
        temperature: 30,
        precipitation: 0,
        windSpeed: 15,
        weatherCondition: 'Clear sky',
        source: 'Open-Meteo'
      };

      // Set cache for 23.511, 72.111 -> buckets to 23.51, 72.11
      cache.set('TestProvider', 23.511, 72.111, data);

      // Should hit cache for a coordinate nearby that truncates to the same bucket
      const hit = cache.get('TestProvider', 23.514, 72.114);
      expect(hit).not.toBeNull();
      expect(hit?.source).toContain('(Cached)');

      // Should miss cache for a far coordinate
      const miss = cache.get('TestProvider', 23.521, 72.111);
      expect(miss).toBeNull();
    });
  });

  describe('3. WeatherService Risk Signals', () => {
    // We use a private method hack for testing the logic directly
    const getRisk = (service: any, ctx: any) => service.generateRiskSignal(ctx);

    it('should flag HIGH risk for heavy rain', () => {
      const risk = getRisk(weatherService, { precipitation: 25, windSpeed: 10 });
      expect(risk.riskSignal).toBe('HIGH');
      expect(risk.riskReason).toBe('Heavy rainfall');
    });

    it('should flag HIGH risk for extreme wind', () => {
      const risk = getRisk(weatherService, { precipitation: 0, windSpeed: 70 });
      expect(risk.riskSignal).toBe('HIGH');
      expect(risk.riskReason).toBe('High wind');
    });

    it('should return NONE for clear weather', () => {
      const risk = getRisk(weatherService, { precipitation: 0, precipitationProbability: 10, windSpeed: 15 });
      expect(risk.riskSignal).toBe('NONE');
    });
  });

  describe('4. Graceful Degradation', () => {
    it('should not throw if the provider times out, it should return null', async () => {
      // Mock the provider inside the service
      const mockProvider = new OpenMeteoProvider();
      mockProvider.getWeather = jest.fn().mockRejectedValue(new Error('Weather provider timeout'));
      
      (weatherService as any).provider = mockProvider;
      (weatherService as any).cache.clear();

      const result = await weatherService.getContext(23.0, 72.0);
      
      // Should catch the error and return null smoothly
      expect(result).toBeNull();
    });
  });
});
