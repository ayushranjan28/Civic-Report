/**
 * CivicFlow Evidence Fusion Service
 *
 * DETERMINISTIC multimodal evidence fusion algorithm.
 * Combines text classification (Kimi) + vision analysis (Qwen-VL) outputs.
 *
 * Rules:
 *  - NEVER overwrites citizen-provided fields (category, description, mediaUrl).
 *  - NEVER makes an extra LLM call — all logic is pure code.
 *  - All decisions are logged with explicit reasoning.
 *  - Every possible state has a defined outcome.
 *
 * Algorithm (5 steps):
 *  1. Determine modality availability
 *  2. Determine FusionState
 *  3. Pick finalCategory
 *  4. Compute finalConfidence (0.0–1.0)
 *  5. Compute visualVerified flag
 */

import prisma from '../utils/prisma';
import { FUSION_CONFIG, type FusionState } from '../config/fusion';
import { areCompatible, isLowSignalCategory } from './categoryCompatibility';

// ---------------------------------------------------------------------------
// Internal types
// ---------------------------------------------------------------------------

interface TextEvidence {
  category: string | null;
  confidence: number | null; // 0–100 (AI provider scale)
  severity: string | null;
  reasoning: string | null;
  status: string;
}

interface VisionEvidence {
  status: string;
  imageUsable: boolean;
  topCategory: string | null;
  topConfidence: number | null; // 0–1 (vision provider scale)
  detections: any[];
}

interface FusionResult {
  fusionState: string;  // FusionState values — stored as string in DB
  finalCategory: string | null;
  fusionConflict: boolean;
  fusionConfidence: number | null;
  visualVerified: boolean;
  fusionReasoning: string;
  // denormalized for ReportVisionAnalysis
  topCategory: string | null;
  topConfidence: number | null;
}

// ---------------------------------------------------------------------------
// Step helpers
// ---------------------------------------------------------------------------

/**
 * Derives the top detection from the detections array (sorted by confidence desc).
 */
function extractTopDetection(detections: any[]): { topCategory: string | null; topConfidence: number | null } {
  if (!detections || detections.length === 0) return { topCategory: null, topConfidence: null };
  const sorted = [...detections].sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0));
  const top = sorted[0];
  return {
    topCategory: top.category ?? null,
    topConfidence: typeof top.confidence === 'number' ? top.confidence : null,
  };
}

/**
 * Clamps a number to [0, 1].
 */
function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

// ---------------------------------------------------------------------------
// Core deterministic fusion function (pure, testable, no DB calls)
// ---------------------------------------------------------------------------

