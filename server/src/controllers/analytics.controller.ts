import { Response } from 'express';
import { AuthenticatedRequest } from '../types/express.types';
import { IAnalyticsService } from '../types/service.types';
import { asyncHandler } from '../utils/asyncHandler';

export class AnalyticsController {
  constructor(private readonly analyticsService: IAnalyticsService) {}

  dashboard = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const startDate = req.query.startDate ? new Date(String(req.query.startDate)) : undefined;
    const endDate = req.query.endDate ? new Date(String(req.query.endDate)) : undefined;

    if (endDate && String(req.query.endDate).length <= 10) {
      endDate.setHours(23, 59, 59, 999);
    }

    const metrics = await this.analyticsService.getDashboardMetrics(startDate, endDate);
    res.status(200).json({ success: true, data: metrics });
  });
}
