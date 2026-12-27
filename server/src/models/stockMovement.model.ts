import mongoose, { Schema, Document, Types } from 'mongoose';
import { IStockMovement } from '../types/domain.types';

export interface StockMovementDocument
  extends Omit<IStockMovement, '_id' | 'variantId' | 'productId' | 'referenceBillId' | 'performedBy'>,
    Document {
  variantId: Types.ObjectId;
  productId: Types.ObjectId;
  referenceBillId?: Types.ObjectId;
  performedBy: Types.ObjectId;
}

const stockMovementSchema = new Schema<StockMovementDocument>(
  {
    variantId: { type: Schema.Types.ObjectId, ref: 'ProductVariant', required: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    type: {
      type: String,
      enum: [
        'IN',
        'OUT',
        'ADJUSTMENT',
        'SALE',
        'VOID_RETURN',
        'DAMAGED',
        'SELLER_RETURN',
        'CUSTOMER_RETURN',
        'SPONSORSHIP',
      ],
      required: true,
    },
    quantityChange: { type: Number, required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    reason: { type: String, trim: true },
    referenceBillId: { type: Schema.Types.ObjectId, ref: 'Bill' },
    performedBy: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
    performedByName: { type: String, required: true, trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

stockMovementSchema.index({ variantId: 1, createdAt: -1 });

export const StockMovementModel = mongoose.model<StockMovementDocument>(
  'StockMovement',
  stockMovementSchema
);
