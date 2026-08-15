import { z } from 'zod';

export const complaintExtractionSchema = z.object({
  category: z.enum([
    'POTHOLE', 'WATERLOGGING', 'GARBAGE', 'DRAINAGE', 'WATER_LEAKAGE',
    'STREETLIGHT', 'OPEN_MANHOLE', 'ROAD_DAMAGE', 'ILLEGAL_DUMPING',
    'PUBLIC_INFRASTRUCTURE', 'OTHER'
  ]).describe('The primary category of the civic issue.'),
  severityEstimate: z.enum(['Low', 'Medium', 'High', 'Critical']).describe('Assessed severity/urgency level.'),
  keywords: z.array(z.string()).describe('Key terms and phrases describing the issue.'),
  entities: z.array(z.string()).describe('Named entities such as locations, street names, or specific objects.'),
  possibleDepartment: z.string().describe('The likely municipal department responsible for this issue.'),
  confidence: z.number().min(0).max(100).describe('Confidence score from 0 to 100.'),
  reasoning: z.string().describe('Short structured reasoning explaining the classification.'),
});

export type ComplaintExtraction = z.infer<typeof complaintExtractionSchema>;