export function computeFusion(text: TextEvidence, vision: VisionEvidence, citizenCategory: string | null): FusionResult {
  const { VISUAL_VERIFICATION_THRESHOLD, VISION_LOW_CONFIDENCE_THRESHOLD, TEXT_CONFIDENCE_WEIGHT, VISION_CONFIDENCE_WEIGHT, AGREEMENT_BOOST } = FUSION_CONFIG;

  // Normalise text confidence from 0–100 → 0–1
  const textConf01: number | null = typeof text.confidence === 'number' ? clamp01(text.confidence / 100) : null;
  const visionConf01: number | null = vision.topConfidence;

  const textAvailable = text.status === 'COMPLETED' && text.category !== null;
  const visionAvailable = vision.status === 'COMPLETED' && vision.imageUsable;
  
  // If the model returned no detections, it is confident there are no issues.
  const isNoIssueDetected = visionAvailable && vision.topCategory === null;
  const effectiveVisionCategory = isNoIssueDetected ? 'NO_ISSUE_DETECTED' : vision.topCategory;
  
  // If no issue detected, the model is 100% confident it didn't find anything matching the prompts.
  const effectiveVisionConf = isNoIssueDetected ? 1.0 : visionConf01;
  
  const visionLowConf = visionAvailable && !isNoIssueDetected && effectiveVisionConf !== null && effectiveVisionConf < VISION_LOW_CONFIDENCE_THRESHOLD;
  const visionConfident = visionAvailable && !isNoIssueDetected && effectiveVisionConf !== null && effectiveVisionConf >= VISUAL_VERIFICATION_THRESHOLD;
  const visionSignificant = visionAvailable && effectiveVisionCategory !== null && !isLowSignalCategory(effectiveVisionCategory);


  let fusionState: FusionState | string;
  let finalCategory: string | null;
  let fusionConflict = false;
  let fusionConfidence: number | null = null;
  let fusionReasoning: string;

  // --- Step 2: Determine FusionState ---
  if (!textAvailable && !visionAvailable) {
    // FAILED
    fusionState = 'FAILED';
    finalCategory = citizenCategory ?? null;
    fusionReasoning = 'Both text and vision processing failed. Retaining citizen-provided category as fallback.';

  } else if (!textAvailable && visionAvailable) {
    // VISION_ONLY
    if (visionLowConf) {
      fusionState = 'LOW_CONFIDENCE';
      finalCategory = citizenCategory ?? effectiveVisionCategory;
      fusionReasoning = `Text classification failed. Vision detected ${effectiveVisionCategory} at low confidence (${((effectiveVisionConf ?? 0) * 100).toFixed(0)}% < ${(VISION_LOW_CONFIDENCE_THRESHOLD * 100).toFixed(0)}% threshold). Using citizen category.`;
    } else {
      fusionState = 'VISION_ONLY';
      finalCategory = effectiveVisionCategory;
      fusionReasoning = `Text classification failed. Vision analysis (${effectiveVisionCategory}, ${((effectiveVisionConf ?? 1.0) * 100).toFixed(0)}% confidence) used as sole evidence.`;
    }

  } else if (textAvailable && !visionAvailable) {
    // TEXT_ONLY
    fusionState = 'TEXT_ONLY';
    finalCategory = text.category;
    const reason = !vision.imageUsable
      ? 'Image quality deemed unusable by vision model.'
      : vision.status === 'FAILED'
        ? 'Vision processing failed.'
        : vision.status === 'PENDING'
          ? 'No image attached to this report.'
          : `Vision status: ${vision.status}.`;
    fusionReasoning = `Using text classification only. ${reason} Text category: ${text.category} (${((textConf01 ?? 0) * 100).toFixed(0)}% confidence).`;

  } else {
    // Both available — compare categories
    const tCat = text.category!;
    const vCat = effectiveVisionCategory!;

    if (visionLowConf) {
      // Low confidence vision — treat as TEXT_ONLY but record the detection
      fusionState = 'LOW_CONFIDENCE';
      finalCategory = tCat;
      fusionReasoning = `Vision detected ${vCat} at low confidence (${((effectiveVisionConf ?? 0) * 100).toFixed(0)}% < ${(VISION_LOW_CONFIDENCE_THRESHOLD * 100).toFixed(0)}% threshold). Text evidence used as primary: ${tCat}.`;

    } else if (tCat === vCat) {
      // AGREEMENT
      fusionState = 'AGREEMENT';
      finalCategory = tCat;
      fusionReasoning = `Text and vision agree: both identify ${tCat}. Text confidence: ${((textConf01 ?? 0) * 100).toFixed(0)}%, Vision confidence: ${((effectiveVisionConf ?? 0) * 100).toFixed(0)}%.`;

    } else if (areCompatible(tCat, vCat)) {
      // COMPATIBLE — related categories, not a genuine conflict
      fusionState = 'COMPATIBLE';
      finalCategory = tCat; // text is primary
      fusionReasoning = `Text (${tCat}) and vision (${vCat}) identify related categories — considered compatible. Citizen report intent preserved: ${tCat}.`;

    } else {
      // CONFLICT — genuinely different categories
      fusionState = 'CONFLICT';
      fusionConflict = true;
      finalCategory = tCat; // text/citizen intent is primary — never silently overwrite
      fusionReasoning = `⚠ Evidence conflict: Text classification → ${tCat} (${((textConf01 ?? 0) * 100).toFixed(0)}% confidence). Vision analysis → ${vCat} (${((effectiveVisionConf ?? 0) * 100).toFixed(0)}% confidence). Citizen-reported category (${tCat}) preserved. Manual review may be needed.`;
    }
  }

  // --- Step 4: Compute finalConfidence ---
  if (fusionState === 'FAILED') {
    fusionConfidence = null;
  } else if (fusionState === 'TEXT_ONLY' || fusionState === 'LOW_CONFIDENCE') {
    fusionConfidence = textConf01 !== null ? clamp01(textConf01 * TEXT_CONFIDENCE_WEIGHT) : null;
  } else if (fusionState === 'VISION_ONLY') {
    fusionConfidence = effectiveVisionConf !== null ? clamp01(effectiveVisionConf * VISION_CONFIDENCE_WEIGHT) : null;
  } else if (fusionState === 'AGREEMENT') {
    const base = (textConf01 ?? 0) * TEXT_CONFIDENCE_WEIGHT + (effectiveVisionConf ?? 0) * VISION_CONFIDENCE_WEIGHT;
    fusionConfidence = clamp01(base * AGREEMENT_BOOST);
  } else if (fusionState === 'COMPATIBLE') {
    fusionConfidence = clamp01((textConf01 ?? 0) * TEXT_CONFIDENCE_WEIGHT + (effectiveVisionConf ?? 0) * VISION_CONFIDENCE_WEIGHT);
  } else if (fusionState === 'CONFLICT') {
    // In conflict, trust text alone (lower confidence — there IS genuine uncertainty)
    fusionConfidence = textConf01 !== null ? clamp01(textConf01 * TEXT_CONFIDENCE_WEIGHT) : null;
  }

  // --- Step 5: Compute visualVerified ---
  const visualVerified =
    visionAvailable &&
    visionSignificant &&
    effectiveVisionConf !== null &&
    effectiveVisionConf >= VISUAL_VERIFICATION_THRESHOLD;

  return {
    fusionState,
    finalCategory,
    fusionConflict,
    fusionConfidence,
    visualVerified,
    fusionReasoning,
    topCategory: vision.topCategory,
    topConfidence: vision.topConfidence,
  };
}

