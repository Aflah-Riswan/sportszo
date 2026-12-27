import { z } from 'zod';

export const variantAttributesSchema = z
  .object({
    size: z.string().trim().max(40).optional(),
    color: z.string().trim().max(40).optional(),
    fit: z.string().trim().max(40).optional(),
    material: z.string().trim().max(60).optional(),
  })
  .catchall(z.string().trim().max(60).optional());

export const initialVariantInputSchema = z.object({
  sku: z.string().trim().max(60).optional(),
  barcode: z.string().trim().max(80).optional(),
  variantLabel: z.string().trim().min(1).max(120).optional(),
  attributes: variantAttributesSchema.default({}),
  costPrice: z.number().min(0).default(0),
  mrp: z.number().min(0).optional(),
  sellingPrice: z.number().min(0, 'Selling price must be 0 or more'),
  stockQty: z.number().int().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(5),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required').max(120),
  categoryId: z.string().trim().min(1, 'Category is required'),
  brand: z.string().trim().max(80).optional(),
  supplierName: z.string().trim().max(120).optional(),
  description: z.string().trim().max(500).optional(),
  isCustomService: z.boolean().default(false),
  hasVariants: z.boolean().default(true),
  variants: z.array(initialVariantInputSchema).min(1, 'At least one variant/price entry is required'),
});

export const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  categoryId: z.string().trim().min(1).optional(),
  brand: z.string().trim().max(80).optional(),
  supplierName: z.string().trim().max(120).optional(),
  description: z.string().trim().max(500).optional(),
  isCustomService: z.boolean().optional(),
  hasVariants: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const quickRegisterBarcodeSchema = z.object({
  barcode: z.string().trim().min(1, 'Barcode is required').max(80),
  existingProductId: z.string().trim().optional(),
  productName: z.string().trim().min(2).max(120).optional(),
  categoryId: z.string().trim().optional(),
  brand: z.string().trim().max(80).optional(),
  supplierName: z.string().trim().max(120).optional(),
  attributes: variantAttributesSchema.default({}),
  variantLabel: z.string().trim().max(120).optional(),
  costPrice: z.number().min(0).default(0),
  mrp: z.number().min(0).optional(),
  sellingPrice: z.number().min(0, 'Selling price is required'),
  stockQty: z.number().int().min(0).default(1),
  lowStockThreshold: z.number().int().min(0).default(5),
});

export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
export type QuickRegisterBarcodeDto = z.infer<typeof quickRegisterBarcodeSchema>;
