import { z } from 'zod';

export const visionAnalysisSchema = z.object({
  detections: z.array(z.object({
    category: z.enum([
      'POTHOLE',
      'ROAD_DAMAGE',
      'GARBAGE',
      'WATERLOGGING',
      'OPEN_MANHOLE',
      'FALLEN_TREE',
      'STREETLIGHT',
      'PUBLIC_INFRASTRUCTURE',
      'OTHER',
      'LOW_CONFIDENCE'
    ]),
    confidence: z.number().min(0).max(1),
    description: z.string()
  })),
  imageQuality: z.object({
    usable: z.boolean(),
    confidence: z.number().min(0).max(1).optional(),
    reason: z.string().optional()
  })
});

export type VisionAnalysisResult = z.infer<typeof visionAnalysisSchema>;
