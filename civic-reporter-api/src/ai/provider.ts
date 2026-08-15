import { ZodSchema } from 'zod';

/**
 * Provider-agnostic interface for AI operations.
 * Implementations must handle timeouts, retries, and graceful failure.
 * API keys must NEVER be logged or exposed.
 */
export interface AIProvider {
  generateStructuredOutput<T>(
    prompt: string,
    schema: ZodSchema<T>,
    systemPrompt?: string
  ): Promise<T>;

  generateEmbedding(text: string): Promise<number[]>;

  resolveAmbiguity(
    reportAText: string,
    reportBText: string
  ): Promise<{ isSameIncident: boolean; reasoning: string }>;

  extractPriorityFactors(text: string): Promise<{
    safetyRisk: 'high' | 'medium' | 'low';
    nearSchool: boolean;
    recurrence: boolean;
    weatherRisk: boolean;
    affectedPopulationEstimate: number;
  }>;
}
