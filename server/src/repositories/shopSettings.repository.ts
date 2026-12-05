import { ShopSettingsModel } from '../models/shopSettings.model';
import { IShopSettings } from '../types/domain.types';
import { IShopSettingsRepository } from '../types/repository.types';

export class ShopSettingsRepository implements IShopSettingsRepository {
  async getSettings(): Promise<IShopSettings | null> {
    const doc = await ShopSettingsModel.findOne().lean();
    if (!doc) return null;
    return {
      ...doc,
      _id: String(doc._id),
    };
  }

  async upsertSettings(data: Partial<IShopSettings>): Promise<IShopSettings> {
    const existing = await ShopSettingsModel.findOne();
    if (!existing) {
      const created = await ShopSettingsModel.create(data);
      const obj = created.toObject();
      return { ...obj, _id: String(obj._id) };
    }

    const updated = await ShopSettingsModel.findByIdAndUpdate(
      existing._id,
      { $set: data },
      { new: true, runValidators: true }
    ).lean();

    return {
      ...updated!,
      _id: String(updated!._id),
    };
  }
}
