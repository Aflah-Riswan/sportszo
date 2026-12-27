import { Response } from 'express';
import {
  AdjustStockDto,
  CreateVariantDto,
  MarkDamagedDto,
  UpdateVariantDto,
} from '../dtos/variant.dto';
import { AuthenticatedRequest } from '../types/express.types';
import { IVariantService } from '../types/service.types';
import { ForbiddenError } from '../utils/appError';
import { asyncHandler } from '../utils/asyncHandler';

export class VariantController {
  constructor(private readonly variantService: IVariantService) {}

  private sanitizeVariant(req: AuthenticatedRequest, variant: any) {
    if (!variant || req.owner?.role !== 'STAFF') return variant;
    const { costPrice: _c, product, ...rest } = variant;
    if (!product) return rest;
    const { supplierName: _sup, ...safeProd } = product;
    return { ...rest, product: safeProd };
  }

  lookupBarcode = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const barcode = String(req.params.barcode);
    const variant = await this.variantService.lookupByBarcode(barcode);
    res.status(200).json({
      success: true,
      data: {
        found: Boolean(variant),
        barcode,
        variant: this.sanitizeVariant(req, variant),
      },
    });
  });

  search = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const q = String(req.query.q || '');
    const variants = await this.variantService.searchVariants(q);
    res.status(200).json({
      success: true,
      data: variants.map((v) => this.sanitizeVariant(req, v)),
    });
  });

  lowStock = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const variants = await this.variantService.getLowStockVariants(limit);
    res.status(200).json({
      success: true,
      data: variants.map((v) => this.sanitizeVariant(req, v)),
    });
  });

  create = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const rawDto = req.body as CreateVariantDto;
    const dto: CreateVariantDto =
      req.owner?.role === 'STAFF' ? { ...rawDto, costPrice: 0 } : rawDto;
    const variant = await this.variantService.createVariant(
      dto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(201).json({ success: true, data: this.sanitizeVariant(req, variant) });
  });

  update = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const variant = await this.variantService.updateVariant(
      String(req.params.id),
      req.body as UpdateVariantDto
    );
    res.status(200).json({ success: true, data: variant });
  });

  softDelete = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    await this.variantService.softDeleteVariant(String(req.params.id));
    res.status(200).json({ success: true, message: 'Variant removed from inventory' });
  });

  adjustStock = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const dto = req.body as AdjustStockDto;
    if (req.owner?.role === 'STAFF' && (dto.type !== 'IN' || dto.quantity <= 0)) {
      throw new ForbiddenError('Staff can only add stock (+ IN), not reduce stock');
    }
    const variant = await this.variantService.adjustStock(
      String(req.params.id),
      dto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(200).json({ success: true, data: this.sanitizeVariant(req, variant) });
  });

  markDamaged = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const variant = await this.variantService.markDamaged(
      String(req.params.id),
      req.body as MarkDamagedDto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(200).json({ success: true, data: variant });
  });

  stockHistory = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const history = await this.variantService.getStockHistory(String(req.params.id));
    res.status(200).json({ success: true, data: history });
  });
}
