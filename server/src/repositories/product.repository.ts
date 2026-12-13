import { Types } from 'mongoose';
import { CategoryModel } from '../models/category.model';
import { ProductDocument, ProductModel } from '../models/product.model';
import { VariantModel } from '../models/variant.model';
import { IProduct, IProductVariant } from '../types/domain.types';
import {
  IProductRepository,
  IProductWithVariants,
  PaginatedResult,
  ProductQueryFilter,
} from '../types/repository.types';
import { BaseRepository } from './base.repository';

function mapVariantPlain(v: Record<string, unknown>): IProductVariant {
  const rawAttrs = v.attributes;
  const attributes: Record<string, string> = {};
  if (rawAttrs instanceof Map) {
    rawAttrs.forEach((val, key) => {
      if (val !== undefined && val !== null) attributes[String(key)] = String(val);
    });
  } else if (rawAttrs && typeof rawAttrs === 'object') {
    for (const [k, val] of Object.entries(rawAttrs as Record<string, unknown>)) {
      if (val !== undefined && val !== null) attributes[k] = String(val);
    }
  }

  return {
    ...(v as unknown as IProductVariant),
    _id: String(v._id),
    productId: String(v.productId),
    createdBy: String(v.createdBy),
    attributes,
  };
}

export class ProductRepository
  extends BaseRepository<IProduct, ProductDocument>
  implements IProductRepository
{
  constructor() {
    super(ProductModel);
  }

  async findAllWithFilter(
    filter: ProductQueryFilter
  ): Promise<PaginatedResult<IProductWithVariants>> {
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(200, Math.max(1, filter.limit ?? 100));
    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = {};
    if (filter.activeOnly !== false) {
      query.isActive = true;
    }
    if (filter.categoryId && Types.ObjectId.isValid(filter.categoryId)) {
      query.categoryId = new Types.ObjectId(filter.categoryId);
    }
    if (filter.supplierName && filter.supplierName.trim()) {
      const escapedSupplier = filter.supplierName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.supplierName = new RegExp(`^${escapedSupplier}$`, 'i');
    }

    if (filter.search && filter.search.trim()) {
      const regex = new RegExp(filter.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const matchingVariants = await VariantModel.find({
        $or: [{ sku: regex }, { barcode: regex }, { variantLabel: regex }],
      })
        .select('productId')
        .lean();

      const variantProductIds = matchingVariants.map((v) => v.productId);
      query.$or = [
        { name: regex },
        { brand: regex },
        { supplierName: regex },
        { description: regex },
        ...(variantProductIds.length > 0 ? [{ _id: { $in: variantProductIds } }] : []),
      ];
    }

    const [total, products] = await Promise.all([
      this.model.countDocuments(query),
      this.model
        .find(query)
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const productIds = products.map((p) => p._id);
    const categoryIds = Array.from(new Set(products.map((p) => String(p.categoryId))));

    const [variants, categories] = await Promise.all([
      VariantModel.find({
        productId: { $in: productIds },
        ...(filter.activeOnly !== false ? { isActive: true } : {}),
      })
        .sort({ variantLabel: 1 })
        .lean(),
      CategoryModel.find({ _id: { $in: categoryIds } }).lean(),
    ]);

    const categoryMap = new Map<string, string>();
    for (const c of categories) {
      categoryMap.set(String(c._id), c.name);
    }

    const variantsByProduct = new Map<string, IProductVariant[]>();
    for (const v of variants) {
      const pid = String(v.productId);
      const list = variantsByProduct.get(pid) ?? [];
      list.push(mapVariantPlain(v as unknown as Record<string, unknown>));
      variantsByProduct.set(pid, list);
    }

    const items: IProductWithVariants[] = products.map((p) => ({
      ...this.toDomain(p),
      categoryId: String(p.categoryId),
      createdBy: String(p.createdBy),
      categoryName: categoryMap.get(String(p.categoryId)) ?? 'Uncategorized',
      variants: variantsByProduct.get(String(p._id)) ?? [],
    }));

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findByIdWithVariants(id: string): Promise<IProductWithVariants | null> {
    const product = await this.model.findById(id).lean();
    if (!product) return null;

    const [variants, category] = await Promise.all([
      VariantModel.find({ productId: product._id, isActive: true }).sort({ variantLabel: 1 }).lean(),
      CategoryModel.findById(product.categoryId).lean(),
    ]);

    return {
      ...this.toDomain(product),
      categoryId: String(product.categoryId),
      createdBy: String(product.createdBy),
      categoryName: category?.name ?? 'Uncategorized',
      variants: variants.map((v) => mapVariantPlain(v as unknown as Record<string, unknown>)),
    };
  }

  async findByNameAndCategory(name: string, categoryId: string): Promise<IProduct | null> {
    const doc = await this.model
      .findOne({
        name: new RegExp(`^${name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
        categoryId,
        isActive: true,
      })
      .lean();
    return doc ? this.toDomain(doc) : null;
  }

  async findDistinctSuppliers(): Promise<string[]> {
    const suppliers = await this.model.distinct('supplierName', {
      isActive: true,
      supplierName: { $exists: true, $nin: ['', null] },
    });
    return suppliers.map((s) => String(s).trim()).filter(Boolean).sort();
  }
}
