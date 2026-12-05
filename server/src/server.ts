import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env, validateProductionEnv } from './config/env';
import { bootstrapInitialAdminAndSettings } from './seed/seedData';
import { logger } from './utils/logger';

async function bootstrap() {
  try {
    validateProductionEnv();
    await connectDatabase();
    await bootstrapInitialAdminAndSettings();
    const app = createApp();
    const server = app.listen(env.port, () => {
      logger.info(`Sports Shop API server running on http://localhost:${env.port}`);
    });

    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}, shutting down gracefully...`);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10000).unref();
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    logger.error('Failed to start server', error);
    process.exit(1);
  }
}

bootstrap();
