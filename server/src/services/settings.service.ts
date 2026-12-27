import { env } from '../config/env';
import { UpdateSettingsDto } from '../dtos/settings.dto';
import { IShopSettings } from '../types/domain.types';
import { IShopSettingsRepository } from '../types/repository.types';
import { ISettingsService } from '../types/service.types';

export class SettingsService implements ISettingsService {
  constructor(private readonly settingsRepo: IShopSettingsRepository) {}

  async getSettings(): Promise<IShopSettings> {
    const existing = await this.settingsRepo.getSettings();
    if (existing) return existing;

    return this.settingsRepo.upsertSettings({
      shopName: env.shopName,
      tagline: 'Sports Apparel, Footwear & Sports Gear',
      address: '',
      phone: '',
      upiId: env.shopUpiId,
      upiPayeeName: env.shopName,
      currencySymbol: '₹',
      currencyCode: 'INR',
      defaultPrintFormat: 'THERMAL_80MM',
      defaultSellingPricePercent: 10,
      receiptFooterNote: 'Thank you for shopping with us! Exchange within 7 days with bill.',
    });
  }

  async updateSettings(dto: UpdateSettingsDto, ownerId: string): Promise<IShopSettings> {
    return this.settingsRepo.upsertSettings({
      ...dto,
      updatedBy: ownerId,
    });
  }
}
