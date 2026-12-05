import { Router } from 'express';
import { AnalyticsController } from '../controllers/analytics.controller';
import { authenticateOwner } from '../middlewares/auth.middleware';

export function createAnalyticsRoutes(controller: AnalyticsController): Router {
  const router = Router();

  router.use(authenticateOwner);
  router.get('/dashboard', controller.dashboard);

  return router;
}
