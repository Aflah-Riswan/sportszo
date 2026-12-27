import { Router } from 'express';
import { BillController } from '../controllers/bill.controller';
import {
  createBillSchema,
  recordCustomerReturnSchema,
  settleCareOfSchema,
  updateBillSchema,
  voidBillSchema,
} from '../dtos/bill.dto';
import { objectIdParamSchema } from '../dtos/common.dto';
import { authenticateOwner, requireAdmin } from '../middlewares/auth.middleware';
import { validateRequest } from '../middlewares/validate.middleware';

export function createBillRoutes(controller: BillController): Router {
  const router = Router();

  router.use(authenticateOwner);
  router.get('/', controller.list);
  router.post('/', validateRequest(createBillSchema), controller.create);
  router.get('/:id', validateRequest(objectIdParamSchema, 'params'), controller.getById);
  router.patch(
    '/:id',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(updateBillSchema),
    controller.update
  );
  router.post(
    '/:id/settle',
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(settleCareOfSchema),
    controller.settleCareOf
  );
  router.post(
    '/:id/void',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(voidBillSchema),
    controller.voidBill
  );
  router.post(
    '/:id/customer-return',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(recordCustomerReturnSchema),
    controller.recordCustomerReturn
  );

  return router;
}
