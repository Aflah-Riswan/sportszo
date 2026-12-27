import { CreateBillDto, RecordCustomerReturnDto } from '../dtos';
import { Bill, PaymentChannelSummary, PaymentMethod } from '../types';
import { apiRequest } from './api.client';

export const billApi = {
  createBill: (dto: CreateBillDto) =>
    apiRequest<Bill>('/bills', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  listBills: (params: {
    paymentMethod?: PaymentMethod | '';
    ownerId?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    includeVoided?: boolean;
    page?: number;
    limit?: number;
  } = {}) => {
    const qs = new URLSearchParams();
    if (params.paymentMethod) qs.set('paymentMethod', params.paymentMethod);
    if (params.ownerId) qs.set('ownerId', params.ownerId);
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    if (params.search) qs.set('search', params.search);
    if (params.includeVoided) qs.set('includeVoided', 'true');
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));

    return apiRequest<{
      bills: {
        items: Bill[];
        meta: { total: number; page: number; limit: number; totalPages: number };
      };
      summary: PaymentChannelSummary;
    }>(`/bills?${qs.toString()}`);
  },

  getBill: (id: string) => apiRequest<Bill>(`/bills/${id}`),

  updateBill: (id: string, dto: CreateBillDto) =>
    apiRequest<Bill>(`/bills/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),

  settleCareOf: (
    id: string,
    settledMethod: 'CASH' | 'UPI' | 'SPLIT',
    referenceId?: string,
    upiId?: string,
    cashAmount?: number,
    upiAmount?: number
  ) =>
    apiRequest<Bill>(`/bills/${id}/settle`, {
      method: 'POST',
      body: JSON.stringify({
        settledMethod,
        referenceId,
        upiId,
        cashAmount,
        upiAmount,
      }),
    }),

  recordCustomerReturn: (id: string, dto: RecordCustomerReturnDto) =>
    apiRequest<Bill>(`/bills/${id}/customer-return`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  voidBill: (id: string, reason: string) =>
    apiRequest<Bill>(`/bills/${id}/void`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
};
