import { Router } from 'express';
import { VariantController } from '../controllers/variant.controller';
import { objectIdParamSchema } from '../dtos/common.dto';
import {
  adjustStockSchema,
  createVariantSchema,
  markDamagedSchema,
  updateVariantSchema,
} from '../dtos/variant.dto';
import { authenticateOwner, requireAdmin } from '../middlewares/auth.middleware';
import { validateRequest } from '../middlewares/validate.middleware';

export function createVariantRoutes(controller: VariantController): Router {
  const router = Router();

  router.use(authenticateOwner);
  router.get('/barcode/:barcode', controller.lookupBarcode);
  router.get('/search', controller.search);
  router.get('/low-stock', controller.lowStock);
  router.post('/', requireAdmin, validateRequest(createVariantSchema), controller.create);
  router.patch(
    '/:id',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(updateVariantSchema),
    controller.update
  );
  router.delete('/:id', requireAdmin, validateRequest(objectIdParamSchema, 'params'), controller.softDelete);
  router.post(
    '/:id/adjust-stock',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(adjustStockSchema),
    controller.adjustStock
  );
  router.post(
    '/:id/damaged',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(markDamagedSchema),
    controller.markDamaged
  );
  router.get(
    '/:id/stock-history',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    controller.stockHistory
  );

  return router;
}
