import { ExpenseDocument, ExpenseModel } from '../models/expense.model';
import { IExpense } from '../types/domain.types';
import {
  ExpenseQueryFilter,
  ExpenseSummary,
  IExpenseRepository,
  PaginatedResult,
} from '../types/repository.types';
import { BaseRepository } from './base.repository';

export class ExpenseRepository
  extends BaseRepository<IExpense, ExpenseDocument>
  implements IExpenseRepository
{
  constructor() {
    super(ExpenseModel);
  }

  private buildQuery(filter: Omit<ExpenseQueryFilter, 'page' | 'limit'>): Record<string, unknown> {
    const query: Record<string, unknown> = {};
    if (filter.category) query.category = filter.category;
    if (filter.paymentMethod) query.paymentMethod = filter.paymentMethod;
    if (filter.startDate || filter.endDate) {
      const dq: Record<string, Date> = {};
      if (filter.startDate) dq.$gte = filter.startDate;
      if (filter.endDate) dq.$lte = filter.endDate;
      query.expenseDate = dq;
    }
    if (filter.search && filter.search.trim()) {
      const regex = new RegExp(filter.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { title: regex },
        { supplierName: regex },
        { productName: regex },
        { notes: regex },
        { recordedByName: regex },
      ];
    }
    return query;
  }

  async findAllWithFilter(filter: ExpenseQueryFilter): Promise<PaginatedResult<IExpense>> {
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(200, Math.max(1, filter.limit ?? 50));
    const skip = (page - 1) * limit;
    const query = this.buildQuery(filter);

    const [total, docs] = await Promise.all([
      this.model.countDocuments(query),
      this.model.find(query).sort({ expenseDate: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);

    return {
      items: docs.map((d) => ({
        ...this.toDomain(d),
        recordedBy: String(d.recordedBy),
        productId: d.productId ? String(d.productId) : undefined,
        variantId: d.variantId ? String(d.variantId) : undefined,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getExpenseSummary(
    filter: Omit<ExpenseQueryFilter, 'page' | 'limit'>
  ): Promise<ExpenseSummary> {
    const match = this.buildQuery(filter);
    const [result] = await this.model.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$amount' },
          cashAmount: {
            $sum: { $cond: [{ $eq: ['$paymentMethod', 'CASH'] }, '$amount', 0] },
          },
          upiAmount: {
            $sum: { $cond: [{ $eq: ['$paymentMethod', 'UPI'] }, '$amount', 0] },
          },
          bankAmount: {
            $sum: { $cond: [{ $eq: ['$paymentMethod', 'BANK'] }, '$amount', 0] },
          },
          expenseCount: { $sum: 1 },
        },
      },
    ]);

    return (
      result ?? {
        totalAmount: 0,
        cashAmount: 0,
        upiAmount: 0,
        bankAmount: 0,
        expenseCount: 0,
      }
    );
  }

  async getDailyExpenseTrend(startDate: Date, endDate: Date) {
    return this.model.aggregate([
      {
        $match: {
          expenseDate: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$expenseDate', timezone: '+05:30' },
          },
          expenseTotal: { $sum: '$amount' },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          date: '$_id',
          expenseTotal: 1,
        },
      },
    ]);
  }
}
