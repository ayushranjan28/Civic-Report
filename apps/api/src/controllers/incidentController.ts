import { Request, Response } from 'express';
import IncidentCluster from '../models/IncidentCluster';
import Report from '../models/Report';
import { AuthRequest, ApiResponse } from '../types';

export const getAllIncidents = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const clusters = await IncidentCluster.find()
      .populate('reports', 'description status category createdAt location')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await IncidentCluster.countDocuments();

    // Format for admin view
    const formatted = clusters.map(c => ({
      _id: c._id,
      primaryCategory: c.primaryCategory,
      status: c.status,
      location: c.location,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      reportCount: c.reports.length,
      adminSummary: `${c.reports.length} citizen reports → 1 civic incident`,
      reports: c.reports
    }));

    res.status(200).json({
      success: true,
      message: 'Incident clusters retrieved successfully',
      data: { incidents: formatted },
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    } as ApiResponse);
  } catch (error) {
    console.error('Get incidents error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const manuallyAttachReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { clusterId, reportId } = req.body;
    
    const cluster = await IncidentCluster.findById(clusterId);
    const report = await Report.findById(reportId);

    if (!cluster || !report) {
      res.status(404).json({ success: false, message: 'Cluster or Report not found' });
      return;
    }

    // Check if already attached
    if (cluster.reports.includes(report._id as any)) {
      res.status(400).json({ success: false, message: 'Report is already attached to this cluster' });
      return;
    }

    // Detach from previous cluster if any
    if (report.clusterId) {
      await IncidentCluster.findByIdAndUpdate(report.clusterId, {
        $pull: { reports: report._id }
      });
    }

    // Attach to new
    cluster.reports.push(report._id as any);
    await cluster.save();

    report.clusterId = cluster._id as any;
    report.clusteringReason = 'Manual Admin Override: Attached';
    report.similarityScore = 1.0;
    await report.save();

    res.status(200).json({ success: true, message: 'Successfully attached report to incident' });
  } catch (error) {
    console.error('Attach report error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const manuallyDetachReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { reportId } = req.body;
    const report = await Report.findById(reportId);

    if (!report) {
      res.status(404).json({ success: false, message: 'Report not found' });
      return;
    }

    if (!report.clusterId) {
      res.status(400).json({ success: false, message: 'Report is not attached to any cluster' });
      return;
    }

    // Remove from cluster
    await IncidentCluster.findByIdAndUpdate(report.clusterId, {
      $pull: { reports: report._id }
    });

    // Create a new cluster for this orphaned report (as per pipeline logic)
    const newCluster = new IncidentCluster({
      primaryCategory: report.category,
      location: report.location,
      reports: [report._id],
      status: 'Open'
    });
    await newCluster.save();

    report.clusterId = newCluster._id as any;
    report.clusteringReason = 'Manual Admin Override: Detached and placed in new incident';
    report.similarityScore = 1.0;
    await report.save();

    res.status(200).json({ success: true, message: 'Successfully detached report and created new incident' });
  } catch (error) {
    console.error('Detach report error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};
