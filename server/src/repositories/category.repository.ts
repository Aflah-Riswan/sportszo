import { CategoryDocument, CategoryModel } from '../models/category.model';
import { ICategory } from '../types/domain.types';
import { ICategoryRepository } from '../types/repository.types';
import { BaseRepository } from './base.repository';

export class CategoryRepository
  extends BaseRepository<ICategory, CategoryDocument>
  implements ICategoryRepository
{
  constructor() {
    super(CategoryModel);
  }

  async findAll(activeOnly = false): Promise<ICategory[]> {
    const query = activeOnly ? { isActive: true } : {};
    const docs = await this.model.find(query).sort({ displayOrder: 1, name: 1 }).lean();
    return docs.map((d) => this.toDomain(d));
  }

  async findBySlug(slug: string): Promise<ICategory | null> {
    const doc = await this.model.findOne({ slug: slug.toLowerCase().trim() }).lean();
    return doc ? this.toDomain(doc) : null;
  }
}
