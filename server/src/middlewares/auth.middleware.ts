import { NextFunction, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AuthenticatedOwner, AuthenticatedRequest } from '../types/express.types';
import { UnauthorizedError } from '../utils/appError';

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
    const decoded = jwt.verify(token, env.jwtSecret) as AuthenticatedOwner;
    req.owner = {
      id: decoded.id,
      name: decoded.name,
      email: decoded.email,
    };
    next();
  } catch {
    throw new UnauthorizedError('Session expired or invalid token');
  }
}
