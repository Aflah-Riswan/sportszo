import {
  AddPurchasePaymentDto,
  CreateExpenseDto,
  ReturnPurchaseItemDto,
  UpdateExpenseDto,
} from '../dtos';
import { Expense, ExpenseCategory, ExpenseSummary } from '../types';
import { apiRequest } from './api.client';

export const expenseApi = {
  list: (params: {
    category?: ExpenseCategory | '';
    categoryGroup?: 'PURCHASES' | 'SHOP_EXPENSES';
    paymentMethod?: 'CASH' | 'UPI' | '';
    supplierName?: string;
    paymentStatus?: 'PAID' | 'PENDING' | 'PARTIAL' | 'UNPAID' | '';
    includeDeleted?: boolean;
    startDate?: string;
    endDate?: string;
    search?: string;
    limit?: number;
  } = {}) => {
    const qs = new URLSearchParams();
    if (params.category) qs.set('category', params.category);
    if (params.categoryGroup) qs.set('categoryGroup', params.categoryGroup);
    if (params.paymentMethod) qs.set('paymentMethod', params.paymentMethod);
    if (params.supplierName) qs.set('supplierName', params.supplierName);
    if (params.paymentStatus) qs.set('paymentStatus', params.paymentStatus);
    if (params.includeDeleted) qs.set('includeDeleted', 'true');
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    if (params.search) qs.set('search', params.search);
    if (params.limit) qs.set('limit', String(params.limit));

    return apiRequest<{
      expenses: {
        items: Expense[];
        meta: { total: number; page: number; limit: number; totalPages: number };
      };
      summary: ExpenseSummary;
    }>(`/expenses?${qs.toString()}`);
  },

  create: (dto: CreateExpenseDto) =>
    apiRequest<Expense>('/expenses', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  addPayment: (id: string, dto: AddPurchasePaymentDto) =>
    apiRequest<Expense>(`/expenses/${id}/payments`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  returnItem: (id: string, dto: ReturnPurchaseItemDto) =>
    apiRequest<Expense>(`/expenses/${id}/returns`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  softDelete: (id: string, reason: string) =>
    apiRequest<Expense>(`/expenses/${id}/delete`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  update: (id: string, dto: UpdateExpenseDto) =>
    apiRequest<Expense>(`/expenses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),
};
