import { CreateCategoryDto, UpdateCategoryDto } from '../dtos/category.dto';
import { ICategory } from '../types/domain.types';
import { ICategoryRepository } from '../types/repository.types';
import { ICategoryService } from '../types/service.types';
import { ConflictError, NotFoundError } from '../utils/appError';
import { slugify } from '../utils/codeGenerator';

export class CategoryService implements ICategoryService {
  constructor(private readonly categoryRepo: ICategoryRepository) {}

  async listCategories(activeOnly = false): Promise<ICategory[]> {
    return this.categoryRepo.findAll(activeOnly);
  }

  async createCategory(dto: CreateCategoryDto): Promise<ICategory> {
    const slug = slugify(dto.name);
    const existing = await this.categoryRepo.findBySlug(slug);
    if (existing) {
      throw new ConflictError(`Category "${dto.name}" already exists`);
    }

    return this.categoryRepo.create({
      name: dto.name,
      slug,
      description: dto.description,
      displayOrder: dto.displayOrder ?? 0,
      isActive: true,
    });
  }

  async updateCategory(id: string, dto: UpdateCategoryDto): Promise<ICategory> {
    const existing = await this.categoryRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Category not found');
    }

    const updatePayload: Partial<ICategory> = { ...dto };
    if (dto.name && dto.name !== existing.name) {
      const nextSlug = slugify(dto.name);
      const duplicate = await this.categoryRepo.findBySlug(nextSlug);
      if (duplicate && duplicate._id !== id) {
        throw new ConflictError(`Category "${dto.name}" already exists`);
      }
      updatePayload.slug = nextSlug;
    }

    const updated = await this.categoryRepo.updateById(id, updatePayload);
    if (!updated) throw new NotFoundError('Category not found');
    return updated;
  }
}
