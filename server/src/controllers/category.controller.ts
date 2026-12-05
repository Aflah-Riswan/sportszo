import { Request, Response } from 'express';
import { CreateCategoryDto, UpdateCategoryDto } from '../dtos/category.dto';
import { ICategoryService } from '../types/service.types';
import { asyncHandler } from '../utils/asyncHandler';

export class CategoryController {
  constructor(private readonly categoryService: ICategoryService) {}

  list = asyncHandler(async (req: Request, res: Response) => {
    const activeOnly = req.query.activeOnly === 'true';
    const categories = await this.categoryService.listCategories(activeOnly);
    res.status(200).json({ success: true, data: categories });
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    const category = await this.categoryService.createCategory(req.body as CreateCategoryDto);
    res.status(201).json({ success: true, data: category });
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const category = await this.categoryService.updateCategory(
      String(req.params.id),
      req.body as UpdateCategoryDto
    );
    res.status(200).json({ success: true, data: category });
  });
}
