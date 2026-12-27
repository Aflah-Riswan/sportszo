import { Router } from 'express';
import { SettingsController } from '../controllers/settings.controller';
import { updateSettingsSchema } from '../dtos/settings.dto';
import { authenticateOwner, requireAdmin } from '../middlewares/auth.middleware';
import { validateRequest } from '../middlewares/validate.middleware';

export function createSettingsRoutes(controller: SettingsController): Router {
  const router = Router();

  router.use(authenticateOwner);
  router.get('/', controller.get);
  router.put('/', requireAdmin, validateRequest(updateSettingsSchema), controller.update);

  return router;
}
