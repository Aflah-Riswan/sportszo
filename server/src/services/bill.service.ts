import { CreateBillDto, SettleCareOfDto, VoidBillDto } from '../dtos/bill.dto';
import { IBill, IBillItem, IPaymentBreakdown, PaymentMethod } from '../types/domain.types';
import {
  BillQueryFilter,
  IBillRepository,
  IStockMovementRepository,
  IVariantRepository,
  PaginatedResult,
  PaymentChannelSummary,
} from '../types/repository.types';
import { IBillService } from '../types/service.types';
import { BadRequestError, NotFoundError } from '../utils/appError';
import { formatBillDatePrefix } from '../utils/codeGenerator';

function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export class BillService implements IBillService {
  constructor(
    private readonly billRepo: IBillRepository,
    private readonly variantRepo: IVariantRepository,
    private readonly stockMovementRepo: IStockMovementRepository
  ) {}

  private normalizePaymentBreakdown(
    method: PaymentMethod,
    grandTotal: number,
    raw: Partial<IPaymentBreakdown>
  ): IPaymentBreakdown {
    if (method === 'CASH') {
      return {
        cashAmount: grandTotal,
        upiAmount: 0,
        bankAmount: 0,
        careOfAmount: 0,
        referenceId: raw.referenceId,
      };
    }
    if (method === 'UPI') {
      return {
        cashAmount: 0,
        upiAmount: grandTotal,
        bankAmount: 0,
        careOfAmount: 0,
        referenceId: raw.referenceId,
      };
    }
    return {
      cashAmount: 0,
      upiAmount: 0,
      bankAmount: 0,
      careOfAmount: grandTotal,
      referenceId: raw.referenceId,
    };
  }

  async createBill(dto: CreateBillDto, ownerId: string, ownerName: string): Promise<IBill> {
    const deductedItems: Array<{
      variantId: string;
      productId: string;
      quantity: number;
      previousStock: number;
      newStock: number;
    }> = [];

    try {
      const computedItems: IBillItem[] = [];

      for (const item of dto.items) {
        const gross = item.quantity * item.unitPrice;
        const discount = Math.min(gross, item.itemDiscount ?? 0);
        const lineTotal = roundMoney(Math.max(0, gross - discount));

        let unitCost = Math.max(0, item.costPrice ?? 0);

        if (item.variantId && !item.isCustomItem) {
          const existingVariant = await this.variantRepo.findById(item.variantId);
          if (!existingVariant) {
            throw new NotFoundError(`Variant not found for "${item.productName}"`);
          }

          unitCost = Math.max(0, existingVariant.costPrice ?? 0);

          const updatedVariant = await this.variantRepo.adjustStockAtomic(
            item.variantId,
            -item.quantity
          );
          if (!updatedVariant) {
            throw new BadRequestError(
              `Insufficient stock for ${item.productName} (${item.variantLabel}). Available: ${existingVariant.stockQty}`
            );
          }

          deductedItems.push({
            variantId: item.variantId,
            productId: existingVariant.productId,
            quantity: item.quantity,
            previousStock: existingVariant.stockQty,
            newStock: updatedVariant.stockQty,
          });
        }

        const lineCost = roundMoney(unitCost * item.quantity);
        const lineProfit = roundMoney(lineTotal - lineCost);

        computedItems.push({
          productId: item.productId,
          variantId: item.variantId,
          productName: item.productName,
          variantLabel: item.variantLabel || 'Standard',
          sku: item.sku,
          barcode: item.barcode,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          costPrice: unitCost,
          itemDiscount: discount,
          lineTotal,
          lineCost,
          lineProfit,
          isCustomItem: item.isCustomItem,
          customNote: item.customNote,
        });
      }

      const subtotal = roundMoney(computedItems.reduce((acc, it) => acc + it.lineTotal, 0));
      const billDiscount = Math.min(subtotal, dto.billDiscount ?? 0);
      const grandTotal = roundMoney(Math.max(0, subtotal - billDiscount));
      const totalCost = roundMoney(
        computedItems.reduce((acc, it) => acc + (it.lineCost ?? 0), 0)
      );
      const totalProfit = roundMoney(grandTotal - totalCost);

      const paymentBreakdown = this.normalizePaymentBreakdown(
        dto.paymentMethod,
        grandTotal,
        dto.paymentBreakdown
      );

      const datePrefix = formatBillDatePrefix();
      const seq = await this.billRepo.getNextBillSequence(datePrefix);
      const billNumber = `${datePrefix}-${String(seq).padStart(4, '0')}`;

      const bill = await this.billRepo.create({
        billNumber,
        items: computedItems,
        subtotal,
        billDiscount,
        grandTotal,
        totalCost,
        totalProfit,
        paymentMethod: dto.paymentMethod,
        paymentBreakdown,
        ...(dto.paymentMethod === 'CARE_OF'
          ? {
              careOfOwnerName: dto.careOfOwnerName?.trim(),
              isCareOfSettled: false,
            }
          : {}),
        customerName: dto.customerName,
        customerPhone: dto.customerPhone,
        notes: dto.notes,
        status: 'COMPLETED',
        createdBy: ownerId,
        createdByName: ownerName,
      });

      for (const d of deductedItems) {
        await this.stockMovementRepo.create({
          variantId: d.variantId,
          productId: d.productId,
          type: 'SALE',
          quantityChange: -d.quantity,
          previousStock: d.previousStock,
          newStock: d.newStock,
          reason: `Sold on Bill ${bill.billNumber}`,
          referenceBillId: bill._id,
          performedBy: ownerId,
          performedByName: ownerName,
        });
      }

      return bill;
    } catch (error) {
      for (const d of deductedItems) {
        await this.variantRepo.adjustStockAtomic(d.variantId, d.quantity);
      }
      throw error;
    }
  }

  async listBills(filter: BillQueryFilter): Promise<{
    bills: PaginatedResult<IBill>;
    summary: PaymentChannelSummary;
  }> {
    const [bills, summary] = await Promise.all([
      this.billRepo.findAllWithFilter(filter),
      this.billRepo.getPaymentSummary(filter),
    ]);

    return { bills, summary };
  }

  async getBillById(id: string): Promise<IBill> {
    const bill = await this.billRepo.findById(id);
    if (!bill) throw new NotFoundError('Bill not found');
    return bill;
  }

  async settleCareOfBill(id: string, dto: SettleCareOfDto, ownerName: string): Promise<IBill> {
    const bill = await this.billRepo.findById(id);
    if (!bill) throw new NotFoundError('Bill not found');
    if (bill.status === 'VOIDED') {
      throw new BadRequestError('Cannot settle a voided bill');
    }
    if (bill.paymentMethod !== 'CARE_OF' || bill.isCareOfSettled) {
      throw new BadRequestError('This bill is not an unsettled Care Of bill');
    }

    const updated = await this.billRepo.updateById(id, {
      paymentMethod: dto.settledMethod,
      isCareOfSettled: true,
      settledMethod: dto.settledMethod,
      settledAt: new Date(),
      settledByName: ownerName,
      paymentBreakdown: {
        cashAmount: dto.settledMethod === 'CASH' ? bill.grandTotal : 0,
        upiAmount: dto.settledMethod === 'UPI' ? bill.grandTotal : 0,
        bankAmount: 0,
        careOfAmount: 0,
        referenceId: dto.referenceId || bill.paymentBreakdown.referenceId,
      },
    });

    if (!updated) throw new NotFoundError('Bill not found');
    return updated;
  }

  async voidBill(
    id: string,
    dto: VoidBillDto,
    ownerId: string,
    ownerName: string
  ): Promise<IBill> {
    const bill = await this.billRepo.findById(id);
    if (!bill) throw new NotFoundError('Bill not found');
    if (bill.status === 'VOIDED') {
      throw new BadRequestError('Bill is already voided');
    }

    for (const item of bill.items) {
      if (!item.variantId || item.isCustomItem) continue;
      const existingVariant = await this.variantRepo.findById(item.variantId);
      if (!existingVariant) continue;

      const restored = await this.variantRepo.adjustStockAtomic(item.variantId, item.quantity);
      if (restored) {
        await this.stockMovementRepo.create({
          variantId: item.variantId,
          productId: existingVariant.productId,
          type: 'VOID_RETURN',
          quantityChange: item.quantity,
          previousStock: existingVariant.stockQty,
          newStock: restored.stockQty,
          reason: `Bill ${bill.billNumber} voided: ${dto.reason}`,
          referenceBillId: bill._id,
          performedBy: ownerId,
          performedByName: ownerName,
        });
      }
    }

    const updated = await this.billRepo.updateById(id, {
      status: 'VOIDED',
      voidedBy: ownerId,
      voidedAt: new Date(),
      voidReason: dto.reason,
    });

    if (!updated) throw new NotFoundError('Bill not found');
    return updated;
  }
}
