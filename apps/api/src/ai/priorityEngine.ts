import IncidentCluster from '../models/IncidentCluster';
import { getAIProvider } from './index';
import { PRIORITY_WEIGHTS } from '../config/priority';
import { IReport } from '../types';

export const calculateClusterPriority = async (clusterId: string): Promise<void> => {
  try {
    const cluster = await IncidentCluster.findById(clusterId).populate<{reports: IReport[]}>('reports');
    if (!cluster) return;

    let score = 0;
    const factors: Record<string, any> = {};

    // Gather report texts to send to AI
    const allDescriptions = cluster.reports.map(r => r.description).join('\n---\n');

    const ai = getAIProvider();
    
    let aiFactors;
    try {
      aiFactors = await ai.extractPriorityFactors(allDescriptions);
    } catch (e) {
      console.warn('Failed to extract AI priority factors, using defaults', e);
      aiFactors = {
        safetyRisk: 'low' as const,
        nearSchool: false,
        recurrence: false,
        weatherRisk: false,
        affectedPopulationEstimate: 0
      };
    }

    // --- Deterministic Scoring ---

    // 1. Safety Risk
    const safetyRiskUpper = aiFactors.safetyRisk.toUpperCase();
    let safetyPoints = PRIORITY_WEIGHTS.SAFETY_RISK.LOW;
    if (safetyRiskUpper === 'HIGH') safetyPoints = PRIORITY_WEIGHTS.SAFETY_RISK.HIGH;
    else if (safetyRiskUpper === 'MEDIUM') safetyPoints = PRIORITY_WEIGHTS.SAFETY_RISK.MEDIUM;
    score += safetyPoints;
    factors.safetyRisk = { value: aiFactors.safetyRisk, points: safetyPoints };

    // 2. AI Estimated Severity (Max of all attached reports)
    let maxSeverityPoints = 0;
    let maxSeverityVal = 'Low';
    for (const report of cluster.reports) {
      if (report.aiAnalysis && report.aiAnalysis.severityEstimate) {
        const sev = report.aiAnalysis.severityEstimate.toUpperCase();
        let pts = 0;
        if (sev === 'CRITICAL') pts = PRIORITY_WEIGHTS.SEVERITY.CRITICAL;
        else if (sev === 'HIGH') pts = PRIORITY_WEIGHTS.SEVERITY.HIGH;
        else if (sev === 'MEDIUM') pts = PRIORITY_WEIGHTS.SEVERITY.MEDIUM;
        
        if (pts > maxSeverityPoints) {
          maxSeverityPoints = pts;
          maxSeverityVal = report.aiAnalysis.severityEstimate;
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
    if (aiFactors.nearSchool) {
      score += PRIORITY_WEIGHTS.NEAR_SENSITIVE_LOCATION;
      factors.nearSchool = { value: true, points: PRIORITY_WEIGHTS.NEAR_SENSITIVE_LOCATION };
    } else {
      factors.nearSchool = { value: false, points: 0 };
    }

    // 6. Recurrence
    if (aiFactors.recurrence) {
      score += PRIORITY_WEIGHTS.RECURRENCE;
      factors.recurrence = { value: true, points: PRIORITY_WEIGHTS.RECURRENCE };
    } else {
      factors.recurrence = { value: false, points: 0 };
    }

    // 7. Weather Risk
    if (aiFactors.weatherRisk) {
      score += PRIORITY_WEIGHTS.WEATHER_RISK;
      factors.weatherRisk = { value: true, points: PRIORITY_WEIGHTS.WEATHER_RISK };
    } else {
      factors.weatherRisk = { value: false, points: 0 };
    }

    // 8. Population Impact
    const pop = aiFactors.affectedPopulationEstimate;
    let popPoints = 0;
    if (pop > 500) popPoints = PRIORITY_WEIGHTS.POPULATION_IMPACT.HIGH;
    else if (pop > 50) popPoints = PRIORITY_WEIGHTS.POPULATION_IMPACT.MEDIUM;
    else popPoints = PRIORITY_WEIGHTS.POPULATION_IMPACT.LOW;
    score += popPoints;
    factors.affectedPopulationEstimate = { value: pop, points: popPoints };

    // Cap at 100
    if (score > 100) score = 100;
    
    let level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'LOW';
    if (score >= 90) level = 'CRITICAL';
    else if (score >= 70) level = 'HIGH';
    else if (score >= 40) level = 'MEDIUM';

    // Save to cluster
    // In order to save dynamic mixed fields, we need to bypass typescript complaining 
    // about Mongoose typings, or just assign it directly.
    cluster.priorityScore = score;
    cluster.priorityLevel = level;
    cluster.priorityFactors = factors;
    
    // We mark modified for mixed type
    cluster.markModified('priorityFactors');
    
    await cluster.save();
    console.log(`[Priority Engine] Cluster ${clusterId} scored ${score} (${level})`);

  } catch (error) {
    console.error(`[Priority Engine Error] Failed to calculate priority for cluster ${clusterId}:`, error);
  }
};
