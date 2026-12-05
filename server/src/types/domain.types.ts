export type PaymentMethod = 'CASH' | 'UPI' | 'CARE_OF';

export type BillStatus = 'COMPLETED' | 'VOIDED';

export type StockMovementType = 'IN' | 'OUT' | 'ADJUSTMENT' | 'SALE' | 'VOID_RETURN';

export type PrintFormat = 'THERMAL_80MM' | 'THERMAL_58MM' | 'A4' | 'A5';

export interface IOwner {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  phone?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICategory {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IProduct {
  _id: string;
  name: string;
  categoryId: string;
  brand?: string;
  description?: string;
  isCustomService: boolean;
  hasVariants: boolean;
  isActive: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IVariantAttributes {
  size?: string;
  color?: string;
  fit?: string;
  material?: string;
  [key: string]: string | undefined;
}

export interface IProductVariant {
  _id: string;
  productId: string;
  sku: string;
  barcode?: string;
  variantLabel: string;
  attributes: IVariantAttributes;
  costPrice: number;
  sellingPrice: number;
  stockQty: number;
  lowStockThreshold: number;
  isActive: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IBillItem {
  productId?: string;
  variantId?: string;
  productName: string;
  variantLabel: string;
  sku?: string;
  barcode?: string;
  quantity: number;
  unitPrice: number;
  costPrice?: number;
  itemDiscount: number;
  lineTotal: number;
  lineCost?: number;
  lineProfit?: number;
  isCustomItem: boolean;
  customNote?: string;
}

export interface IPaymentBreakdown {
  cashAmount: number;
  upiAmount: number;
  bankAmount: number;
  careOfAmount: number;
  referenceId?: string;
}

export interface IBill {
  _id: string;
  billNumber: string;
  items: IBillItem[];
  subtotal: number;
  billDiscount: number;
  grandTotal: number;
  totalCost?: number;
  totalProfit?: number;
  paymentMethod: PaymentMethod;
  paymentBreakdown: IPaymentBreakdown;
  careOfOwnerId?: string;
  careOfOwnerName?: string;
  isCareOfSettled?: boolean;
  settledMethod?: 'CASH' | 'UPI';
  settledAt?: Date;
  settledByName?: string;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  status: BillStatus;
  createdBy: string;
  createdByName: string;
  voidedBy?: string;
  voidedAt?: Date;
  voidReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IStockMovement {
  _id: string;
  variantId: string;
  productId: string;
  type: StockMovementType;
  quantityChange: number;
  previousStock: number;
  newStock: number;
  reason?: string;
  referenceBillId?: string;
  performedBy: string;
  performedByName: string;
  createdAt: Date;
}

export interface IShopSettings {
  _id: string;
  shopName: string;
  tagline?: string;
  address?: string;
  phone?: string;
  upiId?: string;
  upiPayeeName?: string;
  currencySymbol: string;
  currencyCode: string;
  defaultPrintFormat: PrintFormat;
  receiptFooterNote?: string;
  updatedBy?: string;
  updatedAt: Date;
}

export type ExpenseCategory = 'STOCK_PURCHASE' | 'OTHER';

export interface IExpense {
  _id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod: 'CASH' | 'UPI';
  expenseDate: Date;
  supplierName?: string;
  productId?: string;
  variantId?: string;
  productName?: string;
  variantLabel?: string;
  quantityAdded?: number;
  notes?: string;
  recordedBy: string;
  recordedByName: string;
  createdAt: Date;
  updatedAt: Date;
}
