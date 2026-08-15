import { z } from 'zod';

export const WeatherContextSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  observedAt: z.string().datetime(), // ISO timestamp
  temperature: z.number().min(-100).max(100), // Celsius
  precipitation: z.number().min(0), // mm
  precipitationProbability: z.number().min(0).max(100).optional(), // percentage
  windSpeed: z.number().min(0), // km/h
  weatherCondition: z.string(), // e.g., "Clear", "Rain", "Snow"
  source: z.string(), // "Open-Meteo", "Cache", etc.
  riskSignal: z.enum(['NONE', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  riskReason: z.string().optional(),
});

export type WeatherContext = z.infer<typeof WeatherContextSchema>;

// Open-Meteo specific response schema (for validation before normalization)
export const OpenMeteoResponseSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    precipitation: z.number(),
    wind_speed_10m: z.number(),
    weather_code: z.number().optional(),
  }).optional(),
  hourly: z.object({
    precipitation_probability: z.array(z.number()).optional(),
  }).optional(),
});
