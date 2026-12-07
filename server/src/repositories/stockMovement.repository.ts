import { StockMovementModel } from '../models/stockMovement.model';
import { IStockMovement } from '../types/domain.types';
import { IStockMovementRepository } from '../types/repository.types';

export class StockMovementRepository implements IStockMovementRepository {
  async create(data: Omit<IStockMovement, '_id' | 'createdAt'>): Promise<IStockMovement> {
    const created = await StockMovementModel.create(data);
    const plain = created.toObject();
    return {
      ...plain,
      _id: String(plain._id),
      variantId: String(plain.variantId),
      productId: String(plain.productId),
      performedBy: String(plain.performedBy),
      referenceBillId: plain.referenceBillId ? String(plain.referenceBillId) : undefined,
    };
  }

  async findByVariantId(variantId: string, limit = 30): Promise<IStockMovement[]> {
    const docs = await StockMovementModel.find({ variantId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return docs.map((d) => ({
      ...d,
      _id: String(d._id),
      variantId: String(d.variantId),
      productId: String(d.productId),
      performedBy: String(d.performedBy),
      referenceBillId: d.referenceBillId ? String(d.referenceBillId) : undefined,
    }));
  }

  async findByProductId(productId: string, limit = 50): Promise<IStockMovement[]> {
    const docs = await StockMovementModel.find({ productId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return docs.map((d) => ({
      ...d,
      _id: String(d._id),
      variantId: String(d.variantId),
      productId: String(d.productId),
      performedBy: String(d.performedBy),
      referenceBillId: d.referenceBillId ? String(d.referenceBillId) : undefined,
    }));
  }
}
