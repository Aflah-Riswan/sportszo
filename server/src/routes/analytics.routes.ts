import { Router } from 'express';
import { AnalyticsController } from '../controllers/analytics.controller';
import { authenticateOwner, requireAdmin } from '../middlewares/auth.middleware';

export function createAnalyticsRoutes(controller: AnalyticsController): Router {
  const router = Router();

  router.use(authenticateOwner, requireAdmin);
  router.get('/dashboard', controller.dashboard);
  router.get('/profit-summary', controller.profitSummary);

  return router;
}
