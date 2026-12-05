import { Router } from 'express';
import mongoose from 'mongoose';
import { AppContainer } from '../config/container';
import { createAnalyticsRoutes } from './analytics.routes';
import { createAuthRoutes } from './auth.routes';
import { createBillRoutes } from './bill.routes';
import { createCategoryRoutes } from './category.routes';
import { createExpenseRoutes } from './expense.routes';
import { createProductRoutes } from './product.routes';
import { createSettingsRoutes } from './settings.routes';
import { createVariantRoutes } from './variant.routes';

export function createApiRouter(container: AppContainer): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      success: dbReady,
      status: dbReady ? 'ok' : 'degraded',
      database: dbReady ? 'connected' : 'disconnected',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  router.use('/auth', createAuthRoutes(container.authController));
  router.use('/categories', createCategoryRoutes(container.categoryController));
  router.use('/products', createProductRoutes(container.productController));
  router.use('/variants', createVariantRoutes(container.variantController));
  router.use('/bills', createBillRoutes(container.billController));
  router.use('/expenses', createExpenseRoutes(container.expenseController));
  router.use('/analytics', createAnalyticsRoutes(container.analyticsController));
  router.use('/settings', createSettingsRoutes(container.settingsController));

  return router;
}
