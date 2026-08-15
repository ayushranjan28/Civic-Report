import prisma from '../utils/prisma';
import { weatherService } from '../external/weather';
import { PredictionType, RiskLevel, PredictionStatus } from './schemas';
import { getIO } from '../socket';

export const MODEL_VERSION = 'baseline-risk-v1';

export class PredictionService {
  /**
   * Generates a numerical risk prediction for a specific area and category.
   * Completely deterministic; relies on historical database queries and external weather context.
   * No LLMs are used for this numerical projection.
   */
  public async generatePrediction(lat: number, lng: number, type: PredictionType) {
    // 1. Gather Weather Context
    const weather = await weatherService.getContext(lat, lng);
    
    // 2. Gather Historical Data (Clusters near the area)
    // We use a fast bounding box query for the "area" (roughly ~2km radius)
    const latDelta = 0.02; // ~2.2km
    const lngDelta = 0.02;
    
    const relevantCategories = this.mapPredictionTypeToCategories(type);

    const history = await prisma.incidentCluster.findMany({
      where: {
        primaryCategory: { in: relevantCategories },
        latitude: { gte: lat - latDelta, lte: lat + latDelta },
        longitude: { gte: lng - lngDelta, lte: lng + lngDelta },
      },
      include: {
        _count: { select: { reports: true } }
      }
    });

    // 3. Evaluate Data Sufficiency
    if (history.length === 0 && !weather) {
      return this.createInsufficientDataPrediction(lat, lng, type);
    }

    // 4. Calculate Risk
    let riskScore = 0;
    let confidence = 0.0;
    const contributingFactors: string[] = [];

    // Feature Extractors
    const historicalCount = history.reduce((sum, c) => sum + c._count.reports, 0);
    const recurringClusters = history.filter(c => c._count.reports > 2).length;
    
    // Base confidence starts based on history availability
    confidence += (history.length > 0 ? 0.4 : 0.1);
    
    // Model 1: WATERLOGGING_RISK
    if (type === 'WATERLOGGING_RISK') {
      // Weight 1: Weather (Heavy Rain) - Max 50 points
      if (weather) {
        confidence += 0.4;
        if (weather.precipitation > 15 || weather.precipitationProbability! > 80) {
          riskScore += 50;
          contributingFactors.push(`High precipitation probability (${weather.precipitationProbability}%)`);
        } else if (weather.precipitation > 5 || weather.precipitationProbability! > 40) {
          riskScore += 25;
          contributingFactors.push(`Moderate precipitation detected`);
        } else {
          contributingFactors.push(`Clear weather conditions`);
        }
      }

      // Weight 2: Historical Hotspots - Max 30 points
      if (recurringClusters > 0) {
        riskScore += 30;
        contributingFactors.push(`${recurringClusters} recurring waterlogging hotspots nearby`);
      } else if (historicalCount > 0) {
        riskScore += 15;
        contributingFactors.push(`${historicalCount} previous waterlogging incidents in area`);
      }

      // Weight 3: Recent Trend (Would query reports from last 48h, simplifying to base score)
      // Max 20 points
    }

    // Model 2: GARBAGE_SURGE_RISK
    if (type === 'GARBAGE_SURGE_RISK') {
      // Generally doesn't rely heavily on weather, more on historical recurrence and time
      // Let's rely heavily on historical count and cluster density
      if (historicalCount === 0) {
        return this.createInsufficientDataPrediction(lat, lng, type);
      }
      confidence += 0.4;

      if (recurringClusters > 2) {
        riskScore += 60;
        contributingFactors.push(`High density of recurring garbage incidents (${recurringClusters} hotspots)`);
      } else if (historicalCount > 5) {
        riskScore += 40;
        contributingFactors.push(`Frequent garbage incidents reported historically`);
      }

      if (weather && weather.temperature > 35) {
        // High heat increases garbage risk (odor/decay)
        riskScore += 20;
        contributingFactors.push(`High temperatures accelerate waste decay`);
      }
    }

    // Model 3: RECURRING_ROAD_DAMAGE_RISK
    if (type === 'RECURRING_ROAD_DAMAGE_RISK') {
      if (historicalCount === 0) {
        return this.createInsufficientDataPrediction(lat, lng, type);
      }
      confidence += 0.5;

      if (recurringClusters > 0) {
        riskScore += 70;
        contributingFactors.push(`Area has ${recurringClusters} historically recurring road damage clusters`);
      } else {
        riskScore += 30;
        contributingFactors.push(`Area has previous isolated road damage reports`);
      }

      if (weather && (weather.precipitation > 10 || weather.precipitationProbability! > 60)) {
        riskScore += 20;
        contributingFactors.push(`Rainfall increases risk of severe pothole degradation`);
      }
    }

    // 5. Finalize scoring
    riskScore = Math.min(Math.max(riskScore, 0), 100);
    confidence = Math.min(Math.max(confidence, 0.0), 1.0);
    
    // Determine Risk Level
    let riskLevel: RiskLevel = 'LOW';
    if (riskScore >= 80) riskLevel = 'CRITICAL';
    else if (riskScore >= 60) riskLevel = 'HIGH';
    else if (riskScore >= 40) riskLevel = 'MEDIUM';

    const now = new Date();
    // Default window: next 6 hours
    const windowEnd = new Date(now.getTime() + 6 * 60 * 60 * 1000);

    // 6. Store Prediction
    const prediction = await prisma.civicRiskPrediction.create({
      data: {
        type,
        latitude: lat,
        longitude: lng,
        riskScore,
        riskLevel,
        confidence,
        predictionWindowStart: now,
        predictionWindowEnd: windowEnd,
        contributingFactors,
        status: 'ACTIVE',
        modelVersion: MODEL_VERSION
      }
    });

    // Fire Socket.io event for admin dashboard
    if (riskScore >= 60) {
       try {
         getIO().to('admin').emit('prediction:new', prediction);
       } catch (e) {
         // Silently ignore if Socket.io is not initialized (e.g. during E2E testing)
       }
    }

    return prediction;
  }

