/**
 * CivicFlow Geo Controller
 *
 * Provides two lightweight authorized endpoints for map/geo data:
 *
 *   GET /api/geo/incidents  → map-optimized report + cluster coordinates
 *   GET /api/geo/hotspots   → detected hotspot areas
 *
 * Privacy rules:
 *   - CITIZEN role cannot access these endpoints (admin/staff only)
 *   - Reports include coordinates + status but NOT citizen contact details
 *   - No embedding arrays returned (performance)
 */

import type { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { getUser } from '../middleware/auth';
import { detectHotspots, detectCategoryHotspots, isValidCoord, type ClusterPoint } from '../geo/hotspotService';
import { GEO_CONFIG } from '../geo/hotspotService';

// ---------------------------------------------------------------------------
// GET /api/geo/incidents
// ---------------------------------------------------------------------------

/**
 * Returns a lightweight payload for the map:
 * - Individual reports (coordinates + status + AI category + fusion state)
 * - Incident clusters (coordinates + priority + report count)
 *
 * Supports query filters: category, priority (cluster priorityLevel),
 * status, departmentId, startDate, endDate.
 *
 * Does NOT return: embedding[], full aiReasoning, citizen contact info.
 */
export const getGeoIncidents = async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    if (user.role === 'CITIZEN') {
      return res.status(403).json({ error: 'Admin or Staff access required' });
    }

    const { category, priority, status, departmentId, startDate, endDate } = req.query;

    // --- Build report filter ---
    const reportWhere: any = {};
    if (category) reportWhere.category = String(category);
    if (status) reportWhere.status = String(status);
    if (startDate || endDate) {
      reportWhere.createdAt = {};
      if (startDate) reportWhere.createdAt.gte = new Date(String(startDate));
      if (endDate) reportWhere.createdAt.lte = new Date(String(endDate));
    }
    if (departmentId) {
      reportWhere.assignments = { some: { departmentId: String(departmentId) } };
    }

    // --- Build cluster filter ---
    const clusterWhere: any = {};
    if (category) clusterWhere.primaryCategory = String(category);
    if (priority) clusterWhere.priorityLevel = String(priority).toUpperCase();
    if (startDate || endDate) {
      clusterWhere.createdAt = {};
      if (startDate) clusterWhere.createdAt.gte = new Date(String(startDate));
      if (endDate) clusterWhere.createdAt.lte = new Date(String(endDate));
    }

    // --- Query (parallel) ---
    const [rawReports, rawClusters] = await Promise.all([
      prisma.report.findMany({
        where: reportWhere,
        select: {
          id: true,
          category: true,
          finalCategory: true,
          fusionState: true,
          status: true,
          latitude: true,
          longitude: true,
          createdAt: true,
          clusterId: true,
          aiAnalysisStatus: true,
          visualVerified: true,
          // citizen name only (no email/phone)
          citizen: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        // Cap for performance on large datasets
        take: 2000,
      }),
      prisma.incidentCluster.findMany({
        where: clusterWhere,
        select: {
          id: true,
          primaryCategory: true,
          status: true,
          latitude: true,
          longitude: true,
          priorityScore: true,
          priorityLevel: true,
          priorityFactors: true,
          createdAt: true,
          _count: { select: { reports: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 1000,
      }),
    ]);

    // Filter out invalid coordinates on the API side (extra safety)
    const reports = rawReports.filter(r => isValidCoord(r.latitude, r.longitude));
    const clusters = rawClusters
      .filter(c => isValidCoord(c.latitude, c.longitude))
      .map(c => ({
        ...c,
        reportCount: c._count.reports,
      }));

    res.json({
      data: { reports, clusters },
      meta: {
        reportCount: reports.length,
        clusterCount: clusters.length,
        filters: { category, priority, status, departmentId, startDate, endDate },
      },
    });
  } catch (e: any) {
    console.error('[Geo] getGeoIncidents error:', e.message);
    res.status(500).json({ error: 'Failed to fetch geo incidents' });
  }
};

// ---------------------------------------------------------------------------
// GET /api/geo/hotspots
// ---------------------------------------------------------------------------

/**
 * Detects geographic hotspot areas from incident cluster data.
 * Uses the Haversine radius-clustering algorithm.
 *
 * Query params:
 *   category  — filter to a specific category (or 'all')
 *   radius    — detection radius in km (default: 1.0)
 *
 * Returns: structured hotspot array + category-specific hotspots.
 */
export const getGeoHotspots = async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    if (user.role === 'CITIZEN') {
      return res.status(403).json({ error: 'Admin or Staff access required' });
    }

    const categoryFilter = req.query.category ? String(req.query.category) : undefined;
    const radiusKm = req.query.radius
      ? parseFloat(String(req.query.radius))
      : GEO_CONFIG.DEFAULT_RADIUS_KM;

    if (isNaN(radiusKm) || radiusKm <= 0 || radiusKm > 50) {
      return res.status(400).json({ error: 'radius must be between 0.1 and 50 km' });
    }

    // Fetch all clusters with coordinates + priority
    const rawClusters = await prisma.incidentCluster.findMany({
      where: { status: { in: ['OPEN', 'MERGED'] } }, // exclude resolved
      select: {
        id: true,
        primaryCategory: true,
        latitude: true,
        longitude: true,
        priorityLevel: true,
        priorityScore: true,
        status: true,
        _count: { select: { reports: true } },
      },
    });

    // Convert to ClusterPoint[]
    const clusterPoints: ClusterPoint[] = rawClusters
      .filter(c => isValidCoord(c.latitude, c.longitude))
      .map(c => ({
        id: c.id,
        lat: c.latitude,
        lng: c.longitude,
        category: c.primaryCategory,
        priorityLevel: c.priorityLevel,
        priorityScore: c.priorityScore,
        reportCount: c._count.reports,
        status: c.status,
      }));

    // Run hotspot detection
    const allHotspots = detectHotspots(clusterPoints, radiusKm, categoryFilter);
    const categoryHotspots = categoryFilter
      ? undefined // already filtered above
      : detectCategoryHotspots(clusterPoints, radiusKm);

    res.json({
      data: {
        hotspots: allHotspots,
        categoryHotspots,
        totalClusters: clusterPoints.length,
        radiusKm,
      },
    });
  } catch (e: any) {
    console.error('[Geo] getGeoHotspots error:', e.message);
    res.status(500).json({ error: 'Failed to detect hotspots' });
  }
};
