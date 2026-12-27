import { Response } from 'express';
import { AuthenticatedRequest } from '../types/express.types';
import { IAnalyticsService } from '../types/service.types';
import { asyncHandler } from '../utils/asyncHandler';

export class AnalyticsController {
  constructor(private readonly analyticsService: IAnalyticsService) {}

  dashboard = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const startRaw = req.query.startDate ? String(req.query.startDate).trim() : '';
    const endRaw = req.query.endDate ? String(req.query.endDate).trim() : '';

    const startDate = startRaw
      ? new Date(startRaw.length <= 10 ? `${startRaw}T00:00:00.000+05:30` : startRaw)
      : undefined;
    const endDate = endRaw
      ? new Date(endRaw.length <= 10 ? `${endRaw}T23:59:59.999+05:30` : endRaw)
      : undefined;

    const metrics = await this.analyticsService.getDashboardMetrics(startDate, endDate);
    res.status(200).json({ success: true, data: metrics });
  });

  profitSummary = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const startRaw = req.query.startDate ? String(req.query.startDate).trim() : '';
    const endRaw = req.query.endDate ? String(req.query.endDate).trim() : '';

    const startDate = startRaw
      ? new Date(startRaw.length <= 10 ? `${startRaw}T00:00:00.000+05:30` : startRaw)
      : undefined;
    const endDate = endRaw
      ? new Date(endRaw.length <= 10 ? `${endRaw}T23:59:59.999+05:30` : endRaw)
      : undefined;

    const categoryId = req.query.categoryId ? String(req.query.categoryId).trim() : undefined;
    const productId = req.query.productId ? String(req.query.productId).trim() : undefined;
    const search = req.query.search ? String(req.query.search).trim() : undefined;

    const report = await this.analyticsService.getProfitSummary({
      startDate,
      endDate,
      categoryId: categoryId || undefined,
      productId: productId || undefined,
      search: search || undefined,
    });
    res.status(200).json({ success: true, data: report });
  });
}
