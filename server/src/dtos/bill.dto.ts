import { z } from 'zod';

export const billItemInputSchema = z.object({
  productId: z.string().trim().optional(),
  variantId: z.string().trim().optional(),
  productName: z.string().trim().min(1, 'Item name is required').max(140),
  variantLabel: z.string().trim().max(120).default('Standard'),
  sku: z.string().trim().max(60).optional(),
  barcode: z.string().trim().max(80).optional(),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  unitPrice: z.number().min(0, 'Unit price cannot be negative'),
  costPrice: z.number().min(0).optional(),
  itemDiscount: z.number().min(0).default(0),
  isCustomItem: z.boolean().default(false),
  customNote: z.string().trim().max(240).optional(),
});

export const paymentBreakdownSchema = z.object({
  cashAmount: z.number().min(0).default(0),
  upiAmount: z.number().min(0).default(0),
  bankAmount: z.number().min(0).default(0),
  careOfAmount: z.number().min(0).default(0),
  upiId: z.string().trim().max(120).optional(),
  referenceId: z.string().trim().max(100).optional(),
});

export const createBillSchema = z
  .object({
    items: z.array(billItemInputSchema).min(1, 'At least one item is required in the bill'),
    billDiscount: z.number().min(0).default(0),
    paymentMethod: z.enum(['CASH', 'UPI', 'CARE_OF', 'SPLIT']),
    paymentBreakdown: paymentBreakdownSchema,
    careOfOwnerId: z.string().trim().optional(),
    careOfOwnerName: z.string().trim().max(100).optional(),
    customerName: z.string().trim().max(100).optional(),
    customerPhone: z.string().trim().max(20).optional(),
    notes: z.string().trim().max(300).optional(),
  })
  .refine(
    (data) => data.paymentMethod !== 'CARE_OF' || Boolean(data.careOfOwnerName?.trim()),
    {
      message: 'Care Of name is required',
      path: ['careOfOwnerName'],
    }
  )
  .refine(
    (data) =>
      data.paymentMethod !== 'SPLIT' ||
      ((data.paymentBreakdown.cashAmount ?? 0) > 0 && (data.paymentBreakdown.upiAmount ?? 0) > 0),
    {
      message: 'For Split payment, both Hand Cash and GPay/QR amounts must be greater than 0',
      path: ['paymentBreakdown'],
    }
  );

export const settleCareOfSchema = z
  .object({
    settledMethod: z.enum(['CASH', 'UPI', 'SPLIT']),
    cashAmount: z.number().min(0).optional(),
    upiAmount: z.number().min(0).optional(),
    upiId: z.string().trim().max(120).optional(),
    referenceId: z.string().trim().max(100).optional(),
  })
  .refine(
    (data) =>
      data.settledMethod !== 'SPLIT' ||
      ((data.cashAmount ?? 0) > 0 && (data.upiAmount ?? 0) > 0),
    {
      message: 'For Split settlement, both Hand Cash and GPay amounts must be greater than 0',
      path: ['cashAmount'],
    }
  );

export const voidBillSchema = z.object({
  reason: z.string().trim().min(3, 'Void reason is required').max(240),
});

export const recordCustomerReturnSchema = z.object({
  itemIndex: z.number().int().min(0),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  condition: z.enum(['DAMAGED', 'GOOD']),
  resolution: z.enum(['EXCHANGE', 'REFUND']),
  refundAmount: z.number().min(0).default(0),
  reason: z.string().trim().min(2, 'Reason is required').max(240),
});

export const updateBillSchema = createBillSchema;

export type CreateBillDto = z.infer<typeof createBillSchema>;
export type UpdateBillDto = CreateBillDto;
export type SettleCareOfDto = z.infer<typeof settleCareOfSchema>;
export type VoidBillDto = z.infer<typeof voidBillSchema>;
export type RecordCustomerReturnDto = z.infer<typeof recordCustomerReturnSchema>;
