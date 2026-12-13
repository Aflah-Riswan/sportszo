import mongoose, { Schema, Document, Types } from 'mongoose';
import { IBill, IBillItem, IPaymentBreakdown } from '../types/domain.types';

export interface BillDocument
  extends Omit<IBill, '_id' | 'createdBy' | 'voidedBy' | 'careOfOwnerId'>,
    Document {
  createdBy: Types.ObjectId;
  voidedBy?: Types.ObjectId;
  careOfOwnerId?: Types.ObjectId;
}

const billItemSchema = new Schema<IBillItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product' },
    variantId: { type: Schema.Types.ObjectId, ref: 'ProductVariant' },
    productName: { type: String, required: true, trim: true },
    variantLabel: { type: String, required: true, trim: true, default: 'Standard' },
    sku: { type: String, trim: true },
    barcode: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, min: 0, default: 0 },
    itemDiscount: { type: Number, required: true, min: 0, default: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    lineCost: { type: Number, min: 0, default: 0 },
    lineProfit: { type: Number, default: 0 },
    returnedQty: { type: Number, min: 0, default: 0 },
    damagedReturnedQty: { type: Number, min: 0, default: 0 },
    isCustomItem: { type: Boolean, default: false },
    customNote: { type: String, trim: true },
  },
  { _id: false }
);

const customerReturnSchema = new Schema(
  {
    itemIndex: { type: Number, required: true, min: 0 },
    productName: { type: String, required: true, trim: true },
    variantLabel: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    condition: { type: String, enum: ['DAMAGED', 'GOOD'], required: true },
    resolution: { type: String, enum: ['EXCHANGE', 'REFUND'], required: true },
    refundAmount: { type: Number, required: true, min: 0, default: 0 },
    reason: { type: String, required: true, trim: true },
    returnedAt: { type: Date, required: true, default: Date.now },
    recordedByName: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const paymentBreakdownSchema = new Schema<IPaymentBreakdown>(
  {
    cashAmount: { type: Number, required: true, min: 0, default: 0 },
    upiAmount: { type: Number, required: true, min: 0, default: 0 },
    bankAmount: { type: Number, required: true, min: 0, default: 0 },
    careOfAmount: { type: Number, required: true, min: 0, default: 0 },
    upiId: { type: String, trim: true },
    referenceId: { type: String, trim: true },
  },
  { _id: false }
);

const billSchema = new Schema<BillDocument>(
  {
    billNumber: { type: String, required: true, unique: true, trim: true },
    items: { type: [billItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    billDiscount: { type: Number, required: true, min: 0, default: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    totalCost: { type: Number, min: 0, default: 0 },
    totalProfit: { type: Number, default: 0 },
    refundTotal: { type: Number, min: 0, default: 0 },
    customerReturns: { type: [customerReturnSchema], default: [] },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'UPI', 'CARE_OF', 'BANK', 'SPLIT'],
      required: true,
    },
    paymentBreakdown: { type: paymentBreakdownSchema, required: true },
    careOfOwnerId: { type: Schema.Types.ObjectId, ref: 'Owner' },
    careOfOwnerName: { type: String, trim: true },
    isCareOfSettled: { type: Boolean, default: false },
    settledMethod: { type: String, enum: ['CASH', 'UPI', 'SPLIT'] },
    settledAt: { type: Date },
    settledByName: { type: String, trim: true },
    customerName: { type: String, trim: true },
    customerPhone: { type: String, trim: true },
    notes: { type: String, trim: true },
    status: {
      type: String,
      enum: ['COMPLETED', 'VOIDED'],
      default: 'COMPLETED',
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
    createdByName: { type: String, required: true, trim: true },
    voidedBy: { type: Schema.Types.ObjectId, ref: 'Owner' },
    voidedAt: { type: Date },
    voidReason: { type: String, trim: true },
  },
  { timestamps: true }
);

billSchema.index({ createdAt: -1 });
billSchema.index({ paymentMethod: 1, status: 1, createdAt: -1 });
billSchema.index({ createdBy: 1, createdAt: -1 });
billSchema.index({ status: 1, customerName: 1, createdAt: -1 });

export const BillModel = mongoose.model<BillDocument>('Bill', billSchema);
