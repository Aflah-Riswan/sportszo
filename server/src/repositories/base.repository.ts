import { Document, Model, UpdateQuery } from 'mongoose';
import { IBaseRepository } from '../types/repository.types';

export abstract class BaseRepository<TDomain, TDoc extends Document>
  implements IBaseRepository<TDomain>
{
  protected constructor(protected readonly model: Model<TDoc>) {}

  protected toDomain(doc: unknown): TDomain {
    const plain = doc as Record<string, unknown>;
    if (plain && typeof plain === 'object' && '_id' in plain && plain._id !== undefined) {
      return {
        ...plain,
        _id: String(plain._id),
      } as TDomain;
    }
    return plain as TDomain;
  }

  async findById(id: string): Promise<TDomain | null> {
    const doc = await this.model.findById(id).lean();
    return doc ? this.toDomain(doc) : null;
  }

  async create(data: Partial<TDomain>): Promise<TDomain> {
    const created = await this.model.create(data);
    return this.toDomain(created.toObject());
  }

  async updateById(id: string, data: Partial<TDomain>): Promise<TDomain | null> {
    const updated = await this.model
      .findByIdAndUpdate(
        id,
        { $set: data } as UpdateQuery<TDoc>,
        { new: true, runValidators: true }
      )
      .lean();
    return updated ? this.toDomain(updated) : null;
  }

  async deleteById(id: string): Promise<boolean> {
    const result = await this.model.findByIdAndDelete(id).lean();
    return Boolean(result);
  }
}
