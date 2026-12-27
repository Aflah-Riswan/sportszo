import { Router } from 'express';
import { ExpenseController } from '../controllers/expense.controller';
import { objectIdParamSchema } from '../dtos/common.dto';
import {
  addPurchasePaymentSchema,
  createExpenseSchema,
  returnPurchaseItemSchema,
  softDeleteExpenseSchema,
} from '../dtos/expense.dto';
import { authenticateOwner, requireAdmin } from '../middlewares/auth.middleware';
import { validateRequest } from '../middlewares/validate.middleware';

export function createExpenseRoutes(controller: ExpenseController): Router {
  const router = Router();

  router.use(authenticateOwner, requireAdmin);
  router.get('/', controller.list);
  router.post('/', validateRequest(createExpenseSchema), controller.create);
  router.post(
    '/:id/payments',
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(addPurchasePaymentSchema),
    controller.addPayment
  );
  router.post(
    '/:id/returns',
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(returnPurchaseItemSchema),
    controller.returnItem
  );
  router.post(
    '/:id/delete',
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(softDeleteExpenseSchema),
    controller.softDelete
  );
  router.delete('/:id', validateRequest(objectIdParamSchema, 'params'), controller.softDelete);

  return router;
}
