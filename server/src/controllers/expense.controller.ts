import { Response } from 'express';
import { CreateExpenseDto } from '../dtos/expense.dto';
import { ExpenseCategory } from '../types/domain.types';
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
      paymentMethod: req.query.paymentMethod
        ? (String(req.query.paymentMethod) as 'CASH' | 'UPI')
        : undefined,
      startDate,
      endDate,
      search: req.query.search ? String(req.query.search) : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 100,
    });

    res.status(200).json({ success: true, data: result });
  });

  remove = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    await this.expenseService.deleteExpense(String(req.params.id));
    res.status(200).json({ success: true, message: 'Expense deleted' });
  });
}
