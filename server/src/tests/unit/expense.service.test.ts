import { describe, expect, it, vi } from 'vitest';
import { ExpenseService } from '../../services/expense.service';
import { IExpense } from '../../types/domain.types';
import {
  ICategoryRepository,
  IExpenseRepository,
  IProductRepository,
  IStockMovementRepository,
  IVariantRepository,
} from '../../types/repository.types';

describe('ExpenseService', () => {
  function createRepoMocks() {
    const store = new Map<string, IExpense>();
    let seq = 1;

    const expenseRepo = {
      create: vi.fn(async (data) => {
        const doc = {
          ...(data as IExpense),
          _id: `exp-${seq++}`,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        store.set(doc._id, doc);
        return doc;
      }),
      findAllWithFilter: vi.fn(),
      getExpenseSummary: vi.fn(),
      getSellerPayablesSummary: vi.fn(),
      findPendingInstallments: vi.fn(),
      findDistinctSuppliers: vi.fn(),
      getDailyExpenseTrend: vi.fn(),
      findById: vi.fn(async (id: string) => store.get(id) ?? null),
      updateById: vi.fn(async (id: string, data: Partial<IExpense>) => {
        const existing = store.get(id);
        if (!existing) return null;
        const updated = { ...existing, ...data, updatedAt: new Date() };
        store.set(id, updated);
        return updated;
      }),
      claimForDelete: vi.fn(
        async (
          id: string,
          meta: {
            deletedAt: Date;
            deletedBy: string;
            deletedByName: string;
            deleteReason: string;
          }
        ) => {
          const existing = store.get(id);
          if (!existing || existing.status === 'DELETED') return null;
          const updated = { ...existing, status: 'DELETED' as const, ...meta, updatedAt: new Date() };
          store.set(id, updated);
          return updated;
        }
      ),
      deleteById: vi.fn(),
    } as unknown as IExpenseRepository;

    const variantRepo = {
      findById: vi.fn(),
      adjustStockAtomic: vi.fn(),
    } as unknown as IVariantRepository;

    const productRepo = {
      findById: vi.fn(),
    } as unknown as IProductRepository;

    const stockMovementRepo = {
      create: vi.fn(async (data) => ({ ...data, _id: 'mov-1', createdAt: new Date() })),
      findByVariantId: vi.fn(),
    } as unknown as IStockMovementRepository;

    return { expenseRepo, variantRepo, productRepo, stockMovementRepo, store };
  }

  it('creates multi-item seller purchase with partial installment, accepts later payments, handles returns, and soft-deletes', async () => {
    const { expenseRepo, variantRepo, productRepo, stockMovementRepo } = createRepoMocks();
    const service = new ExpenseService(expenseRepo, variantRepo, productRepo, stockMovementRepo);

    // Scenario 1: King Sports socks + boots + jersey = 7000, paid 3000 initially
    const created = await service.createExpense(
      {
        title: 'King Sports Restock',
        category: 'STOCK_PURCHASE',
        supplierName: 'King Sports',
        paymentMethod: 'CASH',
        paidAmount: 3000,
        items: [
          { itemName: 'Football Socks', quantity: 10, unitPrice: 100 },
          { itemName: 'Football Boots', quantity: 2, unitPrice: 2000 },
          { itemName: 'Match Jersey', quantity: 4, unitPrice: 500 },
        ],
      },
      'owner-1',
      'Mufeed'
    );

    expect(created.grossAmount).toBe(7000);
    expect(created.totalAmount).toBe(7000);
    expect(created.paidAmount).toBe(3000);
    expect(created.remainingAmount).toBe(4000);
    expect(created.payments).toHaveLength(1);

    // Add second installment of 2000 via UPI
    const afterPay2 = await service.addPayment(
      created._id,
      { amount: 2000, paymentMethod: 'UPI', note: '2nd installment' },
      'owner-1',
      'Mufeed'
    );
    expect(afterPay2.paidAmount).toBe(5000);
    expect(afterPay2.remainingAmount).toBe(2000);
    expect(afterPay2.cashPaidAmount).toBe(3000);
    expect(afterPay2.upiPaidAmount).toBe(2000);

    // Return 1 Match Jersey (500) to King Sports
    const afterReturn = await service.returnPurchaseItem(
      created._id,
      { itemIndex: 2, quantity: 1, reason: 'Wrong size sent' },
      'owner-1',
      'Mufeed'
    );
    expect(afterReturn.returnedAmount).toBe(500);
    expect(afterReturn.totalAmount).toBe(6500);
    expect(afterReturn.remainingAmount).toBe(1500);
    expect(afterReturn.returns).toHaveLength(1);

    // Soft-delete marks as DELETED instead of removing row
    const softDeleted = await service.softDeleteExpense(
      created._id,
      { reason: 'Entered twice by mistake' },
      'owner-1',
      'Mufeed'
    );
    expect(softDeleted.status).toBe('DELETED');
    expect(softDeleted.deleteReason).toBe('Entered twice by mistake');
  });

  it('prevents paying more than remaining balance', async () => {
    const { expenseRepo, variantRepo, productRepo, stockMovementRepo } = createRepoMocks();
    const service = new ExpenseService(expenseRepo, variantRepo, productRepo, stockMovementRepo);

    const created = await service.createExpense(
      {
        title: 'Quick Purchase',
        category: 'OTHER',
        amount: 1000,
        paidAmount: 600,
        paymentMethod: 'UPI',
      },
      'owner-1',
      'Mufeed'
    );

    await expect(
      service.addPayment(
        created._id,
        { amount: 500, paymentMethod: 'CASH' },
        'owner-1',
        'Mufeed'
      )
    ).rejects.toThrow(/exceeds remaining balance/i);
  });

  it('logs shop operating expenses (electricity, rent, employee salary) with paidTo recipient', async () => {
    const { expenseRepo, variantRepo, productRepo, stockMovementRepo } = createRepoMocks();
    const service = new ExpenseService(expenseRepo, variantRepo, productRepo, stockMovementRepo);

    const salary = await service.createExpense(
      {
        title: 'December Staff Salary',
        category: 'SALARY',
        amount: 12000,
        paidTo: 'Rahul',
        paymentMethod: 'UPI',
      },
      'owner-1',
      'Mufeed'
    );

    expect(salary.category).toBe('SALARY');
    expect(salary.paidTo).toBe('Rahul');
    expect(salary.paidAmount).toBe(12000);
    expect(salary.remainingAmount).toBe(0);
  });

  it('adds purchased items from seller (e.g. skampilo) directly into inventory', async () => {
    const { expenseRepo, stockMovementRepo } = createRepoMocks();
    const createdProducts: any[] = [];
    const createdVariants: any[] = [];

    const productRepo = {
      findByNameAndCategory: vi.fn(async () => null),
      create: vi.fn(async (data) => {
        const p = { ...data, _id: `prod-${createdProducts.length + 1}` };
        createdProducts.push(p);
        return p;
      }),
      findById: vi.fn(async () => ({ _id: 'prod-existing', name: 'Grip Socks', supplierName: undefined })),
      updateById: vi.fn(async () => ({})),
    } as unknown as IProductRepository;

    const variantRepo = {
      findById: vi.fn(async (id: string) =>
        id === 'var-existing'
          ? { _id: 'var-existing', productId: 'prod-existing', stockQty: 5, costPrice: 80 }
          : null
      ),
      findByBarcode: vi.fn(async () => null),
      create: vi.fn(async (data) => {
        const v = { ...data, _id: `var-${createdVariants.length + 1}` };
        createdVariants.push(v);
        return v;
      }),
      adjustStockAtomic: vi.fn(async (_id: string, delta: number) => ({
        _id: 'var-existing',
        productId: 'prod-existing',
        stockQty: 5 + delta,
      })),
      updateById: vi.fn(async () => ({})),
    } as unknown as IVariantRepository;

    const categoryRepo = {
      findById: vi.fn(async () => ({ _id: 'cat-1', name: 'Boots' })),
    } as unknown as ICategoryRepository;

    const service = new ExpenseService(
      expenseRepo,
      variantRepo,
      productRepo,
      stockMovementRepo,
      categoryRepo
    );

    const purchase = await service.createExpense(
      {
        title: 'Skampilo Sports Order',
        category: 'STOCK_PURCHASE',
        supplierName: 'skampilo',
        paymentMethod: 'CASH',
        paidAmount: 2500,
        items: [
          {
            itemName: 'Predator Boots',
            quantity: 4,
            unitPrice: 800,
            addToInventory: true,
            inventoryMode: 'NEW',
            categoryId: 'cat-1',
            sellingPrice: 1200,
            fit: 'Senior',
            size: 'UK 8',
            color: 'Black',
          },
          {
            itemName: 'Grip Socks',
            quantity: 10,
            unitPrice: 90,
            addToInventory: true,
            inventoryMode: 'EXISTING',
            variantId: 'var-existing',
          },
        ],
      },
      'owner-1',
      'Mufeed'
    );

    expect(createdProducts).toHaveLength(1);
    expect(createdProducts[0].name).toBe('Predator Boots');
    expect(createdProducts[0].supplierName).toBe('skampilo');
    expect(createdVariants).toHaveLength(1);
    expect(createdVariants[0].stockQty).toBe(4);
    expect(createdVariants[0].sellingPrice).toBe(1200);
    expect(variantRepo.adjustStockAtomic).toHaveBeenCalledWith('var-existing', 10);
    expect(stockMovementRepo.create).toHaveBeenCalledTimes(2);
    expect(purchase.items?.[0].variantId).toBe('var-1');
    expect(purchase.items?.[1].variantId).toBe('var-existing');
  });

  it('adds a NEW_VARIANT under an existing product and updates sellingPrice when restocking EXISTING variant', async () => {
    const { expenseRepo, stockMovementRepo } = createRepoMocks();
    const createdVariants: any[] = [];
    const updateCalls: Array<{ id: string; patch: any }> = [];

    const productRepo = {
      findById: vi.fn(async () => ({
        _id: 'prod-existing',
        name: 'Real Madrid Jersey',
        isActive: true,
        supplierName: undefined,
      })),
      updateById: vi.fn(async () => ({})),
    } as unknown as IProductRepository;

    const variantRepo = {
      findById: vi.fn(async (id: string) =>
        id === 'var-m'
          ? { _id: 'var-m', productId: 'prod-existing', stockQty: 3, costPrice: 220, isActive: true }
          : null
      ),
      findByBarcode: vi.fn(async () => null),
      create: vi.fn(async (data) => {
        const v = { ...data, _id: `var-${createdVariants.length + 1}` };
        createdVariants.push(v);
        return v;
      }),
      adjustStockAtomic: vi.fn(async (_id: string, delta: number) => ({
        _id: 'var-m',
        productId: 'prod-existing',
        stockQty: 3 + delta,
      })),
      updateById: vi.fn(async (id: string, patch: any) => {
        updateCalls.push({ id, patch });
        return {};
      }),
    } as unknown as IVariantRepository;

    const service = new ExpenseService(expenseRepo, variantRepo, productRepo, stockMovementRepo);

    const purchase = await service.createExpense(
      {
        title: 'Jersey Restock',
        category: 'STOCK_PURCHASE',
        supplierName: 'King Sports',
        paymentMethod: 'CASH',
        items: [
          {
            itemName: 'Real Madrid Jersey (M)',
            quantity: 5,
            unitPrice: 250,
            sellingPrice: 450,
            addToInventory: true,
            inventoryMode: 'EXISTING',
            productId: 'prod-existing',
            variantId: 'var-m',
          },
          {
            itemName: 'Real Madrid Jersey (XL / Black)',
            quantity: 6,
            unitPrice: 260,
            sellingPrice: 480,
            addToInventory: true,
            inventoryMode: 'NEW_VARIANT',
            productId: 'prod-existing',
            fit: 'Senior',
            size: 'XL',
            color: 'Black',
          },
        ],
      },
      'owner-1',
      'Mufeed'
    );

    expect(variantRepo.adjustStockAtomic).toHaveBeenCalledWith('var-m', 5);
    expect(updateCalls.some((c) => c.id === 'var-m' && c.patch.costPrice === 250 && c.patch.sellingPrice === 450)).toBe(true);
    expect(createdVariants).toHaveLength(1);
    expect(createdVariants[0].productId).toBe('prod-existing');
    expect(createdVariants[0].stockQty).toBe(6);
    expect(createdVariants[0].sellingPrice).toBe(480);
    expect(purchase.items).toHaveLength(2);
  });

  it('reduces added inventory stock when a purchase bill is marked as deleted for a fault', async () => {
    const { expenseRepo, stockMovementRepo } = createRepoMocks();
    const stockStore: Record<string, { _id: string; productId: string; stockQty: number; isActive: boolean }> = {
      'var-a': { _id: 'var-a', productId: 'prod-1', stockQty: 2, isActive: true },
      'var-b': { _id: 'var-b', productId: 'prod-2', stockQty: 4, isActive: true },
    };

    const productRepo = {
      findById: vi.fn(async (id: string) => ({ _id: id, name: 'Product', isActive: true })),
      updateById: vi.fn(async () => ({})),
    } as unknown as IProductRepository;

    const variantRepo = {
      findById: vi.fn(async (id: string) => (stockStore[id] ? { ...stockStore[id] } : null)),
      adjustStockAtomic: vi.fn(async (id: string, delta: number) => {
        const cur = stockStore[id];
        if (!cur) return null;
        if (delta < 0 && cur.stockQty < Math.abs(delta)) return null;
        cur.stockQty += delta;
        return { ...cur };
      }),
      updateById: vi.fn(async () => ({})),
      findByBarcode: vi.fn(async () => null),
    } as unknown as IVariantRepository;

    const service = new ExpenseService(expenseRepo, variantRepo, productRepo, stockMovementRepo);

    const purchase = await service.createExpense(
      {
        title: 'Faulty Entry Order',
        category: 'STOCK_PURCHASE',
        supplierName: 'King Sports',
        paymentMethod: 'CASH',
        items: [
          {
            itemName: 'Boots',
            quantity: 5,
            unitPrice: 700,
            addToInventory: true,
            inventoryMode: 'EXISTING',
            productId: 'prod-1',
            variantId: 'var-a',
          },
          {
            itemName: 'Socks',
            quantity: 6,
            unitPrice: 100,
            addToInventory: true,
            inventoryMode: 'EXISTING',
            productId: 'prod-2',
            variantId: 'var-b',
          },
        ],
      },
      'owner-1',
      'Mufeed'
    );

    expect(stockStore['var-a'].stockQty).toBe(7); // 2 + 5
    expect(stockStore['var-b'].stockQty).toBe(10); // 4 + 6

    // Simulate 5 units of var-b sold before discovering faulty bill -> var-b has 5 left (< 6)
    stockStore['var-b'].stockQty = 5;

    const deleted = await service.softDeleteExpense(
      purchase._id,
      { reason: 'Wrong supplier bill entered' },
      'owner-1',
      'Mufeed'
    );

    expect(deleted.status).toBe('DELETED');
    expect(stockStore['var-a'].stockQty).toBe(2); // 7 - 5 restored cleanly
    expect(stockStore['var-b'].stockQty).toBe(0); // clamped safely at 0 without failing
    expect(stockMovementRepo.create).toHaveBeenCalledTimes(4); // 2 IN + 2 OUT
  });

  it('records product & cash sponsorship in expenses, deducts stock, and restores stock if soft-deleted', async () => {
    const { expenseRepo, stockMovementRepo } = createRepoMocks();
    const stockStore: Record<string, { stockQty: number; productId: string; costPrice: number }> = {
      'var-s1': { stockQty: 8, productId: 'prod-1', costPrice: 350 },
    };

    const variantRepo = {
      findById: vi.fn(async (id: string) => {
        const s = stockStore[id];
        if (!s) return null;
        return { _id: id, productId: s.productId, stockQty: s.stockQty, costPrice: s.costPrice, isActive: true };
      }),
      adjustStockAtomic: vi.fn(async (id: string, delta: number) => {
        const s = stockStore[id];
        if (!s) return null;
        if (delta < 0 && s.stockQty < Math.abs(delta)) return null;
        s.stockQty += delta;
        return { _id: id, productId: s.productId, stockQty: s.stockQty };
      }),
    } as unknown as IVariantRepository;

    const productRepo = { findById: vi.fn() } as unknown as IProductRepository;
    const service = new ExpenseService(expenseRepo, variantRepo, productRepo, stockMovementRepo);

    // 2 jerseys sponsored (cost 350 each = 700) + 500 cash
    const sponsor = await service.createExpense(
      {
        title: 'EYCC Tournament Sponsor',
        category: 'SPONSORSHIP',
        paidTo: 'EYCC Club',
        paymentMethod: 'CASH',
        sponsorType: 'BOTH',
        sponsorCashAmount: 500,
        items: [
          {
            itemName: 'Match Jersey (L / Blue)',
            quantity: 2,
            unitPrice: 0, // falls back to variant costPrice (350)
            variantId: 'var-s1',
            productId: 'prod-1',
          },
        ],
      },
      'owner-1',
      'Mufeed'
    );

    expect(sponsor.category).toBe('SPONSORSHIP');
    expect(sponsor.sponsorType).toBe('BOTH');
    expect(sponsor.amount).toBe(1200); // 2 * 350 + 500
    expect(sponsor.cashPaidAmount).toBe(500);
    expect(stockStore['var-s1'].stockQty).toBe(6); // 8 - 2

    // Deleting sponsorship restores sponsored stock
    const deleted = await service.softDeleteExpense(
      sponsor._id,
      { reason: 'Tournament cancelled' },
      'owner-1',
      'Mufeed'
    );
    expect(deleted.status).toBe('DELETED');
    expect(stockStore['var-s1'].stockQty).toBe(8);
  });

  it('allows admin to edit shop expense and seller purchase items with stock delta', async () => {
    const { expenseRepo, stockMovementRepo } = createRepoMocks();
    const stockStore: Record<string, { stockQty: number; productId: string }> = {
      'var-e1': { stockQty: 10, productId: 'prod-1' },
    };

    const variantRepo = {
      findById: vi.fn(async (id: string) => {
        const s = stockStore[id];
        if (!s) return null;
        return { _id: id, productId: s.productId, stockQty: s.stockQty, isActive: true };
      }),
      adjustStockAtomic: vi.fn(async (id: string, delta: number) => {
        const s = stockStore[id];
        if (!s) return null;
        if (delta < 0 && s.stockQty < Math.abs(delta)) return null;
        s.stockQty += delta;
        return { _id: id, productId: s.productId, stockQty: s.stockQty };
      }),
      updateById: vi.fn(async () => null),
    } as unknown as IVariantRepository;

    const productRepo = {
      findById: vi.fn(async () => ({ _id: 'prod-1', name: 'Match Socks' })),
      updateById: vi.fn(async () => null),
    } as unknown as IProductRepository;

    const service = new ExpenseService(expenseRepo, variantRepo, productRepo, stockMovementRepo);

    // 1. Edit standard shop expense
    const shopExp = await service.createExpense(
      {
        title: 'December Electricity',
        category: 'ELECTRICITY',
        amount: 1200,
        paymentMethod: 'CASH',
        paidTo: 'KSEB',
      },
      'admin-1',
      'Rasheed'
    );
    const editedShop = await service.updateExpense(
      shopExp._id,
      {
        title: 'December EB Bill',
        category: 'RENT',
        amount: 1450,
        paymentMethod: 'UPI',
        paidTo: 'KSEB Online',
        notes: 'Updated after receipt check',
      },
      'admin-1',
      'Rasheed'
    );
    expect(editedShop.title).toBe('December EB Bill');
    expect(editedShop.category).toBe('RENT');
    expect(editedShop.amount).toBe(1450);
    expect(editedShop.totalAmount).toBe(1450);
    expect(editedShop.cashPaidAmount).toBe(0);
    expect(editedShop.upiPaidAmount).toBe(1450);

    // 2. Edit seller purchase item quantity & unit price (syncs variant stock)
    const purchase = await service.createExpense(
      {
        title: 'Socks Restock',
        category: 'STOCK_PURCHASE',
        supplierName: 'King Sports',
        paymentMethod: 'CASH',
        paidAmount: 1000,
        items: [
          {
            itemName: 'Match Socks',
            quantity: 10,
            unitPrice: 100,
            addToInventory: true,
            inventoryMode: 'EXISTING',
            productId: 'prod-1',
            variantId: 'var-e1',
          },
        ],
      },
      'admin-1',
      'Rasheed'
    );
    expect(stockStore['var-e1'].stockQty).toBe(20); // 10 + 10

    const editedPurchase = await service.updateExpense(
      purchase._id,
      {
        title: 'Socks Restock Corrected',
        supplierName: 'King Sports Co',
        paymentMethod: 'UPI',
        items: [{ itemName: 'Match Socks', quantity: 6, unitPrice: 120 }],
      },
      'admin-1',
      'Rasheed'
    );
    expect(editedPurchase.title).toBe('Socks Restock Corrected');
    expect(editedPurchase.supplierName).toBe('King Sports Co');
    expect(editedPurchase.grossAmount).toBe(720); // 6 * 120
    expect(editedPurchase.totalAmount).toBe(720);
    expect(editedPurchase.paidAmount).toBe(720);
    expect(editedPurchase.upiPaidAmount).toBe(720);
    expect(stockStore['var-e1'].stockQty).toBe(16); // 20 + (6 - 10)
  });
});
