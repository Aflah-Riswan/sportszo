import {
  CreateProductDto,
  QuickRegisterBarcodeDto,
  UpdateProductDto,
} from '../dtos/product.dto';
import { IProduct, IProductVariant, IStockMovement } from '../types/domain.types';
import {
  ICategoryRepository,
  IExpenseRepository,
  IProductRepository,
  IProductWithVariants,
  IStockMovementRepository,
  IVariantRepository,
  PaginatedResult,
  ProductQueryFilter,
} from '../types/repository.types';
import { IProductService } from '../types/service.types';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/appError';
import { buildVariantLabel, generateSku } from '../utils/codeGenerator';

export class ProductService implements IProductService {
  constructor(
    private readonly productRepo: IProductRepository,
    private readonly variantRepo: IVariantRepository,
    private readonly categoryRepo: ICategoryRepository,
    private readonly stockMovementRepo: IStockMovementRepository,
    private readonly expenseRepo?: IExpenseRepository
  ) {}

  async listProducts(filter: ProductQueryFilter): Promise<PaginatedResult<IProductWithVariants>> {
    return this.productRepo.findAllWithFilter(filter);
  }

  async getProductById(id: string): Promise<IProductWithVariants> {
    const product = await this.productRepo.findByIdWithVariants(id);
    if (!product) {
      throw new NotFoundError('Product not found');
    }
    return product;
  }

  async getProductDetails(id: string): Promise<{
    product: IProductWithVariants;
    stockMovements: IStockMovement[];
  }> {
    const [product, stockMovements] = await Promise.all([
      this.getProductById(id),
      this.stockMovementRepo.findByProductId(id, 40),
    ]);
    return { product, stockMovements };
  }

  async listSuppliers(): Promise<string[]> {
    const [productSuppliers, expenseSuppliers] = await Promise.all([
      this.productRepo.findDistinctSuppliers(),
      this.expenseRepo ? this.expenseRepo.findDistinctSuppliers() : Promise.resolve([]),
    ]);
    return Array.from(new Set([...productSuppliers, ...expenseSuppliers])).sort((a, b) =>
      a.localeCompare(b)
    );
  }

  async createProduct(dto: CreateProductDto, ownerId: string): Promise<IProductWithVariants> {
    const category = await this.categoryRepo.findById(dto.categoryId);
    if (!category) {
      throw new NotFoundError('Selected category does not exist');
    }

    for (const v of dto.variants) {
      if (v.mrp !== undefined && v.mrp > 0 && v.sellingPrice > v.mrp) {
        throw new BadRequestError('Minimum selling price cannot be higher than MRP');
      }
      if (v.barcode && v.barcode.trim()) {
        const dupBarcode = await this.variantRepo.findByBarcode(v.barcode.trim());
        if (dupBarcode) {
          throw new ConflictError(`Barcode "${v.barcode}" is already assigned to another variant`);
        }
      }
    }

    const product = await this.productRepo.create({
      name: dto.name,
      categoryId: dto.categoryId,
      brand: dto.brand,
      supplierName: dto.supplierName?.trim() || undefined,
      description: dto.description,
      isCustomService: dto.isCustomService,
      hasVariants: dto.hasVariants,
      isActive: true,
      createdBy: ownerId,
    });

    for (const v of dto.variants) {
      const label = v.variantLabel?.trim() || buildVariantLabel(v.attributes);
      const sku = v.sku?.trim().toUpperCase() || generateSku(dto.name, v.attributes);
      await this.variantRepo.create({
        productId: product._id,
        sku,
        barcode: v.barcode?.trim() || undefined,
        variantLabel: label,
        attributes: v.attributes,
        costPrice: v.costPrice,
        mrp: v.mrp !== undefined && v.mrp > 0 ? v.mrp : undefined,
        sellingPrice: v.sellingPrice,
        stockQty: v.stockQty,
        lowStockThreshold: v.lowStockThreshold,
        isActive: true,
        createdBy: ownerId,
      });
    }

    const enriched = await this.productRepo.findByIdWithVariants(product._id);
    if (!enriched) throw new NotFoundError('Product creation failed');
    return enriched;
  }

