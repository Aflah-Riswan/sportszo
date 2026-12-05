import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { CategoryModel } from '../models/category.model';
import { OwnerModel } from '../models/owner.model';
import { ProductModel } from '../models/product.model';
import { ShopSettingsModel } from '../models/shopSettings.model';
import { VariantModel } from '../models/variant.model';
import { IVariantAttributes } from '../types/domain.types';
import { buildVariantLabel, generateSku, slugify } from '../utils/codeGenerator';
import { logger } from '../utils/logger';

interface SeedVariant {
  attributes: IVariantAttributes;
  costPrice: number;
  sellingPrice: number;
  stockQty: number;
  lowStockThreshold?: number;
  barcode?: string;
}

interface SeedProduct {
  name: string;
  brand?: string;
  isCustomService?: boolean;
  variants: SeedVariant[];
}

interface SeedCategory {
  name: string;
  description: string;
  displayOrder: number;
  products: SeedProduct[];
}

const OWNERS_SEED = [
  { name: 'Owner 1 (Aflah)', email: 'owner1@prosport.in', phone: '+91 98765 00001' },
  { name: 'Owner 2 (Partner)', email: 'owner2@prosport.in', phone: '+91 98765 00002' },
  { name: 'Owner 3 (Partner)', email: 'owner3@prosport.in', phone: '+91 98765 00003' },
  { name: 'Owner 4 (Partner)', email: 'owner4@prosport.in', phone: '+91 98765 00004' },
  { name: 'Owner 5 (Partner)', email: 'owner5@prosport.in', phone: '+91 98765 00005' },
];

