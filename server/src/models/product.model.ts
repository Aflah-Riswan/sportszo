import mongoose, { Schema, Document, Types } from 'mongoose';
import { IProduct } from '../types/domain.types';

export interface ProductDocument
  extends Omit<IProduct, '_id' | 'categoryId' | 'createdBy' | 'deletedBy'>,
    Document {
  categoryId: Types.ObjectId;
  createdBy: Types.ObjectId;
  deletedBy?: Types.ObjectId;
}

const productSchema = new Schema<ProductDocument>(
  {
    name: { type: String, required: true, trim: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    brand: { type: String, trim: true },
    supplierName: { type: String, trim: true },
    description: { type: String, trim: true },
    isCustomService: { type: Boolean, default: false },
    hasVariants: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'Owner' },
    deletedByName: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', brand: 'text', supplierName: 'text', description: 'text' });
productSchema.index({ categoryId: 1, isActive: 1 });
productSchema.index({ supplierName: 1, isActive: 1 });

export const ProductModel = mongoose.model<ProductDocument>('Product', productSchema);