  async updateProduct(id: string, dto: UpdateProductDto): Promise<IProduct> {
    if (dto.categoryId) {
      const cat = await this.categoryRepo.findById(dto.categoryId);
      if (!cat) throw new NotFoundError('Category not found');
    }
    const updated = await this.productRepo.updateById(id, dto);
    if (!updated) throw new NotFoundError('Product not found');
    return updated;
  }

  async softDeleteProduct(id: string, ownerId: string, ownerName: string): Promise<void> {
    const existing = await this.productRepo.findById(id);
    if (!existing) throw new NotFoundError('Product not found');
    await Promise.all([
      this.productRepo.updateById(id, {
        isActive: false,
        deletedAt: new Date(),
        deletedBy: ownerId,
        deletedByName: ownerName,
      }),
      this.variantRepo.deactivateByProductId(id),
    ]);
  }

  async quickRegisterByBarcode(
    dto: QuickRegisterBarcodeDto,
    ownerId: string,
    ownerName: string
  ): Promise<{ product: IProduct; variant: IProductVariant }> {
    const cleanBarcode = dto.barcode.trim();
    const existingBarcode = await this.variantRepo.findByBarcode(cleanBarcode);
    if (existingBarcode) {
      throw new ConflictError(
        `Barcode "${cleanBarcode}" already belongs to ${existingBarcode.product?.name ?? 'another item'} (${existingBarcode.variantLabel})`
      );
    }

    let product: IProduct | null = null;

    if (dto.existingProductId) {
      product = await this.productRepo.findById(dto.existingProductId);
      if (!product) throw new NotFoundError('Selected existing product not found');
    } else {
      if (!dto.productName || !dto.categoryId) {
        throw new BadRequestError('Product name and category are required for a new product');
      }
      const category = await this.categoryRepo.findById(dto.categoryId);
      if (!category) throw new NotFoundError('Selected category not found');

      const sameProduct = await this.productRepo.findByNameAndCategory(dto.productName, dto.categoryId);
      product =
        sameProduct ??
        (await this.productRepo.create({
          name: dto.productName,
          categoryId: dto.categoryId,
          brand: dto.brand,
          supplierName: dto.supplierName?.trim() || undefined,
          isCustomService: false,
          hasVariants: true,
          isActive: true,
          createdBy: ownerId,
        }));
    }

    if (dto.mrp !== undefined && dto.mrp > 0 && dto.sellingPrice > dto.mrp) {
      throw new BadRequestError('Minimum selling price cannot be higher than MRP');
    }

    const variantLabel = dto.variantLabel?.trim() || buildVariantLabel(dto.attributes);
    const sku = generateSku(product.name, dto.attributes);

    const variant = await this.variantRepo.create({
      productId: product._id,
      sku,
      barcode: cleanBarcode,
      variantLabel,
      attributes: dto.attributes,
      costPrice: dto.costPrice,
      mrp: dto.mrp !== undefined && dto.mrp > 0 ? dto.mrp : undefined,
      sellingPrice: dto.sellingPrice,
      stockQty: dto.stockQty,
      lowStockThreshold: dto.lowStockThreshold,
      isActive: true,
      createdBy: ownerId,
    });

    if (dto.stockQty > 0) {
      await this.stockMovementRepo.create({
        variantId: variant._id,
        productId: product._id,
        type: 'IN',
        quantityChange: dto.stockQty,
        previousStock: 0,
        newStock: dto.stockQty,
        reason: `Registered via barcode scan (${cleanBarcode})`,
        performedBy: ownerId,
        performedByName: ownerName,
      });
    }

    return { product, variant };
  }
}
