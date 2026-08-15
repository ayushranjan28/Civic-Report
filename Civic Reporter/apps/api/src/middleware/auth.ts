import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

/**
 * Helper: safely extract req.user in authenticated routes.
 * authenticateToken middleware always sets req.user before the handler runs,
 * so the non-null assertion is safe here.
 */
export const getUser = (req: Request) => req.user!;

// JWT Auth Middleware
export const authenticateToken = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });
  
  const secret = process.env.JWT_SECRET || 'dev-secret-change-me';
  jwt.verify(token, secret, (err: any, decoded: any) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = decoded;
    next();
  });
};
