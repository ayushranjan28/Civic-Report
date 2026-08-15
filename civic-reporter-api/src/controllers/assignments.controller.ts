import type { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { getUser } from '../middleware/auth';
import { getIO } from '../socket';

export const listAssignments = async (req: Request, res: Response) => {
  try {
    const { departmentId, assigneeId } = req.query;
    const where: any = {};
    if (departmentId) where.departmentId = departmentId;
    if (assigneeId) {
      if (assigneeId === 'unassigned') where.assigneeId = null;
      else where.assigneeId = assigneeId;
    }

    const assignments = await prisma.taskAssignment.findMany({
      where,
      include: {
        report: { select: { id: true, title: true, description: true, mediaUrl: true, category: true, status: true, createdAt: true } },
        assignee: { select: { id: true, name: true, email: true } },
        department: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ data: { assignments } });
  } catch (e: any) {
    console.error('Failed to fetch assignments:', e);
    res.status(400).json({ error: 'Failed to fetch assignments' });
  }
};

export const createAssignment = async (req: Request, res: Response) => {
  try {
    if (getUser(req).role === 'CITIZEN') {
      return res.status(403).json({ error: 'Not authorized to create assignments' });
    }
    const { reportId, departmentId, assigneeId, priority, notes } = req.body as {
      reportId: string;
      departmentId: string;
      assigneeId?: string;
      priority?: number;
      notes?: string;
    };
    if (!reportId || !departmentId) {
      return res.status(400).json({ error: 'reportId and departmentId are required' });
    }
    // Verify report and department exist
    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) return res.status(404).json({ error: 'Report not found' });
    const dept = await prisma.department.findUnique({ where: { id: departmentId } });
    if (!dept) return res.status(404).json({ error: 'Department not found' });

    const assignment = await prisma.taskAssignment.create({
      data: {
        reportId,
        departmentId,
        assigneeId: assigneeId || undefined,
        priority: priority ?? 3,
        notes: notes || undefined,
      },
      include: {
        report: { select: { id: true, title: true, category: true, status: true } },
        department: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true, email: true } },
      },
    });

    // Update report status to ACKNOWLEDGED when first assigned
    if (report.status === 'SUBMITTED') {
      await prisma.report.update({ where: { id: reportId }, data: { status: 'ACKNOWLEDGED' } });
    }

    const io = getIO();
    io.to('admin').to(`department_${departmentId}`).emit('assignment:update', assignment);
    
    const updatedReport = { ...report, status: 'ACKNOWLEDGED' };
    io.to(`user_${report.citizenId}`).emit('report:update', updatedReport);
    io.to('admin').to(`department_${departmentId}`).emit('report:update', updatedReport);

    return res.status(201).json({ data: { assignment } });
  } catch (e: any) {
    console.error('Create assignment error:', e);
    if (e.code === 'P2002') {
      return res.status(409).json({ error: 'Assignment already exists for this report and department' });
    }
    res.status(400).json({ error: 'Failed to create assignment', details: e.message });
  }
};

export const updateAssignment = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { priority, assigneeId, notes } = req.body;
    const updateData: any = {};
    
    if (priority !== undefined) updateData.priority = parseInt(priority);
    if (assigneeId !== undefined) updateData.assigneeId = assigneeId;
    if (notes !== undefined) updateData.notes = notes;
    
    const updated = await prisma.taskAssignment.update({ 
      where: { id }, 
      data: updateData,
      include: { report: true, assignee: { select: { name: true, email: true } } }
    });
    
    getIO().to('admin').to(`department_${updated.departmentId}`).emit('assignment:update', updated);
    res.json({ data: { assignment: updated } });
  } catch (e: any) {
    console.error('Assignment update error:', e);
    if (e.code === 'P2025') {
      return res.status(404).json({ error: 'Assignment not found' });
    }
    res.status(400).json({ error: 'Failed to update assignment', details: e.message });
  }
};