const CATALOG_SEED: SeedCategory[] = [
  {
    name: 'Jerseys & Clothing',
    description: 'Match jerseys, training wear, shorts, jackets & sportswear',
    displayOrder: 1,
    products: [
      {
        name: 'Jerseys',
        variants: [
          { attributes: { size: 'M', color: 'Royal Blue' }, costPrice: 220, sellingPrice: 399, stockQty: 25 },
          { attributes: { size: 'L', color: 'Royal Blue' }, costPrice: 220, sellingPrice: 399, stockQty: 20 },
          { attributes: { size: 'XL', color: 'Red' }, costPrice: 230, sellingPrice: 420, stockQty: 15 },
          { attributes: { size: 'L', color: 'Black' }, costPrice: 220, sellingPrice: 399, stockQty: 18 },
        ],
      },
      {
        name: 'Full-Sleeve Jerseys',
        variants: [
          { attributes: { size: 'M', color: 'Navy Blue' }, costPrice: 290, sellingPrice: 499, stockQty: 16 },
          { attributes: { size: 'L', color: 'Black' }, costPrice: 290, sellingPrice: 499, stockQty: 14 },
          { attributes: { size: 'XL', color: 'White' }, costPrice: 300, sellingPrice: 520, stockQty: 10 },
        ],
      },
      {
        name: 'Track Pants',
        variants: [
          { attributes: { size: 'M', color: 'Black' }, costPrice: 320, sellingPrice: 550, stockQty: 20 },
          { attributes: { size: 'L', color: 'Navy Blue' }, costPrice: 320, sellingPrice: 550, stockQty: 18 },
          { attributes: { size: 'XL', color: 'Charcoal Grey' }, costPrice: 340, sellingPrice: 580, stockQty: 12 },
        ],
      },
      {
        name: 'Normal Shorts',
        variants: [
          { attributes: { size: 'M', color: 'Black' }, costPrice: 130, sellingPrice: 249, stockQty: 30 },
          { attributes: { size: 'L', color: 'Navy Blue' }, costPrice: 130, sellingPrice: 249, stockQty: 25 },
          { attributes: { size: 'XL', color: 'White' }, costPrice: 140, sellingPrice: 260, stockQty: 15 },
        ],
      },
      {
        name: 'Casual Shorts',
        variants: [
          { attributes: { size: 'M', color: 'Grey' }, costPrice: 200, sellingPrice: 350, stockQty: 16 },
          { attributes: { size: 'L', color: 'Olive' }, costPrice: 200, sellingPrice: 350, stockQty: 15 },
        ],
      },
      {
        name: 'Five-Sleeve Jerseys',
        variants: [
          { attributes: { size: 'M', color: 'Sky Blue' }, costPrice: 260, sellingPrice: 450, stockQty: 14 },
          { attributes: { size: 'L', color: 'Black' }, costPrice: 260, sellingPrice: 450, stockQty: 14 },
        ],
      },
      {
        name: "Kids' Jersey Sets",
        variants: [
          { attributes: { size: '24 (6-7 Yrs)', color: 'Blue', fit: 'Kids' }, costPrice: 210, sellingPrice: 380, stockQty: 15 },
          { attributes: { size: '28 (8-10 Yrs)', color: 'Red', fit: 'Kids' }, costPrice: 220, sellingPrice: 399, stockQty: 18 },
          { attributes: { size: '32 (11-13 Yrs)', color: 'Yellow', fit: 'Kids' }, costPrice: 240, sellingPrice: 420, stockQty: 12 },
        ],
      },
      {
        name: 'Jackets',
        variants: [
          { attributes: { size: 'M', color: 'Black' }, costPrice: 520, sellingPrice: 899, stockQty: 10 },
          { attributes: { size: 'L', color: 'Navy Blue' }, costPrice: 520, sellingPrice: 899, stockQty: 12 },
          { attributes: { size: 'XL', color: 'Red/Black' }, costPrice: 550, sellingPrice: 950, stockQty: 8 },
        ],
      },
    ],
  },
  {
    name: 'Sports Equipment & Accessories',
    description: 'Boots, shoes, footballs, bags, whistles, pumps & match gear',
    displayOrder: 2,
    products: [
      {
        name: 'Sports Bags',
        variants: [
          { attributes: { size: 'Medium (30L)', color: 'Black' }, costPrice: 420, sellingPrice: 750, stockQty: 12, barcode: '890100000101' },
          { attributes: { size: 'Large (45L)', color: 'Navy/Orange' }, costPrice: 550, sellingPrice: 980, stockQty: 8, barcode: '890100000102' },
        ],
      },
      {
        name: 'Football Boots',
        brand: 'Nivia / Vector',
        variants: [
          { attributes: { size: 'UK 7', color: 'Neon Green' }, costPrice: 780, sellingPrice: 1299, stockQty: 8, barcode: '890100000201' },
          { attributes: { size: 'UK 8', color: 'Black/Gold' }, costPrice: 780, sellingPrice: 1299, stockQty: 10, barcode: '890100000202' },
          { attributes: { size: 'UK 9', color: 'White/Blue' }, costPrice: 820, sellingPrice: 1350, stockQty: 6, barcode: '890100000203' },
        ],
      },
      {
        name: 'Footballs',
        brand: 'Cosco / Nivia',
        variants: [
          { attributes: { size: 'Size 5', color: 'White/Blue' }, costPrice: 450, sellingPrice: 799, stockQty: 18, barcode: '890100000301' },
          { attributes: { size: 'Size 4', color: 'Yellow/Black' }, costPrice: 380, sellingPrice: 680, stockQty: 12, barcode: '890100000302' },
        ],
      },
      {
        name: 'Turf Boots',
        variants: [
          { attributes: { size: 'UK 7', color: 'Orange/Black' }, costPrice: 720, sellingPrice: 1199, stockQty: 9, barcode: '890100000401' },
          { attributes: { size: 'UK 8', color: 'Royal Blue' }, costPrice: 720, sellingPrice: 1199, stockQty: 11, barcode: '890100000402' },
          { attributes: { size: 'UK 9', color: 'Black' }, costPrice: 750, sellingPrice: 1250, stockQty: 7, barcode: '890100000403' },
        ],
      },
      {
        name: 'Running Shoes',
        variants: [
          { attributes: { size: 'UK 7', color: 'Grey/Neon' }, costPrice: 850, sellingPrice: 1450, stockQty: 8, barcode: '890100000501' },
          { attributes: { size: 'UK 8', color: 'Black/White' }, costPrice: 850, sellingPrice: 1450, stockQty: 10, barcode: '890100000502' },
          { attributes: { size: 'UK 9', color: 'Navy Blue' }, costPrice: 880, sellingPrice: 1499, stockQty: 6, barcode: '890100000503' },
        ],
      },
      {
        name: 'Bibs',
        variants: [
          { attributes: { size: 'Adult Free', color: 'Fluorescent Green' }, costPrice: 65, sellingPrice: 120, stockQty: 40 },
          { attributes: { size: 'Adult Free', color: 'Fluorescent Orange' }, costPrice: 65, sellingPrice: 120, stockQty: 40 },
        ],
      },
      {
        name: 'Water Bottles',
        variants: [
          { attributes: { size: '750ml', color: 'Black' }, costPrice: 90, sellingPrice: 180, stockQty: 30, barcode: '890100000601' },
          { attributes: { size: '1 Litre', color: 'Blue' }, costPrice: 115, sellingPrice: 220, stockQty: 24, barcode: '890100000602' },
        ],
      },
      {
        name: 'Whistles',
        variants: [
          { attributes: { size: 'Standard', color: 'Black', material: 'Pealess Plastic' }, costPrice: 45, sellingPrice: 99, stockQty: 35, barcode: '890100000701' },
          { attributes: { size: 'Pro Metal', color: 'Silver', material: 'Steel' }, costPrice: 70, sellingPrice: 149, stockQty: 20, barcode: '890100000702' },
        ],
      },
      {
        name: 'Hand Pumps',
        variants: [
          { attributes: { size: 'Dual-Action', color: 'Blue/Black' }, costPrice: 110, sellingPrice: 220, stockQty: 18, barcode: '890100000801' },
        ],
      },
      {
        name: 'Hairbands',
        variants: [
          { attributes: { size: 'Free Size', color: 'Black' }, costPrice: 25, sellingPrice: 60, stockQty: 50 },
          { attributes: { size: 'Free Size', color: 'White' }, costPrice: 25, sellingPrice: 60, stockQty: 45 },
        ],
      },
      {
        name: 'Captain Bands',
        variants: [
          { attributes: { size: 'Adult', color: 'Neon Yellow' }, costPrice: 35, sellingPrice: 80, stockQty: 30 },
          { attributes: { size: 'Adult', color: 'Red' }, costPrice: 35, sellingPrice: 80, stockQty: 25 },
        ],
      },
      {
        name: 'Palm Hand Grips',
        variants: [
          { attributes: { size: 'Free Size', color: 'Black' }, costPrice: 85, sellingPrice: 160, stockQty: 22 },
          { attributes: { size: 'Free Size', color: 'Red/Black' }, costPrice: 85, sellingPrice: 160, stockQty: 18 },
        ],
      },
    ],
  },
  {
    name: 'Socks',
    description: 'Football socks, grip socks, three-quarter, half & kids socks',
    displayOrder: 3,
    products: [
      {
        name: 'Three-Quarter Socks',
        variants: [
          { attributes: { size: 'Free Size', color: 'Black' }, costPrice: 70, sellingPrice: 140, stockQty: 40 },
          { attributes: { size: 'Free Size', color: 'White' }, costPrice: 70, sellingPrice: 140, stockQty: 40 },
          { attributes: { size: 'Free Size', color: 'Royal Blue' }, costPrice: 70, sellingPrice: 140, stockQty: 30 },
        ],
      },
      {
        name: 'Half Socks',
        variants: [
          { attributes: { size: 'Free Size', color: 'Black' }, costPrice: 55, sellingPrice: 110, stockQty: 35 },
          { attributes: { size: 'Free Size', color: 'White' }, costPrice: 55, sellingPrice: 110, stockQty: 35 },
        ],
      },
      {
        name: 'Grip Socks',
        variants: [
          { attributes: { size: 'Free Size', color: 'Black' }, costPrice: 120, sellingPrice: 249, stockQty: 30, barcode: '890100000901' },
          { attributes: { size: 'Free Size', color: 'White' }, costPrice: 120, sellingPrice: 249, stockQty: 28, barcode: '890100000902' },
          { attributes: { size: 'Free Size', color: 'Navy Blue' }, costPrice: 120, sellingPrice: 249, stockQty: 20, barcode: '890100000903' },
        ],
      },
      {
        name: "Kids' Socks",
        variants: [
          { attributes: { size: 'Kids (6-12 Yrs)', color: 'Black', fit: 'Kids' }, costPrice: 45, sellingPrice: 95, stockQty: 30 },
          { attributes: { size: 'Kids (6-12 Yrs)', color: 'White', fit: 'Kids' }, costPrice: 45, sellingPrice: 95, stockQty: 30 },
        ],
      },
    ],
  },
  {
    name: 'Sports Supports & Protective Gear',
    description: 'Shin guards, compression wear, joint supports, binders & guards',
    displayOrder: 4,
    products: [
      {
        name: 'Shin Guard Supporters',
        variants: [
          { attributes: { size: 'M', color: 'Black' }, costPrice: 65, sellingPrice: 130, stockQty: 25 },
          { attributes: { size: 'L', color: 'White' }, costPrice: 65, sellingPrice: 130, stockQty: 25 },
        ],
      },
      {
        name: 'Shin Guards',
        variants: [
          { attributes: { size: 'M', color: 'Black/Red' }, costPrice: 130, sellingPrice: 250, stockQty: 22, barcode: '890100001001' },
          { attributes: { size: 'L', color: 'Blue/Black' }, costPrice: 140, sellingPrice: 270, stockQty: 18, barcode: '890100001002' },
        ],
      },
      {
        name: 'Compression Half-Sleeve Shirts',
        variants: [
          { attributes: { size: 'M', color: 'Black' }, costPrice: 220, sellingPrice: 399, stockQty: 18 },
          { attributes: { size: 'L', color: 'White' }, costPrice: 220, sellingPrice: 399, stockQty: 16 },
          { attributes: { size: 'XL', color: 'Navy Blue' }, costPrice: 230, sellingPrice: 420, stockQty: 12 },
        ],
      },
      {
        name: 'Normal Arm Sleeves',
        variants: [
          { attributes: { size: 'Free Size', color: 'Black' }, costPrice: 60, sellingPrice: 120, stockQty: 35 },
          { attributes: { size: 'Free Size', color: 'White' }, costPrice: 60, sellingPrice: 120, stockQty: 30 },
        ],
      },
      {
        name: 'Leg Sleeves',
        variants: [
          { attributes: { size: 'M', color: 'Black' }, costPrice: 95, sellingPrice: 180, stockQty: 24 },
          { attributes: { size: 'L', color: 'White' }, costPrice: 95, sellingPrice: 180, stockQty: 20 },
        ],
      },
      {
        name: 'Ankle Supports',
        variants: [
          { attributes: { size: 'M', color: 'Black' }, costPrice: 110, sellingPrice: 210, stockQty: 20, barcode: '890100001101' },
          { attributes: { size: 'L', color: 'Beige' }, costPrice: 110, sellingPrice: 210, stockQty: 15, barcode: '890100001102' },
        ],
      },
      {
        name: 'Elbow Supports',
        variants: [
          { attributes: { size: 'M', color: 'Black' }, costPrice: 105, sellingPrice: 199, stockQty: 18 },
          { attributes: { size: 'L', color: 'Grey' }, costPrice: 105, sellingPrice: 199, stockQty: 16 },
        ],
      },
      {
        name: 'Knee Supports',
        variants: [
          { attributes: { size: 'M', color: 'Black' }, costPrice: 145, sellingPrice: 280, stockQty: 22, barcode: '890100001201' },
          { attributes: { size: 'L', color: 'Black/Blue' }, costPrice: 145, sellingPrice: 280, stockQty: 20, barcode: '890100001202' },
          { attributes: { size: 'XL', color: 'Black' }, costPrice: 155, sellingPrice: 299, stockQty: 14, barcode: '890100001203' },
        ],
      },
      {
        name: 'Wrist Supports',
        variants: [
          { attributes: { size: 'Free Size', color: 'Black' }, costPrice: 75, sellingPrice: 150, stockQty: 28 },
          { attributes: { size: 'Free Size', color: 'Blue' }, costPrice: 75, sellingPrice: 150, stockQty: 20 },
        ],
      },
      {
        name: 'Palm Supports',
        variants: [
          { attributes: { size: 'M', color: 'Black' }, costPrice: 80, sellingPrice: 160, stockQty: 20 },
          { attributes: { size: 'L', color: 'Beige' }, costPrice: 80, sellingPrice: 160, stockQty: 18 },
        ],
      },
      {
        name: 'Athletics Safety Pads',
        variants: [
          { attributes: { size: 'M', color: 'Black' }, costPrice: 190, sellingPrice: 350, stockQty: 12 },
          { attributes: { size: 'L', color: 'Black' }, costPrice: 200, sellingPrice: 370, stockQty: 10 },
        ],
      },
      {
        name: 'Ankle Binders',
        variants: [
          { attributes: { size: 'Free Size', color: 'Black/Grey' }, costPrice: 125, sellingPrice: 240, stockQty: 18 },
        ],
      },
      {
        name: 'Knee Binders',
        variants: [
          { attributes: { size: 'M', color: 'Black' }, costPrice: 160, sellingPrice: 310, stockQty: 16 },
          { attributes: { size: 'L', color: 'Black' }, costPrice: 160, sellingPrice: 310, stockQty: 16 },
        ],
      },
      {
        name: 'Abdominal Guards',
        variants: [
          { attributes: { size: 'Adult', color: 'White' }, costPrice: 90, sellingPrice: 180, stockQty: 20 },
          { attributes: { size: 'Youth', color: 'White', fit: 'Kids' }, costPrice: 75, sellingPrice: 150, stockQty: 15 },
        ],
      },
      {
        name: 'Patella Straps',
        variants: [
          { attributes: { size: 'Free Size', color: 'Black' }, costPrice: 95, sellingPrice: 190, stockQty: 22 },
        ],
      },
      {
        name: 'Hand Grips',
        variants: [
          { attributes: { size: 'Standard', color: 'Black/Red' }, costPrice: 110, sellingPrice: 220, stockQty: 18 },
        ],
      },
    ],
  },
  {
    name: 'Training & Fitness Accessories',
    description: 'Resistance bands, wraps, gym gloves, insoles & athletic tape',
    displayOrder: 5,
    products: [
      {
        name: 'Resistance Loop Bands (for Leg Strengthening)',
        variants: [
          { attributes: { size: 'Light (15 lbs)', color: 'Yellow' }, costPrice: 95, sellingPrice: 190, stockQty: 20, barcode: '890100001301' },
          { attributes: { size: 'Medium (25 lbs)', color: 'Red' }, costPrice: 110, sellingPrice: 220, stockQty: 20, barcode: '890100001302' },
          { attributes: { size: 'Heavy (40 lbs)', color: 'Black' }, costPrice: 130, sellingPrice: 260, stockQty: 16, barcode: '890100001303' },
        ],
      },
      {
        name: 'Boxing Hand Wraps',
        variants: [
          { attributes: { size: '3m', color: 'Black' }, costPrice: 110, sellingPrice: 220, stockQty: 18, barcode: '890100001401' },
          { attributes: { size: '4.5m', color: 'Red' }, costPrice: 130, sellingPrice: 260, stockQty: 15, barcode: '890100001402' },
        ],
      },
      {
        name: 'Sports Gloves (Gym Gloves)',
        variants: [
          { attributes: { size: 'M', color: 'Black/Grey' }, costPrice: 180, sellingPrice: 349, stockQty: 16, barcode: '890100001501' },
          { attributes: { size: 'L', color: 'Black/Red' }, costPrice: 180, sellingPrice: 349, stockQty: 18, barcode: '890100001502' },
        ],
      },
      {
        name: 'Insoles',
        variants: [
          { attributes: { size: 'UK 7-8', color: 'Blue/Gel' }, costPrice: 120, sellingPrice: 240, stockQty: 20 },
          { attributes: { size: 'UK 9-10', color: 'Blue/Gel' }, costPrice: 120, sellingPrice: 240, stockQty: 20 },
        ],
      },
      {
        name: 'Athletic Tape',
        variants: [
          { attributes: { size: '3.8cm x 10m', color: 'White' }, costPrice: 60, sellingPrice: 120, stockQty: 45, barcode: '890100001601' },
          { attributes: { size: '5cm x 5m (Kinesio)', color: 'Black' }, costPrice: 95, sellingPrice: 199, stockQty: 30, barcode: '890100001602' },
          { attributes: { size: '5cm x 5m (Kinesio)', color: 'Blue' }, costPrice: 95, sellingPrice: 199, stockQty: 25, barcode: '890100001603' },
        ],
      },
    ],
  },
];

