import mongoose, { Schema, Document, Types } from 'mongoose';
import { IExpense } from '../types/domain.types';

export interface ExpenseDocument
  extends Omit<IExpense, '_id' | 'recordedBy' | 'productId' | 'variantId'>,
    Document {
  recordedBy: Types.ObjectId;
  productId?: Types.ObjectId;
  variantId?: Types.ObjectId;
}

const expenseSchema = new Schema<ExpenseDocument>(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['STOCK_PURCHASE', 'OTHER'],
      required: true,
    },
    amount: { type: Number, required: true, min: 0.01 },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'UPI'],
      required: true,
    },
    expenseDate: { type: Date, required: true, default: Date.now },
    supplierName: { type: String, trim: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product' },
    variantId: { type: Schema.Types.ObjectId, ref: 'ProductVariant' },
    productName: { type: String, trim: true },
    variantLabel: { type: String, trim: true },
    quantityAdded: { type: Number, min: 0 },
    notes: { type: String, trim: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
    recordedByName: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

expenseSchema.index({ expenseDate: -1 });
expenseSchema.index({ category: 1, expenseDate: -1 });

export const ExpenseModel = mongoose.model<ExpenseDocument>('Expense', expenseSchema);
