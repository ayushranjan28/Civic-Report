import prisma from '../utils/prisma';
import { getAIProvider } from './index';
import { complaintExtractionSchema } from './schemas/complaint';
import { COMPLAINT_EXTRACTION_SYSTEM_PROMPT } from './prompts/complaint';

/**
 * Asynchronously classifies a report using AI.
 * Updates Prisma Report record with AI analysis results.
 * NEVER overwrites citizen-provided fields (description, category).
 * Fails gracefully — report creation is never blocked.
 */
export const processReportWithAI = async (reportId: string, description: string): Promise<void> => {
  try {
    // Check current status to prevent duplicate processing (idempotency check)
    const existingReport = await prisma.report.findUnique({
      where: { id: reportId },
      select: { aiAnalysisStatus: true },
    });
    if (existingReport?.aiAnalysisStatus === 'PROCESSING' || existingReport?.aiAnalysisStatus === 'COMPLETED') {
      console.log(`[AI Classification] Report ${reportId} is already ${existingReport.aiAnalysisStatus}. Skipping.`);
      return;
    }

    // Mark as processing
    await prisma.report.update({
      where: { id: reportId },
      data: { aiAnalysisStatus: 'PROCESSING' },
    });

    const ai = getAIProvider();
    const extraction = await ai.generateStructuredOutput(
      description,
      complaintExtractionSchema,
      COMPLAINT_EXTRACTION_SYSTEM_PROMPT
    );

    // Store AI results — citizen fields are untouched
    await prisma.report.update({
      where: { id: reportId },
      data: {
        aiCategory: extraction.category,
        aiSeverity: extraction.severityEstimate,
        aiConfidence: extraction.confidence,
        aiKeywords: extraction.keywords,
        aiEntities: extraction.entities,
        aiRecommendedDepartment: extraction.possibleDepartment,
        aiReasoning: extraction.reasoning,
        aiAnalysisStatus: 'COMPLETED',
        aiModel: process.env.NEBIUS_MODEL || 'unknown',
        aiProcessedAt: new Date(),
      },
    });

    console.log(`[AI Classification] Report ${reportId} classified: ${extraction.category} (${extraction.confidence}%)`);
  } catch (error: any) {
    console.error(`[AI Classification] Failed for report ${reportId}: ${error.message}`);
    // Mark as failed — report remains valid
    try {
      await prisma.report.update({
        where: { id: reportId },
        data: { aiAnalysisStatus: 'FAILED' },
      });
    } catch {
      // If even the status update fails, just log
      console.error(`[AI Classification] Could not update status to FAILED for report ${reportId}`);
    }
  }
};
