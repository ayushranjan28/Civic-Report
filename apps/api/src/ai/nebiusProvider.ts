import OpenAI from 'openai';
import { ZodSchema, z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { AIProvider } from './provider';

export class NebiusProvider implements AIProvider {
  private client: OpenAI;
  private model: string;

  constructor() {
    const apiKey = process.env.NEBIUS_API_KEY;
    const baseURL = process.env.NEBIUS_BASE_URL || 'https://api.studio.nebius.ai/v1/';
    this.model = process.env.NEBIUS_MODEL || 'moonshot-v1-8k';

    if (!apiKey) {
      console.warn('[AI Service] Nebius API Key is not set. AI features will fail if invoked.');
    }

    this.client = new OpenAI({
      apiKey: apiKey || 'dummy-key-for-init', // Initialize but will fail cleanly on execution
      baseURL,
      maxRetries: 3,
      timeout: 30000, // 30s timeout
    });
  }

  async generateStructuredOutput<T>(
    prompt: string,
    schema: ZodSchema<T>,
    systemPrompt?: string
  ): Promise<T> {
    const jsonSchema = zodToJsonSchema(schema as any, "response_schema");
    const sysPrompt = systemPrompt 
      ? `${systemPrompt}\n\nYou MUST return a raw JSON object adhering to this JSON Schema:\n${JSON.stringify(jsonSchema)}`
      : `You are a helpful assistant. You MUST return a raw JSON object adhering to this JSON Schema:\n${JSON.stringify(jsonSchema)}`;

    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: sysPrompt },
          { role: 'user', content: prompt }
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1, // Low temperature for consistent extraction
      });

      const content = response.choices[0]?.message?.content;
      
      if (!content) {
        throw new Error('No content returned from AI provider.');
      }

      // Allow graceful failure if JSON is malformed
      let parsed;
      try {
        parsed = JSON.parse(content);
      } catch (parseError) {
        throw new Error(`Failed to parse AI output as JSON: ${content}`);
      }

      // Zod validation will throw if structure is incorrect
      return schema.parse(parsed);

    } catch (error: any) {
      // Log the error securely without exposing secrets
      console.error(`[AI Provider Error] Failed to generate structured output: ${error.message}`);
      if (error instanceof Error && 'status' in error) {
         console.error(`Status: ${(error as any).status}`);
      }
      // Re-throw to handle at a higher layer
      throw error;
    }
  }

  async generateEmbedding(text: string): Promise<number[]> {
    try {
      const response = await this.client.embeddings.create({
        model: 'text-embedding-3-small', // Defaulting to a standard embedding model
        input: text,
      });
      return response.data[0].embedding;
    } catch (error: any) {
      console.error(`[AI Provider Error] Failed to generate embedding: ${error.message}`);
      throw error;
    }
  }

  async resolveAmbiguity(reportAText: string, reportBText: string): Promise<{ isSameIncident: boolean; reasoning: string }> {
    const schema = z.object({
      isSameIncident: z.boolean().describe('True if the two reports are definitely about the exact same physical issue, False otherwise.'),
      reasoning: z.string().describe('Short explanation of the decision.')
    });
    
    const prompt = `Report A: "${reportAText}"\n\nReport B: "${reportBText}"\n\nAre these two reports talking about the exact same issue in the same location?`;
    
    return this.generateStructuredOutput(prompt, schema, 'You are an expert at deduplicating civic reports. Be strict. Only group them if they are undeniably the same incident.');
  }

  async extractPriorityFactors(text: string): Promise<{
    safetyRisk: 'high' | 'medium' | 'low';
    nearSchool: boolean;
    recurrence: boolean;
    weatherRisk: boolean;
    affectedPopulationEstimate: number;
  }> {
    const schema = z.object({
      safetyRisk: z.enum(['high', 'medium', 'low']).describe('Assess the immediate safety risk to human life or property.'),
      nearSchool: z.boolean().describe('True if the issue is near a school, hospital, or sensitive location.'),
      recurrence: z.boolean().describe('True if the text mentions this has happened before or is an ongoing issue.'),
      weatherRisk: z.boolean().describe('True if weather conditions (rain, storm) exacerbate the issue.'),
      affectedPopulationEstimate: z.number().int().describe('Rough estimate of people affected (e.g., 10, 100, 1000).')
    });
    
    return this.generateStructuredOutput(text, schema, 'You are an expert civic priority analyst. Extract the requested factors accurately from the incident reports.');
  }
}

