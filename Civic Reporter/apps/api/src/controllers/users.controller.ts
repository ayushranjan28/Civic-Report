import type { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { UserRole } from '@prisma/client';

export const listUsers = async (req: Request, res: Response) => {
  try {
    const { role } = req.query;
    const where: any = {};
    
    if (role) {
      if (['CITIZEN', 'STAFF', 'ADMIN'].includes(role as string)) {
        where.role = role as UserRole;
      }
    }
    
    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true
      },
      orderBy: { name: 'asc' }
    });
    
    res.json({ data: { users } });
  } catch (e: any) {
    console.error('Failed to fetch users:', e);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
};
