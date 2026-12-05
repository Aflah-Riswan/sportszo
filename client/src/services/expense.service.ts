import { CreateExpenseDto } from '../dtos';
import { Expense, ExpenseCategory, ExpenseSummary } from '../types';
import { apiRequest } from './api.client';

export const expenseApi = {
  list: (params: {
    category?: ExpenseCategory | '';
    paymentMethod?: 'CASH' | 'UPI' | '';
    startDate?: string;
    endDate?: string;
    search?: string;
    limit?: number;
  } = {}) => {
    const qs = new URLSearchParams();
    if (params.category) qs.set('category', params.category);
    if (params.paymentMethod) qs.set('paymentMethod', params.paymentMethod);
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

  remove: (id: string) =>
    apiRequest<void>(`/expenses/${id}`, {
      method: 'DELETE',
    }),
};
