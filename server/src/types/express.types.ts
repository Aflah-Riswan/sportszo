import { Request } from 'express';
import { UserRole } from './domain.types';

export interface AuthenticatedOwner {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  owner?: AuthenticatedOwner;
}