async function ensureDefaultShopSettings(): Promise<void> {
  const existingSettings = await ShopSettingsModel.findOne();
  if (existingSettings) return;

  await ShopSettingsModel.create({
    shopName: env.shopName,
    tagline: 'Sports Apparel, Footwear & Sports Gear',
    address: '',
    phone: '',
    upiId: env.shopUpiId,
    upiPayeeName: env.shopName,
    currencySymbol: '₹',
    currencyCode: 'INR',
    defaultPrintFormat: 'THERMAL_80MM',
    receiptFooterNote: 'Thank you for shopping with us! Exchange within 7 days with bill.',
  });
}

async function ensureConfiguredAdminOwner(): Promise<string | null> {
  if (!env.adminEmail || !env.adminPassword) return null;

  if (env.nodeEnv === 'production' && env.adminPassword.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters in production');
  }

  const existing = await OwnerModel.findOne({ email: env.adminEmail });
  if (existing) return String(existing._id);

  const passwordHash = await bcrypt.hash(env.adminPassword, 10);
  const created = await OwnerModel.create({
    name: env.adminName,
    email: env.adminEmail,
    phone: env.adminPhone || undefined,
    passwordHash,
    isActive: true,
  });
  return String(created._id);
}

/**
 * Safely initializes the primary admin account (from ADMIN_EMAIL / ADMIN_PASSWORD)
 * and ShopSettings when booting against an empty database (e.g. cloud deploy first start).
 */
