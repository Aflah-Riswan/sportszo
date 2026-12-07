import {
  AddPurchasePaymentDto,
  CreateExpenseDto,
  ReturnPurchaseItemDto,
  SoftDeleteExpenseDto,
} from '../dtos/expense.dto';
import { IExpense, IPurchaseItem, IPurchasePayment, ISellerReturn } from '../types/domain.types';
import {
  ExpenseQueryFilter,
  ExpenseSummary,
  IExpenseRepository,
  IProductRepository,
  IStockMovementRepository,
  IVariantRepository,
  PaginatedResult,
  SellerPayableSummary,
} from '../types/repository.types';
import { IExpenseService } from '../types/service.types';
import { BadRequestError, NotFoundError } from '../utils/appError';

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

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

    const items: IPurchaseItem[] = (dto.items ?? []).map((it) => ({
      itemName: it.itemName.trim(),
      quantity: it.quantity,
      unitPrice: roundMoney(it.unitPrice),
      lineTotal: roundMoney(it.quantity * it.unitPrice),
      returnedQty: 0,
      returnedAmount: 0,
    }));

    const grossAmount =
      items.length > 0
        ? roundMoney(items.reduce((sum, it) => sum + it.lineTotal, 0))
        : roundMoney(dto.amount ?? 0);

    if (grossAmount <= 0) {
      throw new BadRequestError('Total purchase amount must be greater than 0');
    }

    const paidNow =
      dto.paidAmount !== undefined
        ? roundMoney(Math.min(grossAmount, Math.max(0, dto.paidAmount)))
        : grossAmount;
    const remainingAmount = roundMoney(Math.max(0, grossAmount - paidNow));
    const txDate = dto.expenseDate ? new Date(dto.expenseDate) : new Date();

    const payments: IPurchasePayment[] =
      paidNow > 0
        ? [
            {
              amount: paidNow,
              paymentMethod: dto.paymentMethod,
              paidAt: txDate,
              recordedBy: ownerId,
              recordedByName: ownerName,
              note: paidNow < grossAmount ? 'Initial installment' : 'Paid in full',
            },
          ]
        : [];

    return this.expenseRepo.create({
      title: dto.title,
      category: dto.category,
      amount: paidNow,
      grossAmount,
      totalAmount: grossAmount,
      paidAmount: paidNow,
      remainingAmount,
      returnedAmount: 0,
      cashPaidAmount: dto.paymentMethod === 'CASH' ? paidNow : 0,
      upiPaidAmount: dto.paymentMethod === 'UPI' ? paidNow : 0,
      paymentMethod: dto.paymentMethod,
      expenseDate: txDate,
      supplierName: dto.supplierName?.trim() || undefined,
      paidTo: dto.paidTo?.trim() || undefined,
      items,
      payments,
      returns: [],
      productId,
      variantId,
      productName,
      variantLabel,
      quantityAdded: quantityAdded > 0 ? quantityAdded : undefined,
      notes: dto.notes,
      status: 'ACTIVE',
      recordedBy: ownerId,
      recordedByName: ownerName,
    });
  }

  async listExpenses(filter: ExpenseQueryFilter): Promise<{
    expenses: PaginatedResult<IExpense>;
    summary: ExpenseSummary;
    sellerSummaries: SellerPayableSummary[];
  }> {
    const [expenses, summary, sellerSummaries] = await Promise.all([
      this.expenseRepo.findAllWithFilter(filter),
      this.expenseRepo.getExpenseSummary(filter),
      this.expenseRepo.getSellerPayablesSummary(filter.includeDeleted),
    ]);

    return { expenses, summary, sellerSummaries };
  }

  async addPayment(
    id: string,
    dto: AddPurchasePaymentDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense> {
    const existing = await this.expenseRepo.findById(id);
    if (!existing) throw new NotFoundError('Purchase record not found');
    if (existing.status === 'DELETED') {
      throw new BadRequestError('Cannot record payment on a deleted purchase');
    }

    const totalBilled = existing.totalAmount ?? existing.amount;
    const prevPaid = existing.paidAmount ?? existing.amount;
    const prevRemaining = existing.remainingAmount ?? Math.max(0, totalBilled - prevPaid);

    if (prevRemaining <= 0) {
      throw new BadRequestError('This purchase is already fully paid');
    }
    if (dto.amount > prevRemaining + 0.01) {
      throw new BadRequestError(
        `Payment exceeds remaining balance (₹${prevRemaining.toFixed(2)})`
      );
    }

    const payAmt = roundMoney(Math.min(dto.amount, prevRemaining));
    const nextPaid = roundMoney(prevPaid + payAmt);
    const nextRemaining = roundMoney(Math.max(0, totalBilled - nextPaid));

    const baseCash =
      existing.cashPaidAmount ?? (existing.paymentMethod === 'CASH' ? prevPaid : 0);
    const baseUpi =
      existing.upiPaidAmount ?? (existing.paymentMethod === 'UPI' ? prevPaid : 0);

    const nextPayments: IPurchasePayment[] = [
      ...(existing.payments ?? []),
      {
        amount: payAmt,
        paymentMethod: dto.paymentMethod,
        paidAt: dto.paidAt ? new Date(dto.paidAt) : new Date(),
        recordedBy: ownerId,
        recordedByName: ownerName,
        note: dto.note,
      },
    ];

    const updated = await this.expenseRepo.updateById(id, {
      amount: nextPaid,
      paidAmount: nextPaid,
      remainingAmount: nextRemaining,
      cashPaidAmount: roundMoney(baseCash + (dto.paymentMethod === 'CASH' ? payAmt : 0)),
      upiPaidAmount: roundMoney(baseUpi + (dto.paymentMethod === 'UPI' ? payAmt : 0)),
      paymentMethod: dto.paymentMethod,
      payments: nextPayments,
    });

    if (!updated) throw new NotFoundError('Purchase record not found');
    return updated;
  }

  async returnPurchaseItem(
    id: string,
    dto: ReturnPurchaseItemDto,
    _ownerId: string,
    ownerName: string
  ): Promise<IExpense> {
    const existing = await this.expenseRepo.findById(id);
    if (!existing) throw new NotFoundError('Purchase record not found');
    if (existing.status === 'DELETED') {
      throw new BadRequestError('Cannot return items on a deleted purchase');
    }

    const items = [...(existing.items ?? [])];
    const targetItem = items[dto.itemIndex];
    if (!targetItem) {
      throw new BadRequestError('Selected item not found on this purchase');
    }

    const alreadyReturned = targetItem.returnedQty ?? 0;
    const returnable = targetItem.quantity - alreadyReturned;
    if (dto.quantity > returnable) {
      throw new BadRequestError(
        `Cannot return ${dto.quantity} units. Only ${returnable} returnable unit(s) remaining.`
      );
    }

    const returnAmt = roundMoney(dto.quantity * targetItem.unitPrice);
    items[dto.itemIndex] = {
      ...targetItem,
      returnedQty: alreadyReturned + dto.quantity,
      returnedAmount: roundMoney((targetItem.returnedAmount ?? 0) + returnAmt),
    };

    const gross = existing.grossAmount ?? existing.totalAmount ?? existing.amount;
    const nextReturnedTotal = roundMoney((existing.returnedAmount ?? 0) + returnAmt);
    const nextTotal = roundMoney(Math.max(0, gross - nextReturnedTotal));
    const currentPaid = existing.paidAmount ?? existing.amount;
    const nextRemaining = roundMoney(Math.max(0, nextTotal - currentPaid));

    const nextReturns: ISellerReturn[] = [
      ...(existing.returns ?? []),
      {
        itemIndex: dto.itemIndex,
        itemName: targetItem.itemName,
        quantity: dto.quantity,
        unitPrice: targetItem.unitPrice,
        returnAmount: returnAmt,
        reason: dto.reason,
        returnedAt: new Date(),
        recordedByName: ownerName,
      },
    ];

    const updated = await this.expenseRepo.updateById(id, {
      items,
      returnedAmount: nextReturnedTotal,
      totalAmount: nextTotal,
      remainingAmount: nextRemaining,
      returns: nextReturns,
    });

    if (!updated) throw new NotFoundError('Purchase record not found');
    return updated;
  }

  async softDeleteExpense(
    id: string,
    dto: SoftDeleteExpenseDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense> {
    const existing = await this.expenseRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Purchase record not found');
    }
    if (existing.status === 'DELETED') {
      throw new BadRequestError('Purchase record is already marked as deleted');
    }

    const updated = await this.expenseRepo.updateById(id, {
      status: 'DELETED',
      deletedAt: new Date(),
      deletedBy: ownerId,
      deletedByName: ownerName,
      deleteReason: dto.reason,
    });

    if (!updated) throw new NotFoundError('Purchase record not found');
    return updated;
  }
}
