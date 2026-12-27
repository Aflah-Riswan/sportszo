import {
  ExpenseCategory,
  IBill,
  ICategory,
  IExpense,
  IOwner,
  IProduct,
  IProductVariant,
  IShopSettings,
  IStockMovement,
  PaymentMethod,
} from './domain.types';

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface ProductQueryFilter {
  search?: string;
  categoryId?: string;
  supplierName?: string;
  activeOnly?: boolean;
  page?: number;
  limit?: number;
}

export interface BillQueryFilter {
  paymentMethod?: PaymentMethod;
  ownerId?: string;
  startDate?: Date;
  endDate?: Date;
  search?: string;
  includeVoided?: boolean;
  page?: number;
  limit?: number;
}

export interface PaymentChannelSummary {
  totalCash: number;
  totalUpi: number;
  totalBank: number;
  totalCareOf: number;
  grandTotal: number;
  totalCost: number;
  totalProfit: number;
  billCount: number;
  cashBillCount: number;
  upiBillCount: number;
  bankBillCount: number;
  careOfBillCount: number;
  splitBillCount: number;
}

export interface IBaseRepository<T> {
  findById(id: string): Promise<T | null>;
  create(data: Partial<T>): Promise<T>;
  updateById(id: string, data: Partial<T>): Promise<T | null>;
  deleteById(id: string): Promise<boolean>;
}

export interface IOwnerRepository extends IBaseRepository<IOwner> {
  findByEmail(email: string): Promise<IOwner | null>;
  findAllActive(): Promise<Omit<IOwner, 'passwordHash'>[]>;
}

export interface ICategoryRepository extends IBaseRepository<ICategory> {
  findAll(activeOnly?: boolean): Promise<ICategory[]>;
  findBySlug(slug: string): Promise<ICategory | null>;
}

export interface IProductWithVariants extends IProduct {
  categoryName?: string;
  variants: IProductVariant[];
}

export interface IProductRepository extends IBaseRepository<IProduct> {
  findAllWithFilter(filter: ProductQueryFilter): Promise<PaginatedResult<IProductWithVariants>>;
  findByIdWithVariants(id: string): Promise<IProductWithVariants | null>;
  findByNameAndCategory(name: string, categoryId: string): Promise<IProduct | null>;
  findDistinctSuppliers(): Promise<string[]>;
}

export interface IVariantWithProduct extends IProductVariant {
  product?: IProduct & { categoryName?: string };
}

export interface IVariantRepository extends IBaseRepository<IProductVariant> {
  findByBarcode(barcode: string): Promise<IVariantWithProduct | null>;
  findBySku(sku: string): Promise<IProductVariant | null>;
  findByProductId(productId: string): Promise<IProductVariant[]>;
  findLowStock(limit?: number): Promise<IVariantWithProduct[]>;
  findDamagedVariants(limit?: number): Promise<IVariantWithProduct[]>;
  adjustStockAtomic(id: string, quantityDelta: number): Promise<IProductVariant | null>;
  markDamagedAtomic(id: string, quantity: number): Promise<IProductVariant | null>;
  deactivateByProductId(productId: string): Promise<void>;
  searchVariants(query: string, limit?: number): Promise<IVariantWithProduct[]>;
}

export interface ProfitSummaryFilter {
  startDate?: Date;
  endDate?: Date;
  categoryId?: string;
  productId?: string;
  search?: string;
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
  firstSoldAt?: Date;
  lastSoldAt?: Date;
}

export interface IBillRepository extends IBaseRepository<IBill> {
  findAllWithFilter(filter: BillQueryFilter): Promise<PaginatedResult<IBill>>;
  findByBillNumber(billNumber: string): Promise<IBill | null>;
  getNextBillSequence(datePrefix?: string): Promise<number>;
  getPaymentSummary(filter: Omit<BillQueryFilter, 'page' | 'limit'>): Promise<PaymentChannelSummary>;
  getTopSellingProducts(startDate?: Date, endDate?: Date, limit?: number): Promise<
    Array<{
      productName: string;
      variantLabel: string;
      totalQty: number;
      totalRevenue: number;
      totalProfit: number;
    }>
  >;
  getOwnerWiseSales(startDate?: Date, endDate?: Date): Promise<
    Array<{
      ownerId: string;
      ownerName: string;
      billCount: number;
      totalSales: number;
      totalProfit: number;
      cashTotal: number;
      upiTotal: number;
      bankTotal: number;
    }>
  >;
  getDailySalesTrend(startDate: Date, endDate: Date): Promise<
    Array<{
      date: string;
      salesTotal: number;
      profitTotal: number;
      cashTotal: number;
      upiTotal: number;
      bankTotal: number;
      billCount: number;
    }>
  >;
  getItemProfitBreakdown(filter: ProfitSummaryFilter): Promise<ItemProfitBreakdownRow[]>;
  claimForVoid(
    id: string,
    meta: { voidedBy: string; voidedAt: Date; voidReason: string }
  ): Promise<IBill | null>;
}

export interface ExpenseQueryFilter {
  category?: ExpenseCategory;
  categoryGroup?: 'PURCHASES' | 'SHOP_EXPENSES';
  paymentMethod?: 'CASH' | 'UPI';
  supplierName?: string;
  paymentStatus?: 'PAID' | 'PARTIAL' | 'UNPAID' | 'PENDING';
  includeDeleted?: boolean;
  startDate?: Date;
  endDate?: Date;
  search?: string;
  page?: number;
  limit?: number;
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

export interface SellerPayableSummary {
  supplierName: string;
  purchaseCount: number;
  totalBilled: number;
  totalPaid: number;
  totalRemaining: number;
  totalReturned: number;
}

export interface IExpenseRepository extends IBaseRepository<IExpense> {
  findAllWithFilter(filter: ExpenseQueryFilter): Promise<PaginatedResult<IExpense>>;
  getExpenseSummary(filter: Omit<ExpenseQueryFilter, 'page' | 'limit'>): Promise<ExpenseSummary>;
  getSellerPayablesSummary(includeDeleted?: boolean): Promise<SellerPayableSummary[]>;
  findPendingInstallments(limit?: number): Promise<IExpense[]>;
  findDistinctSuppliers(): Promise<string[]>;
  getDailyExpenseTrend(startDate: Date, endDate: Date): Promise<
    Array<{
      date: string;
      expenseTotal: number;
    }>
  >;
  claimForDelete(
    id: string,
    meta: {
      deletedAt: Date;
      deletedBy: string;
      deletedByName: string;
      deleteReason: string;
    }
  ): Promise<IExpense | null>;
}

export interface IStockMovementRepository {
  create(data: Omit<IStockMovement, '_id' | 'createdAt'>): Promise<IStockMovement>;
  findByVariantId(variantId: string, limit?: number): Promise<IStockMovement[]>;
  findByProductId(productId: string, limit?: number): Promise<IStockMovement[]>;
}

export interface IShopSettingsRepository {
  getSettings(): Promise<IShopSettings | null>;
  upsertSettings(data: Partial<IShopSettings>): Promise<IShopSettings>;
}
