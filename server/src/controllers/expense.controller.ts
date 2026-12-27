import { Response } from 'express';
import {
  AddPurchasePaymentDto,
  CreateExpenseDto,
  ReturnPurchaseItemDto,
  SoftDeleteExpenseDto,
  UpdateExpenseDto,
} from '../dtos/expense.dto';
import { ExpenseCategory } from '../types/domain.types';
import { ExpenseQueryFilter } from '../types/repository.types';
import { AuthenticatedRequest } from '../types/express.types';
import { IExpenseService } from '../types/service.types';
import { ForbiddenError } from '../utils/appError';
import { asyncHandler } from '../utils/asyncHandler';

function sanitizeExpenseForStaff(expense: any) {
  if (!expense || expense.category !== 'SPONSORSHIP') return expense;
  const hasItems = Array.isArray(expense.items) && expense.items.length > 0;
  if (!hasItems) return expense;
  // Hide product purchase cost from Staff while preserving cash sponsor value
  const safeCash = expense.sponsorCashAmount ?? 0;
  return {
    ...expense,
    amount: safeCash,
    grossAmount: safeCash,
    totalAmount: safeCash,
    paidAmount: safeCash,
    items: expense.items.map(({ unitPrice: _u, lineTotal: _lt, ...it }: any) => ({
      ...it,
      unitPrice: 0,
      lineTotal: 0,
    })),
  };
}

export class ExpenseController {
  constructor(private readonly expenseService: IExpenseService) {}

  create = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const rawDto = req.body as CreateExpenseDto;
    const isStaff = req.owner?.role === 'STAFF';
    if (isStaff && rawDto.category === 'STOCK_PURCHASE') {
      throw new ForbiddenError('Staff can only add shop expenses, not stock purchases');
    }

    const dto: CreateExpenseDto =
      isStaff && rawDto.category === 'SPONSORSHIP' && rawDto.items
        ? {
            ...rawDto,
            items: rawDto.items.map((it) => ({ ...it, unitPrice: 0 })),
          }
        : rawDto;

    const expense = await this.expenseService.createExpense(
      dto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(201).json({
      success: true,
      data: isStaff ? sanitizeExpenseForStaff(expense) : expense,
    });
  });

  list = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const isStaff = req.owner?.role === 'STAFF';
    const requestedCategory = req.query.category
      ? (String(req.query.category) as ExpenseCategory)
      : undefined;
    if (isStaff && requestedCategory === 'STOCK_PURCHASE') {
      throw new ForbiddenError('Staff cannot access seller stock purchases');
    }

    const startDate = req.query.startDate ? new Date(String(req.query.startDate)) : undefined;
    const endDate = req.query.endDate ? new Date(String(req.query.endDate)) : undefined;
    if (endDate && String(req.query.endDate).length <= 10) {
      endDate.setHours(23, 59, 59, 999);
    }

    const result = await this.expenseService.listExpenses({
      category: requestedCategory,
      categoryGroup: isStaff
        ? 'SHOP_EXPENSES'
        : req.query.categoryGroup
          ? (String(req.query.categoryGroup) as 'PURCHASES' | 'SHOP_EXPENSES')
          : undefined,
      paymentMethod: req.query.paymentMethod
        ? (String(req.query.paymentMethod) as 'CASH' | 'UPI')
        : undefined,
      supplierName: isStaff
        ? undefined
        : req.query.supplierName
          ? String(req.query.supplierName)
          : undefined,
      paymentStatus: isStaff
        ? undefined
        : req.query.paymentStatus
          ? (String(req.query.paymentStatus) as ExpenseQueryFilter['paymentStatus'])
          : undefined,
      includeDeleted: isStaff ? false : req.query.includeDeleted === 'true',
      startDate,
      endDate,
      search: req.query.search ? String(req.query.search) : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 100,
    });

    if (isStaff) {
      res.status(200).json({
        success: true,
        data: {
          ...result,
          expenses: {
            ...result.expenses,
            items: result.expenses.items.map(sanitizeExpenseForStaff),
          },
          sellerSummaries: [],
        },
      });
      return;
    }

    res.status(200).json({ success: true, data: result });
  });

  addPayment = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const updated = await this.expenseService.addPayment(
      String(req.params.id),
      req.body as AddPurchasePaymentDto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(200).json({ success: true, data: updated });
  });

  returnItem = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const updated = await this.expenseService.returnPurchaseItem(
      String(req.params.id),
      req.body as ReturnPurchaseItemDto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(200).json({ success: true, data: updated });
  });

  softDelete = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const updated = await this.expenseService.softDeleteExpense(
      String(req.params.id),
      (req.body || {}) as SoftDeleteExpenseDto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(200).json({ success: true, data: updated, message: 'Purchase marked as deleted' });
  });

  update = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const updated = await this.expenseService.updateExpense(
      String(req.params.id),
      req.body as UpdateExpenseDto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(200).json({ success: true, data: updated });
  });
}
