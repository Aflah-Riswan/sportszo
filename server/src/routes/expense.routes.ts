import { Router } from 'express';
import { ExpenseController } from '../controllers/expense.controller';
import { objectIdParamSchema } from '../dtos/common.dto';
import {
  addPurchasePaymentSchema,
  createExpenseSchema,
  returnPurchaseItemSchema,
  softDeleteExpenseSchema,
  updateExpenseSchema,
} from '../dtos/expense.dto';
import { authenticateOwner, requireAdmin } from '../middlewares/auth.middleware';
import { validateRequest } from '../middlewares/validate.middleware';

export function createExpenseRoutes(controller: ExpenseController): Router {
  const router = Router();

  router.use(authenticateOwner);
  router.get('/', controller.list);
  router.post('/', validateRequest(createExpenseSchema), controller.create);
  router.patch(
    '/:id',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(updateExpenseSchema),
    controller.update
  );
  router.post(
    '/:id/payments',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(addPurchasePaymentSchema),
    controller.addPayment
  );
  router.post(
    '/:id/returns',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(returnPurchaseItemSchema),
    controller.returnItem
  );
  router.post(
    '/:id/delete',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(softDeleteExpenseSchema),
    controller.softDelete
  );
  router.delete(
    '/:id',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    controller.softDelete
  );

  return router;
}
