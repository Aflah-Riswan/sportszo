import {
  AddPurchasePaymentDto,
  CreateExpenseDto,
  ReturnPurchaseItemDto,
  SoftDeleteExpenseDto,
  UpdateExpenseDto,
} from '../dtos/expense.dto';
import {
  IExpense,
  IPurchaseItem,
  IPurchasePayment,
  ISellerReturn,
  IVariantAttributes,
} from '../types/domain.types';
import {
  ExpenseQueryFilter,
  ExpenseSummary,
  ICategoryRepository,
  IExpenseRepository,
  IProductRepository,
  IStockMovementRepository,
  IVariantRepository,
  PaginatedResult,
  SellerPayableSummary,
} from '../types/repository.types';
import { IExpenseService } from '../types/service.types';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/appError';
import { buildVariantLabel, generateSku } from '../utils/codeGenerator';

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export class ExpenseService implements IExpenseService {
  constructor(
    private readonly expenseRepo: IExpenseRepository,
    private readonly variantRepo: IVariantRepository,
    private readonly productRepo: IProductRepository,
    private readonly stockMovementRepo: IStockMovementRepository,
    private readonly categoryRepo?: ICategoryRepository
  ) {}

  private async createSponsorshipExpense(
    dto: CreateExpenseDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense> {
    const rawItems = dto.items ?? [];
    const deducted: Array<{
      variantId: string;
      productId: string;
      quantity: number;
      prevStock: number;
      newStock: number;
      label: string;
    }> = [];

    const sponsoredItems: IPurchaseItem[] = [];

    try {
      for (const it of rawItems) {
        if (!it.variantId) {
          throw new BadRequestError(`Please select a variant for sponsored item "${it.itemName}"`);
        }
        const variant = await this.variantRepo.findById(it.variantId);
        if (!variant || variant.isActive === false) {
          throw new NotFoundError(`Selected variant for "${it.itemName}" was not found`);
        }
        if (variant.stockQty < it.quantity) {
          throw new BadRequestError(
            `Insufficient stock for "${it.itemName}". Available: ${variant.stockQty}`
          );
        }

        const updatedVariant = await this.variantRepo.adjustStockAtomic(variant._id, -it.quantity);
        if (!updatedVariant) {
          throw new BadRequestError(`Insufficient stock for "${it.itemName}"`);
        }

        deducted.push({
          variantId: variant._id,
          productId: variant.productId,
          quantity: it.quantity,
          prevStock: variant.stockQty,
          newStock: updatedVariant.stockQty,
          label: it.itemName,
        });

        const unitCost =
          it.unitPrice > 0 ? roundMoney(it.unitPrice) : Math.max(0, variant.costPrice ?? 0);
        const lineTotal = roundMoney(unitCost * it.quantity);

        sponsoredItems.push({
          itemName: it.itemName,
          quantity: it.quantity,
          unitPrice: unitCost,
          lineTotal,
          productId: variant.productId,
          variantId: variant._id,
        });
      }

      for (const d of deducted) {
        await this.stockMovementRepo.create({
          variantId: d.variantId,
          productId: d.productId,
          type: 'SPONSORSHIP',
          quantityChange: -d.quantity,
          previousStock: d.prevStock,
          newStock: d.newStock,
          reason: `Sponsored to ${dto.paidTo?.trim() || dto.title} [${d.label}]`,
          performedBy: ownerId,
          performedByName: ownerName,
        });
      }
    } catch (err) {
      for (const d of deducted) {
        await this.variantRepo.adjustStockAtomic(d.variantId, d.quantity);
      }
      throw err;
    }

    const cashExtra =
      rawItems.length > 0
        ? roundMoney(Math.max(0, dto.sponsorCashAmount ?? 0))
        : roundMoney(Math.max(0, dto.amount ?? dto.sponsorCashAmount ?? 0));
    const itemsCostTotal = roundMoney(sponsoredItems.reduce((s, it) => s + it.lineTotal, 0));
    const totalExpense = roundMoney(itemsCostTotal + cashExtra);

    if (rawItems.length === 0 && totalExpense <= 0) {
      throw new BadRequestError('Please enter a cash amount or select a product to sponsor');
    }

    const sponsorType: 'CASH' | 'PRODUCT' | 'BOTH' =
      rawItems.length > 0 && cashExtra > 0
        ? 'BOTH'
        : rawItems.length > 0
          ? 'PRODUCT'
          : 'CASH';
    const txDate = dto.expenseDate ? new Date(dto.expenseDate) : new Date();

    const payments: IPurchasePayment[] =
      cashExtra > 0
        ? [
            {
              amount: cashExtra,
              paymentMethod: dto.paymentMethod,
              paidAt: txDate,
              recordedBy: ownerId,
              recordedByName: ownerName,
              note: sponsorType === 'BOTH' ? 'Cash given with sponsored items' : 'Cash sponsorship',
            },
          ]
        : [];

    return this.expenseRepo.create({
      title: dto.title,
      category: 'SPONSORSHIP',
      sponsorType,
      sponsorCashAmount: cashExtra,
      amount: totalExpense,
      grossAmount: totalExpense,
      totalAmount: totalExpense,
      paidAmount: totalExpense,
      remainingAmount: 0,
      returnedAmount: 0,
      cashPaidAmount: dto.paymentMethod === 'CASH' ? cashExtra : 0,
      upiPaidAmount: dto.paymentMethod === 'UPI' ? cashExtra : 0,
      paymentMethod: dto.paymentMethod,
      expenseDate: txDate,
      paidTo: dto.paidTo?.trim() || undefined,
      items: sponsoredItems,
      payments,
      returns: [],
      notes: dto.notes,
      status: 'ACTIVE',
      recordedBy: ownerId,
      recordedByName: ownerName,
    });
  }

  async createExpense(
    dto: CreateExpenseDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense> {
    if (dto.category === 'SPONSORSHIP') {
      return this.createSponsorshipExpense(dto, ownerId, ownerName);
    }

    let productId = dto.productId;
    let variantId = dto.variantId;
    let productName: string | undefined;
    let variantLabel: string | undefined;
    const quantityAdded = dto.quantityAdded ?? 0;

    if (variantId) {
      if (quantityAdded <= 0) {
        throw new BadRequestError('Please enter stock quantity added (at least 1)');
      }

      const variant = await this.variantRepo.findById(variantId);
      if (!variant) {
        throw new NotFoundError('Selected product variant not found');
      }

      const product = await this.productRepo.findById(variant.productId);
      productId = variant.productId;
      productName = product?.name ?? 'Product';
      variantLabel = variant.variantLabel;

      const updatedVariant = await this.variantRepo.adjustStockAtomic(variantId, quantityAdded);
      if (!updatedVariant) {
        throw new BadRequestError('Failed to update variant stock');
      }

      await this.stockMovementRepo.create({
        variantId: variant._id,
        productId: variant.productId,
        type: 'IN',
        quantityChange: quantityAdded,
        previousStock: variant.stockQty,
        newStock: updatedVariant.stockQty,
        reason: dto.supplierName
          ? `Purchased from ${dto.supplierName} (${dto.title})`
          : `Stock purchase: ${dto.title}`,
        performedBy: ownerId,
        performedByName: ownerName,
      });
    } else {
      variantId = undefined;
      productId = undefined;
    }

    const supplierClean = dto.supplierName?.trim() || undefined;
    const rawItems = dto.items ?? [];

    // Validate all per-item inventory sync inputs before updating stock
    const seenBarcodes = new Set<string>();
    for (const it of rawItems) {
      if (!it.addToInventory) continue;
      const mode =
        it.inventoryMode || (it.variantId ? 'EXISTING' : it.productId ? 'NEW_VARIANT' : 'NEW');
      if (mode === 'EXISTING') {
        if (!it.variantId) {
          throw new BadRequestError(
            `Please select an existing variant for "${it.itemName}" or choose New Product`
          );
        }
        const v = await this.variantRepo.findById(it.variantId);
        if (!v || v.isActive === false) {
          throw new NotFoundError(`Selected variant for "${it.itemName}" was not found`);
        }
        const barcodeClean = it.barcode?.trim();
        if (barcodeClean && barcodeClean !== (v.barcode || '')) {
          if (seenBarcodes.has(barcodeClean)) {
            throw new ConflictError(`Duplicate barcode "${barcodeClean}" within purchase items`);
          }
          seenBarcodes.add(barcodeClean);
          const dup = await this.variantRepo.findByBarcode(barcodeClean);
          if (dup && dup._id !== v._id) {
            throw new ConflictError(`Barcode "${barcodeClean}" is already assigned to another item`);
          }
        }
      } else if (mode === 'NEW_VARIANT') {
        if (!it.productId) {
          throw new BadRequestError(`Please select an existing product for "${it.itemName}"`);
        }
        const prod = await this.productRepo.findById(it.productId);
        if (!prod || prod.isActive === false) {
          throw new NotFoundError(`Selected product for "${it.itemName}" was not found`);
        }
        if (it.sellingPrice === undefined || it.sellingPrice < 0) {
          throw new BadRequestError(`Please enter a valid selling price for "${it.itemName}"`);
        }
        const barcodeClean = it.barcode?.trim();
        if (barcodeClean) {
          if (seenBarcodes.has(barcodeClean)) {
            throw new ConflictError(`Duplicate barcode "${barcodeClean}" within purchase items`);
          }
          seenBarcodes.add(barcodeClean);
          const dup = await this.variantRepo.findByBarcode(barcodeClean);
          if (dup) {
            throw new ConflictError(`Barcode "${barcodeClean}" is already assigned to another item`);
          }
        }
      } else {
        if (!it.categoryId) {
          throw new BadRequestError(`Please select a category for "${it.itemName}"`);
        }
        if (this.categoryRepo) {
          const cat = await this.categoryRepo.findById(it.categoryId);
          if (!cat) {
            throw new NotFoundError(`Selected category for "${it.itemName}" was not found`);
          }
        }
        if (it.sellingPrice === undefined || it.sellingPrice < 0) {
          throw new BadRequestError(`Please enter a valid selling price for "${it.itemName}"`);
        }
        const barcodeClean = it.barcode?.trim();
        if (barcodeClean) {
          if (seenBarcodes.has(barcodeClean)) {
            throw new ConflictError(`Duplicate barcode "${barcodeClean}" within purchase items`);
          }
          seenBarcodes.add(barcodeClean);
          const dup = await this.variantRepo.findByBarcode(barcodeClean);
          if (dup) {
            throw new ConflictError(`Barcode "${barcodeClean}" is already assigned to another item`);
          }
        }
      }
    }

    const items: IPurchaseItem[] = [];
    for (const it of rawItems) {
      let linkedProductId: string | undefined;
      let linkedVariantId: string | undefined;

      if (it.addToInventory) {
        const mode =
          it.inventoryMode || (it.variantId ? 'EXISTING' : it.productId ? 'NEW_VARIANT' : 'NEW');

        if (mode === 'EXISTING' && it.variantId) {
          const existingVar = await this.variantRepo.findById(it.variantId);
          if (existingVar) {
            const updatedVar = await this.variantRepo.adjustStockAtomic(it.variantId, it.quantity);
            if (!updatedVar) {
              throw new BadRequestError(`Failed to update stock for "${it.itemName}"`);
            }
            const varPatch: Record<string, unknown> = {};
            if (it.unitPrice > 0) varPatch.costPrice = roundMoney(it.unitPrice);
            if (it.sellingPrice !== undefined && it.sellingPrice >= 0) {
              varPatch.sellingPrice = roundMoney(it.sellingPrice);
            }
            const nextBarcode = it.barcode?.trim();
            if (nextBarcode && nextBarcode !== (existingVar.barcode || '')) {
              varPatch.barcode = nextBarcode;
            }
            if (Object.keys(varPatch).length > 0) {
              await this.variantRepo.updateById(it.variantId, varPatch);
            }
            if (supplierClean) {
              const parentProd = await this.productRepo.findById(existingVar.productId);
              if (parentProd && !parentProd.supplierName) {
                await this.productRepo.updateById(parentProd._id, {
                  supplierName: supplierClean,
                });
              }
            }
            await this.stockMovementRepo.create({
              variantId: existingVar._id,
              productId: existingVar.productId,
              type: 'IN',
              quantityChange: it.quantity,
              previousStock: existingVar.stockQty,
              newStock: updatedVar.stockQty,
              reason: supplierClean
                ? `Purchased from ${supplierClean} (${dto.title})`
                : `Purchase restock (${dto.title})`,
              performedBy: ownerId,
              performedByName: ownerName,
            });
            linkedProductId = existingVar.productId;
            linkedVariantId = existingVar._id;
          }
        } else if (mode === 'NEW_VARIANT' && it.productId) {
          const parentProd = await this.productRepo.findById(it.productId);
          if (parentProd) {
            if (supplierClean && !parentProd.supplierName) {
              await this.productRepo.updateById(parentProd._id, { supplierName: supplierClean });
            }
            const attrs: IVariantAttributes = {
              ...(it.fit?.trim() ? { fit: it.fit.trim() } : {}),
              ...(it.size?.trim() ? { size: it.size.trim() } : {}),
              ...(it.color?.trim() ? { color: it.color.trim() } : {}),
            };
            const variantLabel = buildVariantLabel(attrs);
            const sku = generateSku(parentProd.name, attrs);

            const createdVar = await this.variantRepo.create({
              productId: parentProd._id,
              sku,
              barcode: it.barcode?.trim() || undefined,
              variantLabel,
              attributes: attrs,
              costPrice: roundMoney(it.unitPrice),
              sellingPrice: roundMoney(it.sellingPrice ?? it.unitPrice),
              stockQty: it.quantity,
              lowStockThreshold: 5,
              isActive: true,
              createdBy: ownerId,
            });

            await this.stockMovementRepo.create({
              variantId: createdVar._id,
              productId: parentProd._id,
              type: 'IN',
              quantityChange: it.quantity,
              previousStock: 0,
              newStock: it.quantity,
              reason: supplierClean
                ? `New variant from seller purchase: ${supplierClean} (${dto.title})`
                : `New variant from purchase (${dto.title})`,
              performedBy: ownerId,
              performedByName: ownerName,
            });

            linkedProductId = parentProd._id;
            linkedVariantId = createdVar._id;
          }
        } else if (mode === 'NEW' && it.categoryId) {
          const cleanName = it.itemName.trim();
          const existingProd = await this.productRepo.findByNameAndCategory(cleanName, it.categoryId);
          const product =
            existingProd ??
            (await this.productRepo.create({
              name: cleanName,
              categoryId: it.categoryId,
              brand: it.brand?.trim() || undefined,
              supplierName: supplierClean,
              isCustomService: false,
              hasVariants: true,
              isActive: true,
              createdBy: ownerId,
            }));

          if (existingProd && supplierClean && !existingProd.supplierName) {
            await this.productRepo.updateById(existingProd._id, { supplierName: supplierClean });
          }

          const attrs: IVariantAttributes = {
            ...(it.fit?.trim() ? { fit: it.fit.trim() } : {}),
            ...(it.size?.trim() ? { size: it.size.trim() } : {}),
            ...(it.color?.trim() ? { color: it.color.trim() } : {}),
          };
          const variantLabel = buildVariantLabel(attrs);
          const sku = generateSku(product.name, attrs);

          const createdVar = await this.variantRepo.create({
            productId: product._id,
            sku,
            barcode: it.barcode?.trim() || undefined,
            variantLabel,
            attributes: attrs,
            costPrice: roundMoney(it.unitPrice),
            sellingPrice: roundMoney(it.sellingPrice ?? it.unitPrice),
            stockQty: it.quantity,
            lowStockThreshold: 5,
            isActive: true,
            createdBy: ownerId,
          });

          await this.stockMovementRepo.create({
            variantId: createdVar._id,
            productId: product._id,
            type: 'IN',
            quantityChange: it.quantity,
            previousStock: 0,
            newStock: it.quantity,
            reason: supplierClean
              ? `Added from seller purchase: ${supplierClean} (${dto.title})`
              : `Added from purchase (${dto.title})`,
            performedBy: ownerId,
            performedByName: ownerName,
          });

          linkedProductId = product._id;
          linkedVariantId = createdVar._id;
        }
      }

      items.push({
        itemName: it.itemName.trim(),
        quantity: it.quantity,
        unitPrice: roundMoney(it.unitPrice),
        lineTotal: roundMoney(it.quantity * it.unitPrice),
        returnedQty: 0,
        returnedAmount: 0,
        productId: linkedProductId,
        variantId: linkedVariantId,
      });
    }

    const grossAmount =
      items.length > 0
        ? roundMoney(items.reduce((sum, it) => sum + it.lineTotal, 0))
        : roundMoney(dto.amount ?? 0);

    if (grossAmount <= 0) {
      throw new BadRequestError('Total purchase amount must be greater than 0');
    }

    const paidNow =
      dto.paidAmount !== undefined
        ? roundMoney(Math.min(grossAmount, Math.max(0, dto.paidAmount)))
        : grossAmount;
    const remainingAmount = roundMoney(Math.max(0, grossAmount - paidNow));
    const txDate = dto.expenseDate ? new Date(dto.expenseDate) : new Date();

    const payments: IPurchasePayment[] =
      paidNow > 0
        ? [
            {
              amount: paidNow,
              paymentMethod: dto.paymentMethod,
              paidAt: txDate,
              recordedBy: ownerId,
              recordedByName: ownerName,
              note: paidNow < grossAmount ? 'Initial installment' : 'Paid in full',
            },
          ]
        : [];

    return this.expenseRepo.create({
      title: dto.title,
      category: dto.category,
      amount: paidNow,
      grossAmount,
      totalAmount: grossAmount,
      paidAmount: paidNow,
      remainingAmount,
      returnedAmount: 0,
      cashPaidAmount: dto.paymentMethod === 'CASH' ? paidNow : 0,
      upiPaidAmount: dto.paymentMethod === 'UPI' ? paidNow : 0,
      paymentMethod: dto.paymentMethod,
      expenseDate: txDate,
      supplierName: dto.supplierName?.trim() || undefined,
      paidTo: dto.paidTo?.trim() || undefined,
      items,
      payments,
      returns: [],
      productId,
      variantId,
      productName,
      variantLabel,
      quantityAdded: quantityAdded > 0 ? quantityAdded : undefined,
      notes: dto.notes,
      status: 'ACTIVE',
      recordedBy: ownerId,
      recordedByName: ownerName,
    });
  }

  async listExpenses(filter: ExpenseQueryFilter): Promise<{
    expenses: PaginatedResult<IExpense>;
    summary: ExpenseSummary;
    sellerSummaries: SellerPayableSummary[];
  }> {
    const [expenses, summary, sellerSummaries] = await Promise.all([
      this.expenseRepo.findAllWithFilter(filter),
      this.expenseRepo.getExpenseSummary(filter),
      this.expenseRepo.getSellerPayablesSummary(filter.includeDeleted),
    ]);

    return { expenses, summary, sellerSummaries };
  }

  async addPayment(
    id: string,
    dto: AddPurchasePaymentDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense> {
    const existing = await this.expenseRepo.findById(id);
    if (!existing) throw new NotFoundError('Purchase record not found');
    if (existing.status === 'DELETED') {
      throw new BadRequestError('Cannot record payment on a deleted purchase');
    }

    const totalBilled = existing.totalAmount ?? existing.amount;
    const prevPaid = existing.paidAmount ?? existing.amount;
    const prevRemaining = existing.remainingAmount ?? Math.max(0, totalBilled - prevPaid);

    if (prevRemaining <= 0) {
      throw new BadRequestError('This purchase is already fully paid');
    }
    if (dto.amount > prevRemaining + 0.01) {
      throw new BadRequestError(
        `Payment exceeds remaining balance (₹${prevRemaining.toFixed(2)})`
      );
    }

    const payAmt = roundMoney(Math.min(dto.amount, prevRemaining));
    const nextPaid = roundMoney(prevPaid + payAmt);
    const nextRemaining = roundMoney(Math.max(0, totalBilled - nextPaid));

    const baseCash =
      existing.cashPaidAmount ?? (existing.paymentMethod === 'CASH' ? prevPaid : 0);
    const baseUpi =
      existing.upiPaidAmount ?? (existing.paymentMethod === 'UPI' ? prevPaid : 0);

    const nextPayments: IPurchasePayment[] = [
      ...(existing.payments ?? []),
      {
        amount: payAmt,
        paymentMethod: dto.paymentMethod,
        paidAt: dto.paidAt ? new Date(dto.paidAt) : new Date(),
        recordedBy: ownerId,
        recordedByName: ownerName,
        note: dto.note,
      },
    ];

    const updated = await this.expenseRepo.updateById(id, {
      amount: nextPaid,
      paidAmount: nextPaid,
      remainingAmount: nextRemaining,
      cashPaidAmount: roundMoney(baseCash + (dto.paymentMethod === 'CASH' ? payAmt : 0)),
      upiPaidAmount: roundMoney(baseUpi + (dto.paymentMethod === 'UPI' ? payAmt : 0)),
      paymentMethod: dto.paymentMethod,
      payments: nextPayments,
    });

    if (!updated) throw new NotFoundError('Purchase record not found');
    return updated;
  }

  async returnPurchaseItem(
    id: string,
    dto: ReturnPurchaseItemDto,
    _ownerId: string,
    ownerName: string
  ): Promise<IExpense> {
    const existing = await this.expenseRepo.findById(id);
    if (!existing) throw new NotFoundError('Purchase record not found');
    if (existing.status === 'DELETED') {
      throw new BadRequestError('Cannot return items on a deleted purchase');
    }

    const items = [...(existing.items ?? [])];
    const targetItem = items[dto.itemIndex];
    if (!targetItem) {
      throw new BadRequestError('Selected item not found on this purchase');
    }

    const alreadyReturned = targetItem.returnedQty ?? 0;
    const returnable = targetItem.quantity - alreadyReturned;
    if (dto.quantity > returnable) {
      throw new BadRequestError(
        `Cannot return ${dto.quantity} units. Only ${returnable} returnable unit(s) remaining.`
      );
    }

    const returnAmt = roundMoney(dto.quantity * targetItem.unitPrice);
    items[dto.itemIndex] = {
      ...targetItem,
      returnedQty: alreadyReturned + dto.quantity,
      returnedAmount: roundMoney((targetItem.returnedAmount ?? 0) + returnAmt),
    };

    const gross = existing.grossAmount ?? existing.totalAmount ?? existing.amount;
    const nextReturnedTotal = roundMoney((existing.returnedAmount ?? 0) + returnAmt);
    const nextTotal = roundMoney(Math.max(0, gross - nextReturnedTotal));
    const currentPaid = existing.paidAmount ?? existing.amount;
    const nextRemaining = roundMoney(Math.max(0, nextTotal - currentPaid));

    const nextReturns: ISellerReturn[] = [
      ...(existing.returns ?? []),
      {
        itemIndex: dto.itemIndex,
        itemName: targetItem.itemName,
        quantity: dto.quantity,
        unitPrice: targetItem.unitPrice,
        returnAmount: returnAmt,
        reason: dto.reason,
        returnedAt: new Date(),
        recordedByName: ownerName,
      },
    ];

    const updated = await this.expenseRepo.updateById(id, {
      items,
      returnedAmount: nextReturnedTotal,
      totalAmount: nextTotal,
      remainingAmount: nextRemaining,
      returns: nextReturns,
    });

    if (!updated) throw new NotFoundError('Purchase record not found');
    return updated;
  }

  async softDeleteExpense(
    id: string,
    dto: SoftDeleteExpenseDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense> {
    const existing = await this.expenseRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Purchase record not found');
    }
    if (existing.status === 'DELETED') {
      throw new BadRequestError('Purchase record is already marked as deleted');
    }

    const claimed = await this.expenseRepo.claimForDelete(id, {
      deletedAt: new Date(),
      deletedBy: ownerId,
      deletedByName: ownerName,
      deleteReason: dto.reason,
    });
    if (!claimed) {
      throw new BadRequestError('Purchase record is already marked as deleted');
    }

    const deductVariantStock = async (
      vId: string | undefined,
      qty: number,
      itemLabel: string
    ) => {
      if (!vId || qty <= 0) return;
      const variant = await this.variantRepo.findById(vId);
      if (!variant || variant.stockQty <= 0) return;

      const deductQty = Math.min(variant.stockQty, qty);
      const updatedVariant = await this.variantRepo.adjustStockAtomic(vId, -deductQty);
      if (!updatedVariant) return;

      await this.stockMovementRepo.create({
        variantId: variant._id,
        productId: variant.productId,
        type: 'OUT',
        quantityChange: -deductQty,
        previousStock: variant.stockQty,
        newStock: updatedVariant.stockQty,
        reason: `Purchase deleted (${claimed.title}): ${dto.reason} [${itemLabel}]`,
        performedBy: ownerId,
        performedByName: ownerName,
      });
    };

    if (claimed.category === 'SPONSORSHIP') {
      for (const item of claimed.items ?? []) {
        if (!item.variantId || item.quantity <= 0) continue;
        const variant = await this.variantRepo.findById(item.variantId);
        if (!variant) continue;
        const restored = await this.variantRepo.adjustStockAtomic(item.variantId, item.quantity);
        if (!restored) continue;
        await this.stockMovementRepo.create({
          variantId: variant._id,
          productId: variant.productId,
          type: 'ADJUSTMENT',
          quantityChange: item.quantity,
          previousStock: variant.stockQty,
          newStock: restored.stockQty,
          reason: `Sponsorship deleted (${claimed.title}): ${dto.reason} [${item.itemName}]`,
          performedBy: ownerId,
          performedByName: ownerName,
        });
      }
    } else {
      for (const item of claimed.items ?? []) {
        if (item.variantId && item.quantity > 0) {
          await deductVariantStock(item.variantId, item.quantity, item.itemName);
        }
      }

      if (claimed.variantId && (claimed.quantityAdded ?? 0) > 0) {
        await deductVariantStock(
          claimed.variantId,
          claimed.quantityAdded ?? 0,
          claimed.productName || claimed.title
        );
      }
    }

    return claimed;
  }

  async updateExpense(
    id: string,
    dto: UpdateExpenseDto,
    ownerId: string,
    ownerName: string
  ): Promise<IExpense> {
    const existing = await this.expenseRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Expense record not found');
    }
    if (existing.status === 'DELETED') {
      throw new BadRequestError('Cannot edit a deleted expense record');
    }

    const title = dto.title !== undefined ? dto.title.trim() : existing.title;
    const expenseDate = dto.expenseDate ? new Date(dto.expenseDate) : existing.expenseDate;
    const notes = dto.notes !== undefined ? dto.notes.trim() || undefined : existing.notes;
    const paymentMethod = dto.paymentMethod ?? existing.paymentMethod;
    const supplierName =
      dto.supplierName !== undefined ? dto.supplierName.trim() || undefined : existing.supplierName;
    const paidTo = dto.paidTo !== undefined ? dto.paidTo.trim() || undefined : existing.paidTo;

    if (existing.category === 'SPONSORSHIP') {
      const hasItems = (existing.items?.length ?? 0) > 0;
      const itemsCostTotal = roundMoney(
        (existing.items ?? []).reduce((s, it) => s + it.lineTotal, 0)
      );
      const cashExtra = hasItems
        ? roundMoney(
            Math.max(
              0,
              dto.sponsorCashAmount ?? dto.amount ?? existing.sponsorCashAmount ?? 0
            )
          )
        : roundMoney(
            Math.max(
              0,
              dto.amount ?? dto.sponsorCashAmount ?? existing.sponsorCashAmount ?? existing.amount
            )
          );

      if (!hasItems && cashExtra <= 0) {
        throw new BadRequestError('Sponsorship amount must be greater than 0');
      }

      const totalExpense = roundMoney(itemsCostTotal + cashExtra);
      const sponsorType: 'CASH' | 'PRODUCT' | 'BOTH' =
        hasItems && cashExtra > 0 ? 'BOTH' : hasItems ? 'PRODUCT' : 'CASH';

      const payments: IPurchasePayment[] =
        cashExtra > 0
          ? [
              {
                amount: cashExtra,
                paymentMethod,
                paidAt: expenseDate,
                recordedBy: ownerId,
                recordedByName: ownerName,
                note: sponsorType === 'BOTH' ? 'Cash given with sponsored items' : 'Cash sponsorship',
              },
            ]
          : [];

      const updated = await this.expenseRepo.updateById(id, {
        title,
        sponsorType,
        sponsorCashAmount: cashExtra,
        amount: totalExpense,
        grossAmount: totalExpense,
        totalAmount: totalExpense,
        paidAmount: totalExpense,
        remainingAmount: 0,
        cashPaidAmount: paymentMethod === 'CASH' ? cashExtra : 0,
        upiPaidAmount: paymentMethod === 'UPI' ? cashExtra : 0,
        paymentMethod,
        payments,
        expenseDate,
        paidTo,
        notes,
      });
      if (!updated) throw new NotFoundError('Expense record not found');
      return updated;
    }

    if (existing.category === 'STOCK_PURCHASE') {
      let nextItems = existing.items ? [...existing.items] : [];
      const adjustedDeltas: Array<{
        variantId: string;
        productId: string;
        delta: number;
        prevStock: number;
        newStock: number;
        label: string;
      }> = [];

      if (dto.items && existing.items && existing.items.length > 0) {
        if (dto.items.length !== existing.items.length) {
          throw new BadRequestError('Purchase item count cannot be changed when editing');
        }

        // Pre-validate item quantities and stock availability before mutating
        for (let i = 0; i < existing.items.length; i++) {
          const prev = existing.items[i];
          const next = dto.items[i];
          const returnedQty = prev.returnedQty ?? 0;
          if (next.quantity < returnedQty) {
            throw new BadRequestError(
              `Quantity for "${next.itemName}" cannot be less than returned qty (${returnedQty})`
            );
          }
          const delta = next.quantity - prev.quantity;
          if (prev.variantId && delta < 0) {
            const variant = await this.variantRepo.findById(prev.variantId);
            if (variant && variant.stockQty < Math.abs(delta)) {
              throw new BadRequestError(
                `Cannot reduce "${next.itemName}" by ${Math.abs(delta)} because current stock is ${variant.stockQty}`
              );
            }
          }
        }

        try {
          nextItems = [];
          for (let i = 0; i < existing.items.length; i++) {
            const prev = existing.items[i];
            const next = dto.items[i];
            const delta = next.quantity - prev.quantity;

            if (prev.variantId && delta !== 0) {
              const variant = await this.variantRepo.findById(prev.variantId);
              if (variant) {
                const updatedVariant = await this.variantRepo.adjustStockAtomic(variant._id, delta);
                if (!updatedVariant) {
                  throw new BadRequestError(`Failed to adjust stock for "${next.itemName}"`);
                }
                adjustedDeltas.push({
                  variantId: variant._id,
                  productId: variant.productId,
                  delta,
                  prevStock: variant.stockQty,
                  newStock: updatedVariant.stockQty,
                  label: `${next.itemName} (qty ${prev.quantity} -> ${next.quantity})`,
                });
              }
            }

            nextItems.push({
              ...prev,
              itemName: next.itemName.trim(),
              quantity: next.quantity,
              unitPrice: roundMoney(next.unitPrice),
              lineTotal: roundMoney(next.quantity * next.unitPrice),
            });
          }

          for (const adj of adjustedDeltas) {
            await this.stockMovementRepo.create({
              variantId: adj.variantId,
              productId: adj.productId,
              type: 'ADJUSTMENT',
              quantityChange: adj.delta,
              previousStock: adj.prevStock,
              newStock: adj.newStock,
              reason: `Purchase edited (${title}): ${adj.label}`,
              performedBy: ownerId,
              performedByName: ownerName,
            });
          }
        } catch (err) {
          for (const adj of adjustedDeltas) {
            await this.variantRepo.adjustStockAtomic(adj.variantId, -adj.delta);
          }
          throw err;
        }
      }

      const returnedTotal = roundMoney(existing.returnedAmount ?? 0);
      const grossAmount =
        nextItems.length > 0
          ? roundMoney(nextItems.reduce((s, it) => s + it.lineTotal, 0))
          : roundMoney(dto.amount ?? existing.grossAmount ?? existing.totalAmount ?? existing.amount);

      if (grossAmount <= 0) {
        throw new BadRequestError('Total purchase amount must be greater than 0');
      }

      const totalAmount = roundMoney(Math.max(0, grossAmount - returnedTotal));
      const existingPayments = existing.payments ? [...existing.payments] : [];
      const wasPaidInFullSingle =
        existingPayments.length <= 1 && (existing.remainingAmount ?? 0) === 0;

      let paidAmount = roundMoney(existing.paidAmount ?? existing.amount);
      let cashPaidAmount = roundMoney(existing.cashPaidAmount ?? 0);
      let upiPaidAmount = roundMoney(existing.upiPaidAmount ?? 0);
      let payments = existingPayments;

      if (wasPaidInFullSingle) {
        paidAmount = totalAmount;
        cashPaidAmount = paymentMethod === 'CASH' ? paidAmount : 0;
        upiPaidAmount = paymentMethod === 'UPI' ? paidAmount : 0;
        payments =
          paidAmount > 0
            ? [
                {
                  amount: paidAmount,
                  paymentMethod,
                  paidAt: expenseDate,
                  recordedBy: ownerId,
                  recordedByName: ownerName,
                  note: existingPayments[0]?.note || 'Paid in full',
                },
              ]
            : [];
      } else if (existingPayments.length === 1 && dto.paymentMethod && dto.paymentMethod !== existing.paymentMethod) {
        const singleAmt = roundMoney(existingPayments[0].amount);
        payments = [{ ...existingPayments[0], paymentMethod }];
        cashPaidAmount = paymentMethod === 'CASH' ? singleAmt : 0;
        upiPaidAmount = paymentMethod === 'UPI' ? singleAmt : 0;
      }

      const remainingAmount = roundMoney(Math.max(0, totalAmount - paidAmount));

      const updated = await this.expenseRepo.updateById(id, {
        title,
        supplierName,
        expenseDate,
        paymentMethod,
        notes,
        items: nextItems,
        grossAmount,
        totalAmount,
        amount: paidAmount,
        paidAmount,
        remainingAmount,
        cashPaidAmount,
        upiPaidAmount,
        payments,
      });
      if (!updated) throw new NotFoundError('Expense record not found');
      return updated;
    }

    // Standard Shop Expense (ELECTRICITY, RENT, SALARY, MAINTENANCE, OTHER)
    const nextCategory = dto.category ?? existing.category;
    const nextAmount =
      dto.amount !== undefined ? roundMoney(dto.amount) : roundMoney(existing.amount);
    if (nextAmount <= 0) {
      throw new BadRequestError('Expense amount must be greater than 0');
    }

    const updated = await this.expenseRepo.updateById(id, {
      title,
      category: nextCategory,
      amount: nextAmount,
      grossAmount: nextAmount,
      totalAmount: nextAmount,
      paidAmount: nextAmount,
      remainingAmount: 0,
      cashPaidAmount: paymentMethod === 'CASH' ? nextAmount : 0,
      upiPaidAmount: paymentMethod === 'UPI' ? nextAmount : 0,
      paymentMethod,
      payments: [
        {
          amount: nextAmount,
          paymentMethod,
          paidAt: expenseDate,
          recordedBy: ownerId,
          recordedByName: ownerName,
          note: 'Edited expense',
        },
      ],
      expenseDate,
      paidTo,
      notes,
    });
    if (!updated) throw new NotFoundError('Expense record not found');
    return updated;
  }
}
