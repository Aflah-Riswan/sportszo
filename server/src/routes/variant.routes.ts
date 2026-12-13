import { Router } from 'express';
import { VariantController } from '../controllers/variant.controller';
import { objectIdParamSchema } from '../dtos/common.dto';
import {
  adjustStockSchema,
  createVariantSchema,
  markDamagedSchema,
  updateVariantSchema,
} from '../dtos/variant.dto';
import { authenticateOwner } from '../middlewares/auth.middleware';
import { validateRequest } from '../middlewares/validate.middleware';

export function createVariantRoutes(controller: VariantController): Router {
  const router = Router();

  router.use(authenticateOwner);
  router.get('/barcode/:barcode', controller.lookupBarcode);
  router.get('/search', controller.search);
  router.get('/low-stock', controller.lowStock);
  router.post('/', validateRequest(createVariantSchema), controller.create);
  router.patch(
    '/:id',
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(updateVariantSchema),
    controller.update
  );
  router.delete('/:id', validateRequest(objectIdParamSchema, 'params'), controller.softDelete);
  router.post(
    '/:id/adjust-stock',
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(adjustStockSchema),
    controller.adjustStock
  );
  router.post(
    '/:id/damaged',
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(markDamagedSchema),
    controller.markDamaged
  );
  router.get(
    '/:id/stock-history',
    validateRequest(objectIdParamSchema, 'params'),
    controller.stockHistory
  );

  return router;
}
