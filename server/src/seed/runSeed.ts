import { connectDatabase, disconnectDatabase } from '../config/database';
import { logger } from '../utils/logger';
import { runDatabaseSeed } from './seedData';

async function main() {
  try {
    await connectDatabase();
    const summary = await runDatabaseSeed();
    logger.info('Database seeded successfully', summary);
    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    logger.error('Seed script failed', error);
    process.exit(1);
  }
}

main();
