import prisma from '../utils/prisma';
import { getAIProvider } from './index';
import { PRIORITY_WEIGHTS } from '../config/priority';
import type { PriorityLevel } from '@prisma/client';

/**
 * Deterministic priority engine using Prisma.
 * The LLM extracts qualitative facts; numerical scoring is purely code-based.
 */
export const calculateClusterPriority = async (clusterId: string): Promise<void> => {
  try {
    const cluster = await prisma.incidentCluster.findUnique({
      where: { id: clusterId },
      include: {
        reports: {
          include: { visionAnalysis: true },
        },
      },
    });
    if (!cluster) return;

    let score = 0;
    const factors: Record<string, any> = {};

    // Gather all descriptions for AI factor extraction
    const allDescriptions = cluster.reports.map(r => r.description).join('\n---\n');

    const ai = getAIProvider();
    let aiFactors;
    try {
      aiFactors = await ai.extractPriorityFactors(allDescriptions);
    } catch (e: any) {
      console.warn(`[Priority] AI factor extraction failed, using defaults: ${e.message}`);
      aiFactors = {
        safetyRisk: 'low' as const,
        nearSchool: false,
        recurrence: false,
        weatherRisk: false,
        affectedPopulationEstimate: 0,
      };
    }

    // --- Deterministic Scoring ---

    // 1. Safety Risk
    const sr = aiFactors.safetyRisk.toUpperCase();
    const safetyPoints = sr === 'HIGH' ? PRIORITY_WEIGHTS.SAFETY_RISK.HIGH
      : sr === 'MEDIUM' ? PRIORITY_WEIGHTS.SAFETY_RISK.MEDIUM : 0;
    score += safetyPoints;
    factors.safetyRisk = { value: aiFactors.safetyRisk, points: safetyPoints };

    // 2. AI Estimated Severity (max across reports)
    let maxSeverityPoints = 0;
    let maxSeverityVal = 'Low';
    for (const report of cluster.reports) {
      if (report.aiSeverity) {
        const sev = report.aiSeverity.toUpperCase();
        let pts = 0;
        if (sev === 'CRITICAL') pts = PRIORITY_WEIGHTS.SEVERITY.CRITICAL;
        else if (sev === 'HIGH') pts = PRIORITY_WEIGHTS.SEVERITY.HIGH;
        else if (sev === 'MEDIUM') pts = PRIORITY_WEIGHTS.SEVERITY.MEDIUM;
        if (pts > maxSeverityPoints) {
          maxSeverityPoints = pts;
          maxSeverityVal = report.aiSeverity;
        }
      }
    }
    score += maxSeverityPoints;
    factors.severityEstimate = { value: maxSeverityVal, points: maxSeverityPoints };

    // 3. Report Count
    const reportCount = cluster.reports.length;
    const reportPoints = Math.min(reportCount * PRIORITY_WEIGHTS.REPORT_COUNT_MULTIPLIER, PRIORITY_WEIGHTS.REPORT_COUNT_MAX);
    score += reportPoints;
    factors.reportCount = { value: reportCount, points: reportPoints };

    // 4. Duration
    const durationMs = Date.now() - new Date(cluster.createdAt).getTime();
    const durationDays = Math.floor(durationMs / (1000 * 60 * 60 * 24));
    const durationPoints = Math.min(durationDays * PRIORITY_WEIGHTS.DURATION_DAYS_MULTIPLIER, PRIORITY_WEIGHTS.DURATION_DAYS_MAX);
    score += durationPoints;
    factors.durationDays = { value: durationDays, points: durationPoints };

    // 5. Sensitive Location
    const nearSchoolPoints = aiFactors.nearSchool ? PRIORITY_WEIGHTS.NEAR_SENSITIVE_LOCATION : 0;
    score += nearSchoolPoints;
    factors.nearSchool = { value: aiFactors.nearSchool, points: nearSchoolPoints };

    // 6. Recurrence
    const recurrencePoints = aiFactors.recurrence ? PRIORITY_WEIGHTS.RECURRENCE : 0;
    score += recurrencePoints;
    factors.recurrence = { value: aiFactors.recurrence, points: recurrencePoints };

    // 7. Weather Risk
    const weatherPoints = aiFactors.weatherRisk ? PRIORITY_WEIGHTS.WEATHER_RISK : 0;
    score += weatherPoints;
    factors.weatherRisk = { value: aiFactors.weatherRisk, points: weatherPoints };

    // 8. Population Impact
    const pop = aiFactors.affectedPopulationEstimate;
    const popPoints = pop > 500 ? PRIORITY_WEIGHTS.POPULATION_IMPACT.HIGH
      : pop > 50 ? PRIORITY_WEIGHTS.POPULATION_IMPACT.MEDIUM : 0;
    score += popPoints;
    factors.affectedPopulationEstimate = { value: pop, points: popPoints };

    // 9. Visual Evidence Verified
    // Uses the deterministic visualVerified flag set by fusionService.
    // Requires: vision COMPLETED + image usable + top detection confidence >= VISUAL_VERIFICATION_THRESHOLD.
    // A conflict alone does NOT increase priority.
    let hasVerifiedVision = false;
    let hasConflict = false;
    for (const report of cluster.reports) {
      if (report.visualVerified) hasVerifiedVision = true;
      if (report.fusionConflict) hasConflict = true;
    }
    const visualPoints = hasVerifiedVision ? PRIORITY_WEIGHTS.VISUAL_VERIFIED : 0;
    score += visualPoints;
    factors.visualVerified = { value: hasVerifiedVision, points: visualPoints };
    // Record conflict presence for transparency — no score impact
    factors.fusionConflict = { value: hasConflict, points: 0, note: 'Conflict alone does not increase priority.' };

    // Cap at 100
    if (score > 100) score = 100;

    let level: PriorityLevel = 'LOW';
    if (score >= 90) level = 'CRITICAL';
    else if (score >= 70) level = 'HIGH';
    else if (score >= 40) level = 'MEDIUM';

    await prisma.incidentCluster.update({
      where: { id: clusterId },
      data: {
        priorityScore: score,
        priorityLevel: level,
        priorityFactors: factors,
        priorityCalculatedAt: new Date(),
      },
    });

    console.log(`[Priority Engine] Cluster ${clusterId} scored ${score} (${level})`);
  } catch (error: any) {
    console.error(`[Priority Engine Error] Cluster ${clusterId}: ${error.message}`);
  }
};
