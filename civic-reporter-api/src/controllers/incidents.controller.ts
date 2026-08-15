import type { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { getUser } from '../middleware/auth';

/**
 * List all incident clusters with report counts — admin/staff view.
 * Formatted as: "X citizen reports → 1 civic incident"
 */
export const listIncidents = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const [clusters, total] = await Promise.all([
      prisma.incidentCluster.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          reports: {
            select: {
              id: true,
              description: true,
              status: true,
              category: true,
              createdAt: true,
              latitude: true,
              longitude: true,
            },
          },
        },
      }),
      prisma.incidentCluster.count(),
    ]);

    const formatted = clusters.map(c => ({
      ...c,
      reportCount: c.reports.length,
      adminSummary: `${c.reports.length} citizen report${c.reports.length !== 1 ? 's' : ''} → 1 civic incident`,
    }));

    res.json({
      data: { incidents: formatted },
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (e: any) {
    console.error('List incidents error:', e);
    res.status(500).json({ error: 'Failed to fetch incidents' });
  }
};

/**
 * Manually attach a report to an existing cluster (admin override).
 */
export const attachReport = async (req: Request, res: Response) => {
  try {
    if (getUser(req).role !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    const { reportId, clusterId } = req.body;

    const [report, cluster] = await Promise.all([
      prisma.report.findUnique({ where: { id: reportId } }),
      prisma.incidentCluster.findUnique({ where: { id: clusterId } }),
    ]);
    if (!report) return res.status(404).json({ error: 'Report not found' });
    if (!cluster) return res.status(404).json({ error: 'Cluster not found' });

    await prisma.report.update({
      where: { id: reportId },
      data: {
        clusterId,
        similarityScore: 1.0,
        clusteringReason: 'Manual Admin Override: Attached',
      },
    });

    res.json({ ok: true, message: 'Report attached to cluster' });
  } catch (e: any) {
    console.error('Attach report error:', e);
    res.status(500).json({ error: 'Failed to attach report' });
  }
};

/**
 * Manually detach a report from its cluster (admin override).
 * Creates a new single-report cluster for the detached report.
 */
export const detachReport = async (req: Request, res: Response) => {
  try {
    if (getUser(req).role !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    const { reportId } = req.body;
    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) return res.status(404).json({ error: 'Report not found' });
    if (!report.clusterId) return res.status(400).json({ error: 'Report is not in a cluster' });

    // Create a new cluster for this orphaned report
    const newCluster = await prisma.incidentCluster.create({
      data: {
        primaryCategory: report.category,
        latitude: report.latitude,
        longitude: report.longitude,
        status: 'OPEN',
        reports: { connect: { id: reportId } },
      },
    });

    await prisma.report.update({
      where: { id: reportId },
      data: {
        similarityScore: 1.0,
        clusteringReason: 'Manual Admin Override: Detached into new incident',
      },
    });

    res.json({ ok: true, message: 'Report detached into new incident', clusterId: newCluster.id });
  } catch (e: any) {
    console.error('Detach report error:', e);
    res.status(500).json({ error: 'Failed to detach report' });
  }
};