// ---------------------------------------------------------------------------
// Service entry point (reads DB, runs fusion, writes DB)
// ---------------------------------------------------------------------------

export const evidenceFusion = async (reportId: string): Promise<void> => {
  try {
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      include: { visionAnalysis: true },
    });

    if (!report) {
      console.warn(`[Fusion] Report ${reportId} not found.`);
      return;
    }

    // Build text evidence from AI classification results
    const text: TextEvidence = {
      category: report.aiCategory ?? null,
      confidence: report.aiConfidence ?? null,
      severity: report.aiSeverity ?? null,
      reasoning: report.aiReasoning ?? null,
      status: report.aiAnalysisStatus,
    };

    // Build vision evidence from ReportVisionAnalysis
    const va = report.visionAnalysis;
    const detections: any[] = (va?.detections as any[]) ?? [];
    const { topCategory, topConfidence } = extractTopDetection(detections);

    const vision: VisionEvidence = {
      status: va?.status ?? 'PENDING',
      imageUsable: !!(va?.imageQuality as any)?.usable,
      topCategory,
      topConfidence,
      detections,
    };

    // Run pure deterministic fusion
    const result = computeFusion(text, vision, report.category ?? null);

    // Persist fusion results to Report (never touching citizen fields)
    await prisma.report.update({
      where: { id: reportId },
      data: {
        finalCategory: result.finalCategory,
        fusionConflict: result.fusionConflict,
        fusionReasoning: result.fusionReasoning,
        fusionState: result.fusionState,
        fusionConfidence: result.fusionConfidence,
        visualVerified: result.visualVerified,
      },
    });

    // Persist denormalized top detection to ReportVisionAnalysis (if exists)
    if (va && (result.topCategory !== null || result.topConfidence !== null)) {
      await prisma.reportVisionAnalysis.update({
        where: { reportId },
        data: {
          topCategory: result.topCategory ?? undefined,
          topConfidence: result.topConfidence ?? undefined,
        },
      });
    }

    console.log(`[Fusion] Report ${reportId}: state=${result.fusionState} | category=${result.finalCategory} | confidence=${result.fusionConfidence?.toFixed(2) ?? 'n/a'} | visualVerified=${result.visualVerified}`);
    console.log(`[Fusion] Reasoning: ${result.fusionReasoning}`);

  } catch (error: any) {
    console.error(`[Fusion] Error for report ${reportId}:`, error.message);
    // Attempt to mark the state as FAILED without crashing
    try {
      await prisma.report.update({
        where: { id: reportId },
        data: { fusionState: 'FAILED', fusionReasoning: `Fusion service error: ${error.message}` },
      });
    } catch { /* silent — report is always valid */ }
  }
};
