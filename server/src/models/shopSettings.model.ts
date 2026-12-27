import mongoose, { Schema, Document } from 'mongoose';
import { IShopSettings } from '../types/domain.types';

export interface ShopSettingsDocument extends Omit<IShopSettings, '_id'>, Document {}

const shopSettingsSchema = new Schema<ShopSettingsDocument>(
  {
    shopName: { type: String, required: true, default: 'Sportzo' },
    tagline: { type: String, default: 'Sports Apparel, Footwear & Sports Gear' },
    address: { type: String, default: 'Main Market Road, City Center' },
    phone: { type: String, default: '+91 98765 43210' },
    upiId: { type: String, default: '' },
    upiPayeeName: { type: String, default: 'Sportzo' },
    currencySymbol: { type: String, default: '₹' },
    currencyCode: { type: String, default: 'INR' },
    defaultPrintFormat: {
      type: String,
      enum: ['THERMAL_80MM', 'THERMAL_58MM', 'A4', 'A5'],
      default: 'THERMAL_80MM',
    },
    defaultSellingPricePercent: {
      type: Number,
      min: 0,
      max: 90,
      default: 10,
    },
    receiptFooterNote: {
      type: String,
      default: 'Thank you for shopping with us! Exchange within 7 days with bill.',
    },
    updatedBy: { type: String },
  },
  { timestamps: true }
);

export const ShopSettingsModel = mongoose.model<ShopSettingsDocument>(
  'ShopSettings',
  shopSettingsSchema
);
