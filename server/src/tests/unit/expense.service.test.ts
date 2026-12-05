import { describe, expect, it, vi } from 'vitest';
import { ExpenseService } from '../../services/expense.service';
import {
  IExpenseRepository,
  IProductRepository,
  IStockMovementRepository,
  IVariantRepository,
} from '../../types/repository.types';

describe('ExpenseService', () => {
  it('records a product stock purchase and increases variant stock', async () => {
    let currentStock = 10;

    const expenseRepo = {
      create: vi.fn(async (data) => ({
        ...data,
        _id: 'exp-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      findAllWithFilter: vi.fn(),
      getExpenseSummary: vi.fn(),
      getDailyExpenseTrend: vi.fn(),
      findById: vi.fn(),
      updateById: vi.fn(),
      deleteById: vi.fn(),
    } as unknown as IExpenseRepository;

    const variantRepo = {
      findById: vi.fn(async () => ({
        _id: 'var-1',
        productId: 'prod-1',
        variantLabel: 'L / Royal Blue',
        stockQty: currentStock,
      })),
      adjustStockAtomic: vi.fn(async (_id: string, delta: number) => {
        currentStock += delta;
        return {
          _id: 'var-1',
          productId: 'prod-1',
          variantLabel: 'L / Royal Blue',
          stockQty: currentStock,
        };
      }),
    } as unknown as IVariantRepository;

    const productRepo = {
      findById: vi.fn(async () => ({ _id: 'prod-1', name: 'Jerseys' })),
    } as unknown as IProductRepository;

    const stockMovementRepo = {
      create: vi.fn(async (data) => ({ ...data, _id: 'mov-1', createdAt: new Date() })),
      findByVariantId: vi.fn(),
    } as unknown as IStockMovementRepository;

    const service = new ExpenseService(expenseRepo, variantRepo, productRepo, stockMovementRepo);
    const created = await service.createExpense(
      {
        title: 'Jersey Stock Restock',
        category: 'STOCK_PURCHASE',
        amount: 4500,
        paymentMethod: 'UPI',
        supplierName: 'ABC Sportswear',
        variantId: 'var-1',
        quantityAdded: 25,
      },
      'owner-1',
      'Owner 1'
    );

    expect(created.title).toBe('Jersey Stock Restock');
    expect(created.amount).toBe(4500);
    expect(created.paymentMethod).toBe('UPI');
    expect(created.quantityAdded).toBe(25);
    expect(currentStock).toBe(35);
    expect(stockMovementRepo.create).toHaveBeenCalledTimes(1);
  });
});
