import mongoose, { Schema, Document, Types } from 'mongoose';
import { IProductVariant } from '../types/domain.types';

export interface VariantDocument extends Omit<IProductVariant, '_id' | 'productId' | 'createdBy'>, Document {
  productId: Types.ObjectId;
  createdBy: Types.ObjectId;
}

const variantSchema = new Schema<VariantDocument>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: { type: String, required: true, unique: true, trim: true, uppercase: true },
    barcode: { type: String, trim: true, sparse: true, unique: true },
    variantLabel: { type: String, required: true, trim: true },
    attributes: {
      type: Map,
      of: String,
      default: {},
    },
    costPrice: { type: Number, required: true, min: 0, default: 0 },
    mrp: { type: Number, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    stockQty: { type: Number, required: true, min: 0, default: 0 },
    damagedQty: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, required: true, min: 0, default: 5 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
  },
  { timestamps: true }
);

variantSchema.index({ productId: 1, isActive: 1 });
variantSchema.index({ variantLabel: 'text', sku: 'text' });

export const VariantModel = mongoose.model<VariantDocument>('ProductVariant', variantSchema);
