import { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { predictionService, PredictionTypeSchema } from '../prediction';

/**
 * GET /api/predictions/risk
 * Returns active predictions for map plotting.
 */
export const getActivePredictions = async (req: Request, res: Response) => {
  try {
    const { type, bounds } = req.query;

    const whereClause: any = {
      status: 'ACTIVE', // Only return active predictions
    };

    if (type) {
      whereClause.type = String(type);
    }

    if (bounds) {
      // Expecting bounds as swLat,swLng,neLat,neLng
      const [swLat, swLng, neLat, neLng] = String(bounds).split(',').map(parseFloat);
      if (!isNaN(swLat) && !isNaN(swLng) && !isNaN(neLat) && !isNaN(neLng)) {
        whereClause.latitude = { gte: swLat, lte: neLat };
        whereClause.longitude = { gte: swLng, lte: neLng };
      }
    }

    // Auto-expire old predictions first
    await predictionService.expireOldPredictions();

    const predictions = await prisma.civicRiskPrediction.findMany({
      where: whereClause,
      orderBy: { riskScore: 'desc' },
      take: 100,
    });

    res.json({ success: true, data: predictions });
  } catch (error: any) {
    console.error(`[PredictionsController] Error fetching predictions:`, error);
    res.status(500).json({ success: false, message: 'Failed to fetch predictions' });
  }
};

/**
 * POST /api/predictions/generate
 * Admin-only endpoint to manually trigger a risk calculation for a specific area.
 */
export const generatePrediction = async (req: Request, res: Response) => {
  try {
    const { latitude, longitude, type } = req.body;

    if (latitude == null || longitude == null || !type) {
      return res.status(400).json({ success: false, message: 'Missing latitude, longitude, or type' });
    }

    const parsedType = PredictionTypeSchema.safeParse(type);
    if (!parsedType.success) {
      return res.status(400).json({ success: false, message: 'Invalid prediction type' });
    }

    const prediction = await predictionService.generatePrediction(parseFloat(latitude), parseFloat(longitude), parsedType.data);

    res.status(201).json({ success: true, data: prediction });
  } catch (error: any) {
    console.error(`[PredictionsController] Error generating prediction:`, error);
    res.status(500).json({ success: false, message: 'Failed to generate prediction' });
  }
};