  private async createInsufficientDataPrediction(lat: number, lng: number, type: PredictionType) {
    const now = new Date();
    const windowEnd = new Date(now.getTime() + 6 * 60 * 60 * 1000);
    
    return prisma.civicRiskPrediction.create({
      data: {
        type,
        latitude: lat,
        longitude: lng,
        riskScore: 0,
        riskLevel: 'LOW',
        confidence: 0,
        predictionWindowStart: now,
        predictionWindowEnd: windowEnd,
        contributingFactors: ['Insufficient historical/weather data to formulate a reliable prediction.'],
        status: 'INSUFFICIENT_DATA',
        modelVersion: MODEL_VERSION
      }
    });
  }

  /**
   * Utility to map our prediction types to actual Incident categories in the DB
   */
  private mapPredictionTypeToCategories(type: PredictionType): string[] {
    switch (type) {
      case 'WATERLOGGING_RISK': return ['WATERLOGGING', 'FLOODING', 'DRAINAGE', 'Waterlogging'];
      case 'GARBAGE_SURGE_RISK': return ['GARBAGE', 'WASTE', 'SANITATION', 'Garbage'];
      case 'RECURRING_ROAD_DAMAGE_RISK': return ['POTHOLE', 'ROAD_DAMAGE', 'INFRASTRUCTURE', 'Pothole'];
      default: return [];
    }
  }

  /**
   * Maintenance cron to mark expired predictions
   */
  public async expireOldPredictions() {
    return prisma.civicRiskPrediction.updateMany({
      where: {
        status: 'ACTIVE',
        predictionWindowEnd: { lt: new Date() }
      },
      data: { status: 'EXPIRED' }
    });
  }
}

export const predictionService = new PredictionService();
