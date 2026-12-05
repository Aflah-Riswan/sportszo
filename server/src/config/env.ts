import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const DEV_JWT_FALLBACK = 'prosport_shop_dev_secret_key';

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/sports_shop_inventory',
  jwtSecret: process.env.JWT_SECRET || DEV_JWT_FALLBACK,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV || 'development',
  adminName: process.env.ADMIN_NAME?.trim() || 'Aflah',
  adminEmail: process.env.ADMIN_EMAIL?.trim().toLowerCase() || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminPhone: process.env.ADMIN_PHONE?.trim() || '',
  shopName: process.env.SHOP_NAME?.trim() || 'ProSport Hub',
  shopUpiId: process.env.SHOP_UPI_ID?.trim() || '',
  seedSampleCatalog:
    process.env.SEED_SAMPLE_CATALOG !== undefined
      ? process.env.SEED_SAMPLE_CATALOG === 'true'
      : (process.env.NODE_ENV || 'development') !== 'production',
};

/** Validates required environment variables before booting in production. */
export function validateProductionEnv(): void {
  if (env.nodeEnv !== 'production') return;

  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be set in production');
  }
  if (
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET === DEV_JWT_FALLBACK ||
    process.env.JWT_SECRET === 'replace_with_a_strong_secret_key' ||
    process.env.JWT_SECRET.length < 16
  ) {
    throw new Error('A strong JWT_SECRET (minimum 16 characters) must be set in production');
  }
  if (!process.env.CLIENT_ORIGIN) {
    throw new Error('CLIENT_ORIGIN must be set in production');
  }
}
