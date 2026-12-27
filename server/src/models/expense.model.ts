import mongoose, { Schema, Document, Types } from 'mongoose';
import { IExpense, IPurchasePayment } from '../types/domain.types';

export interface ExpenseDocument
  extends Omit<
      IExpense,
      '_id' | 'recordedBy' | 'deletedBy' | 'productId' | 'variantId' | 'payments'
    >,
    Document {
  recordedBy: Types.ObjectId;
  deletedBy?: Types.ObjectId;
  productId?: Types.ObjectId;
  variantId?: Types.ObjectId;
  payments?: Array<Omit<IPurchasePayment, 'recordedBy'> & { recordedBy: Types.ObjectId }>;
}

const purchaseItemSchema = new Schema(
  {
    itemName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    returnedQty: { type: Number, min: 0, default: 0 },
    returnedAmount: { type: Number, min: 0, default: 0 },
    productId: { type: Schema.Types.ObjectId, ref: 'Product' },
    variantId: { type: Schema.Types.ObjectId, ref: 'ProductVariant' },
  },
  { _id: false }
);

const purchasePaymentSchema = new Schema(
  {
    amount: { type: Number, required: true, min: 0.01 },
    paymentMethod: { type: String, enum: ['CASH', 'UPI'], required: true },
    paidAt: { type: Date, required: true, default: Date.now },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
    recordedByName: { type: String, required: true, trim: true },
    note: { type: String, trim: true },
  },
  { _id: false }
);

const sellerReturnSchema = new Schema(
  {
    itemIndex: { type: Number, required: true, min: 0 },
    itemName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    returnAmount: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, trim: true },
    returnedAt: { type: Date, required: true, default: Date.now },
    recordedByName: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const expenseSchema = new Schema<ExpenseDocument>(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        'STOCK_PURCHASE',
        'ELECTRICITY',
        'RENT',
        'SALARY',
        'MAINTENANCE',
        'SPONSORSHIP',
        'OTHER',
      ],
      required: true,
    },
    amount: { type: Number, required: true, min: 0 },
    grossAmount: { type: Number, min: 0 },
    totalAmount: { type: Number, min: 0 },
    paidAmount: { type: Number, min: 0, default: 0 },
    remainingAmount: { type: Number, min: 0, default: 0 },
    returnedAmount: { type: Number, min: 0, default: 0 },
    cashPaidAmount: { type: Number, min: 0, default: 0 },
    upiPaidAmount: { type: Number, min: 0, default: 0 },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'UPI'],
      required: true,
    },
    expenseDate: { type: Date, required: true, default: Date.now },
    supplierName: { type: String, trim: true },
    paidTo: { type: String, trim: true },
    sponsorType: { type: String, enum: ['CASH', 'PRODUCT', 'BOTH'] },
    sponsorCashAmount: { type: Number, min: 0 },
    items: { type: [purchaseItemSchema], default: [] },
    payments: { type: [purchasePaymentSchema], default: [] },
    returns: { type: [sellerReturnSchema], default: [] },
    productId: { type: Schema.Types.ObjectId, ref: 'Product' },
    variantId: { type: Schema.Types.ObjectId, ref: 'ProductVariant' },
    productName: { type: String, trim: true },
    variantLabel: { type: String, trim: true },
    quantityAdded: { type: Number, min: 0 },
    notes: { type: String, trim: true },
    status: { type: String, enum: ['ACTIVE', 'DELETED'], default: 'ACTIVE' },
    deletedAt: { type: Date },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'Owner' },
    deletedByName: { type: String, trim: true },
    deleteReason: { type: String, trim: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
    recordedByName: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

expenseSchema.index({ expenseDate: -1 });
expenseSchema.index({ category: 1, expenseDate: -1 });
expenseSchema.index({ status: 1, remainingAmount: 1, expenseDate: -1 });
expenseSchema.index({ supplierName: 1, status: 1 });

export const ExpenseModel = mongoose.model<ExpenseDocument>('Expense', expenseSchema);
