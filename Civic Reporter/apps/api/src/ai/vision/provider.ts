import { ZodSchema } from 'zod';

export interface VisionProvider {
  analyzeImage<T>(
    imageUrl: string,
    prompt: string,
    schema: ZodSchema<T>,
    systemPrompt?: string
  ): Promise<T>;
}
