import Report from '../models/Report';
import { getAIProvider } from './index';
import { complaintExtractionSchema } from './schemas/complaint';
import { COMPLAINT_EXTRACTION_SYSTEM_PROMPT } from './prompts/complaint';

/**
 * Asynchronously processes a report with AI to extract structured data.
 * Will not crash the server if the AI provider fails.
 * 
 * @param reportId The ID of the report in the database
 * @param description The citizen's text description of the issue
 */
export const processReportWithAI = async (reportId: string, description: string): Promise<void> => {
  try {
    const ai = getAIProvider();
    
    // Attempt to extract structured data from the description
    const extraction = await ai.generateStructuredOutput(
      description,
      complaintExtractionSchema,
      COMPLAINT_EXTRACTION_SYSTEM_PROMPT
    );

    // Update the report securely
    await Report.findByIdAndUpdate(reportId, {
      $set: { aiAnalysis: extraction }
    });
    
    console.log(`[AI Service] Successfully processed report ${reportId}`);
  } catch (error: any) {
    // Graceful failure - just log the issue securely
    console.error(`[AI Service] Failed to process report ${reportId}. Error: ${error.message}`);
  }
};
