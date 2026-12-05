import { OwnerDocument, OwnerModel } from '../models/owner.model';
import { IOwner } from '../types/domain.types';
import { IOwnerRepository } from '../types/repository.types';
import { BaseRepository } from './base.repository';

export class OwnerRepository
  extends BaseRepository<IOwner, OwnerDocument>
  implements IOwnerRepository
{
  constructor() {
    super(OwnerModel);
  }

  async findByEmail(email: string): Promise<IOwner | null> {
    const doc = await this.model.findOne({ email: email.toLowerCase().trim() }).lean();
    return doc ? this.toDomain(doc) : null;
  }

  async findAllActive(): Promise<Omit<IOwner, 'passwordHash'>[]> {
    const docs = await this.model
      .find({ isActive: true })
      .select('-passwordHash')
      .sort({ name: 1 })
      .lean();
    return docs.map((d) => ({
      ...d,
      _id: String(d._id),
    })) as Omit<IOwner, 'passwordHash'>[];
  }
}
