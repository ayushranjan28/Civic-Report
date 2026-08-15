import OpenAI from 'openai';
import { ZodSchema } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { VisionProvider } from './provider';

export class NebiusVisionProvider implements VisionProvider {
  private client: OpenAI;
  private model: string;

  constructor() {
    const apiKey = process.env.NEBIUS_API_KEY;
    const baseURL = process.env.NEBIUS_BASE_URL || 'https://api.tokenfactory.us-central1.nebius.com/v1/';
    this.model = process.env.NEBIUS_VISION_MODEL || 'Qwen/Qwen2.5-VL-72B-Instruct';

    if (!apiKey) {
      console.warn('[Vision AI] NEBIUS_API_KEY not set. Vision AI features will fail gracefully if invoked.');
    }

    this.client = new OpenAI({
      apiKey: apiKey || 'dummy-key-for-init',
      baseURL,
      maxRetries: 3,
      timeout: 30000,
    });
  }

  async analyzeImage<T>(
    imageUrl: string,
    prompt: string,
    schema: ZodSchema<T>,
    systemPrompt?: string
  ): Promise<T> {
    const jsonSchema = zodToJsonSchema(schema as any, 'response_schema');
    const sysPrompt = systemPrompt
      ? `${systemPrompt}\n\nYou MUST return a raw JSON object adhering to this JSON Schema:\n${JSON.stringify(jsonSchema)}\nImportant: Ensure all string enum values EXACTLY match the cases provided in the schema.`
      : `You are a helpful assistant specialized in image analysis. You MUST return a raw JSON object adhering to this JSON Schema:\n${JSON.stringify(jsonSchema)}\nImportant: Ensure all string enum values EXACTLY match the cases provided in the schema.`;

    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: sysPrompt },
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: imageUrl } },
            ],
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1,
        max_tokens: 1000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No content returned from Vision AI provider.');
      }
      console.log('[DEBUG] Vision AI raw response:', content);

      let parsed;
      try {
        parsed = JSON.parse(content);
      } catch (parseErr) {
        // Fallback for models that wrap JSON in markdown blocks
        const match = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        if (match && match[1]) {
          parsed = JSON.parse(match[1]);
        } else {
          throw new Error('Could not parse valid JSON from vision response.');
        }
      }

      // Quick normalization for array of detections
      if (parsed.detections && Array.isArray(parsed.detections)) {
        parsed.detections = parsed.detections.map((det: any) => {
          if (det.category && typeof det.category === 'string') {
            const cat = det.category.toUpperCase().trim().replace(/[-\s]+/g, '_');
            
            // Normalize known synonyms (same as text logic)
            if (cat.includes('POTHOLE')) det.category = 'POTHOLE';
            else if (cat.includes('ROAD_DAMAGE') || cat.includes('ROAD')) det.category = 'ROAD_DAMAGE';
            else if (cat.includes('WATERLOGGING') || cat.includes('WATER') || cat.includes('FLOOD')) det.category = 'WATERLOGGING';
            else if (cat.includes('GARBAGE') || cat.includes('TRASH') || cat.includes('WASTE')) det.category = 'GARBAGE';
            else if (cat.includes('MANHOLE')) det.category = 'OPEN_MANHOLE';
            else if (cat.includes('TREE')) det.category = 'FALLEN_TREE';
            else if (cat.includes('LIGHT') || cat.includes('STREETLIGHT')) det.category = 'STREETLIGHT';
            else det.category = cat;
          }
          return det;
        });
      }

      const validated = schema.parse(parsed);
      return validated as T;
    } catch (err: any) {
      console.error('[Vision AI] Error during image analysis:', err.message);
      throw err;
    }
  }
}
