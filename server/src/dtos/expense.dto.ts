import { z } from 'zod';

export const purchaseItemInputSchema = z.object({
  itemName: z.string().trim().min(1, 'Item name is required').max(140),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  unitPrice: z.number().min(0, 'Unit price cannot be negative'),
  addToInventory: z.boolean().optional(),
  inventoryMode: z.enum(['NEW', 'EXISTING', 'NEW_VARIANT']).optional(),
  productId: z.string().trim().optional(),
  variantId: z.string().trim().optional(),
  categoryId: z.string().trim().optional(),
  brand: z.string().trim().max(80).optional(),
  sellingPrice: z.number().min(0, 'Selling price cannot be negative').optional(),
  fit: z.string().trim().max(40).optional(),
  size: z.string().trim().max(40).optional(),
  color: z.string().trim().max(40).optional(),
  barcode: z.string().trim().max(80).optional(),
});

export const createExpenseSchema = z
  .object({
    title: z.string().trim().min(2, 'Expense title is required').max(140),
    category: z.enum([
      'STOCK_PURCHASE',
      'ELECTRICITY',
      'RENT',
      'SALARY',
      'MAINTENANCE',
      'SPONSORSHIP',
      'OTHER',
    ]),
    amount: z.number().min(0).optional(),
    paidAmount: z.number().min(0).optional(),
    sponsorType: z.enum(['CASH', 'PRODUCT', 'BOTH']).optional(),
    sponsorCashAmount: z.number().min(0).optional(),
    paymentMethod: z.enum(['CASH', 'UPI']),
    expenseDate: z.string().optional(),
    supplierName: z.string().trim().max(120).optional(),
    paidTo: z.string().trim().max(120).optional(),
    items: z.array(purchaseItemInputSchema).optional(),
    productId: z.string().trim().optional(),
    variantId: z.string().trim().optional(),
    quantityAdded: z.number().int().min(0).optional(),
    notes: z.string().trim().max(300).optional(),
  })
  .refine(
    (data) =>
      (data.items && data.items.length > 0) || (typeof data.amount === 'number' && data.amount > 0),
    {
      message: 'Please add at least one purchased item or enter an amount greater than 0',
      path: ['amount'],
    }
  );

export const addPurchasePaymentSchema = z.object({
  amount: z.number().positive('Payment amount must be greater than 0'),
  paymentMethod: z.enum(['CASH', 'UPI']),
  paidAt: z.string().optional(),
  note: z.string().trim().max(240).optional(),
});

export const returnPurchaseItemSchema = z.object({
  itemIndex: z.number().int().min(0),
  quantity: z.number().int().min(1, 'Return quantity must be at least 1'),
  reason: z.string().trim().min(2, 'Return reason is required').max(240),
});

export const softDeleteExpenseSchema = z.object({
  reason: z.string().trim().min(2, 'Reason is required').max(240).default('Marked as deleted'),
});

export const editExpenseItemSchema = z.object({
  itemName: z.string().trim().min(1, 'Item name is required').max(140),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  unitPrice: z.number().min(0, 'Unit price cannot be negative'),
});

export const updateExpenseSchema = z.object({
  title: z.string().trim().min(2, 'Expense title is required').max(140).optional(),
  category: z
    .enum(['ELECTRICITY', 'RENT', 'SALARY', 'MAINTENANCE', 'SPONSORSHIP', 'OTHER'])
    .optional(),
  amount: z.number().min(0).optional(),
  sponsorCashAmount: z.number().min(0).optional(),
  paymentMethod: z.enum(['CASH', 'UPI']).optional(),
  expenseDate: z.string().optional(),
  supplierName: z.string().trim().max(120).optional(),
  paidTo: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(300).optional(),
  items: z.array(editExpenseItemSchema).optional(),
});

export type CreateExpenseDto = z.infer<typeof createExpenseSchema>;
export type AddPurchasePaymentDto = z.infer<typeof addPurchasePaymentSchema>;
export type ReturnPurchaseItemDto = z.infer<typeof returnPurchaseItemSchema>;
export type SoftDeleteExpenseDto = z.infer<typeof softDeleteExpenseSchema>;
export type UpdateExpenseDto = z.infer<typeof updateExpenseSchema>;
