export type PaymentMethod = 'CASH' | 'UPI' | 'CARE_OF' | 'SPLIT';

export type BillStatus = 'COMPLETED' | 'VOIDED';

export type StockMovementType =
  | 'IN'
  | 'OUT'
  | 'ADJUSTMENT'
  | 'SALE'
  | 'VOID_RETURN'
  | 'DAMAGED'
  | 'SELLER_RETURN'
  | 'CUSTOMER_RETURN'
  | 'SPONSORSHIP';

export type PrintFormat = 'THERMAL_80MM' | 'THERMAL_58MM' | 'A4' | 'A5';

export type UserRole = 'ADMIN' | 'STAFF';

export interface IOwner {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  phone?: string;
  role: UserRole;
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
  supplierName?: string;
  description?: string;
  isCustomService: boolean;
  hasVariants: boolean;
  isActive: boolean;
  deletedAt?: Date;
  deletedBy?: string;
  deletedByName?: string;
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
  mrp?: number;
  sellingPrice: number;
  stockQty: number;
  damagedQty?: number;
  lowStockThreshold: number;
  isActive: boolean;
  deletedAt?: Date;
  deletedBy?: string;
  deletedByName?: string;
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
  returnedQty?: number;
  damagedReturnedQty?: number;
  isCustomItem: boolean;
  customNote?: string;
}

export interface ICustomerReturn {
  itemIndex: number;
  productName: string;
  variantLabel: string;
  quantity: number;
  condition: 'DAMAGED' | 'GOOD';
  resolution: 'EXCHANGE' | 'REFUND';
  refundAmount: number;
  reason: string;
  returnedAt: Date;
  recordedByName: string;
}

export interface IPaymentBreakdown {
  cashAmount: number;
  upiAmount: number;
  bankAmount: number;
  careOfAmount: number;
  upiId?: string;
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
  refundTotal?: number;
  customerReturns?: ICustomerReturn[];
  paymentMethod: PaymentMethod;
  paymentBreakdown: IPaymentBreakdown;
  careOfOwnerId?: string;
  careOfOwnerName?: string;
  isCareOfSettled?: boolean;
  settledMethod?: 'CASH' | 'UPI' | 'SPLIT';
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
  defaultSellingPricePercent?: number;
  receiptFooterNote?: string;
  updatedBy?: string;
  updatedAt: Date;
}

export type ExpenseCategory =
  | 'STOCK_PURCHASE'
  | 'ELECTRICITY'
  | 'RENT'
  | 'SALARY'
  | 'MAINTENANCE'
  | 'SPONSORSHIP'
  | 'OTHER';
export type ExpenseStatus = 'ACTIVE' | 'DELETED';
export type SponsorType = 'CASH' | 'PRODUCT' | 'BOTH';

export interface IPurchaseItem {
  itemName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  returnedQty?: number;
  returnedAmount?: number;
  productId?: string;
  variantId?: string;
}

export interface IPurchasePayment {
  amount: number;
  paymentMethod: 'CASH' | 'UPI';
  paidAt: Date;
  recordedBy: string;
  recordedByName: string;
  note?: string;
}

export interface ISellerReturn {
  itemIndex: number;
  itemName: string;
  quantity: number;
  unitPrice: number;
  returnAmount: number;
  reason: string;
  returnedAt: Date;
  recordedByName: string;
}

export interface IExpense {
  _id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  grossAmount?: number;
  totalAmount?: number;
  paidAmount?: number;
  remainingAmount?: number;
  returnedAmount?: number;
  cashPaidAmount?: number;
  upiPaidAmount?: number;
  paymentMethod: 'CASH' | 'UPI';
  expenseDate: Date;
  supplierName?: string;
  paidTo?: string;
  sponsorType?: SponsorType;
  sponsorCashAmount?: number;
  items?: IPurchaseItem[];
  payments?: IPurchasePayment[];
  returns?: ISellerReturn[];
  productId?: string;
  variantId?: string;
  productName?: string;
  variantLabel?: string;
  quantityAdded?: number;
  notes?: string;
  status?: ExpenseStatus;
  deletedAt?: Date;
  deletedBy?: string;
  deletedByName?: string;
  deleteReason?: string;
  recordedBy: string;
  recordedByName: string;
  createdAt: Date;
  updatedAt: Date;
}
