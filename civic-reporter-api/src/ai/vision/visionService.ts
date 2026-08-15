import path from 'path';
import fs from 'fs/promises';
import prisma from '../../utils/prisma';
import { getVisionProvider } from './index';
import { visionAnalysisSchema, VisionAnalysisResult } from './schemas';

/**
 * Asynchronously processes an image using the Vision AI provider.
 * Does not block the main request thread. Handles errors gracefully.
 */
export const processVisionAI = async (reportId: string, mediaUrl: string): Promise<void> => {
  try {
    // Idempotency check: see if we already have an analysis
    const existing = await prisma.reportVisionAnalysis.findUnique({
      where: { reportId }
    });

    if (existing?.status === 'PROCESSING' || existing?.status === 'COMPLETED') {
      console.log(`[Vision AI] Report ${reportId} vision is already ${existing.status}. Skipping.`);
      return;
    }

    // Mark as PROCESSING or create new record
    await prisma.reportVisionAnalysis.upsert({
      where: { reportId },
      create: {
        reportId,
        status: 'PROCESSING'
      },
      update: {
        status: 'PROCESSING',
        errorMessage: null
      }
    });

    console.log(`[Vision AI] Started processing image for report ${reportId}`);
    const provider = getVisionProvider();

    // Call vision provider
    const prompt = `Analyze this image and identify if it contains any of these civic issues: POTHOLE, ROAD_DAMAGE, GARBAGE, WATERLOGGING, OPEN_MANHOLE, FALLEN_TREE, STREETLIGHT, PUBLIC_INFRASTRUCTURE. 
    You must return a JSON object with exactly TWO top-level keys: "detections" (an array) and "imageQuality" (an object).
    First assess image quality in the "imageQuality" object. If the image is too blurry, dark, or not a photo of the real world, set usable=false.
    If usable, list any detections in the "detections" array. EVERY item in the detections array MUST have three keys: "category" (exactly one of the listed civic issues, or OTHER), "confidence" (0-1), and "description" (a brief string).`;
    
    let processableUrl = mediaUrl;
    if (mediaUrl.startsWith('/uploads')) {
      const localPath = path.join(process.cwd(), mediaUrl);
      try {
        const fileBuffer = await fs.readFile(localPath);
        const base64Str = fileBuffer.toString('base64');
        const ext = path.extname(localPath).toLowerCase().replace('.', '') || 'jpeg';
        let mimeType = `image/${ext}`;
        if (ext === 'jpg') mimeType = 'image/jpeg';
        else if (ext === 'svg') mimeType = 'image/svg+xml';
        processableUrl = `data:${mimeType};base64,${base64Str}`;

      } catch (e: any) {
        throw new Error(`Failed to read local file for vision processing: ${e.message}`);
      }
    }

    const result: VisionAnalysisResult = await provider.analyzeImage(
      processableUrl,
      prompt,
      visionAnalysisSchema
    );

    // Save success result
    await prisma.reportVisionAnalysis.update({
      where: { reportId },
      data: {
        status: 'COMPLETED',
        model: process.env.NEBIUS_VISION_MODEL || 'Qwen/Qwen2.5-VL-72B-Instruct',
        imageQuality: result.imageQuality,
        detections: result.detections as any,
        processedAt: new Date()
      }
    });

    console.log(`[Vision AI] Successfully processed image for report ${reportId}`);

  } catch (error: any) {
    console.error(`[Vision AI] Failed to process image for report ${reportId}:`, error.message);
    
    await prisma.reportVisionAnalysis.upsert({
      where: { reportId },
      create: {
        reportId,
        status: 'FAILED',
        errorMessage: error.message
      },
      update: {
        status: 'FAILED',
        errorMessage: error.message
      }
    });
  }
};
