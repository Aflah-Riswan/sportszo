import { Types } from 'mongoose';
import { BillDocument, BillModel } from '../models/bill.model';
import { CategoryModel } from '../models/category.model';
import { ProductModel } from '../models/product.model';
import { IBill } from '../types/domain.types';
import {
  BillQueryFilter,
  IBillRepository,
  ItemProfitBreakdownRow,
  PaginatedResult,
  PaymentChannelSummary,
  ProfitSummaryFilter,
} from '../types/repository.types';
import { BaseRepository } from './base.repository';

export class BillRepository
  extends BaseRepository<IBill, BillDocument>
  implements IBillRepository
{
  constructor() {
    super(BillModel);
  }

  private buildMatchQuery(filter: Omit<BillQueryFilter, 'page' | 'limit'>): Record<string, unknown> {
    const query: Record<string, unknown> = {};

    if (!filter.includeVoided) {
      query.status = 'COMPLETED';
    }
    if (filter.paymentMethod) {
      query.paymentMethod = filter.paymentMethod;
    }
    if (filter.ownerId && Types.ObjectId.isValid(filter.ownerId)) {
      query.createdBy = new Types.ObjectId(filter.ownerId);
    }
    if (filter.startDate || filter.endDate) {
      const dateQuery: Record<string, Date> = {};
      if (filter.startDate) dateQuery.$gte = filter.startDate;
      if (filter.endDate) dateQuery.$lte = filter.endDate;
      query.createdAt = dateQuery;
    }
    if (filter.search && filter.search.trim()) {
      const regex = new RegExp(filter.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { billNumber: regex },
        { customerName: regex },
        { customerPhone: regex },
        { 'paymentBreakdown.referenceId': regex },
        { 'items.productName': regex },
      ];
    }

    return query;
  }

  async findAllWithFilter(filter: BillQueryFilter): Promise<PaginatedResult<IBill>> {
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(200, Math.max(1, filter.limit ?? 50));
    const skip = (page - 1) * limit;

    const query = this.buildMatchQuery(filter);

    const [total, docs] = await Promise.all([
      this.model.countDocuments(query),
      this.model.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);

    return {
      items: docs.map((d) => ({
        ...this.toDomain(d),
        createdBy: String(d.createdBy),
        voidedBy: d.voidedBy ? String(d.voidedBy) : undefined,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findByBillNumber(billNumber: string): Promise<IBill | null> {
    const doc = await this.model.findOne({ billNumber }).lean();
    return doc ? this.toDomain(doc) : null;
  }

  async getNextBillSequence(_datePrefix?: string): Promise<number> {
    const [totalCount, shortBills] = await Promise.all([
      this.model.countDocuments({}),
      this.model.find({ billNumber: /^INV-\d+$/ }).select('billNumber').lean(),
    ]);

    let maxSeq = totalCount;
    for (const doc of shortBills) {
      const parts = doc.billNumber.split('-');
      const n = Number(parts[parts.length - 1]);
      if (Number.isFinite(n) && n > maxSeq) {
        maxSeq = n;
      }
    }

    let candidate = maxSeq + 1;
    while (await this.model.exists({ billNumber: `INV-${String(candidate).padStart(4, '0')}` })) {
      candidate++;
    }
    return candidate;
  }

  async getPaymentSummary(
    filter: Omit<BillQueryFilter, 'page' | 'limit'>
  ): Promise<PaymentChannelSummary> {
    const match = this.buildMatchQuery({ ...filter, includeVoided: false });

    const [result] = await this.model.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalCash: { $sum: '$paymentBreakdown.cashAmount' },
          totalUpi: { $sum: '$paymentBreakdown.upiAmount' },
          totalBank: { $sum: '$paymentBreakdown.bankAmount' },
          totalCareOf: { $sum: { $ifNull: ['$paymentBreakdown.careOfAmount', 0] } },
          grandTotal: {
            $sum: {
              $cond: [{ $ne: ['$paymentMethod', 'CARE_OF'] }, '$grandTotal', 0],
            },
          },
          totalCost: {
            $sum: {
              $cond: [
                { $ne: ['$paymentMethod', 'CARE_OF'] },
                { $ifNull: ['$totalCost', 0] },
                0,
              ],
            },
          },
          totalProfit: {
            $sum: {
              $cond: [
                { $ne: ['$paymentMethod', 'CARE_OF'] },
                { $ifNull: ['$totalProfit', 0] },
                0,
              ],
            },
          },
          billCount: {
            $sum: { $cond: [{ $ne: ['$paymentMethod', 'CARE_OF'] }, 1, 0] },
          },
          cashBillCount: {
            $sum: { $cond: [{ $eq: ['$paymentMethod', 'CASH'] }, 1, 0] },
          },
          upiBillCount: {
            $sum: { $cond: [{ $eq: ['$paymentMethod', 'UPI'] }, 1, 0] },
          },
          bankBillCount: {
            $sum: { $cond: [{ $eq: ['$paymentMethod', 'BANK'] }, 1, 0] },
          },
          careOfBillCount: {
            $sum: { $cond: [{ $eq: ['$paymentMethod', 'CARE_OF'] }, 1, 0] },
          },
          splitBillCount: {
            $sum: { $cond: [{ $eq: ['$paymentMethod', 'SPLIT'] }, 1, 0] },
          },
        },
      },
    ]);

    return (
      result ?? {
        totalCash: 0,
        totalUpi: 0,
        totalBank: 0,
        totalCareOf: 0,
        grandTotal: 0,
        totalCost: 0,
        totalProfit: 0,
        billCount: 0,
        cashBillCount: 0,
        upiBillCount: 0,
        bankBillCount: 0,
        careOfBillCount: 0,
        splitBillCount: 0,
      }
    );
  }

  async getTopSellingProducts(startDate?: Date, endDate?: Date, limit = 8) {
    const match: Record<string, unknown> = {
      status: 'COMPLETED',
      paymentMethod: { $ne: 'CARE_OF' },
    };
    if (startDate || endDate) {
      const dateQuery: Record<string, Date> = {};
      if (startDate) dateQuery.$gte = startDate;
      if (endDate) dateQuery.$lte = endDate;
      match.createdAt = dateQuery;
    }

    return this.model.aggregate([
      { $match: match },
      { $unwind: '$items' },
      {
        $group: {
          _id: {
            productName: '$items.productName',
            variantLabel: '$items.variantLabel',
          },
          totalQty: { $sum: '$items.quantity' },
          totalRevenue: { $sum: '$items.lineTotal' },
          totalProfit: { $sum: { $ifNull: ['$items.lineProfit', 0] } },
        },
      },
      { $sort: { totalQty: -1, totalRevenue: -1 } },
      { $limit: limit },
      {
        $project: {
          _id: 0,
          productName: '$_id.productName',
          variantLabel: '$_id.variantLabel',
          totalQty: 1,
          totalRevenue: 1,
          totalProfit: 1,
        },
      },
    ]);
  }

  async getOwnerWiseSales(startDate?: Date, endDate?: Date) {
    const match: Record<string, unknown> = {
      status: 'COMPLETED',
      paymentMethod: { $ne: 'CARE_OF' },
    };
    if (startDate || endDate) {
      const dateQuery: Record<string, Date> = {};
      if (startDate) dateQuery.$gte = startDate;
      if (endDate) dateQuery.$lte = endDate;
      match.createdAt = dateQuery;
    }

    return this.model.aggregate([
      { $match: match },
      {
        $group: {
          _id: { ownerId: '$createdBy', ownerName: '$createdByName' },
          billCount: { $sum: 1 },
          totalSales: { $sum: '$grandTotal' },
          totalProfit: { $sum: { $ifNull: ['$totalProfit', 0] } },
          cashTotal: { $sum: '$paymentBreakdown.cashAmount' },
          upiTotal: { $sum: '$paymentBreakdown.upiAmount' },
          bankTotal: { $sum: '$paymentBreakdown.bankAmount' },
        },
      },
      { $sort: { totalSales: -1 } },
      {
        $project: {
          _id: 0,
          ownerId: { $toString: '$_id.ownerId' },
          ownerName: '$_id.ownerName',
          billCount: 1,
          totalSales: 1,
          totalProfit: 1,
          cashTotal: 1,
          upiTotal: 1,
          bankTotal: 1,
        },
      },
    ]);
  }

  async getDailySalesTrend(startDate: Date, endDate: Date) {
    return this.model.aggregate([
      {
        $match: {
          status: 'COMPLETED',
          paymentMethod: { $ne: 'CARE_OF' },
          createdAt: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+05:30' },
          },
          salesTotal: { $sum: '$grandTotal' },
          profitTotal: { $sum: { $ifNull: ['$totalProfit', 0] } },
          cashTotal: { $sum: '$paymentBreakdown.cashAmount' },
          upiTotal: { $sum: '$paymentBreakdown.upiAmount' },
          bankTotal: { $sum: '$paymentBreakdown.bankAmount' },
          billCount: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          date: '$_id',
          salesTotal: 1,
          profitTotal: 1,
          cashTotal: 1,
          upiTotal: 1,
          bankTotal: 1,
          billCount: 1,
        },
      },
    ]);
  }

  async getItemProfitBreakdown(
    filter: ProfitSummaryFilter
  ): Promise<ItemProfitBreakdownRow[]> {
    const billMatch: Record<string, unknown> = {
      status: 'COMPLETED',
      paymentMethod: { $ne: 'CARE_OF' },
    };
    if (filter.startDate || filter.endDate) {
      const dateQuery: Record<string, Date> = {};
      if (filter.startDate) dateQuery.$gte = filter.startDate;
      if (filter.endDate) dateQuery.$lte = filter.endDate;
      billMatch.createdAt = dateQuery;
    }

    const pipeline: any[] = [{ $match: billMatch }, { $unwind: '$items' }];

    if (filter.productId && Types.ObjectId.isValid(filter.productId)) {
      pipeline.push({
        $match: { 'items.productId': new Types.ObjectId(filter.productId) },
      });
    }

    if (filter.search?.trim()) {
      const rx = new RegExp(
        filter.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      );
      pipeline.push({
        $match: {
          $or: [
            { 'items.productName': rx },
            { 'items.variantLabel': rx },
            { 'items.sku': rx },
          ],
        },
      });
    }

    pipeline.push(
      {
        $lookup: {
          from: ProductModel.collection.name,
          localField: 'items.productId',
          foreignField: '_id',
          as: 'productDoc',
        },
      },
      {
        $unwind: {
          path: '$productDoc',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: CategoryModel.collection.name,
          localField: 'productDoc.categoryId',
          foreignField: '_id',
          as: 'categoryDoc',
        },
      },
      {
        $unwind: {
          path: '$categoryDoc',
          preserveNullAndEmptyArrays: true,
        },
      }
    );

    if (filter.categoryId && Types.ObjectId.isValid(filter.categoryId)) {
      pipeline.push({
        $match: { 'productDoc.categoryId': new Types.ObjectId(filter.categoryId) },
      });
    }

    pipeline.push(
      {
        $addFields: {
          billDiscShare: {
            $cond: [
              { $gt: ['$subtotal', 0] },
              {
                $multiply: [
                  { $ifNull: ['$billDiscount', 0] },
                  { $divide: ['$items.lineTotal', '$subtotal'] },
                ],
              },
              0,
            ],
          },
          billRefundShare: {
            $cond: [
              { $gt: ['$subtotal', 0] },
              {
                $multiply: [
                  { $ifNull: ['$refundTotal', 0] },
                  { $divide: ['$items.lineTotal', '$subtotal'] },
                ],
              },
              0,
            ],
          },
        },
      },
      {
        $addFields: {
          netLineSales: {
            $max: [
              0,
              {
                $subtract: [
                  '$items.lineTotal',
                  { $add: ['$billDiscShare', '$billRefundShare'] },
                ],
              },
            ],
          },
          netLineDiscount: {
            $add: [{ $ifNull: ['$items.itemDiscount', 0] }, '$billDiscShare'],
          },
        },
      },
      {
        $group: {
          _id: {
            productId: { $ifNull: [{ $toString: '$items.productId' }, ''] },
            variantId: { $ifNull: [{ $toString: '$items.variantId' }, ''] },
            productName: '$items.productName',
            variantLabel: '$items.variantLabel',
          },
          categoryName: { $first: { $ifNull: ['$categoryDoc.name', 'Custom / Uncategorized'] } },
          qtySold: { $sum: '$items.quantity' },
          totalSales: { $sum: { $round: ['$netLineSales', 2] } },
          totalCost: { $sum: { $ifNull: ['$items.lineCost', 0] } },
          totalDiscount: { $sum: { $round: ['$netLineDiscount', 2] } },
          totalProfit: {
            $sum: {
              $round: [{ $subtract: ['$netLineSales', { $ifNull: ['$items.lineCost', 0] }] }, 2],
            },
          },
          billIds: { $addToSet: '$_id' },
          firstSoldAt: { $min: '$createdAt' },
          lastSoldAt: { $max: '$createdAt' },
        },
      },
      { $sort: { lastSoldAt: -1, totalSales: -1 } },
      {
        $project: {
          _id: 0,
          productId: { $cond: [{ $eq: ['$_id.productId', ''] }, undefined, '$_id.productId'] },
          variantId: { $cond: [{ $eq: ['$_id.variantId', ''] }, undefined, '$_id.variantId'] },
          productName: '$_id.productName',
          variantLabel: '$_id.variantLabel',
          categoryName: 1,
          qtySold: 1,
          totalSales: 1,
          totalCost: 1,
          totalDiscount: 1,
          totalProfit: 1,
          billCount: { $size: '$billIds' },
          firstSoldAt: 1,
          lastSoldAt: 1,
        },
      }
    );

    return this.model.aggregate(pipeline);
  }

  async claimForVoid(
    id: string,
    meta: { voidedBy: string; voidedAt: Date; voidReason: string }
  ): Promise<IBill | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, status: 'COMPLETED' },
        {
          $set: {
            status: 'VOIDED',
            voidedBy: meta.voidedBy,
            voidedAt: meta.voidedAt,
            voidReason: meta.voidReason,
          },
        },
        { new: true }
      )
      .lean();
    return doc ? this.toDomain(doc) : null;
  }
}
