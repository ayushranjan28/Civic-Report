import type { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { getUser } from '../middleware/auth';
import { getIO } from '../socket';

import { StorageService } from '../services/storage.service';
import { processReportWithAI } from '../ai/classificationService';
import { clusterReport } from '../ai/clusteringService';
import { calculateClusterPriority } from '../ai/priorityEngine';
import { processVisionAI } from '../ai/vision/visionService';
import { evidenceFusion } from '../ai/fusionService';
import { weatherService } from '../external/weather';


export const createReport = async (req: Request, res: Response) => {
  try {
    const { description, category, location, address, latitude, longitude } = req.body;
    console.log('[DEBUG] createReport body:', req.body);
    
    let mediaUrl: string | undefined;
    if (req.file) {
      mediaUrl = await StorageService.uploadFile(req.file);
    }

    // Parse location robustly
    let lat = 0, lng = 0;
    if (latitude !== undefined && longitude !== undefined) {
      lat = parseFloat(latitude) || 0;
      lng = parseFloat(longitude) || 0;
    } else if (location) {
      try {
        const loc = typeof location === 'string' ? JSON.parse(location) : location;
        lat = parseFloat(loc.lat) || 0;
        lng = parseFloat(loc.long ?? loc.lng) || 0;
      } catch { /* ignore parse errors, default to 0,0 */ }
    }

    console.log('[DEBUG] createReport inserting into DB...');
    // Step 1: Save report immediately — citizen gets instant response
    const report = await prisma.report.create({
      data: {
        citizenId: getUser(req).sub,
        title: category,
        description,
        category,
        latitude: lat,
        longitude: lng,
        address: address || undefined,
        mediaUrl,
        status: 'SUBMITTED',
        aiAnalysisStatus: 'PENDING',
      },
    });
    console.log('[DEBUG] createReport inserted into DB:', report.id);
    
    // Notify admin and all staff queues
    getIO().to('admin').to('staff').emit('report:new', report);
    
    // Step 2: Return success immediately — AI runs in background
    res.status(201).json({ data: { report } });

    // Step 3: Fire-and-forget AI pipeline (never blocks response)
    (async () => {
      try {
        // 3a. AI Classification, Vision Processing & Weather (Parallel)
        const aiTasks: Promise<any>[] = [processReportWithAI(report.id, description)];
        
        // Also fire-and-forget weather fetch to populate the cache and generate risk signals (non-blocking)
        if (lat !== 0 || lng !== 0) {
          aiTasks.push(weatherService.getContext(lat, lng));
        }

        if (mediaUrl) {
          aiTasks.push(processVisionAI(report.id, mediaUrl));
        }
        await Promise.allSettled(aiTasks); // Using allSettled so weather failure doesn't break AI

        // 3b. Evidence Fusion (combines text and vision signals)
        await evidenceFusion(report.id);

        // 3c. Incident Clustering
        await clusterReport(report.id);

        // 3d. Priority Calculation (if cluster was assigned)
        const updated = await prisma.report.findUnique({
          where: { id: report.id },
          select: { clusterId: true },
        });
        if (updated?.clusterId) {
          await calculateClusterPriority(updated.clusterId);
        }

        // 3d. Emit AI completion event
        const enrichedReport = await prisma.report.findUnique({
          where: { id: report.id },
          include: {
            visionAnalysis: true,
            cluster: {
              select: {
                id: true,
                priorityScore: true,
                priorityLevel: true,
                priorityFactors: true,
                _count: { select: { reports: true } },
              },
            },
          },
        });
        if (enrichedReport) {
          getIO().to('admin').emit('report:evidence-fusion', enrichedReport);
          getIO().to('admin').emit('report:ai-analysis', enrichedReport);
        }
      } catch (aiError: any) {
        console.error(`[AI Pipeline] Background processing failed for report ${report.id}: ${aiError.message}`);
        // Report is already saved — this is purely informational
      }
    })();
  } catch (e: any) {
    console.error('Create report error:', e);
    res.status(400).json({ error: 'Failed to create report', details: e.message });
  }
};

export const listReports = async (req: Request, res: Response) => {
  try {
    const { status, category } = req.query;
    const where: any = {};
    if (status) where.status = status;
    if (category) where.category = category;
    
    const reports = await prisma.report.findMany({ 
      where,
      orderBy: { createdAt: 'desc' },
      include: { 
        citizen: { select: { name: true, email: true } },
        visionAnalysis: true 
      }
    });
    res.json({ data: { reports } });
  } catch (e) {
    res.status(400).json({ error: 'Failed to fetch reports' });
  }
};

export const getMyReports = async (req: Request, res: Response) => {
  try {
    const reports = await prisma.report.findMany({ 
      where: { citizenId: getUser(req).sub },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ data: { reports } });
  } catch (e) {
    console.error('Error fetching reports:', e);
    res.status(400).json({ error: 'Failed to fetch reports' });
  }
};

export const getUnassignedReports = async (req: Request, res: Response) => {
  try {
    const { departmentId } = req.query;
    if (!departmentId) {
      return res.status(400).json({ error: 'departmentId is required' });
    }
    
    // Get the department's categories
    const dept = await prisma.department.findUnique({
      where: { id: departmentId as string }
    });
    if (!dept) return res.status(404).json({ error: 'Department not found' });
    
    // Find reports that match category and have NO assignments at all
    const reports = await prisma.report.findMany({
      where: {
        category: { in: dept.categories },
        assignments: { none: {} }
      },
      orderBy: { createdAt: 'desc' },
      include: { citizen: { select: { name: true, email: true } } }
    });
    
    res.json({ data: { reports } });
  } catch (e) {
    console.error('Error fetching unassigned reports:', e);
    res.status(500).json({ error: 'Failed to fetch unassigned reports' });
  }
};

export const getReport = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const report = await prisma.report.findUnique({
      where: { id },
      include: {
        citizen: { select: { id: true, name: true, email: true } },
        visionAnalysis: true,
        assignments: {
          include: {
            department: { select: { id: true, name: true } },
            assignee:   { select: { id: true, name: true, email: true } },
          },
        },
        cluster: {
          select: {
            id: true,
            primaryCategory: true,
            status: true,
            priorityScore: true,
            priorityLevel: true,
            priorityFactors: true,
            _count: { select: { reports: true } },
          },
        },
      },
    });
    if (!report) return res.status(404).json({ error: 'Report not found' });
    // Citizens can only read their own reports; admins and staff can read all
    if (getUser(req).role === 'CITIZEN' && report.citizenId !== getUser(req).sub) {
      return res.status(403).json({ error: 'Not authorized' });
    }
    return res.json({ data: { report } });
  } catch (e: any) {
    console.error('Get report error:', e);
    return res.status(500).json({ error: 'Failed to fetch report' });
  }
};

