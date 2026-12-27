import { DashboardMetrics, ProfitSummaryReport, ShopSettings } from '../types';
import { UpdateSettingsDto } from '../dtos';
import { apiRequest } from './api.client';

export const analyticsApi = {
  getDashboard: (startDate?: string, endDate?: string) => {
    const qs = new URLSearchParams();
    if (startDate) qs.set('startDate', startDate);
    if (endDate) qs.set('endDate', endDate);
    return apiRequest<DashboardMetrics>(`/analytics/dashboard?${qs.toString()}`);
  },
  getProfitSummary: (params: {
    startDate?: string;
    endDate?: string;
    categoryId?: string;
    productId?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    if (params.categoryId) qs.set('categoryId', params.categoryId);
    if (params.productId) qs.set('productId', params.productId);
    if (params.search) qs.set('search', params.search);
    return apiRequest<ProfitSummaryReport>(`/analytics/profit-summary?${qs.toString()}`);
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
