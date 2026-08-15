import type { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { getIO } from '../socket';

import { StorageService } from '../services/storage.service';

export const legacyCreateReport = async (req: Request, res: Response) => {
  try {
    const { citizenId, title, description, category, latitude, longitude, address } = req.body;
    let mediaUrl: string | undefined;
    if (req.file) {
      mediaUrl = await StorageService.uploadFile(req.file);
    }
    const report = await prisma.report.create({
      data: {
        citizenId,
        title,
        description,
        category,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        address,
        mediaUrl,
      },
    });
    getIO().to('admin').to('staff').emit('report:new', report);
    res.status(201).json(report);
  } catch (e) {
    res.status(400).json({ error: 'Failed to create report' });
  }
};

export const legacyListReports = async (_req: Request, res: Response) => {
  const reports = await prisma.report.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(reports);
};

export const legacyPatchReportStatus = async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    const updated = await prisma.report.update({
      where: { id },
      data: { status },
      include: { assignments: true }
    });
    
    getIO().to(`user_${updated.citizenId}`).emit('report:update', updated);
    getIO().to('admin').emit('report:update', updated);
    
    const assignment = updated.assignments?.[0];
    if (assignment) {
      getIO().to(`department_${assignment.departmentId}`).emit('report:update', updated);
    } else {
      getIO().to('staff').emit('report:update', updated);
    }

    res.json(updated);
  } catch (e) {
    res.status(400).json({ error: 'Failed to update status' });
  }
};

export const legacyCreateAssignment = async (req: Request, res: Response) => {
  const { reportId, departmentId, assigneeId, priority, notes } = req.body;
  try {
    const assignment = await prisma.taskAssignment.create({
      data: { reportId, departmentId, assigneeId, priority, notes },
    });
    res.status(201).json(assignment);
  } catch (e) {
    res.status(400).json({ error: 'Failed to create assignment' });
  }
};
