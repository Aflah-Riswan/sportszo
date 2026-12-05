import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { createContainer } from './config/container';
import { env } from './config/env';
import { errorHandler } from './middlewares/error.middleware';
import { createApiRouter } from './routes';

export function createApp() {
  const app = express();
  const container = createContainer();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(compression());
  app.use(
    cors({
      origin: env.clientOrigin.split(',').map((o) => o.trim().replace(/\/+$/, '')),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

  app.use('/api/v1', createApiRouter(container));

  app.use((_req, res) => {
    res.status(404).json({ success: false, message: 'API endpoint not found' });
  });

  app.use(errorHandler);

  return app;
}
