import {
  CreateBillDto,
  RecordCustomerReturnDto,
  SettleCareOfDto,
  UpdateBillDto,
  VoidBillDto,
} from '../dtos/bill.dto';
import {
  IBill,
  IBillItem,
  ICustomerReturn,
  IPaymentBreakdown,
  PaymentMethod,
} from '../types/domain.types';
import {
  BillQueryFilter,
  IBillRepository,
  IShopSettingsRepository,
  IStockMovementRepository,
  IVariantRepository,
  PaginatedResult,
  PaymentChannelSummary,
} from '../types/repository.types';
import { IBillService } from '../types/service.types';
import { BadRequestError, NotFoundError } from '../utils/appError';

function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export class BillService implements IBillService {
  constructor(
    private readonly billRepo: IBillRepository,
    private readonly variantRepo: IVariantRepository,
    private readonly stockMovementRepo: IStockMovementRepository,
    private readonly settingsRepo?: IShopSettingsRepository
  ) {}

  private normalizePaymentBreakdown(
    method: PaymentMethod,
    grandTotal: number,
    raw: Partial<IPaymentBreakdown>,
    defaultUpiId?: string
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
        upiId: raw.upiId?.trim() || defaultUpiId || undefined,
        referenceId: raw.referenceId,
      };
    }
    if (method === 'SPLIT') {
      const cashAmt = roundMoney(Math.max(0, raw.cashAmount ?? 0));
      const upiAmt = roundMoney(Math.max(0, raw.upiAmount ?? 0));
      if (cashAmt <= 0 || upiAmt <= 0) {
        throw new BadRequestError(
          'Split payment requires both Hand Cash and GPay/QR amounts greater than 0'
        );
      }
      if (Math.abs(cashAmt + upiAmt - grandTotal) > 0.05) {
        throw new BadRequestError(
          `Split amounts (Cash ₹${cashAmt} + GPay ₹${upiAmt}) must equal bill total ₹${grandTotal}`
        );
      }
      return {
        cashAmount: cashAmt,
        upiAmount: roundMoney(grandTotal - cashAmt),
        bankAmount: 0,
        careOfAmount: 0,
        upiId: raw.upiId?.trim() || defaultUpiId || undefined,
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
      const variantPriceFloors = new Map<string, { minSellingPrice: number; mrp: number }>();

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

          if (existingVariant.mrp && existingVariant.mrp > 0) {
            const minAllowed = existingVariant.sellingPrice;
            const maxAllowed = existingVariant.mrp;
            if (item.unitPrice < minAllowed - 0.01) {
              throw new BadRequestError(
                `Price for "${item.productName}" cannot be below minimum selling price ₹${minAllowed}`
              );
            }
            if (item.unitPrice > maxAllowed + 0.01) {
              throw new BadRequestError(
                `Price for "${item.productName}" cannot exceed MRP ₹${maxAllowed}`
              );
            }
            if (lineTotal / item.quantity < minAllowed - 0.01) {
              throw new BadRequestError(
                `Item discount brings "${item.productName}" below minimum selling price ₹${minAllowed}`
              );
            }
            variantPriceFloors.set(item.variantId, {
              minSellingPrice: minAllowed,
              mrp: maxAllowed,
            });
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
      if (billDiscount > 0 && subtotal > 0) {
        for (const it of computedItems) {
          if (!it.variantId || it.isCustomItem) continue;
          const floor = variantPriceFloors.get(it.variantId);
          if (!floor) continue;
          const billDiscShare = (billDiscount * it.lineTotal) / subtotal;
          const effectiveUnitNet = (it.lineTotal - billDiscShare) / it.quantity;
          if (effectiveUnitNet < floor.minSellingPrice - 0.01) {
            throw new BadRequestError(
              `Bill discount drops "${it.productName}" to ₹${roundMoney(effectiveUnitNet)}, below minimum selling price ₹${floor.minSellingPrice}`
            );
          }
        }
      }
      const grandTotal = roundMoney(Math.max(0, subtotal - billDiscount));
      const totalCost = roundMoney(
        computedItems.reduce((acc, it) => acc + (it.lineCost ?? 0), 0)
      );
      const totalProfit = roundMoney(grandTotal - totalCost);

      const settings =
        (dto.paymentMethod === 'UPI' || dto.paymentMethod === 'SPLIT') &&
        !dto.paymentBreakdown.upiId &&
        this.settingsRepo
          ? await this.settingsRepo.getSettings()
          : null;

      const paymentBreakdown = this.normalizePaymentBreakdown(
        dto.paymentMethod,
        grandTotal,
        dto.paymentBreakdown,
        settings?.upiId
      );

      const seq = await this.billRepo.getNextBillSequence();
      const billNumber = `INV-${String(seq).padStart(4, '0')}`;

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

    const needsUpi = dto.settledMethod === 'UPI' || dto.settledMethod === 'SPLIT';
    const settings =
      needsUpi && !dto.upiId && this.settingsRepo
        ? await this.settingsRepo.getSettings()
        : null;

    let cashAmount = 0;
    let upiAmount = 0;
    if (dto.settledMethod === 'CASH') {
      cashAmount = bill.grandTotal;
    } else if (dto.settledMethod === 'UPI') {
      upiAmount = bill.grandTotal;
    } else {
      const c = roundMoney(Math.max(0, dto.cashAmount ?? 0));
      const u = roundMoney(Math.max(0, dto.upiAmount ?? 0));
      if (c <= 0 || u <= 0 || Math.abs(c + u - bill.grandTotal) > 0.05) {
        throw new BadRequestError(
          `Split settlement (Cash + GPay) must equal bill total ₹${bill.grandTotal}`
        );
      }
      cashAmount = c;
      upiAmount = roundMoney(bill.grandTotal - c);
    }

    const updated = await this.billRepo.updateById(id, {
      paymentMethod: dto.settledMethod,
      isCareOfSettled: true,
      settledMethod: dto.settledMethod,
      settledAt: new Date(),
      settledByName: ownerName,
      paymentBreakdown: {
        cashAmount,
        upiAmount,
        bankAmount: 0,
        careOfAmount: 0,
        upiId: needsUpi
          ? dto.upiId?.trim() || settings?.upiId || bill.paymentBreakdown.upiId
          : undefined,
        referenceId: dto.referenceId || bill.paymentBreakdown.referenceId,
      },
    });

    if (!updated) throw new NotFoundError('Bill not found');
    return updated;
  }

  async recordCustomerReturn(
    id: string,
    dto: RecordCustomerReturnDto,
    ownerId: string,
    ownerName: string
  ): Promise<IBill> {
    const bill = await this.billRepo.findById(id);
    if (!bill) throw new NotFoundError('Bill not found');
    if (bill.status === 'VOIDED') {
      throw new BadRequestError('Cannot record a return on a voided bill');
    }

    const items = [...bill.items];
    const targetItem = items[dto.itemIndex];
    if (!targetItem) {
      throw new BadRequestError('Selected bill item was not found');
    }

    const alreadyReturned = targetItem.returnedQty ?? 0;
    const maxQty = targetItem.quantity - alreadyReturned;
    if (dto.quantity > maxQty) {
      throw new BadRequestError(
        `Cannot return ${dto.quantity} unit(s). Only ${maxQty} remaining on this bill.`
      );
    }

    const refundAmt =
      dto.resolution === 'REFUND' ? roundMoney(Math.min(bill.grandTotal, dto.refundAmount)) : 0;

    items[dto.itemIndex] = {
      ...targetItem,
      returnedQty: alreadyReturned + dto.quantity,
      damagedReturnedQty:
        (targetItem.damagedReturnedQty ?? 0) + (dto.condition === 'DAMAGED' ? dto.quantity : 0),
    };

    // Update stock / damaged counter if linked to an inventory variant
    if (targetItem.variantId && !targetItem.isCustomItem) {
      const existingVariant = await this.variantRepo.findById(targetItem.variantId);
      if (existingVariant) {
        if (dto.condition === 'DAMAGED') {
          await this.variantRepo.updateById(targetItem.variantId, {
            damagedQty: (existingVariant.damagedQty ?? 0) + dto.quantity,
          });
          await this.stockMovementRepo.create({
            variantId: targetItem.variantId,
            productId: existingVariant.productId,
            type: 'DAMAGED',
            quantityChange: 0,
            previousStock: existingVariant.stockQty,
            newStock: existingVariant.stockQty,
            reason: `Customer damaged return on ${bill.billNumber}: ${dto.reason} (${dto.resolution})`,
            referenceBillId: bill._id,
            performedBy: ownerId,
            performedByName: ownerName,
          });
        } else if (dto.resolution === 'REFUND') {
          const restored = await this.variantRepo.adjustStockAtomic(
            targetItem.variantId,
            dto.quantity
          );
          if (restored) {
            await this.stockMovementRepo.create({
              variantId: targetItem.variantId,
              productId: existingVariant.productId,
              type: 'CUSTOMER_RETURN',
              quantityChange: dto.quantity,
              previousStock: existingVariant.stockQty,
              newStock: restored.stockQty,
              reason: `Customer good return on ${bill.billNumber}: ${dto.reason}`,
              referenceBillId: bill._id,
              performedBy: ownerId,
              performedByName: ownerName,
            });
          }
        }
      }
    }

    const nextGrandTotal = roundMoney(Math.max(0, bill.grandTotal - refundAmt));
    const nextRefundTotal = roundMoney((bill.refundTotal ?? 0) + refundAmt);
    const nextTotalProfit =
      refundAmt > 0
        ? roundMoney(nextGrandTotal - (bill.totalCost ?? 0))
        : (bill.totalProfit ?? 0);

    const nextBreakdown: IPaymentBreakdown = { ...bill.paymentBreakdown };
    if (refundAmt > 0) {
      if (bill.paymentMethod === 'CASH') {
        nextBreakdown.cashAmount = nextGrandTotal;
      } else if (bill.paymentMethod === 'UPI') {
        nextBreakdown.upiAmount = nextGrandTotal;
      } else if (bill.paymentMethod === 'SPLIT') {
        const cashShare = Math.min(nextBreakdown.cashAmount ?? 0, refundAmt);
        const remRefund = roundMoney(refundAmt - cashShare);
        nextBreakdown.cashAmount = roundMoney(Math.max(0, (nextBreakdown.cashAmount ?? 0) - cashShare));
        nextBreakdown.upiAmount = roundMoney(Math.max(0, (nextBreakdown.upiAmount ?? 0) - remRefund));
      } else {
        nextBreakdown.careOfAmount = nextGrandTotal;
      }
    }

    const nextReturns: ICustomerReturn[] = [
      ...(bill.customerReturns ?? []),
      {
        itemIndex: dto.itemIndex,
        productName: targetItem.productName,
        variantLabel: targetItem.variantLabel,
        quantity: dto.quantity,
        condition: dto.condition,
        resolution: dto.resolution,
        refundAmount: refundAmt,
        reason: dto.reason,
        returnedAt: new Date(),
        recordedByName: ownerName,
      },
    ];

    const updated = await this.billRepo.updateById(id, {
      items,
      grandTotal: nextGrandTotal,
      refundTotal: nextRefundTotal,
      totalProfit: nextTotalProfit,
      paymentBreakdown: nextBreakdown,
      customerReturns: nextReturns,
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
    const existing = await this.billRepo.findById(id);
    if (!existing) throw new NotFoundError('Bill not found');
    if (existing.status === 'VOIDED') {
      throw new BadRequestError('Bill is already voided');
    }

    // Atomically transition COMPLETED -> VOIDED first so concurrent/double-click requests cannot double-restore stock
    const claimed = await this.billRepo.claimForVoid(id, {
      voidedBy: ownerId,
      voidedAt: new Date(),
      voidReason: dto.reason,
    });
    if (!claimed) {
      throw new BadRequestError('Bill is already voided');
    }

    const goodReturnedByIdx = new Map<number, number>();
    for (const ret of claimed.customerReturns ?? []) {
      if (ret.condition === 'GOOD' && ret.resolution === 'REFUND') {
        goodReturnedByIdx.set(
          ret.itemIndex,
          (goodReturnedByIdx.get(ret.itemIndex) ?? 0) + ret.quantity
        );
      }
    }

    const restoredSoFar: Array<{ variantId: string; qty: number }> = [];
    try {
      for (let idx = 0; idx < claimed.items.length; idx++) {
        const item = claimed.items[idx];
        if (!item.variantId || item.isCustomItem) continue;
        const qtyToRestore = Math.max(0, item.quantity - (goodReturnedByIdx.get(idx) ?? 0));
        if (qtyToRestore <= 0) continue;

        const existingVariant = await this.variantRepo.findById(item.variantId);
        if (!existingVariant) continue;

        const restored = await this.variantRepo.adjustStockAtomic(item.variantId, qtyToRestore);
        if (restored) {
          restoredSoFar.push({ variantId: item.variantId, qty: qtyToRestore });
          await this.stockMovementRepo.create({
            variantId: item.variantId,
            productId: existingVariant.productId,
            type: 'VOID_RETURN',
            quantityChange: qtyToRestore,
            previousStock: existingVariant.stockQty,
            newStock: restored.stockQty,
            reason: `Bill ${claimed.billNumber} voided: ${dto.reason}`,
            referenceBillId: claimed._id,
            performedBy: ownerId,
            performedByName: ownerName,
          });
        }
      }
    } catch (err) {
      for (const r of restoredSoFar) {
        await this.variantRepo.adjustStockAtomic(r.variantId, -r.qty);
      }
      await this.billRepo.updateById(id, {
        status: 'COMPLETED',
        voidedBy: undefined,
        voidedAt: undefined,
        voidReason: undefined,
      });
      throw err;
    }

    return claimed;
  }

  async updateBill(
    id: string,
    dto: UpdateBillDto,
    ownerId: string,
    ownerName: string
  ): Promise<IBill> {
    const existing = await this.billRepo.findById(id);
    if (!existing) throw new NotFoundError('Bill not found');
    if (existing.status === 'VOIDED') {
      throw new BadRequestError('Cannot edit a voided bill');
    }

    // Track net inventory quantities previously taken by this bill per variantId
    const goodReturnedByIdx = new Map<number, number>();
    for (const ret of existing.customerReturns ?? []) {
      if (ret.condition === 'GOOD' && ret.resolution === 'REFUND') {
        goodReturnedByIdx.set(
          ret.itemIndex,
          (goodReturnedByIdx.get(ret.itemIndex) ?? 0) + ret.quantity
        );
      }
    }

    const oldQtyByVariant = new Map<string, number>();
    const oldCostByVariant = new Map<string, number>();
    existing.items.forEach((it, idx) => {
      if (it.variantId && !it.isCustomItem) {
        const netOld = Math.max(0, it.quantity - (goodReturnedByIdx.get(idx) ?? 0));
        oldQtyByVariant.set(it.variantId, (oldQtyByVariant.get(it.variantId) ?? 0) + netOld);
        if (it.costPrice !== undefined && !oldCostByVariant.has(it.variantId)) {
          oldCostByVariant.set(it.variantId, it.costPrice);
        }
      }
    });

    const newQtyByVariant = new Map<string, number>();
    for (const it of dto.items) {
      if (it.variantId && !it.isCustomItem) {
        newQtyByVariant.set(it.variantId, (newQtyByVariant.get(it.variantId) ?? 0) + it.quantity);
      }
    }

    const allVariantIds = new Set<string>([
      ...oldQtyByVariant.keys(),
      ...newQtyByVariant.keys(),
    ]);

    // Pre-verify variants and available stock for any net increase in sold qty
    const variantMeta = new Map<
      string,
      { productId: string; stockQty: number; costPrice: number; sellingPrice: number; mrp?: number }
    >();
    for (const vId of allVariantIds) {
      const v = await this.variantRepo.findById(vId);
      if (!v) {
        throw new NotFoundError('One of the selected product variants no longer exists');
      }
      variantMeta.set(vId, {
        productId: v.productId,
        stockQty: v.stockQty,
        costPrice: v.costPrice ?? 0,
        sellingPrice: v.sellingPrice,
        mrp: v.mrp,
      });

      const oldQty = oldQtyByVariant.get(vId) ?? 0;
      const newQty = newQtyByVariant.get(vId) ?? 0;
      const additionalNeeded = newQty - oldQty;
      if (additionalNeeded > 0 && v.stockQty < additionalNeeded) {
        throw new BadRequestError(
          `Insufficient stock to increase quantity. Available additional units: ${v.stockQty}`
        );
      }
    }

    const appliedDeltas: Array<{
      variantId: string;
      productId: string;
      delta: number;
      prevStock: number;
      newStock: number;
    }> = [];

    try {
      for (const vId of allVariantIds) {
        const oldQty = oldQtyByVariant.get(vId) ?? 0;
        const newQty = newQtyByVariant.get(vId) ?? 0;
        const stockDelta = oldQty - newQty; // positive = return to stock, negative = deduct from stock
        if (stockDelta === 0) continue;

        const meta = variantMeta.get(vId)!;
        const updatedVar = await this.variantRepo.adjustStockAtomic(vId, stockDelta);
        if (!updatedVar) {
          throw new BadRequestError('Insufficient stock while updating bill items');
        }
        appliedDeltas.push({
          variantId: vId,
          productId: meta.productId,
          delta: stockDelta,
          prevStock: meta.stockQty,
          newStock: updatedVar.stockQty,
        });
      }

      const computedItems: IBillItem[] = dto.items.map((item) => {
        const gross = item.quantity * item.unitPrice;
        const discount = Math.min(gross, item.itemDiscount ?? 0);
        const lineTotal = roundMoney(Math.max(0, gross - discount));

        let unitCost = Math.max(0, item.costPrice ?? 0);
        if (item.variantId && !item.isCustomItem) {
          const meta = variantMeta.get(item.variantId);
          if (meta?.mrp && meta.mrp > 0) {
            if (item.unitPrice < meta.sellingPrice - 0.01) {
              throw new BadRequestError(
                `Price for "${item.productName}" cannot be below minimum selling price ₹${meta.sellingPrice}`
              );
            }
            if (item.unitPrice > meta.mrp + 0.01) {
              throw new BadRequestError(
                `Price for "${item.productName}" cannot exceed MRP ₹${meta.mrp}`
              );
            }
            if (lineTotal / item.quantity < meta.sellingPrice - 0.01) {
              throw new BadRequestError(
                `Item discount brings "${item.productName}" below minimum selling price ₹${meta.sellingPrice}`
              );
            }
          }
          unitCost = oldCostByVariant.get(item.variantId) ?? meta?.costPrice ?? unitCost;
        }

        const lineCost = roundMoney(unitCost * item.quantity);
        const lineProfit = roundMoney(lineTotal - lineCost);

        return {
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
        };
      });

      const subtotal = roundMoney(computedItems.reduce((acc, it) => acc + it.lineTotal, 0));
      const billDiscount = Math.min(subtotal, dto.billDiscount ?? 0);
      if (billDiscount > 0 && subtotal > 0) {
        for (const it of computedItems) {
          if (!it.variantId || it.isCustomItem) continue;
          const meta = variantMeta.get(it.variantId);
          if (!meta?.mrp || meta.mrp <= 0) continue;
          const billDiscShare = (billDiscount * it.lineTotal) / subtotal;
          const effectiveUnitNet = (it.lineTotal - billDiscShare) / it.quantity;
          if (effectiveUnitNet < meta.sellingPrice - 0.01) {
            throw new BadRequestError(
              `Bill discount drops "${it.productName}" to ₹${roundMoney(effectiveUnitNet)}, below minimum selling price ₹${meta.sellingPrice}`
            );
          }
        }
      }
      const grandTotal = roundMoney(Math.max(0, subtotal - billDiscount));
      const totalCost = roundMoney(
        computedItems.reduce((acc, it) => acc + (it.lineCost ?? 0), 0)
      );
      const totalProfit = roundMoney(grandTotal - totalCost);

      const settings =
        (dto.paymentMethod === 'UPI' || dto.paymentMethod === 'SPLIT') &&
        !dto.paymentBreakdown.upiId &&
        this.settingsRepo
          ? await this.settingsRepo.getSettings()
          : null;

      const paymentBreakdown = this.normalizePaymentBreakdown(
        dto.paymentMethod,
        grandTotal,
        dto.paymentBreakdown,
        settings?.upiId
      );

      const paidMethod: 'CASH' | 'UPI' | 'SPLIT' | undefined =
        dto.paymentMethod === 'CARE_OF' ? undefined : dto.paymentMethod;
      const settledPatch: Partial<IBill> =
        dto.paymentMethod === 'CARE_OF'
          ? {
              careOfOwnerName: dto.careOfOwnerName?.trim(),
              isCareOfSettled: false,
              settledMethod: undefined,
              settledAt: undefined,
              settledByName: undefined,
            }
          : existing.paymentMethod === 'CARE_OF'
            ? {
                careOfOwnerName: existing.careOfOwnerName,
                isCareOfSettled: true,
                settledMethod: paidMethod,
                settledAt: new Date(),
                settledByName: ownerName,
              }
            : {
                careOfOwnerName: existing.careOfOwnerName,
                isCareOfSettled: existing.isCareOfSettled,
                settledMethod: existing.isCareOfSettled ? paidMethod : existing.settledMethod,
                settledAt: existing.settledAt,
                settledByName: existing.settledByName,
              };

      const updated = await this.billRepo.updateById(id, {
        items: computedItems,
        subtotal,
        billDiscount,
        grandTotal,
        totalCost,
        totalProfit,
        refundTotal: 0,
        paymentMethod: dto.paymentMethod,
        paymentBreakdown,
        ...settledPatch,
        customerName: dto.customerName,
        customerPhone: dto.customerPhone,
        notes: dto.notes,
      });

      if (!updated) throw new NotFoundError('Bill not found');

      for (const ch of appliedDeltas) {
        await this.stockMovementRepo.create({
          variantId: ch.variantId,
          productId: ch.productId,
          type: 'ADJUSTMENT',
          quantityChange: ch.delta,
          previousStock: ch.prevStock,
          newStock: ch.newStock,
          reason: `Edited Bill ${existing.billNumber} by ${ownerName}`,
          referenceBillId: existing._id,
          performedBy: ownerId,
          performedByName: ownerName,
        });
      }

      return updated;
    } catch (error) {
      for (const ch of appliedDeltas) {
        await this.variantRepo.adjustStockAtomic(ch.variantId, -ch.delta);
      }
      throw error;
    }
  }
}
