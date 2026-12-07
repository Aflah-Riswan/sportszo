import { Response } from 'express';
import {
  CreateBillDto,
  RecordCustomerReturnDto,
  SettleCareOfDto,
  VoidBillDto,
} from '../dtos/bill.dto';
import { PaymentMethod } from '../types/domain.types';
import { AuthenticatedRequest } from '../types/express.types';
import { IBillService } from '../types/service.types';
import { asyncHandler } from '../utils/asyncHandler';

export class BillController {
  constructor(private readonly billService: IBillService) {}

  create = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const bill = await this.billService.createBill(
      req.body as CreateBillDto,
      req.owner!.id,
      req.owner!.name
    );
    res.status(201).json({ success: true, data: bill });
  });

  list = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const startDate = req.query.startDate ? new Date(String(req.query.startDate)) : undefined;
    const endDate = req.query.endDate ? new Date(String(req.query.endDate)) : undefined;

    if (endDate && String(req.query.endDate).length <= 10) {
      endDate.setHours(23, 59, 59, 999);
    }

    const result = await this.billService.listBills({
      paymentMethod: req.query.paymentMethod
        ? (String(req.query.paymentMethod) as PaymentMethod)
        : undefined,
      ownerId: req.query.ownerId ? String(req.query.ownerId) : undefined,
      startDate,
      endDate,
      search: req.query.search ? String(req.query.search) : undefined,
      includeVoided: req.query.includeVoided === 'true',
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 50,
    });

    res.status(200).json({ success: true, data: result });
  });

  getById = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const bill = await this.billService.getBillById(String(req.params.id));
    res.status(200).json({ success: true, data: bill });
  });

  settleCareOf = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const bill = await this.billService.settleCareOfBill(
      String(req.params.id),
      req.body as SettleCareOfDto,
      req.owner!.name
    );
    res.status(200).json({ success: true, data: bill });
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
