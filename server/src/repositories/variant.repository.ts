import { CategoryModel } from '../models/category.model';
import { ProductModel } from '../models/product.model';
import { VariantDocument, VariantModel } from '../models/variant.model';
import { IProduct, IProductVariant } from '../types/domain.types';
import { IVariantRepository, IVariantWithProduct } from '../types/repository.types';
import { BaseRepository } from './base.repository';

export class VariantRepository
  extends BaseRepository<IProductVariant, VariantDocument>
  implements IVariantRepository
{
  constructor() {
    super(VariantModel);
  }

  private normalizeAttributes(rawAttrs: unknown): Record<string, string> {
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
    return attributes;
  }

  protected override toDomain(doc: unknown): IProductVariant {
    const plain = doc as Record<string, unknown>;
    return {
      ...(plain as unknown as IProductVariant),
      _id: String(plain._id),
      productId: String(plain.productId),
      createdBy: String(plain.createdBy),
      attributes: this.normalizeAttributes(plain.attributes),
    };
  }

  private async attachProducts(variants: IProductVariant[]): Promise<IVariantWithProduct[]> {
    if (variants.length === 0) return [];
    const productIds = Array.from(new Set(variants.map((v) => v.productId)));
    const products = await ProductModel.find({ _id: { $in: productIds } }).lean();

    const categoryIds = Array.from(new Set(products.map((p) => String(p.categoryId))));
    const categories = await CategoryModel.find({ _id: { $in: categoryIds } }).lean();

    const categoryMap = new Map(categories.map((c) => [String(c._id), c.name]));
    const productMap = new Map<string, IProduct & { categoryName?: string }>();
    for (const p of products) {
      productMap.set(String(p._id), {
        ...p,
        _id: String(p._id),
        categoryId: String(p.categoryId),
        createdBy: String(p.createdBy),
        deletedBy: p.deletedBy ? String(p.deletedBy) : undefined,
        categoryName: categoryMap.get(String(p.categoryId)),
      });
    }

    return variants.map((v) => ({
      ...v,
      product: productMap.get(v.productId),
    }));
  }

  async findByBarcode(barcode: string): Promise<IVariantWithProduct | null> {
    const doc = await this.model.findOne({ barcode: barcode.trim(), isActive: true }).lean();
    if (!doc) return null;
    const [enriched] = await this.attachProducts([this.toDomain(doc)]);
    if (!enriched?.product || !enriched.product.isActive) return null;
    return enriched;
  }

  async findBySku(sku: string): Promise<IProductVariant | null> {
    const doc = await this.model.findOne({ sku: sku.trim().toUpperCase() }).lean();
    return doc ? this.toDomain(doc) : null;
  }

  async findByProductId(productId: string): Promise<IProductVariant[]> {
    const docs = await this.model.find({ productId }).sort({ variantLabel: 1 }).lean();
    return docs.map((d) => this.toDomain(d));
  }

  async findLowStock(limit = 50): Promise<IVariantWithProduct[]> {
    const docs = await this.model
      .find({
        isActive: true,
        $expr: { $lte: ['$stockQty', '$lowStockThreshold'] },
      })
      .sort({ stockQty: 1 })
      .limit(limit * 2)
      .lean();
    const enriched = await this.attachProducts(docs.map((d) => this.toDomain(d)));
    return enriched.filter((v) => v.product && v.product.isActive).slice(0, limit);
  }

  async findDamagedVariants(limit = 50): Promise<IVariantWithProduct[]> {
    const docs = await this.model
      .find({
        isActive: true,
        damagedQty: { $gt: 0 },
      })
      .sort({ damagedQty: -1, updatedAt: -1 })
      .limit(limit * 2)
      .lean();
    const enriched = await this.attachProducts(docs.map((d) => this.toDomain(d)));
    return enriched.filter((v) => v.product && v.product.isActive).slice(0, limit);
  }

  async deactivateByProductId(productId: string): Promise<void> {
    await this.model.updateMany({ productId }, { $set: { isActive: false } });
  }

  async adjustStockAtomic(id: string, quantityDelta: number): Promise<IProductVariant | null> {
    const filter: Record<string, unknown> = { _id: id };
    if (quantityDelta < 0) {
      filter.stockQty = { $gte: Math.abs(quantityDelta) };
    }

    const updated = await this.model
      .findOneAndUpdate(filter, { $inc: { stockQty: quantityDelta } }, { new: true })
      .lean();

    return updated ? this.toDomain(updated) : null;
  }

  async markDamagedAtomic(id: string, quantity: number): Promise<IProductVariant | null> {
    const safeQty = Math.abs(quantity);
    const updated = await this.model
      .findOneAndUpdate(
        { _id: id, stockQty: { $gte: safeQty } },
        { $inc: { stockQty: -safeQty, damagedQty: safeQty } },
        { new: true }
      )
      .lean();

    return updated ? this.toDomain(updated) : null;
  }

  async searchVariants(query: string, limit = 30): Promise<IVariantWithProduct[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const regex = new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    const matchingProducts = await ProductModel.find({
      isActive: true,
      $or: [{ name: regex }, { brand: regex }],
    })
      .select('_id')
      .lean();

    const productIds = matchingProducts.map((p) => p._id);

    const docs = await this.model
      .find({
        isActive: true,
        $or: [
          { barcode: regex },
          { sku: regex },
          { variantLabel: regex },
          ...(productIds.length > 0 ? [{ productId: { $in: productIds } }] : []),
        ],
      })
      .limit(limit)
      .lean();

    return this.attachProducts(docs.map((d) => this.toDomain(d)));
  }
}
