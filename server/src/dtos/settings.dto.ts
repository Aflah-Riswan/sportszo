import { z } from 'zod';

export const updateSettingsSchema = z.object({
  shopName: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().max(160).optional(),
  address: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(30).optional(),
  upiId: z.string().trim().max(100).optional(),
  upiPayeeName: z.string().trim().max(100).optional(),
  defaultPrintFormat: z.enum(['THERMAL_80MM', 'THERMAL_58MM', 'A4', 'A5']).optional(),
  defaultSellingPricePercent: z.number().min(0).max(90).optional(),
  receiptFooterNote: z.string().trim().max(240).optional(),
});

export type UpdateSettingsDto = z.infer<typeof updateSettingsSchema>;
