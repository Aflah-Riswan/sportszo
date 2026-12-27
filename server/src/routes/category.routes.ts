import { Router } from 'express';
import { CategoryController } from '../controllers/category.controller';
import { createCategorySchema, updateCategorySchema } from '../dtos/category.dto';
import { objectIdParamSchema } from '../dtos/common.dto';
import { authenticateOwner, requireAdmin } from '../middlewares/auth.middleware';
import { validateRequest } from '../middlewares/validate.middleware';

export function createCategoryRoutes(controller: CategoryController): Router {
  const router = Router();

  router.use(authenticateOwner);
  router.get('/', controller.list);
  router.post('/', requireAdmin, validateRequest(createCategorySchema), controller.create);
  router.patch(
    '/:id',
    requireAdmin,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(updateCategorySchema),
    controller.update
  );

  return router;
}
