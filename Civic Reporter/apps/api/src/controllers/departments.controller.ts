import type { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { getUser } from '../middleware/auth';

export const listDepartments = async (req: Request, res: Response) => {
  try {
    const departments = await prisma.department.findMany({
      orderBy: { name: 'asc' },
    });
    return res.json({ data: { departments } });
  } catch (e: any) {
    console.error('Get departments error:', e);
    return res.status(500).json({ error: 'Failed to fetch departments' });
  }
};

export const createDepartment = async (req: Request, res: Response) => {
  try {
    if (getUser(req).role !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    const { name, categories } = req.body as { name: string; categories?: string[] };
    if (!name) return res.status(400).json({ error: 'Department name is required' });
    const existing = await prisma.department.findUnique({ where: { name } });
    if (existing) return res.status(409).json({ error: 'Department already exists' });
    const department = await prisma.department.create({
      data: { name, categories: categories ?? [] },
    });
    return res.status(201).json({ data: { department } });
  } catch (e: any) {
    console.error('Create department error:', e);
    return res.status(500).json({ error: 'Failed to create department' });
  }
};
