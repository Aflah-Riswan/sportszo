import {
  AdjustStockDto,
  CreateVariantDto,
  MarkDamagedDto,
  UpdateVariantDto,
} from '../dtos/variant.dto';
import { IProductVariant, IStockMovement } from '../types/domain.types';
import {
  IProductRepository,
  IStockMovementRepository,
  IVariantRepository,
  IVariantWithProduct,
} from '../types/repository.types';
import { IVariantService } from '../types/service.types';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/appError';
import { buildVariantLabel, generateSku } from '../utils/codeGenerator';

export class VariantService implements IVariantService {
  constructor(
    private readonly variantRepo: IVariantRepository,
    private readonly productRepo: IProductRepository,
    private readonly stockMovementRepo: IStockMovementRepository
  ) {}

  async lookupByBarcode(barcode: string): Promise<IVariantWithProduct | null> {
    const clean = barcode.trim();
    if (!clean) return null;
    return this.variantRepo.findByBarcode(clean);
  }

  async searchVariants(query: string): Promise<IVariantWithProduct[]> {
    return this.variantRepo.searchVariants(query, 40);
  }

  async getLowStockVariants(limit = 50): Promise<IVariantWithProduct[]> {
    return this.variantRepo.findLowStock(limit);
  }

  async createVariant(
    dto: CreateVariantDto,
    ownerId: string,
    ownerName: string
  ): Promise<IProductVariant> {
    const product = await this.productRepo.findById(dto.productId);
    if (!product) {
      throw new NotFoundError('Product not found');
    }

    const cleanBarcode = dto.barcode?.trim() || undefined;
    if (cleanBarcode) {
      const dup = await this.variantRepo.findByBarcode(cleanBarcode);
      if (dup) {
        throw new ConflictError(`Barcode "${cleanBarcode}" is already assigned to another variant`);
      }
    }

    const sku = dto.sku?.trim().toUpperCase() || generateSku(product.name, dto.attributes);
    const dupSku = await this.variantRepo.findBySku(sku);
    if (dupSku) {
      throw new ConflictError(`SKU "${sku}" already exists`);
    }

    if (dto.mrp !== undefined && dto.mrp > 0 && dto.sellingPrice > dto.mrp) {
      throw new BadRequestError('Minimum selling price cannot be higher than MRP');
    }

    const variantLabel = dto.variantLabel?.trim() || buildVariantLabel(dto.attributes);

    const created = await this.variantRepo.create({
      productId: dto.productId,
      sku,
      barcode: cleanBarcode,
      variantLabel,
      attributes: dto.attributes,
      costPrice: dto.costPrice,
      mrp: dto.mrp !== undefined && dto.mrp > 0 ? dto.mrp : undefined,
      sellingPrice: dto.sellingPrice,
      stockQty: dto.stockQty,
      lowStockThreshold: dto.lowStockThreshold,
      isActive: true,
      createdBy: ownerId,
    });

    if (dto.stockQty > 0) {
      await this.stockMovementRepo.create({
        variantId: created._id,
        productId: dto.productId,
        type: 'IN',
        quantityChange: dto.stockQty,
        previousStock: 0,
        newStock: dto.stockQty,
        reason: 'Initial variant stock',
        performedBy: ownerId,
        performedByName: ownerName,
      });
    }

    return created;
  }

  async updateVariant(id: string, dto: UpdateVariantDto): Promise<IProductVariant> {
    const existing = await this.variantRepo.findById(id);
    if (!existing) throw new NotFoundError('Variant not found');

    const cleanBarcode = dto.barcode !== undefined ? dto.barcode.trim() || undefined : undefined;
    if (cleanBarcode && cleanBarcode !== existing.barcode) {
      const dup = await this.variantRepo.findByBarcode(cleanBarcode);
      if (dup && dup._id !== id) {
        throw new ConflictError(`Barcode "${cleanBarcode}" is already in use`);
      }
    }

    const nextSelling = dto.sellingPrice ?? existing.sellingPrice;
    const nextMrp = dto.mrp !== undefined ? (dto.mrp > 0 ? dto.mrp : undefined) : existing.mrp;
    if (nextMrp !== undefined && nextMrp > 0 && nextSelling > nextMrp) {
      throw new BadRequestError('Minimum selling price cannot be higher than MRP');
    }

    const nextAttributes = dto.attributes ?? existing.attributes;
    const nextLabel =
      dto.variantLabel?.trim() ||
      (dto.attributes ? buildVariantLabel(nextAttributes, existing.variantLabel) : existing.variantLabel);

    const updated = await this.variantRepo.updateById(id, {
      ...dto,
      mrp: nextMrp,
      barcode: dto.barcode !== undefined ? cleanBarcode : existing.barcode,
      attributes: nextAttributes,
      variantLabel: nextLabel,
    });

    if (!updated) throw new NotFoundError('Variant not found');
    return updated;
  }

  async softDeleteVariant(id: string): Promise<void> {
    const existing = await this.variantRepo.findById(id);
    if (!existing || !existing.isActive) {
      throw new NotFoundError('Variant not found');
    }

    await this.variantRepo.updateById(id, { isActive: false });
  }

  async adjustStock(
    id: string,
    dto: AdjustStockDto,
    ownerId: string,
    ownerName: string
  ): Promise<IProductVariant> {
    const existing = await this.variantRepo.findById(id);
    if (!existing) throw new NotFoundError('Variant not found');

    const delta =
      dto.type === 'OUT'
        ? -Math.abs(dto.quantity)
        : dto.type === 'IN'
          ? Math.abs(dto.quantity)
          : dto.quantity;

    const updated = await this.variantRepo.adjustStockAtomic(id, delta);
    if (!updated) {
      throw new BadRequestError(
        `Insufficient stock for ${existing.variantLabel}. Available: ${existing.stockQty}`
      );
    }

    await this.stockMovementRepo.create({
      variantId: existing._id,
      productId: existing.productId,
      type: dto.type,
      quantityChange: delta,
      previousStock: existing.stockQty,
      newStock: updated.stockQty,
      reason: dto.reason || `Manual stock ${dto.type.toLowerCase()}`,
      performedBy: ownerId,
      performedByName: ownerName,
    });

    return updated;
  }

  async markDamaged(
    id: string,
    dto: MarkDamagedDto,
    ownerId: string,
    ownerName: string
  ): Promise<IProductVariant> {
    const existing = await this.variantRepo.findById(id);
    if (!existing) throw new NotFoundError('Variant not found');

    const updated = await this.variantRepo.markDamagedAtomic(id, dto.quantity);
    if (!updated) {
      throw new BadRequestError(
        `Insufficient stock for ${existing.variantLabel}. Available: ${existing.stockQty}`
      );
    }

    await this.stockMovementRepo.create({
      variantId: existing._id,
      productId: existing.productId,
      type: 'DAMAGED',
      quantityChange: -dto.quantity,
      previousStock: existing.stockQty,
      newStock: updated.stockQty,
      reason: `Marked damaged: ${dto.reason}`,
      performedBy: ownerId,
      performedByName: ownerName,
    });

    return updated;
  }

  async getStockHistory(variantId: string): Promise<IStockMovement[]> {
    return this.stockMovementRepo.findByVariantId(variantId);
  }
}
