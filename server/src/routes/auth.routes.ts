import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import {
  changePasswordSchema,
  createOwnerSchema,
  loginSchema,
  updateOwnerSchema,
} from '../dtos/auth.dto';
import { objectIdParamSchema } from '../dtos/common.dto';
import { authenticateOwner } from '../middlewares/auth.middleware';
import { createRateLimiter } from '../middlewares/rateLimit.middleware';
import { validateRequest } from '../middlewares/validate.middleware';

export function createAuthRoutes(controller: AuthController): Router {
  const router = Router();
  const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxAttempts: 25 });

  router.post('/login', loginLimiter, validateRequest(loginSchema), controller.login);
  router.get('/me', authenticateOwner, controller.me);
  router.get('/owners', authenticateOwner, controller.listOwners);
  router.post(
    '/owners',
    authenticateOwner,
    validateRequest(createOwnerSchema),
    controller.createOwner
  );
  router.patch(
    '/owners/:id',
    authenticateOwner,
    validateRequest(objectIdParamSchema, 'params'),
    validateRequest(updateOwnerSchema),
    controller.updateOwner
  );
  router.delete(
    '/owners/:id',
    authenticateOwner,
    validateRequest(objectIdParamSchema, 'params'),
    controller.deleteOwner
  );
  router.post(
    '/change-password',
    authenticateOwner,
    validateRequest(changePasswordSchema),
    controller.changePassword
  );

  return router;
}