export const updateReport = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, title, description, category, address } = req.body;
    const updateData: any = {};
    
    // Validate status if provided
    const validStatuses = ['SUBMITTED', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];
    if (status) {
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Valid values: ${validStatuses.join(', ')}` });
      }
      updateData.status = status;
    }
    
    // Allow updating other fields
    if (title) updateData.title = title;
    if (description) updateData.description = description;
    if (category) updateData.category = category;
    if (address) updateData.address = address;
    
    // Check if report exists and user has permission
    const existingReport = await prisma.report.findUnique({ where: { id } });
    if (!existingReport) {
      return res.status(404).json({ error: 'Report not found' });
    }
    
    // Allow admin/staff to update any report, citizens can only update their own
    if (getUser(req).role !== 'ADMIN' && getUser(req).role !== 'STAFF' && existingReport.citizenId !== getUser(req).sub) {
      return res.status(403).json({ error: 'Not authorized to update this report' });
    }
    
    const updated = await prisma.report.update({ 
      where: { id }, 
      data: updateData,
      include: { assignments: true }
    });

    // Notify citizen (if they are online and looking at their reports)
    getIO().to(`user_${updated.citizenId}`).emit('report:update', updated);
    // Notify admin
    getIO().to('admin').emit('report:update', updated);
    // Notify assigned department staff
    const assignment = updated.assignments?.[0];
    if (assignment) {
      getIO().to(`department_${assignment.departmentId}`).emit('report:update', updated);
    } else {
      // If unassigned, notify all staff just in case
      getIO().to('staff').emit('report:update', updated);
    }
    
    res.json({ data: { report: updated } });
  } catch (e: any) {
    console.error('Report update error:', e);
    if (e.code === 'P2025') {
      return res.status(404).json({ error: 'Report not found' });
    }
    res.status(400).json({ error: 'Failed to update report', details: e.message });
  }
};
