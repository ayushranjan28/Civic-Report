import OpenAI from 'openai';
import { ZodSchema, z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { AIProvider } from './provider';

export class NebiusProvider implements AIProvider {
  private client: OpenAI;
  private model: string;

  constructor() {
    const apiKey = process.env.NEBIUS_API_KEY;
    const baseURL = process.env.NEBIUS_BASE_URL || 'https://api.tokenfactory.us-central1.nebius.com/v1/';
    this.model = process.env.NEBIUS_MODEL || 'moonshotai/Kimi-K2.7-Code';

    if (!apiKey) {
      console.warn('[AI] NEBIUS_API_KEY not set. AI features will fail gracefully if invoked.');
    }

    this.client = new OpenAI({
      apiKey: apiKey || 'dummy-key-for-init',
      baseURL,
      maxRetries: 3,
      timeout: 30000,
    });
  }

  async generateStructuredOutput<T>(
    prompt: string,
    schema: ZodSchema<T>,
    systemPrompt?: string
  ): Promise<T> {
    const jsonSchema = zodToJsonSchema(schema as any, 'response_schema');
    const sysPrompt = systemPrompt
      ? `${systemPrompt}\n\nYou MUST return a raw JSON object adhering to this JSON Schema:\n${JSON.stringify(jsonSchema)}\nImportant: Ensure all string enum values EXACTLY match the cases provided in the schema.`
      : `You are a helpful assistant. You MUST return a raw JSON object adhering to this JSON Schema:\n${JSON.stringify(jsonSchema)}\nImportant: Ensure all string enum values EXACTLY match the cases provided in the schema.`;

    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: sysPrompt },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No content returned from AI provider.');
      }
      console.log('[DEBUG] AI raw response:', content);

      let parsed;
      try {
        parsed = JSON.parse(content);
        
        // Post-process known enums to avoid Zod casing failures
        if (parsed.category && typeof parsed.category === 'string') {
          const cat = parsed.category.toUpperCase().trim().replace(/[-\s]+/g, '_');
          const valid = [
            'POTHOLE', 'WATERLOGGING', 'GARBAGE', 'DRAINAGE', 'WATER_LEAKAGE',
            'STREETLIGHT', 'OPEN_MANHOLE', 'ROAD_DAMAGE', 'ILLEGAL_DUMPING',
            'PUBLIC_INFRASTRUCTURE', 'OTHER'
          ];
          if (valid.includes(cat)) {
            parsed.category = cat;
          } else {
            // Synonym / approximation mapping
            if (cat.includes('TRASH') || cat.includes('WASTE') || cat.includes('REFUSE') || cat === 'RUBBISH' || cat.includes('GARBAGE')) parsed.category = 'GARBAGE';
            else if (cat.includes('WATER_LEAK') || cat.includes('PIPE_LEAK') || cat === 'LEAKAGE' || cat === 'LEAK') parsed.category = 'WATER_LEAKAGE';
            else if (cat.includes('STREET_LIGHT') || cat.includes('LAMP') || cat.includes('STREETLIGHT')) parsed.category = 'STREETLIGHT';
            else if (cat.includes('MANHOLE') || cat.includes('DRAIN_COVER')) parsed.category = 'OPEN_MANHOLE';
            else if (cat.includes('ROAD_DAMAGE') || cat.includes('CRACK') || cat === 'ROAD' || cat === 'ROADS' || cat.includes('PAVEMENT')) parsed.category = 'ROAD_DAMAGE';
            else if (cat.includes('DUMP') || cat.includes('LITTER')) parsed.category = 'ILLEGAL_DUMPING';
            else if (cat.includes('INFRASTRUCTURE') || cat.includes('BRIDGE') || cat.includes('SIDEWALK')) parsed.category = 'PUBLIC_INFRASTRUCTURE';
            else if (cat.includes('FLOOD') || cat.includes('WATER_LOGGING')) parsed.category = 'WATERLOGGING';
            else if (cat.includes('DRAIN') || cat.includes('SEWAGE') || cat.includes('SEWER')) parsed.category = 'DRAINAGE';
            else if (cat.includes('POT_HOLE') || cat === 'HOLE') parsed.category = 'POTHOLE';
            else parsed.category = 'OTHER';
          }
        }
        if (parsed.severityEstimate && typeof parsed.severityEstimate === 'string') {
          const s = parsed.severityEstimate.toLowerCase().trim();
          if (s === 'low') parsed.severityEstimate = 'Low';
          else if (s === 'medium') parsed.severityEstimate = 'Medium';
          else if (s === 'high') parsed.severityEstimate = 'High';
          else if (s === 'critical') parsed.severityEstimate = 'Critical';
          else parsed.severityEstimate = 'Medium'; // fallback
        }
        if (parsed.safetyRisk && typeof parsed.safetyRisk === 'string') {
          const s = parsed.safetyRisk.toLowerCase().trim();
          if (['high', 'medium', 'low'].includes(s)) {
            parsed.safetyRisk = s;
          } else {
            parsed.safetyRisk = 'medium'; // fallback
          }
        }
      } catch {
        throw new Error(`Failed to parse AI output as JSON: ${content.slice(0, 200)}`);
      }

      return schema.parse(parsed);
    } catch (error: any) {
      // Log securely — never log API keys or auth headers
      console.error(`[AI Provider Error] ${error.message}`);
      throw error;
    }
  }

  async generateEmbedding(text: string): Promise<number[]> {
    try {
      const response = await this.client.embeddings.create({
        model: 'Qwen/Qwen3-Embedding-8B',
        input: text,
      });
      return response.data[0].embedding;
    } catch (error: any) {
      console.error(`[AI Provider Error] Embedding failed: ${error.message}`);
      throw error;
    }
  }

  async resolveAmbiguity(
    reportAText: string,
    reportBText: string
  ): Promise<{ isSameIncident: boolean; reasoning: string }> {
    const schema = z.object({
      isSameIncident: z.boolean(),
      reasoning: z.string(),
    });

    const prompt = `Report A: "${reportAText}"\n\nReport B: "${reportBText}"\n\nAre these two reports about the exact same physical issue in the same location?`;

    return this.generateStructuredOutput(
      prompt,
      schema,
      'You are an expert at deduplicating civic reports. Be strict — only group them if they are undeniably the same incident. IMPORTANT: Your output MUST contain exactly these keys: {"isSameIncident": true, "reasoning": "Both describe a large pothole at the exact same intersection."}'
    );
  }

  async extractPriorityFactors(text: string): Promise<{
    safetyRisk: 'high' | 'medium' | 'low';
    nearSchool: boolean;
    recurrence: boolean;
    weatherRisk: boolean;
    affectedPopulationEstimate: number;
  }> {
    const schema = z.object({
      safetyRisk: z.enum(['high', 'medium', 'low']),
      nearSchool: z.boolean(),
      recurrence: z.boolean(),
      weatherRisk: z.boolean(),
      affectedPopulationEstimate: z.number().int(),
    });

    return this.generateStructuredOutput(
      text,
      schema,
      'You are an expert civic priority analyst. Extract the requested factors accurately from the incident reports. IMPORTANT: Your output MUST contain exactly these keys with correct casing, e.g.: {"safetyRisk": "high", "nearSchool": true, "recurrence": false, "weatherRisk": false, "affectedPopulationEstimate": 50}'
    );
  }
}
