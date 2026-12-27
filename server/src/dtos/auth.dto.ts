import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export const createOwnerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(6, 'Initial password must be at least 6 characters'),
  phone: z.string().trim().max(25).optional(),
  role: z.enum(['ADMIN', 'STAFF']).default('ADMIN'),
});

export const updateOwnerSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phone: z.string().trim().max(25).optional(),
  role: z.enum(['ADMIN', 'STAFF']).optional(),
  newPassword: z.string().min(6).optional(),
  isActive: z.boolean().optional(),
});

export type LoginDto = z.infer<typeof loginSchema>;
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
export type CreateOwnerDto = z.infer<typeof createOwnerSchema>;
export type UpdateOwnerDto = z.infer<typeof updateOwnerSchema>;

export interface OwnerPublicDto {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'ADMIN' | 'STAFF';
  isActive: boolean;
}

export interface AuthResponseDto {
  token: string;
  owner: OwnerPublicDto;
}
