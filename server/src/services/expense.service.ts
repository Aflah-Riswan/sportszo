import { CreateExpenseDto } from '../dtos/expense.dto';
import { IExpense } from '../types/domain.types';
import {
  ExpenseQueryFilter,
  ExpenseSummary,
  IExpenseRepository,
  IProductRepository,
  IStockMovementRepository,
  IVariantRepository,
  PaginatedResult,
} from '../types/repository.types';
import { IExpenseService } from '../types/service.types';
import { BadRequestError, NotFoundError } from '../utils/appError';

export class ExpenseService implements IExpenseService {
  constructor(
    private readonly expenseRepo: IExpenseRepository,
    private readonly variantRepo: IVariantRepository,
    private readonly productRepo: IProductRepository,
    private readonly stockMovementRepo: IStockMovementRepository
  ) {}

  async createExpense(
    dto: CreateExpenseDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense> {
    let productId = dto.productId;
    let variantId = dto.variantId;
    let productName: string | undefined;
    let variantLabel: string | undefined;
    const quantityAdded = dto.quantityAdded ?? 0;

    if (variantId) {
      if (quantityAdded <= 0) {
        throw new BadRequestError('Please enter stock quantity added (at least 1)');
      }

      const variant = await this.variantRepo.findById(variantId);
      if (!variant) {
        throw new NotFoundError('Selected product variant not found');
      }

      const product = await this.productRepo.findById(variant.productId);
      productId = variant.productId;
      productName = product?.name ?? 'Product';
      variantLabel = variant.variantLabel;

      const updatedVariant = await this.variantRepo.adjustStockAtomic(variantId, quantityAdded);
      if (!updatedVariant) {
        throw new BadRequestError('Failed to update variant stock');
      }

      await this.stockMovementRepo.create({
        variantId: variant._id,
        productId: variant.productId,
        type: 'IN',
        quantityChange: quantityAdded,
        previousStock: variant.stockQty,
        newStock: updatedVariant.stockQty,
        reason: dto.supplierName
          ? `Purchased from ${dto.supplierName} (${dto.title})`
          : `Stock purchase: ${dto.title}`,
        performedBy: ownerId,
        performedByName: ownerName,
      });
    } else {
      variantId = undefined;
      productId = undefined;
    }

    return this.expenseRepo.create({
      title: dto.title,
      category: dto.category,
      amount: dto.amount,
      paymentMethod: dto.paymentMethod,
      expenseDate: dto.expenseDate ? new Date(dto.expenseDate) : new Date(),
      supplierName: dto.supplierName,
      productId,
      variantId,
      productName,
      variantLabel,
      quantityAdded: quantityAdded > 0 ? quantityAdded : undefined,
      notes: dto.notes,
      recordedBy: ownerId,
      recordedByName: ownerName,
    });
  }

  async listExpenses(filter: ExpenseQueryFilter): Promise<{
    expenses: PaginatedResult<IExpense>;
    summary: ExpenseSummary;
  }> {
    const [expenses, summary] = await Promise.all([
      this.expenseRepo.findAllWithFilter(filter),
      this.expenseRepo.getExpenseSummary(filter),
    ]);

    return { expenses, summary };
  }

  async deleteExpense(id: string): Promise<void> {
    const existing = await this.expenseRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Expense record not found');
    }

    if (existing.variantId && existing.quantityAdded && existing.quantityAdded > 0) {
      await this.variantRepo.adjustStockAtomic(existing.variantId, -existing.quantityAdded);
    }

    await this.expenseRepo.deleteById(id);
  }
}
