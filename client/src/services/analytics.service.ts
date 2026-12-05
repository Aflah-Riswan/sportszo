import { DashboardMetrics, ShopSettings } from '../types';
import { UpdateSettingsDto } from '../dtos';
import { apiRequest } from './api.client';

export const analyticsApi = {
  getDashboard: (startDate?: string, endDate?: string) => {
    const qs = new URLSearchParams();
    if (startDate) qs.set('startDate', startDate);
    if (endDate) qs.set('endDate', endDate);
    return apiRequest<DashboardMetrics>(`/analytics/dashboard?${qs.toString()}`);
  },
};

export const settingsApi = {
  getSettings: () => apiRequest<ShopSettings>('/settings'),
  updateSettings: (dto: UpdateSettingsDto) =>
    apiRequest<ShopSettings>('/settings', {
      method: 'PUT',
      body: JSON.stringify(dto),
    }),
};
