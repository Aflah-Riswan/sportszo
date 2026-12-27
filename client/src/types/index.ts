export type PaymentMethod = 'CASH' | 'UPI' | 'SPLIT' | 'CARE_OF';
export type BillStatus = 'COMPLETED' | 'VOIDED';
export type PrintFormat = 'THERMAL_80MM' | 'THERMAL_58MM' | 'A4' | 'A5';

export type UserRole = 'ADMIN' | 'STAFF';

export interface Owner {
  id: string;
  _id?: string;
  name: string;
  email: string;
  phone?: string;
  role?: UserRole;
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
  costPrice?: number;
  mrp?: number;
  sellingPrice: number;
  stockQty: number;
  damagedQty?: number;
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
  supplierName?: string;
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
  mrp?: number;
  minSellingPrice?: number;
  itemDiscount: number;
  lineTotal: number;
  lineCost?: number;
  lineProfit?: number;
  returnedQty?: number;
  damagedReturnedQty?: number;
  isCustomItem: boolean;
  customNote?: string;
}

export interface CustomerReturn {
  itemIndex: number;
  productName: string;
  variantLabel: string;
  quantity: number;
  condition: 'DAMAGED' | 'GOOD';
  resolution: 'EXCHANGE' | 'REFUND';
  refundAmount: number;
  reason: string;
  returnedAt: string;
  recordedByName: string;
}

export interface PaymentBreakdown {
  cashAmount: number;
  upiAmount: number;
  bankAmount: number;
  careOfAmount: number;
  upiId?: string;
  referenceId?: string;
}

export interface Bill {
  _id: string;
  billNumber: string;
  items: BillItem[];
  subtotal: number;
  billDiscount: number;
  grandTotal: number;
  refundTotal?: number;
  totalCost?: number;
  totalProfit?: number;
  paymentMethod: PaymentMethod;
  paymentBreakdown: PaymentBreakdown;
  careOfOwnerId?: string;
  careOfOwnerName?: string;
  isCareOfSettled?: boolean;
  settledMethod?: 'CASH' | 'UPI' | 'SPLIT';
  settledAt?: string;
  settledByName?: string;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  status: BillStatus;
  customerReturns?: CustomerReturn[];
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
  defaultSellingPricePercent?: number;
  receiptFooterNote?: string;
}

export interface StockMovement {
  _id: string;
  variantId: string;
  productId: string;
  type:
    | 'IN'
    | 'OUT'
    | 'ADJUSTMENT'
    | 'SALE'
    | 'VOID_RETURN'
    | 'DAMAGED'
    | 'SELLER_RETURN'
    | 'CUSTOMER_RETURN'
    | 'SPONSORSHIP';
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
  mrp?: number;
  minSellingPrice?: number;
  enforcePriceRange?: boolean;
  itemDiscount: number;
  isCustomItem: boolean;
  customNote?: string;
}

export interface SellerPayableSummary {
  supplierName: string;
  purchaseCount: number;
  totalBilled: number;
  totalPaid: number;
  totalRemaining: number;
  totalReturned: number;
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
  pendingInstallments?: Expense[];
  sellerPayables?: SellerPayableSummary[];
  damagedSummary?: {
    totalDamagedUnits: number;
    damagedVariants: ProductVariant[];
  };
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

export interface PurchaseItem {
  itemName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  returnedQty?: number;
  returnedAmount?: number;
  productId?: string;
  variantId?: string;
}

export interface PurchasePayment {
  amount: number;
  paymentMethod: 'CASH' | 'UPI';
  paidAt: string;
  recordedBy: string;
  recordedByName: string;
  note?: string;
}

export interface SellerReturn {
  itemIndex: number;
  itemName: string;
  quantity: number;
  unitPrice: number;
  returnAmount: number;
  reason: string;
  returnedAt: string;
  recordedByName: string;
}

export interface Expense {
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
  expenseDate: string;
  supplierName?: string;
  paidTo?: string;
  sponsorType?: SponsorType;
  sponsorCashAmount?: number;
  items?: PurchaseItem[];
  payments?: PurchasePayment[];
  returns?: SellerReturn[];
  productId?: string;
  variantId?: string;
  productName?: string;
  variantLabel?: string;
  quantityAdded?: number;
  notes?: string;
  status?: ExpenseStatus;
  deletedAt?: string;
  deletedByName?: string;
  deleteReason?: string;
  recordedBy: string;
  recordedByName: string;
  createdAt: string;
}

export interface ExpenseSummary {
  totalAmount: number;
  totalBilled?: number;
  totalRemaining?: number;
  totalReturned?: number;
  stockPurchaseAmount?: number;
  stockBilledAmount?: number;
  stockPurchaseCount?: number;
  shopExpenseAmount?: number;
  shopExpenseCount?: number;
  cashAmount: number;
  upiAmount: number;
  bankAmount: number;
  expenseCount: number;
  pendingCount?: number;
}

export interface ItemProfitBreakdownRow {
  productId?: string;
  variantId?: string;
  productName: string;
  variantLabel: string;
  categoryName: string;
  qtySold: number;
  totalSales: number;
  totalCost: number;
  totalDiscount: number;
  totalProfit: number;
  billCount: number;
  firstSoldAt?: string;
  lastSoldAt?: string;
}

export interface ProfitSummaryReport {
  periodSummary: PaymentChannelSummary;
  expenseSummary: ExpenseSummary;
  itemSummary: {
    qtySold: number;
    itemSales: number;
    itemCost: number;
    itemDiscount: number;
    itemProfit: number;
    billCount: number;
  };
  items: ItemProfitBreakdownRow[];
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
