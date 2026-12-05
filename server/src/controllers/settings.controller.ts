import { Response } from 'express';
import { UpdateSettingsDto } from '../dtos/settings.dto';
import { AuthenticatedRequest } from '../types/express.types';
import { ISettingsService } from '../types/service.types';
import { asyncHandler } from '../utils/asyncHandler';

export class SettingsController {
  constructor(private readonly settingsService: ISettingsService) {}

  get = asyncHandler<AuthenticatedRequest>(async (_req, res: Response) => {
    const settings = await this.settingsService.getSettings();
    res.status(200).json({ success: true, data: settings });
  });

  update = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
    const settings = await this.settingsService.updateSettings(
      req.body as UpdateSettingsDto,
      req.owner!.id
    );
    res.status(200).json({ success: true, data: settings });
  });
}
