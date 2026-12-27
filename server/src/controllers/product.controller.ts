import { Response } from 'express';
import {
  CreateProductDto,
  QuickRegisterBarcodeDto,
  UpdateProductDto,
} from '../dtos/product.dto';
import { AuthenticatedRequest } from '../types/express.types';
import { IProductService } from '../types/service.types';
import { asyncHandler } from '../utils/asyncHandler';

export class ProductController {
  constructor(private readonly productService: IProductService) {}

  private sanitizeForRole(req: AuthenticatedRequest, product: any) {
    if (req.owner?.role !== 'STAFF') return product;
    const { supplierName: _sup, ...rest } = product;
    return {
      ...rest,
      variants: Array.isArray(product.variants)
        ? product.variants.map(({ costPrice: _c, ...v }: any) => v)
        : [],
    };
  }

  list = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const result = await this.productService.listProducts({
      search: req.query.search ? String(req.query.search) : undefined,
      categoryId: req.query.categoryId ? String(req.query.categoryId) : undefined,
      supplierName: req.query.supplierName ? String(req.query.supplierName) : undefined,
      activeOnly: req.query.activeOnly === 'false' ? false : true,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 100,
    });
    const items = result.items.map((p) => this.sanitizeForRole(req, p));
    res.status(200).json({ success: true, data: { ...result, items } });
  });

  listSuppliers = asyncHandler<AuthenticatedRequest>(async (_req, res: Response) => {
    const suppliers = await this.productService.listSuppliers();
    res.status(200).json({ success: true, data: suppliers });
  });

  getById = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const product = await this.productService.getProductById(String(req.params.id));
    res.status(200).json({ success: true, data: this.sanitizeForRole(req, product) });
  });

  getDetails = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const details = await this.productService.getProductDetails(String(req.params.id));
    if (req.owner?.role === 'STAFF') {
      res.status(200).json({
        success: true,
        data: {
          product: this.sanitizeForRole(req, details.product),
          stockMovements: [],
        },
      });
      return;
    }
    res.status(200).json({ success: true, data: details });
  });

  create = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const rawDto = req.body as CreateProductDto;
    const dto: CreateProductDto =
      req.owner?.role === 'STAFF'
        ? {
            ...rawDto,
            supplierName: undefined,
            variants: rawDto.variants?.map((v) => ({ ...v, costPrice: 0 })),
          }
        : rawDto;
    const product = await this.productService.createProduct(dto, req.owner!.id);
    res.status(201).json({ success: true, data: this.sanitizeForRole(req, product) });
  });

  update = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const product = await this.productService.updateProduct(
      String(req.params.id),
      req.body as UpdateProductDto
    );
    res.status(200).json({ success: true, data: product });
  });

  softDelete = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    await this.productService.softDeleteProduct(
      String(req.params.id),
      req.owner!.id,
      req.owner!.name
    );
    res.status(200).json({ success: true, message: 'Product removed from inventory' });
  });

  quickRegisterBarcode = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const rawDto = req.body as QuickRegisterBarcodeDto;
    const dto: QuickRegisterBarcodeDto =
      req.owner?.role === 'STAFF'
        ? { ...rawDto, supplierName: undefined, costPrice: 0 }
        : rawDto;
    const result = await this.productService.quickRegisterByBarcode(
      dto,
      req.owner!.id,
      req.owner!.name
    );
    if (req.owner?.role === 'STAFF') {
      const { costPrice: _c, ...safeVariant } = result.variant as any;
      res.status(201).json({
        success: true,
        data: {
          product: this.sanitizeForRole(req, result.product),
          variant: safeVariant,
        },
      });
      return;
    }
    res.status(201).json({ success: true, data: result });
  });
}
