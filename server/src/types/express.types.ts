import { Request } from 'express';

export interface AuthenticatedOwner {
  id: string;
  name: string;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  owner?: AuthenticatedOwner;
}
