import { Response } from 'express';
import {
  AddPurchasePaymentDto,
  CreateExpenseDto,
  ReturnPurchaseItemDto,
  SoftDeleteExpenseDto,
} from '../dtos/expense.dto';
import { ExpenseCategory } from '../types/domain.types';
import { ExpenseQueryFilter } from '../types/repository.types';
import { AuthenticatedRequest } from '../types/express.types';
import { IExpenseService } from '../types/service.types';
import { asyncHandler } from '../utils/asyncHandler';

export class ExpenseController {
  constructor(private readonly expenseService: IExpenseService) {}

  create = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const expense = await this.expenseService.createExpense(
      req.body as CreateExpenseDto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(201).json({ success: true, data: expense });
  });

  list = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const startDate = req.query.startDate ? new Date(String(req.query.startDate)) : undefined;
    const endDate = req.query.endDate ? new Date(String(req.query.endDate)) : undefined;
    if (endDate && String(req.query.endDate).length <= 10) {
      endDate.setHours(23, 59, 59, 999);
    }

    const result = await this.expenseService.listExpenses({
      category: req.query.category ? (String(req.query.category) as ExpenseCategory) : undefined,
      categoryGroup: req.query.categoryGroup
        ? (String(req.query.categoryGroup) as 'PURCHASES' | 'SHOP_EXPENSES')
        : undefined,
      paymentMethod: req.query.paymentMethod
        ? (String(req.query.paymentMethod) as 'CASH' | 'UPI')
        : undefined,
      supplierName: req.query.supplierName ? String(req.query.supplierName) : undefined,
      paymentStatus: req.query.paymentStatus
        ? (String(req.query.paymentStatus) as ExpenseQueryFilter['paymentStatus'])
        : undefined,
      includeDeleted: req.query.includeDeleted === 'true',
      startDate,
      endDate,
      search: req.query.search ? String(req.query.search) : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 100,
    });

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
}
