import { describe, expect, it, vi } from 'vitest';
import { ProductService } from '../../services/product.service';
import {
  ICategoryRepository,
  IProductRepository,
  IStockMovementRepository,
  IVariantRepository,
} from '../../types/repository.types';

describe('ProductService.quickRegisterByBarcode', () => {
  it('registers a brand-new product & variant for an unknown barcode', async () => {
    const productRepo = {
      findByNameAndCategory: vi.fn(async () => null),
      create: vi.fn(async (data) => ({ ...data, _id: 'prod-new', createdAt: new Date(), updatedAt: new Date() })),
      findById: vi.fn(),
      findAllWithFilter: vi.fn(),
      findByIdWithVariants: vi.fn(),
      updateById: vi.fn(),
      deleteById: vi.fn(),
    } as unknown as IProductRepository;

    const variantRepo = {
      findByBarcode: vi.fn(async () => null),
      create: vi.fn(async (data) => ({ ...data, _id: 'var-new', createdAt: new Date(), updatedAt: new Date() })),
    } as unknown as IVariantRepository;

    const categoryRepo = {
      findById: vi.fn(async () => ({ _id: 'cat-1', name: 'Socks', slug: 'socks', displayOrder: 3, isActive: true })),
    } as unknown as ICategoryRepository;

    const stockMovementRepo = {
      create: vi.fn(async (data) => ({ ...data, _id: 'mov-1', createdAt: new Date() })),
      findByVariantId: vi.fn(),
    } as unknown as IStockMovementRepository;

    const service = new ProductService(productRepo, variantRepo, categoryRepo, stockMovementRepo);

    const res = await service.quickRegisterByBarcode(
      {
        barcode: '890999999001',
        productName: 'Grip Socks Pro',
        categoryId: 'cat-1',
        attributes: { size: 'Free Size', color: 'Neon Green' },
        costPrice: 120,
        sellingPrice: 249,
        stockQty: 12,
        lowStockThreshold: 5,
      },
      'owner-1',
      'Owner 1'
    );

    expect(res.product.name).toBe('Grip Socks Pro');
    expect(res.variant.barcode).toBe('890999999001');
    expect(res.variant.variantLabel).toBe('Free Size / Neon Green');
    expect(stockMovementRepo.create).toHaveBeenCalledTimes(1);
  });

  it('rejects duplicate barcode registration', async () => {
    const productRepo = {} as IProductRepository;
    const variantRepo = {
      findByBarcode: vi.fn(async () => ({
        _id: 'existing-var',
        variantLabel: 'L / Black',
        product: { name: 'Jerseys' },
      })),
    } as unknown as IVariantRepository;
    const categoryRepo = {} as ICategoryRepository;
    const stockMovementRepo = {} as IStockMovementRepository;

    const service = new ProductService(productRepo, variantRepo, categoryRepo, stockMovementRepo);

    await expect(
      service.quickRegisterByBarcode(
        {
          barcode: '890100000201',
          productName: 'Duplicate Item',
          categoryId: 'cat-1',
          attributes: {},
          costPrice: 100,
          sellingPrice: 200,
          stockQty: 5,
          lowStockThreshold: 5,
        },
        'owner-1',
        'Owner 1'
      )
    ).rejects.toThrow(/already belongs to/);
  });
});
