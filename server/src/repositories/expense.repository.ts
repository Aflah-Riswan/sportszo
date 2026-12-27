import { Types } from 'mongoose';
import { ExpenseDocument, ExpenseModel } from '../models/expense.model';
import { IExpense } from '../types/domain.types';
import {
  ExpenseQueryFilter,
  ExpenseSummary,
  IExpenseRepository,
  PaginatedResult,
  SellerPayableSummary,
} from '../types/repository.types';
import { BaseRepository } from './base.repository';

export class ExpenseRepository
  extends BaseRepository<IExpense, ExpenseDocument>
  implements IExpenseRepository
{
  constructor() {
    super(ExpenseModel);
  }

  private mapExpenseDoc(d: Record<string, unknown>): IExpense {
    const paymentsRaw = Array.isArray(d.payments) ? d.payments : [];
    const itemsRaw = Array.isArray(d.items) ? d.items : [];
    return {
      ...this.toDomain(d),
      recordedBy: String(d.recordedBy),
      deletedBy: d.deletedBy ? String(d.deletedBy) : undefined,
      productId: d.productId ? String(d.productId) : undefined,
      variantId: d.variantId ? String(d.variantId) : undefined,
      items: itemsRaw.map((it: Record<string, unknown>) => ({
        itemName: String(it.itemName ?? ''),
        quantity: Number(it.quantity ?? 0),
        unitPrice: Number(it.unitPrice ?? 0),
        lineTotal: Number(it.lineTotal ?? 0),
        returnedQty: it.returnedQty !== undefined ? Number(it.returnedQty) : 0,
        returnedAmount: it.returnedAmount !== undefined ? Number(it.returnedAmount) : 0,
        productId: it.productId ? String(it.productId) : undefined,
        variantId: it.variantId ? String(it.variantId) : undefined,
      })),
      payments: paymentsRaw.map((p: Record<string, unknown>) => ({
        amount: Number(p.amount ?? 0),
        paymentMethod: (p.paymentMethod as 'CASH' | 'UPI') || 'CASH',
        paidAt: p.paidAt as Date,
        recordedBy: String(p.recordedBy),
        recordedByName: String(p.recordedByName ?? ''),
        note: p.note ? String(p.note) : undefined,
      })),
    };
  }

  private buildQuery(filter: Omit<ExpenseQueryFilter, 'page' | 'limit'>): Record<string, unknown> {
    const query: Record<string, unknown> = {};
    if (!filter.includeDeleted) {
      query.status = { $ne: 'DELETED' };
    }
    if (filter.category) {
      query.category = filter.category;
    } else if (filter.categoryGroup === 'PURCHASES') {
      query.category = 'STOCK_PURCHASE';
    } else if (filter.categoryGroup === 'SHOP_EXPENSES') {
      query.category = {
        $in: ['ELECTRICITY', 'RENT', 'SALARY', 'MAINTENANCE', 'SPONSORSHIP', 'OTHER'],
      };
    }
    if (filter.paymentMethod) query.paymentMethod = filter.paymentMethod;
    if (filter.supplierName && filter.supplierName.trim()) {
      const escaped = filter.supplierName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.supplierName = new RegExp(`^${escaped}$`, 'i');
    }
    if (filter.paymentStatus === 'PENDING') {
      query.remainingAmount = { $gt: 0 };
    } else if (filter.paymentStatus === 'PAID') {
      query.$or = [{ remainingAmount: { $lte: 0 } }, { remainingAmount: { $exists: false } }];
    } else if (filter.paymentStatus === 'PARTIAL') {
      query.remainingAmount = { $gt: 0 };
      query.paidAmount = { $gt: 0 };
    } else if (filter.paymentStatus === 'UNPAID') {
      query.remainingAmount = { $gt: 0 };
      query.paidAmount = { $lte: 0 };
    }
    if (filter.startDate || filter.endDate) {
      const dq: Record<string, Date> = {};
      if (filter.startDate) dq.$gte = filter.startDate;
      if (filter.endDate) dq.$lte = filter.endDate;
      query.expenseDate = dq;
    }
    if (filter.search && filter.search.trim()) {
      const regex = new RegExp(filter.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const searchConds = [
        { title: regex },
        { supplierName: regex },
        { paidTo: regex },
        { productName: regex },
        { 'items.itemName': regex },
        { notes: regex },
        { recordedByName: regex },
      ];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchConds }];
        delete query.$or;
      } else {
        query.$or = searchConds;
      }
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
      items: docs.map((d) => this.mapExpenseDoc(d as unknown as Record<string, unknown>)),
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
    const match = this.buildQuery({ ...filter, includeDeleted: false });
    const [result] = await this.model.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: { $ifNull: ['$paidAmount', '$amount'] } },
          totalBilled: { $sum: { $ifNull: ['$totalAmount', '$amount'] } },
          totalRemaining: { $sum: { $ifNull: ['$remainingAmount', 0] } },
          totalReturned: { $sum: { $ifNull: ['$returnedAmount', 0] } },
          stockPurchaseAmount: {
            $sum: {
              $cond: [
                { $eq: ['$category', 'STOCK_PURCHASE'] },
                { $ifNull: ['$paidAmount', '$amount'] },
                0,
              ],
            },
          },
          stockBilledAmount: {
            $sum: {
              $cond: [
                { $eq: ['$category', 'STOCK_PURCHASE'] },
                { $ifNull: ['$totalAmount', '$amount'] },
                0,
              ],
            },
          },
          stockPurchaseCount: {
            $sum: { $cond: [{ $eq: ['$category', 'STOCK_PURCHASE'] }, 1, 0] },
          },
          shopExpenseAmount: {
            $sum: {
              $cond: [
                { $ne: ['$category', 'STOCK_PURCHASE'] },
                { $ifNull: ['$paidAmount', '$amount'] },
                0,
              ],
            },
          },
          shopExpenseCount: {
            $sum: { $cond: [{ $ne: ['$category', 'STOCK_PURCHASE'] }, 1, 0] },
          },
          cashAmount: {
            $sum: {
              $ifNull: [
                '$cashPaidAmount',
                { $cond: [{ $eq: ['$paymentMethod', 'CASH'] }, '$amount', 0] },
              ],
            },
          },
          upiAmount: {
            $sum: {
              $ifNull: [
                '$upiPaidAmount',
                { $cond: [{ $eq: ['$paymentMethod', 'UPI'] }, '$amount', 0] },
              ],
            },
          },
          bankAmount: {
            $sum: { $cond: [{ $eq: ['$paymentMethod', 'BANK'] }, '$amount', 0] },
          },
          expenseCount: { $sum: 1 },
          pendingCount: {
            $sum: { $cond: [{ $gt: [{ $ifNull: ['$remainingAmount', 0] }, 0] }, 1, 0] },
          },
        },
      },
    ]);

    return (
      result ?? {
        totalAmount: 0,
        totalBilled: 0,
        totalRemaining: 0,
        totalReturned: 0,
        stockPurchaseAmount: 0,
        stockBilledAmount: 0,
        stockPurchaseCount: 0,
        shopExpenseAmount: 0,
        shopExpenseCount: 0,
        cashAmount: 0,
        upiAmount: 0,
        bankAmount: 0,
        expenseCount: 0,
        pendingCount: 0,
      }
    );
  }

  async getSellerPayablesSummary(includeDeleted = false): Promise<SellerPayableSummary[]> {
    const match: Record<string, unknown> = {
      supplierName: { $exists: true, $nin: ['', null] },
    };
    if (!includeDeleted) {
      match.status = { $ne: 'DELETED' };
    }

    return this.model.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$supplierName',
          purchaseCount: { $sum: 1 },
          totalBilled: { $sum: { $ifNull: ['$totalAmount', '$amount'] } },
          totalPaid: { $sum: { $ifNull: ['$paidAmount', '$amount'] } },
          totalRemaining: { $sum: { $ifNull: ['$remainingAmount', 0] } },
          totalReturned: { $sum: { $ifNull: ['$returnedAmount', 0] } },
        },
      },
      { $sort: { totalRemaining: -1, totalBilled: -1 } },
      {
        $project: {
          _id: 0,
          supplierName: '$_id',
          purchaseCount: 1,
          totalBilled: 1,
          totalPaid: 1,
          totalRemaining: 1,
          totalReturned: 1,
        },
      },
    ]);
  }

  async findPendingInstallments(limit = 15): Promise<IExpense[]> {
    const docs = await this.model
      .find({
        status: { $ne: 'DELETED' },
        remainingAmount: { $gt: 0 },
      })
      .sort({ expenseDate: -1, createdAt: -1 })
      .limit(limit)
      .lean();

    return docs.map((d) => this.mapExpenseDoc(d as unknown as Record<string, unknown>));
  }

  async findDistinctSuppliers(): Promise<string[]> {
    const suppliers = await this.model.distinct('supplierName', {
      status: { $ne: 'DELETED' },
      supplierName: { $exists: true, $nin: ['', null] },
    });
    return suppliers.map((s) => String(s).trim()).filter(Boolean).sort();
  }

  async getDailyExpenseTrend(startDate: Date, endDate: Date) {
    return this.model.aggregate([
      {
        $match: {
          status: { $ne: 'DELETED' },
          expenseDate: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$expenseDate', timezone: '+05:30' },
          },
          expenseTotal: { $sum: { $ifNull: ['$paidAmount', '$amount'] } },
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

  async claimForDelete(
    id: string,
    meta: {
      deletedAt: Date;
      deletedBy: string;
      deletedByName: string;
      deleteReason: string;
    }
  ): Promise<IExpense | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, status: { $ne: 'DELETED' } },
        {
          $set: {
            status: 'DELETED',
            deletedAt: meta.deletedAt,
            deletedBy: meta.deletedBy,
            deletedByName: meta.deletedByName,
            deleteReason: meta.deleteReason,
          },
        },
        { new: true }
      )
      .lean();
    return doc ? this.mapExpenseDoc(doc as unknown as Record<string, unknown>) : null;
  }
}
