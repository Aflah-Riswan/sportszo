export type PaymentMethod = 'CASH' | 'UPI' | 'CARE_OF';
export type BillStatus = 'COMPLETED' | 'VOIDED';
export type PrintFormat = 'THERMAL_80MM' | 'THERMAL_58MM' | 'A4' | 'A5';

export interface Owner {
  id: string;
  _id?: string;
  name: string;
  email: string;
  phone?: string;
  isActive: boolean;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  displayOrder: number;
  isActive: boolean;
}

export interface VariantAttributes {
  size?: string;
  color?: string;
  fit?: string;
  material?: string;
  [key: string]: string | undefined;
}

export interface ProductVariant {
  _id: string;
  productId: string;
  sku: string;
  barcode?: string;
  variantLabel: string;
  attributes: VariantAttributes;
  costPrice: number;
  sellingPrice: number;
  stockQty: number;
  lowStockThreshold: number;
  isActive: boolean;
  product?: Product & { categoryName?: string };
}

export interface Product {
  _id: string;
  name: string;
  categoryId: string;
  categoryName?: string;
  brand?: string;
  description?: string;
  isCustomService: boolean;
  hasVariants: boolean;
  isActive: boolean;
  variants: ProductVariant[];
}

export interface BillItem {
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

export interface PaymentBreakdown {
  cashAmount: number;
  upiAmount: number;
  bankAmount: number;
  careOfAmount: number;
  referenceId?: string;
}

export interface Bill {
  _id: string;
  billNumber: string;
  items: BillItem[];
  subtotal: number;
  billDiscount: number;
  grandTotal: number;
  totalCost?: number;
  totalProfit?: number;
  paymentMethod: PaymentMethod;
  paymentBreakdown: PaymentBreakdown;
  careOfOwnerId?: string;
  careOfOwnerName?: string;
  isCareOfSettled?: boolean;
  settledMethod?: 'CASH' | 'UPI';
  settledAt?: string;
  settledByName?: string;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  status: BillStatus;
  createdBy: string;
  createdByName: string;
  voidedBy?: string;
  voidedAt?: string;
  voidReason?: string;
  createdAt: string;
}

export interface PaymentChannelSummary {
  totalCash: number;
  totalUpi: number;
  totalBank: number;
  totalCareOf: number;
  grandTotal: number;
  totalCost?: number;
  totalProfit?: number;
  billCount: number;
  cashBillCount: number;
  upiBillCount: number;
  bankBillCount: number;
  careOfBillCount: number;
  splitBillCount: number;
}

export interface ShopSettings {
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
}

export interface StockMovement {
  _id: string;
  variantId: string;
  productId: string;
  type: 'IN' | 'OUT' | 'ADJUSTMENT' | 'SALE' | 'VOID_RETURN';
  quantityChange: number;
  previousStock: number;
  newStock: number;
  reason?: string;
  performedByName: string;
  createdAt: string;
}

export interface CartItem {
  cartKey: string;
  productId?: string;
  variantId?: string;
  productName: string;
  variantLabel: string;
  sku?: string;
  barcode?: string;
  quantity: number;
  maxStock?: number;
  unitPrice: number;
  costPrice?: number;
  itemDiscount: number;
  isCustomItem: boolean;
  customNote?: string;
}

export interface DashboardMetrics {
  todaySummary: PaymentChannelSummary;
  yesterdaySummary: PaymentChannelSummary;
  thisWeekSummary: PaymentChannelSummary;
  periodSummary: PaymentChannelSummary;
  todayExpense: ExpenseSummary;
  yesterdayExpense: ExpenseSummary;
  thisWeekExpense: ExpenseSummary;
  totalExpense: ExpenseSummary;
  weeklyTrend: DailyTrendPoint[];
  lowStockCount: number;
  lowStockItems: ProductVariant[];
  topProducts: Array<{
    productName: string;
    variantLabel: string;
    totalQty: number;
    totalRevenue: number;
    totalProfit?: number;
  }>;
  ownerWiseSales: Array<{
    ownerId: string;
    ownerName: string;
    billCount: number;
    totalSales: number;
    totalProfit?: number;
    cashTotal: number;
    upiTotal: number;
    bankTotal: number;
  }>;
}

export type ExpenseCategory = 'STOCK_PURCHASE' | 'OTHER';

export interface Expense {
  _id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod: 'CASH' | 'UPI';
  expenseDate: string;
  supplierName?: string;
  productId?: string;
  variantId?: string;
  productName?: string;
  variantLabel?: string;
  quantityAdded?: number;
  notes?: string;
  recordedBy: string;
  recordedByName: string;
  createdAt: string;
}

export interface ExpenseSummary {
  totalAmount: number;
  cashAmount: number;
  upiAmount: number;
  bankAmount: number;
  expenseCount: number;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  salesTotal: number;
  profitTotal?: number;
  expenseTotal: number;
  cashTotal: number;
  upiTotal: number;
  bankTotal: number;
  billCount: number;
}
