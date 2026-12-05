import {
  ExpenseCategory,
  PaymentBreakdown,
  PaymentMethod,
  PrintFormat,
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
  description?: string;
  isCustomService: boolean;
  hasVariants: boolean;
  variants: Array<{
    sku?: string;
    barcode?: string;
    variantLabel?: string;
    attributes: VariantAttributes;
    costPrice: number;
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
  attributes: VariantAttributes;
  variantLabel?: string;
  costPrice: number;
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
  sellingPrice?: number;
  lowStockThreshold?: number;
  isActive?: boolean;
}

export interface AdjustStockDto {
  type: 'IN' | 'OUT' | 'ADJUSTMENT';
  quantity: number;
  reason?: string;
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
  receiptFooterNote?: string;
}

export interface CreateExpenseDto {
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod: 'CASH' | 'UPI';
  expenseDate?: string;
  supplierName?: string;
  productId?: string;
  variantId?: string;
  quantityAdded?: number;
  notes?: string;
}
