// Augment Express Request to include the JWT-decoded user attached by authenticateToken middleware.
// This avoids having to type every route handler's `req` parameter as `any`.

import { Request } from 'express';

declare global {
  namespace Express {
    interface Request {
      user?: {
        sub: string;
        role: string;
        iat?: number;
        exp?: number;
      };
    }
  }
}

export {};
