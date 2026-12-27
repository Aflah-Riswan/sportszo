import {
  AuthResponseDto,
  ChangePasswordDto,
  CreateOwnerDto,
  LoginDto,
  OwnerPublicDto,
  UpdateOwnerDto,
} from '../dtos/auth.dto';
import {
  CreateBillDto,
  RecordCustomerReturnDto,
  SettleCareOfDto,
  UpdateBillDto,
  VoidBillDto,
} from '../dtos/bill.dto';
import { CreateCategoryDto, UpdateCategoryDto } from '../dtos/category.dto';
import {
  CreateProductDto,
  QuickRegisterBarcodeDto,
  UpdateProductDto,
} from '../dtos/product.dto';
import {
  AddPurchasePaymentDto,
  CreateExpenseDto,
  ReturnPurchaseItemDto,
  SoftDeleteExpenseDto,
  UpdateExpenseDto,
} from '../dtos/expense.dto';
import { UpdateSettingsDto } from '../dtos/settings.dto';
import {
  AdjustStockDto,
  CreateVariantDto,
  MarkDamagedDto,
  UpdateVariantDto,
} from '../dtos/variant.dto';
import {
  IBill,
  ICategory,
  IExpense,
  IProduct,
  IProductVariant,
  IShopSettings,
  IStockMovement,
} from './domain.types';
import {
  BillQueryFilter,
  ExpenseQueryFilter,
  ExpenseSummary,
  IProductWithVariants,
  ItemProfitBreakdownRow,
  IVariantWithProduct,
  PaginatedResult,
  PaymentChannelSummary,
  ProductQueryFilter,
  ProfitSummaryFilter,
  SellerPayableSummary,
} from './repository.types';

export interface IAuthService {
  login(dto: LoginDto): Promise<AuthResponseDto>;
  getCurrentOwner(ownerId: string): Promise<OwnerPublicDto>;
  listOwners(): Promise<OwnerPublicDto[]>;
  createOwner(dto: CreateOwnerDto): Promise<OwnerPublicDto>;
  updateOwner(targetOwnerId: string, dto: UpdateOwnerDto): Promise<OwnerPublicDto>;
  deleteOwner(targetOwnerId: string, requesterOwnerId: string): Promise<void>;
  changePassword(ownerId: string, dto: ChangePasswordDto): Promise<void>;
}

export interface ICategoryService {
  listCategories(activeOnly?: boolean): Promise<ICategory[]>;
  createCategory(dto: CreateCategoryDto): Promise<ICategory>;
  updateCategory(id: string, dto: UpdateCategoryDto): Promise<ICategory>;
}

export interface IProductService {
  listProducts(filter: ProductQueryFilter): Promise<PaginatedResult<IProductWithVariants>>;
  getProductById(id: string): Promise<IProductWithVariants>;
  getProductDetails(id: string): Promise<{
    product: IProductWithVariants;
    stockMovements: IStockMovement[];
  }>;
  listSuppliers(): Promise<string[]>;
  createProduct(dto: CreateProductDto, ownerId: string): Promise<IProductWithVariants>;
  updateProduct(id: string, dto: UpdateProductDto): Promise<IProduct>;
  softDeleteProduct(id: string, ownerId: string, ownerName: string): Promise<void>;
  quickRegisterByBarcode(
    dto: QuickRegisterBarcodeDto,
    ownerId: string,
    ownerName: string
  ): Promise<{ product: IProduct; variant: IProductVariant }>;
}

export interface IVariantService {
  lookupByBarcode(barcode: string): Promise<IVariantWithProduct | null>;
  searchVariants(query: string): Promise<IVariantWithProduct[]>;
  getLowStockVariants(limit?: number): Promise<IVariantWithProduct[]>;
  createVariant(dto: CreateVariantDto, ownerId: string, ownerName: string): Promise<IProductVariant>;
  updateVariant(id: string, dto: UpdateVariantDto): Promise<IProductVariant>;
  softDeleteVariant(id: string): Promise<void>;
  adjustStock(
    id: string,
    dto: AdjustStockDto,
    ownerId: string,
    ownerName: string
  ): Promise<IProductVariant>;
  markDamaged(
    id: string,
    dto: MarkDamagedDto,
    ownerId: string,
    ownerName: string
  ): Promise<IProductVariant>;
  getStockHistory(variantId: string): Promise<IStockMovement[]>;
}

export interface IBillService {
  createBill(dto: CreateBillDto, ownerId: string, ownerName: string): Promise<IBill>;
  updateBill(
    id: string,
    dto: UpdateBillDto,
    ownerId: string,
    ownerName: string
  ): Promise<IBill>;
  listBills(filter: BillQueryFilter): Promise<{
    bills: PaginatedResult<IBill>;
    summary: PaymentChannelSummary;
  }>;
  getBillById(id: string): Promise<IBill>;
  settleCareOfBill(id: string, dto: SettleCareOfDto, ownerName: string): Promise<IBill>;
  recordCustomerReturn(
    id: string,
    dto: RecordCustomerReturnDto,
    ownerId: string,
    ownerName: string
  ): Promise<IBill>;
  voidBill(id: string, dto: VoidBillDto, ownerId: string, ownerName: string): Promise<IBill>;
}

export interface IExpenseService {
  createExpense(
    dto: CreateExpenseDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense>;
  listExpenses(filter: ExpenseQueryFilter): Promise<{
    expenses: PaginatedResult<IExpense>;
    summary: ExpenseSummary;
    sellerSummaries: SellerPayableSummary[];
  }>;
  addPayment(
    id: string,
    dto: AddPurchasePaymentDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense>;
  returnPurchaseItem(
    id: string,
    dto: ReturnPurchaseItemDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense>;
  softDeleteExpense(
    id: string,
    dto: SoftDeleteExpenseDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense>;
  updateExpense(
    id: string,
    dto: UpdateExpenseDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense>;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  salesTotal: number;
  profitTotal: number;
  expenseTotal: number;
  cashTotal: number;
  upiTotal: number;
  bankTotal: number;
  billCount: number;
}

export interface IAnalyticsService {
  getDashboardMetrics(startDate?: Date, endDate?: Date): Promise<{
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
    lowStockItems: IVariantWithProduct[];
    topProducts: Array<{
      productName: string;
      variantLabel: string;
      totalQty: number;
      totalRevenue: number;
      totalProfit: number;
    }>;
    ownerWiseSales: Array<{
      ownerId: string;
      ownerName: string;
      billCount: number;
      totalSales: number;
      totalProfit: number;
      cashTotal: number;
      upiTotal: number;
      bankTotal: number;
    }>;
    pendingInstallments: IExpense[];
    sellerPayables: SellerPayableSummary[];
    damagedSummary: {
      totalDamagedUnits: number;
      damagedVariants: IVariantWithProduct[];
    };
  }>;
  getProfitSummary(filter: ProfitSummaryFilter): Promise<{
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
  }>;
}

export interface ISettingsService {
  getSettings(): Promise<IShopSettings>;
  updateSettings(dto: UpdateSettingsDto, ownerId: string): Promise<IShopSettings>;
}
