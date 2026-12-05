import mongoose, { Schema, Document } from 'mongoose';
import { ICategory } from '../types/domain.types';

export interface CategoryDocument extends Omit<ICategory, '_id'>, Document {}

const categorySchema = new Schema<CategoryDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

categorySchema.index({ displayOrder: 1, name: 1 });

export const CategoryModel = mongoose.model<CategoryDocument>('Category', categorySchema);
