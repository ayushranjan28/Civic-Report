import { ZodSchema } from 'zod';

export interface AIProvider {
  /**
   * Generates a structured output based on a prompt and a schema.
   * @param prompt The input prompt.
   * @param schema The Zod schema defining the expected structure.
   * @param systemPrompt Optional system instruction.
   * @returns A promise that resolves to the parsed object.
   */
  generateStructuredOutput<T>(
    prompt: string,
    schema: ZodSchema<T>,
    systemPrompt?: string
  ): Promise<T>;

  /**
   * Generates a semantic embedding vector for a given text.
   * @param text The input text.
   */
  generateEmbedding(text: string): Promise<number[]>;

  /**
   * Asks the LLM to resolve whether two reports are describing the exact same physical issue.
   */
  resolveAmbiguity(reportAText: string, reportBText: string): Promise<{ isSameIncident: boolean; reasoning: string }>;

  /**
   * Extracts raw qualitative priority factors from report text.
   */
  extractPriorityFactors(text: string): Promise<{
    safetyRisk: 'high' | 'medium' | 'low';
    nearSchool: boolean;
    recurrence: boolean;
    weatherRisk: boolean;
    affectedPopulationEstimate: number;
  }>;
}
