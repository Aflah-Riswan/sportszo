import { NextFunction, Request, Response } from 'express';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

/**
 * Lightweight in-memory rate limiter for protecting login & sensitive endpoints
 * without external infrastructure dependencies.
 */
export function createRateLimiter(options: { windowMs: number; maxAttempts: number }) {
  const buckets = new Map<string, RateLimitBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.maxAttempts) {
      const retrySeconds = Math.ceil((existing.resetAt - now) / 1000);
      res.status(429).json({
        success: false,
        message: `Too many login attempts. Please try again in ${retrySeconds}s.`,
      });
      return;
    }

    existing.count += 1;
    next();
  };
}
