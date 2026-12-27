import { NextFunction, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AuthenticatedOwner, AuthenticatedRequest } from '../types/express.types';
import { ForbiddenError, UnauthorizedError } from '../utils/appError';

export function authenticateOwner(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or invalid authorization token');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new UnauthorizedError('Missing authorization token');
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as Partial<AuthenticatedOwner>;
    if (!decoded.id || !decoded.email || !decoded.name) {
      throw new UnauthorizedError('Session expired or invalid token');
    }
    req.owner = {
      id: decoded.id,
      name: decoded.name,
      email: decoded.email,
      role: decoded.role === 'STAFF' ? 'STAFF' : 'ADMIN',
    };
    next();
  } catch {
    throw new UnauthorizedError('Session expired or invalid token');
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.owner || req.owner.role !== 'ADMIN') {
    throw new ForbiddenError('Only Admin accounts can perform this action');
  }
  next();
}
