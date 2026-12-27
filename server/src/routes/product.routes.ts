import { Router } from 'express';
import { ProductController } from '../controllers/product.controller';
import { objectIdParamSchema } from '../dtos/common.dto';
import {
  createProductSchema,
  quickRegisterBarcodeSchema,
  updateProductSchema,
} from '../dtos/product.dto';
import { authenticateOwner, requireAdmin } from '../middlewares/auth.middleware';
import { validateRequest } from '../middlewares/validate.middleware';

export function createProductRoutes(controller: ProductController): Router {
  const router = Router();

  router.use(authenticateOwner);
  router.get('/', controller.list);
  router.get('/suppliers', requireAdmin, controller.listSuppliers);
  router.post('/', requireAdmin, validateRequest(createProductSchema), controller.create);
  router.post(
    '/quick-register-barcode',
    requireAdmin,
    validateRequest(quickRegisterBarcodeSchema),
    controller.quickRegisterBarcode
  );
  router.get('/:id/details', validateRequest(objectIdParamSchema, 'params'), controller.getDetails);
  router.get('/:id', validateRequest(objectIdParamSchema, 'params'), controller.getById);
  router.patch(
    '/:id',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(updateProductSchema),
    controller.update
  );
  router.delete('/:id', requireAdmin, validateRequest(objectIdParamSchema, 'params'), controller.softDelete);

  return router;
}
