import mongoose, { Schema, Document } from 'mongoose';
import { IOwner } from '../types/domain.types';

export interface OwnerDocument extends Omit<IOwner, '_id'>, Document {}

const ownerSchema = new Schema<OwnerDocument>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    phone: { type: String, trim: true },
    role: { type: String, enum: ['ADMIN', 'STAFF'], default: 'ADMIN' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const OwnerModel = mongoose.model<OwnerDocument>('Owner', ownerSchema);
