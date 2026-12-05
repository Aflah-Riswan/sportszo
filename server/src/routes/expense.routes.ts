import { Router } from 'express';
import { ExpenseController } from '../controllers/expense.controller';
import { objectIdParamSchema } from '../dtos/common.dto';
import { createExpenseSchema } from '../dtos/expense.dto';
import { authenticateOwner } from '../middlewares/auth.middleware';
import { validateRequest } from '../middlewares/validate.middleware';

export function createExpenseRoutes(controller: ExpenseController): Router {
  const router = Router();

  router.use(authenticateOwner);
  router.get('/', controller.list);
  router.post('/', validateRequest(createExpenseSchema), controller.create);
  router.delete('/:id', validateRequest(objectIdParamSchema, 'params'), controller.remove);

  return router;
}