export async function bootstrapInitialAdminAndSettings(): Promise<void> {
  await ensureDefaultShopSettings();

  const existingOwners = await OwnerModel.countDocuments();
  if (existingOwners > 0) return;

  if (!env.adminEmail || !env.adminPassword) {
    if (env.nodeEnv === 'production') {
      logger.warn(
        'No owners exist in database yet. Set ADMIN_EMAIL and ADMIN_PASSWORD env vars and restart, or run the seed script.'
      );
    }
    return;
  }

  await ensureConfiguredAdminOwner();
  logger.info(`Bootstrapped initial shop admin account (${env.adminEmail})`);
}

export async function runDatabaseSeed(): Promise<{
  ownersCount: number;
  categoriesCount: number;
  productsCount: number;
  variantsCount: number;
}> {
  let primaryOwnerId = '';

  if (env.nodeEnv === 'production') {
    const adminId = await ensureConfiguredAdminOwner();
    if (!adminId) {
      throw new Error(
        'In production, ADMIN_EMAIL and ADMIN_PASSWORD must be set before running seed'
      );
    }
    primaryOwnerId = adminId;
  } else if (env.adminEmail && env.adminPassword) {
    primaryOwnerId = (await ensureConfiguredAdminOwner()) || '';
  } else {
    const defaultPasswordHash = await bcrypt.hash('owner123', 10);
    for (const ownerData of OWNERS_SEED) {
      const existing = await OwnerModel.findOne({ email: ownerData.email });
      if (!existing) {
        const created = await OwnerModel.create({
          ...ownerData,
          passwordHash: defaultPasswordHash,
          isActive: true,
        });
        if (!primaryOwnerId) primaryOwnerId = String(created._id);
      } else if (!primaryOwnerId) {
        primaryOwnerId = String(existing._id);
      }
    }
  }

  await ensureDefaultShopSettings();

  if (env.seedSampleCatalog && primaryOwnerId) {
    for (const catData of CATALOG_SEED) {
      const slug = slugify(catData.name);
      let category = await CategoryModel.findOne({ slug });
      if (!category) {
        category = await CategoryModel.create({
          name: catData.name,
          slug,
          description: catData.description,
          displayOrder: catData.displayOrder,
          isActive: true,
        });
      }

      for (const prodData of catData.products) {
        let product = await ProductModel.findOne({
          name: prodData.name,
          categoryId: category._id,
        });

        if (!product) {
          product = await ProductModel.create({
            name: prodData.name,
            categoryId: category._id,
            brand: prodData.brand,
            isCustomService: Boolean(prodData.isCustomService),
            hasVariants: true,
            isActive: true,
            createdBy: primaryOwnerId,
          });
        }

        const existingVariants = await VariantModel.countDocuments({ productId: product._id });
        if (existingVariants === 0) {
          for (const vData of prodData.variants) {
            const variantLabel = buildVariantLabel(vData.attributes);
            const sku = generateSku(prodData.name, vData.attributes);
            await VariantModel.create({
              productId: product._id,
              sku,
              barcode: vData.barcode,
              variantLabel,
              attributes: vData.attributes,
              costPrice: vData.costPrice,
              sellingPrice: vData.sellingPrice,
              stockQty: vData.stockQty,
              lowStockThreshold: vData.lowStockThreshold ?? 5,
              isActive: true,
              createdBy: primaryOwnerId,
            });
          }
        }
      }
    }
  }

  const [ownersCount, categoriesCount, productsCount, variantsCount] = await Promise.all([
    OwnerModel.countDocuments(),
    CategoryModel.countDocuments(),
    ProductModel.countDocuments(),
    VariantModel.countDocuments(),
  ]);

  return { ownersCount, categoriesCount, productsCount, variantsCount };
}
