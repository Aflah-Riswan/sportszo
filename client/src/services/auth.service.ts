import { LoginDto } from '../dtos';
import { Owner } from '../types';
import { apiRequest } from './api.client';

export const authApi = {
  login: (dto: LoginDto) =>
    apiRequest<{ token: string; owner: Owner }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  me: () => apiRequest<Owner>('/auth/me'),
  listOwners: () => apiRequest<Owner[]>('/auth/owners'),
  createOwner: (data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    role?: 'ADMIN' | 'STAFF';
  }) =>
    apiRequest<Owner>('/auth/owners', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateOwner: (
    id: string,
    data: {
      name?: string;
      email?: string;
      phone?: string;
      role?: 'ADMIN' | 'STAFF';
      newPassword?: string;
      isActive?: boolean;
    }
  ) =>
    apiRequest<Owner>(`/auth/owners/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteOwner: (id: string) =>
    apiRequest<void>(`/auth/owners/${id}`, {
      method: 'DELETE',
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<void>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};
