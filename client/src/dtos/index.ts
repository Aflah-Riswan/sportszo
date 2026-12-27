import {
  ExpenseCategory,
  PaymentBreakdown,
  PaymentMethod,
  PrintFormat,
  SponsorType,
  VariantAttributes,
} from '../types';

export interface LoginDto {
  email: string;
  password: string;
}

export interface CreateProductDto {
  name: string;
  categoryId: string;
  brand?: string;
  supplierName?: string;
  description?: string;
  isCustomService: boolean;
  hasVariants: boolean;
  variants: Array<{
    sku?: string;
    barcode?: string;
    variantLabel?: string;
    attributes: VariantAttributes;
    costPrice: number;
    mrp?: number;
    sellingPrice: number;
    stockQty: number;
    lowStockThreshold: number;
  }>;
}

export interface QuickRegisterBarcodeDto {
  barcode: string;
  existingProductId?: string;
  productName?: string;
  categoryId?: string;
  brand?: string;
  supplierName?: string;
  attributes: VariantAttributes;
  variantLabel?: string;
  costPrice: number;
  mrp?: number;
  sellingPrice: number;
  stockQty: number;
  lowStockThreshold: number;
}

export interface CreateVariantDto {
  productId: string;
  sku?: string;
  barcode?: string;
  variantLabel?: string;
  attributes: VariantAttributes;
  costPrice: number;
  mrp?: number;
  sellingPrice: number;
  stockQty: number;
  lowStockThreshold: number;
}

export interface UpdateVariantDto {
  sku?: string;
  barcode?: string;
  variantLabel?: string;
  attributes?: VariantAttributes;
  costPrice?: number;
  mrp?: number;
  sellingPrice?: number;
  lowStockThreshold?: number;
  isActive?: boolean;
}

export interface AdjustStockDto {
  type: 'IN' | 'OUT' | 'ADJUSTMENT';
  quantity: number;
  reason?: string;
}

export interface MarkDamagedDto {
  quantity: number;
  reason: string;
}

export interface RecordCustomerReturnDto {
  itemIndex: number;
  quantity: number;
  condition: 'DAMAGED' | 'GOOD';
  resolution: 'EXCHANGE' | 'REFUND';
  refundAmount?: number;
  reason: string;
}

export interface CreateBillDto {
  items: Array<{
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
    isCustomItem: boolean;
    customNote?: string;
  }>;
  billDiscount: number;
  paymentMethod: PaymentMethod;
  paymentBreakdown: PaymentBreakdown;
  careOfOwnerId?: string;
  careOfOwnerName?: string;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
}

export interface UpdateSettingsDto {
  shopName?: string;
  tagline?: string;
  address?: string;
  phone?: string;
  upiId?: string;
  upiPayeeName?: string;
  defaultPrintFormat?: PrintFormat;
  defaultSellingPricePercent?: number;
  receiptFooterNote?: string;
}

export interface PurchaseItemInputDto {
  itemName: string;
  quantity: number;
  unitPrice: number;
  addToInventory?: boolean;
  inventoryMode?: 'NEW' | 'EXISTING' | 'NEW_VARIANT';
  productId?: string;
  variantId?: string;
  categoryId?: string;
  brand?: string;
  sellingPrice?: number;
  fit?: string;
  size?: string;
  color?: string;
  barcode?: string;
}

export interface CreateExpenseDto {
  title: string;
  category: ExpenseCategory;
  amount?: number;
  paidAmount?: number;
  items?: PurchaseItemInputDto[];
  paymentMethod: 'CASH' | 'UPI';
  expenseDate?: string;
  supplierName?: string;
  paidTo?: string;
  sponsorType?: SponsorType;
  sponsorCashAmount?: number;
  notes?: string;
}

export interface AddPurchasePaymentDto {
  amount: number;
  paymentMethod: 'CASH' | 'UPI';
  paidAt?: string;
  note?: string;
}

export interface ReturnPurchaseItemDto {
  itemIndex: number;
  quantity: number;
  reason: string;
}

export interface EditExpenseItemDto {
  itemName: string;
  quantity: number;
  unitPrice: number;
}

export interface UpdateExpenseDto {
  title?: string;
  category?: 'ELECTRICITY' | 'RENT' | 'SALARY' | 'MAINTENANCE' | 'SPONSORSHIP' | 'OTHER';
  amount?: number;
  sponsorCashAmount?: number;
  paymentMethod?: 'CASH' | 'UPI';
  expenseDate?: string;
  supplierName?: string;
  paidTo?: string;
  notes?: string;
  items?: EditExpenseItemDto[];
}
