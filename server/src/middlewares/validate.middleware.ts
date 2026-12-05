import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { BadRequestError } from '../utils/appError';

type ValidationTarget = 'body' | 'params' | 'query';

export function validateRequest<T>(schema: ZodSchema<T>, target: ValidationTarget = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req[target]);
    if (!parsed.success) {
      const details = parsed.error.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      }));
      throw new BadRequestError(details[0]?.message || 'Validation failed', details);
    }

    (req as unknown as Record<string, unknown>)[target] = parsed.data;
    next();
  };
}
