import type { Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../utils/prisma';

export const login = async (req: Request, res: Response) => {
  const { email, password } = req.body as { email: string; password: string };
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    const secret = process.env.JWT_SECRET || 'dev-secret-change-me';
    const token = jwt.sign({ sub: user.id, role: user.role }, secret, { expiresIn: '7d' });
    const roleMap: Record<UserRole, string> = {
      CITIZEN: 'citizen',
      ADMIN: 'admin',
      STAFF: 'department_staff',
    };
    return res.json({ token, role: roleMap[user.role] });
  } catch (e) {
    console.error('Login error:', e);
    return res.status(500).json({ error: 'Login failed' });
  }
};

export const register = async (req: Request, res: Response) => {
  const { email, password, name, role } = req.body as { email: string; password: string; name: string; role?: UserRole };
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ error: 'Email already registered' });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({ data: { email, passwordHash, name, role: (role as UserRole) ?? UserRole.CITIZEN } });
    res.json({ id: user.id, email: user.email, name: user.name, role: user.role });
  } catch (e) {
    res.status(400).json({ error: 'Registration failed' });
  }
};

export const signup = async (req: Request, res: Response) => {
  const { email, password, name, role } = req.body as { email: string; password: string; name: string; role?: UserRole };
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ error: 'Email already registered' });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({ data: { email, passwordHash, name, role: (role as UserRole) ?? UserRole.CITIZEN } });
    return res.status(201).json({ id: user.id, role: user.role });
  } catch (e) {
    return res.status(400).json({ error: 'Signup failed' });
  }
};
