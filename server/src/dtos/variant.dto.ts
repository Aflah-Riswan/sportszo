import { z } from 'zod';
import { variantAttributesSchema } from './product.dto';

export const createVariantSchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required'),
  sku: z.string().trim().max(60).optional(),
  barcode: z.string().trim().max(80).optional(),
  variantLabel: z.string().trim().max(120).optional(),
  attributes: variantAttributesSchema.default({}),
  costPrice: z.number().min(0).default(0),
  mrp: z.number().min(0).optional(),
  sellingPrice: z.number().min(0, 'Selling price must be non-negative'),
  stockQty: z.number().int().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(5),
});

export const updateVariantSchema = z.object({
  sku: z.string().trim().min(1).max(60).optional(),
  barcode: z.string().trim().max(80).optional().or(z.literal('')),
  variantLabel: z.string().trim().min(1).max(120).optional(),
  attributes: variantAttributesSchema.optional(),
  costPrice: z.number().min(0).optional(),
  mrp: z.number().min(0).optional(),
  sellingPrice: z.number().min(0).optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export const adjustStockSchema = z.object({
  type: z.enum(['IN', 'OUT', 'ADJUSTMENT']),
  quantity: z.number().int().refine((v) => v !== 0, 'Quantity cannot be zero'),
  reason: z.string().trim().max(240).optional(),
});

export const markDamagedSchema = z.object({
  quantity: z.number().int().min(1, 'Damaged quantity must be at least 1'),
  reason: z.string().trim().min(2, 'Reason is required').max(240),
});

export type CreateVariantDto = z.infer<typeof createVariantSchema>;
export type UpdateVariantDto = z.infer<typeof updateVariantSchema>;
export type AdjustStockDto = z.infer<typeof adjustStockSchema>;
export type MarkDamagedDto = z.infer<typeof markDamagedSchema>;
