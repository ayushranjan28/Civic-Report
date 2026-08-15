import { z } from 'zod';

export const PredictionTypeSchema = z.enum([
  'WATERLOGGING_RISK',
  'GARBAGE_SURGE_RISK',
  'RECURRING_ROAD_DAMAGE_RISK'
]);
export type PredictionType = z.infer<typeof PredictionTypeSchema>;

export const RiskLevelSchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const PredictionStatusSchema = z.enum(['ACTIVE', 'EXPIRED', 'INSUFFICIENT_DATA']);
export type PredictionStatus = z.infer<typeof PredictionStatusSchema>;

export const CivicRiskPredictionSchema = z.object({
  id: z.string().optional(),
  type: PredictionTypeSchema,
  latitude: z.number(),
  longitude: z.number(),
  riskScore: z.number().min(0).max(100),
  riskLevel: RiskLevelSchema,
  confidence: z.number().min(0).max(1),
  predictionWindowStart: z.string().datetime(),
  predictionWindowEnd: z.string().datetime(),
  contributingFactors: z.array(z.string()).optional(),
  status: PredictionStatusSchema.default('ACTIVE'),
  modelVersion: z.string(),
});

export type CivicRiskPredictionType = z.infer<typeof CivicRiskPredictionSchema>;
