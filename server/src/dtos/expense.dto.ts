import { z } from 'zod';

export const createExpenseSchema = z.object({
  title: z.string().trim().min(2, 'Expense title is required').max(140),
  category: z.enum(['STOCK_PURCHASE', 'OTHER']),
  amount: z.number().positive('Amount must be greater than 0'),
  paymentMethod: z.enum(['CASH', 'UPI']),
  expenseDate: z.string().optional(),
  supplierName: z.string().trim().max(120).optional(),
  productId: z.string().trim().optional(),
  variantId: z.string().trim().optional(),
  quantityAdded: z.number().int().min(0).optional(),
  notes: z.string().trim().max(300).optional(),
});

export type CreateExpenseDto = z.infer<typeof createExpenseSchema>;
