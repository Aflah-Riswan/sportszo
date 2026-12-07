import { AnalyticsController } from '../controllers/analytics.controller';
import { AuthController } from '../controllers/auth.controller';
import { BillController } from '../controllers/bill.controller';
import { CategoryController } from '../controllers/category.controller';
import { ExpenseController } from '../controllers/expense.controller';
import { ProductController } from '../controllers/product.controller';
import { SettingsController } from '../controllers/settings.controller';
import { VariantController } from '../controllers/variant.controller';
import { BillRepository } from '../repositories/bill.repository';
import { CategoryRepository } from '../repositories/category.repository';
import { ExpenseRepository } from '../repositories/expense.repository';
import { OwnerRepository } from '../repositories/owner.repository';
import { ProductRepository } from '../repositories/product.repository';
import { ShopSettingsRepository } from '../repositories/shopSettings.repository';
import { StockMovementRepository } from '../repositories/stockMovement.repository';
import { VariantRepository } from '../repositories/variant.repository';
import { AnalyticsService } from '../services/analytics.service';
import { AuthService } from '../services/auth.service';
import { BillService } from '../services/bill.service';
import { CategoryService } from '../services/category.service';
import { ExpenseService } from '../services/expense.service';
import { ProductService } from '../services/product.service';
import { SettingsService } from '../services/settings.service';
import { VariantService } from '../services/variant.service';

export function createContainer() {
  // Repositories
  const ownerRepo = new OwnerRepository();
  const categoryRepo = new CategoryRepository();
  const productRepo = new ProductRepository();
  const variantRepo = new VariantRepository();
  const billRepo = new BillRepository();
  const expenseRepo = new ExpenseRepository();
  const stockMovementRepo = new StockMovementRepository();
  const settingsRepo = new ShopSettingsRepository();

  // Services (injected with repository interfaces)
  const authService = new AuthService(ownerRepo);
  const categoryService = new CategoryService(categoryRepo);
  const productService = new ProductService(
    productRepo,
    variantRepo,
    categoryRepo,
    stockMovementRepo,
    expenseRepo
  );
  const variantService = new VariantService(variantRepo, productRepo, stockMovementRepo);
  const billService = new BillService(billRepo, variantRepo, stockMovementRepo, settingsRepo);
  const expenseService = new ExpenseService(
    expenseRepo,
    variantRepo,
    productRepo,
    stockMovementRepo,
    categoryRepo
  );
  const analyticsService = new AnalyticsService(billRepo, variantRepo, expenseRepo);
  const settingsService = new SettingsService(settingsRepo);

  // Controllers (injected with service interfaces)
  return {
    authController: new AuthController(authService),
    categoryController: new CategoryController(categoryService),
    productController: new ProductController(productService),
    variantController: new VariantController(variantService),
    billController: new BillController(billService),
    expenseController: new ExpenseController(expenseService),
    analyticsController: new AnalyticsController(analyticsService),
    settingsController: new SettingsController(settingsService),
  };
}

export type AppContainer = ReturnType<typeof createContainer>;
