import { Response } from 'express';
import {
  CreateBillDto,
  RecordCustomerReturnDto,
  SettleCareOfDto,
  UpdateBillDto,
  VoidBillDto,
} from '../dtos/bill.dto';
import { IBill, PaymentMethod } from '../types/domain.types';
import { AuthenticatedRequest } from '../types/express.types';
import { IBillService } from '../types/service.types';
import { ForbiddenError } from '../utils/appError';
import { asyncHandler } from '../utils/asyncHandler';

function sanitizeBillForStaff(bill: IBill): IBill {
  const { totalCost: _tc, totalProfit: _tp, ...rest } = bill;
  return {
    ...rest,
    items: bill.items.map(({ costPrice: _cp, lineCost: _lc, lineProfit: _lp, ...it }) => it),
  };
}

export class BillController {
  constructor(private readonly billService: IBillService) {}

  create = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const bill = await this.billService.createBill(
      req.body as CreateBillDto,
      req.owner!.id,
      req.owner!.name
    );
    const data = req.owner?.role === 'STAFF' ? sanitizeBillForStaff(bill) : bill;
    res.status(201).json({ success: true, data });
  });

  list = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const isStaff = req.owner?.role === 'STAFF';
    const startDate = req.query.startDate ? new Date(String(req.query.startDate)) : undefined;
    const endDate = req.query.endDate ? new Date(String(req.query.endDate)) : undefined;

    if (endDate && String(req.query.endDate).length <= 10) {
      endDate.setHours(23, 59, 59, 999);
    }

    const result = await this.billService.listBills({
      paymentMethod: req.query.paymentMethod
        ? (String(req.query.paymentMethod) as PaymentMethod)
        : undefined,
      ownerId: isStaff
        ? req.owner!.id
        : req.query.ownerId
          ? String(req.query.ownerId)
          : undefined,
      startDate,
      endDate,
      search: req.query.search ? String(req.query.search) : undefined,
      includeVoided: isStaff ? false : req.query.includeVoided === 'true',
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 50,
    });

    if (isStaff) {
      const { totalCost: _sc, totalProfit: _sp, ...safeSummary } = result.summary;
      res.status(200).json({
        success: true,
        data: {
          bills: {
            ...result.bills,
            items: result.bills.items.map(sanitizeBillForStaff),
          },
          summary: safeSummary,
        },
      });
      return;
    }

    res.status(200).json({ success: true, data: result });
  });

  getById = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const bill = await this.billService.getBillById(String(req.params.id));
    if (req.owner?.role === 'STAFF') {
      if (bill.createdBy !== req.owner.id) {
        throw new ForbiddenError('Staff can only view bills created by their account');
      }
      res.status(200).json({ success: true, data: sanitizeBillForStaff(bill) });
      return;
    }
    res.status(200).json({ success: true, data: bill });
  });

  update = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const bill = await this.billService.updateBill(
      String(req.params.id),
      req.body as UpdateBillDto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(200).json({ success: true, data: bill });
  });

  settleCareOf = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const bill = await this.billService.settleCareOfBill(
      String(req.params.id),
      req.body as SettleCareOfDto,
      req.owner!.name
    );
    const data = req.owner?.role === 'STAFF' ? sanitizeBillForStaff(bill) : bill;
    res.status(200).json({ success: true, data });
  });

  voidBill = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const bill = await this.billService.voidBill(
      String(req.params.id),
      req.body as VoidBillDto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(200).json({ success: true, data: bill });
  });

  recordCustomerReturn = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const bill = await this.billService.recordCustomerReturn(
      String(req.params.id),
      req.body as RecordCustomerReturnDto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(200).json({ success: true, data: bill });
  });
}
