import { describe, expect, it, vi } from 'vitest';
import { BillService } from '../../services/bill.service';
import {
  IBillRepository,
  IShopSettingsRepository,
  IStockMovementRepository,
  IVariantRepository,
} from '../../types/repository.types';

function createMocks() {
  const billStore: Record<string, any> = {};
  const billRepo = {
    create: vi.fn(async (data) => {
      const created = { ...data, _id: 'bill-1', createdAt: new Date(), updatedAt: new Date() };
      billStore[created._id] = created;
      return created;
    }),
    getNextBillSequence: vi.fn(async () => 1),
    findById: vi.fn(async (id: string) => billStore[id] ?? null),
    findAllWithFilter: vi.fn(),
    findByBillNumber: vi.fn(),
    getPaymentSummary: vi.fn(),
    getTopSellingProducts: vi.fn(),
    getOwnerWiseSales: vi.fn(),
    getDailySalesTrend: vi.fn(),
    updateById: vi.fn(async (id: string, data: Record<string, unknown>) => {
      if (!billStore[id]) return null;
      billStore[id] = { ...billStore[id], ...data };
      return billStore[id];
    }),
    claimForVoid: vi.fn(
      async (id: string, meta: { voidedBy: string; voidedAt: Date; voidReason: string }) => {
        if (!billStore[id] || billStore[id].status !== 'COMPLETED') return null;
        billStore[id] = {
          ...billStore[id],
          status: 'VOIDED',
          ...meta,
        };
        return billStore[id];
      }
    ),
    deleteById: vi.fn(),
  } as unknown as IBillRepository;

  const stockStore: Record<
    string,
    { stockQty: number; damagedQty: number; productId: string; variantLabel: string }
  > = {
    'var-1': { stockQty: 10, damagedQty: 0, productId: 'prod-1', variantLabel: 'L / Blue' },
    'var-2': { stockQty: 1, damagedQty: 0, productId: 'prod-2', variantLabel: 'UK 8 / Black' },
  };

  const variantRepo = {
    findById: vi.fn(async (id: string) => {
      const s = stockStore[id];
      if (!s) return null;
      return {
        _id: id,
        productId: s.productId,
        sku: 'SKU-1',
        variantLabel: s.variantLabel,
        attributes: {},
        costPrice: 100,
        sellingPrice: 300,
        stockQty: s.stockQty,
        damagedQty: s.damagedQty,
        lowStockThreshold: 5,
        isActive: true,
        createdBy: 'owner-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }),
    adjustStockAtomic: vi.fn(async (id: string, delta: number) => {
      const s = stockStore[id];
      if (!s) return null;
      if (delta < 0 && s.stockQty < Math.abs(delta)) {
        return null;
      }
      s.stockQty += delta;
      return {
        _id: id,
        productId: s.productId,
        sku: 'SKU-1',
        variantLabel: s.variantLabel,
        attributes: {},
        costPrice: 100,
        sellingPrice: 300,
        stockQty: s.stockQty,
        damagedQty: s.damagedQty,
        lowStockThreshold: 5,
        isActive: true,
        createdBy: 'owner-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }),
    updateById: vi.fn(async (id: string, patch: { damagedQty?: number }) => {
      const s = stockStore[id];
      if (!s) return null;
      if (patch.damagedQty !== undefined) s.damagedQty = patch.damagedQty;
      return { _id: id, damagedQty: s.damagedQty };
    }),
  } as unknown as IVariantRepository;

  const stockMovementRepo = {
    create: vi.fn(async (data) => ({ ...data, _id: 'mov-1', createdAt: new Date() })),
    findByVariantId: vi.fn(async () => []),
  } as unknown as IStockMovementRepository;

  const settingsRepo = {
    getSettings: vi.fn(async () => ({
      _id: 'set-1',
      shopName: 'SPORTSZO',
      upiId: 'sportszo@okaxis',
      currencySymbol: '₹',
      currencyCode: 'INR',
      defaultPrintFormat: 'THERMAL_58MM',
      updatedAt: new Date(),
    })),
  } as unknown as IShopSettingsRepository;

  return { billRepo, variantRepo, stockMovementRepo, settingsRepo, stockStore };
}

describe('BillService', () => {
  it('creates a QR Code (UPI) bill, deducts stock, and logs stock movements', async () => {
    const { billRepo, variantRepo, stockMovementRepo, stockStore } = createMocks();
    const service = new BillService(billRepo, variantRepo, stockMovementRepo);

    const bill = await service.createBill(
      {
        items: [
          {
            productId: 'prod-1',
            variantId: 'var-1',
            productName: 'Jerseys',
            variantLabel: 'L / Blue',
            quantity: 2,
            unitPrice: 400,
            itemDiscount: 0,
            isCustomItem: false,
          },
          {
            productName: 'Jersey Embroidery',
            variantLabel: 'Custom',
            quantity: 1,
            unitPrice: 150,
            itemDiscount: 0,
            isCustomItem: true,
            customNote: 'MESSI #10',
          },
        ],
        billDiscount: 50,
        paymentMethod: 'UPI',
        paymentBreakdown: {
          cashAmount: 0,
          upiAmount: 900,
          bankAmount: 0,
          careOfAmount: 0,
          referenceId: 'UTR12345',
        },
      },
      'owner-1',
      'Owner 1'
    );

    expect(bill.subtotal).toBe(950);
    expect(bill.grandTotal).toBe(900);
    expect(bill.totalCost).toBe(200);
    expect(bill.totalProfit).toBe(700);
    expect(bill.paymentBreakdown.cashAmount).toBe(0);
    expect(bill.paymentBreakdown.upiAmount).toBe(900);
    expect(stockStore['var-1'].stockQty).toBe(8);
    expect(stockMovementRepo.create).toHaveBeenCalledTimes(1);
  });

  it('snapshots variant costPrice and computes exact sale profit (e.g. 120 - 80 = 40)', async () => {
    const { billRepo, variantRepo, stockMovementRepo } = createMocks();
    (variantRepo.findById as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      _id: 'var-1',
      productId: 'prod-1',
      sku: 'SKU-80',
      variantLabel: 'M / White',
      attributes: {},
      costPrice: 80,
      sellingPrice: 120,
      stockQty: 10,
      lowStockThreshold: 5,
      isActive: true,
      createdBy: 'owner-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const service = new BillService(billRepo, variantRepo, stockMovementRepo);
    const bill = await service.createBill(
      {
        items: [
          {
            productId: 'prod-1',
            variantId: 'var-1',
            productName: 'Sports Socks',
            variantLabel: 'M / White',
            quantity: 1,
            unitPrice: 120,
            itemDiscount: 0,
            isCustomItem: false,
          },
        ],
        billDiscount: 0,
        paymentMethod: 'CASH',
        paymentBreakdown: { cashAmount: 120, upiAmount: 0, bankAmount: 0, careOfAmount: 0 },
      },
      'owner-1',
      'Owner 1'
    );

    expect(bill.items[0].costPrice).toBe(80);
    expect(bill.items[0].lineCost).toBe(80);
    expect(bill.items[0].lineProfit).toBe(40);
    expect(bill.totalCost).toBe(80);
    expect(bill.totalProfit).toBe(40);
  });

  it('creates a Hand Cash bill cleanly', async () => {
    const { billRepo, variantRepo, stockMovementRepo, stockStore } = createMocks();
    const service = new BillService(billRepo, variantRepo, stockMovementRepo);

    const bill = await service.createBill(
      {
        items: [
          {
            productId: 'prod-1',
            variantId: 'var-1',
            productName: 'Jerseys',
            variantLabel: 'L / Blue',
            quantity: 1,
            unitPrice: 400,
            itemDiscount: 0,
            isCustomItem: false,
          },
        ],
        billDiscount: 0,
        paymentMethod: 'CASH',
        paymentBreakdown: { cashAmount: 400, upiAmount: 0, bankAmount: 0, careOfAmount: 0 },
      },
      'owner-1',
      'Owner 1'
    );

    expect(bill.grandTotal).toBe(400);
    expect(bill.paymentBreakdown.cashAmount).toBe(400);
    expect(stockStore['var-1'].stockQty).toBe(9);
  });

  it('creates a Care Of (Pay Later) bill and settles it to QR Code later', async () => {
    const storedBills: Record<string, any> = {};
    const { billRepo, variantRepo, stockMovementRepo } = createMocks();
    (billRepo.create as any).mockImplementation(async (data: any) => {
      const b = { ...data, _id: 'bill-co', createdAt: new Date(), updatedAt: new Date() };
      storedBills['bill-co'] = b;
      return b;
    });
    (billRepo.findById as any).mockImplementation(async (id: string) => storedBills[id] || null);
    (billRepo.updateById as any).mockImplementation(async (id: string, patch: any) => {
      storedBills[id] = { ...storedBills[id], ...patch };
      return storedBills[id];
    });

    const service = new BillService(billRepo, variantRepo, stockMovementRepo);
    const created = await service.createBill(
      {
        items: [
          {
            productId: 'prod-1',
            variantId: 'var-1',
            productName: 'Jerseys',
            variantLabel: 'L / Blue',
            quantity: 1,
            unitPrice: 500,
            itemDiscount: 0,
            isCustomItem: false,
          },
        ],
        billDiscount: 0,
        paymentMethod: 'CARE_OF',
        paymentBreakdown: { cashAmount: 0, upiAmount: 0, bankAmount: 0, careOfAmount: 500 },
        careOfOwnerName: 'Owner 2 (Partner)',
        customerName: 'Rahul Team',
      },
      'owner-1',
      'Owner 1'
    );

    expect(created.paymentMethod).toBe('CARE_OF');
    expect(created.paymentBreakdown.careOfAmount).toBe(500);
    expect(created.isCareOfSettled).toBe(false);

    const settled = await service.settleCareOfBill(
      created._id,
      { settledMethod: 'UPI', referenceId: 'UTR999' },
      'Owner 1'
    );

    expect(settled.paymentMethod).toBe('UPI');
    expect(settled.isCareOfSettled).toBe(true);
    expect(settled.paymentBreakdown.upiAmount).toBe(500);
    expect(settled.paymentBreakdown.careOfAmount).toBe(0);
  });

  it('rolls back earlier stock deductions if a later line item lacks stock', async () => {
    const { billRepo, variantRepo, stockMovementRepo, stockStore } = createMocks();
    const service = new BillService(billRepo, variantRepo, stockMovementRepo);

    await expect(
      service.createBill(
        {
          items: [
            {
              productId: 'prod-1',
              variantId: 'var-1',
              productName: 'Jerseys',
              variantLabel: 'L / Blue',
              quantity: 3,
              unitPrice: 400,
              itemDiscount: 0,
              isCustomItem: false,
            },
            {
              productId: 'prod-2',
              variantId: 'var-2',
              productName: 'Football Boots',
              variantLabel: 'UK 8 / Black',
              quantity: 5, // Only 1 in stock!
              unitPrice: 1200,
              itemDiscount: 0,
              isCustomItem: false,
            },
          ],
          billDiscount: 0,
          paymentMethod: 'CASH',
          paymentBreakdown: { cashAmount: 7200, upiAmount: 0, bankAmount: 0, careOfAmount: 0 },
        },
        'owner-1',
        'Owner 1'
      )
    ).rejects.toThrow(/Insufficient stock/);

    expect(stockStore['var-1'].stockQty).toBe(10);
  });

  it('snapshots UPI ID on QR bills and handles customer damaged returns (exchange and refund)', async () => {
    const { billRepo, variantRepo, stockMovementRepo, settingsRepo, stockStore } = createMocks();
    const service = new BillService(billRepo, variantRepo, stockMovementRepo, settingsRepo);

    const created = await service.createBill(
      {
        items: [
          {
            productId: 'prod-1',
            variantId: 'var-1',
            productName: 'Jerseys',
            variantLabel: 'L / Blue',
            quantity: 2,
            unitPrice: 400,
            itemDiscount: 0,
            isCustomItem: false,
          },
        ],
        billDiscount: 0,
        paymentMethod: 'UPI',
        paymentBreakdown: { cashAmount: 0, upiAmount: 800, bankAmount: 0, careOfAmount: 0 },
      },
      'owner-1',
      'Owner 1'
    );

    expect(created.paymentBreakdown.upiId).toBe('sportszo@okaxis');

    // Customer returns 1 unit as DAMAGED + REFUND of 400
    const updated = await service.recordCustomerReturn(
      created._id,
      {
        itemIndex: 0,
        quantity: 1,
        condition: 'DAMAGED',
        resolution: 'REFUND',
        refundAmount: 400,
        reason: 'Stitching torn',
      },
      'owner-1',
      'Owner 1'
    );

    expect(updated.grandTotal).toBe(400);
    expect(updated.refundTotal).toBe(400);
    expect(updated.paymentBreakdown.upiAmount).toBe(400);
    expect(stockStore['var-1'].damagedQty).toBe(1);
    expect(updated.customerReturns).toHaveLength(1);
  });

  it('supports SPLIT payment (Hand Cash + GPay/UPI) and short global invoice numbers', async () => {
    const { billRepo, variantRepo, stockMovementRepo, settingsRepo } = createMocks();
    const service = new BillService(billRepo, variantRepo, stockMovementRepo, settingsRepo);

    const bill = await service.createBill(
      {
        items: [
          {
            productId: 'prod-1',
            variantId: 'var-1',
            productName: 'Sports Socks',
            variantLabel: 'M / White',
            quantity: 1,
            unitPrice: 150,
            itemDiscount: 0,
            isCustomItem: false,
          },
        ],
        billDiscount: 0,
        paymentMethod: 'SPLIT',
        paymentBreakdown: { cashAmount: 100, upiAmount: 50, bankAmount: 0, careOfAmount: 0 },
      },
      'owner-1',
      'Owner 1'
    );

    expect(bill.billNumber).toBe('INV-0001');
    expect(bill.paymentMethod).toBe('SPLIT');
    expect(bill.paymentBreakdown.cashAmount).toBe(100);
    expect(bill.paymentBreakdown.upiAmount).toBe(50);
    expect(bill.paymentBreakdown.upiId).toBe('sportszo@okaxis');
  });

  it('allows Admin to edit a saved bill and adjusts inventory stock deltas accurately', async () => {
    const storedBills: Record<string, any> = {};
    const { billRepo, variantRepo, stockMovementRepo, settingsRepo, stockStore } = createMocks();
    (billRepo.create as any).mockImplementation(async (data: any) => {
      const b = { ...data, _id: 'bill-edit', createdAt: new Date(), updatedAt: new Date() };
      storedBills['bill-edit'] = b;
      return b;
    });
    (billRepo.findById as any).mockImplementation(async (id: string) => storedBills[id] || null);
    (billRepo.updateById as any).mockImplementation(async (id: string, patch: any) => {
      storedBills[id] = { ...storedBills[id], ...patch };
      return storedBills[id];
    });

    const service = new BillService(billRepo, variantRepo, stockMovementRepo, settingsRepo);

    const created = await service.createBill(
      {
        items: [
          {
            productId: 'prod-1',
            variantId: 'var-1',
            productName: 'Jerseys',
            variantLabel: 'L / Blue',
            quantity: 3,
            unitPrice: 400,
            itemDiscount: 0,
            isCustomItem: false,
          },
        ],
        billDiscount: 0,
        paymentMethod: 'CASH',
        paymentBreakdown: { cashAmount: 1200, upiAmount: 0, bankAmount: 0, careOfAmount: 0 },
      },
      'owner-1',
      'Owner 1'
    );

    expect(stockStore['var-1'].stockQty).toBe(7); // 10 - 3

    // Admin edits bill: reduces var-1 qty from 3 -> 1, adds var-2 qty 1, changes to SPLIT
    const edited = await service.updateBill(
      created._id,
      {
        items: [
          {
            productId: 'prod-1',
            variantId: 'var-1',
            productName: 'Jerseys',
            variantLabel: 'L / Blue',
            quantity: 1,
            unitPrice: 400,
            itemDiscount: 0,
            isCustomItem: false,
          },
          {
            productId: 'prod-2',
            variantId: 'var-2',
            productName: 'Football Boots',
            variantLabel: 'UK 8 / Black',
            quantity: 1,
            unitPrice: 1200,
            itemDiscount: 100,
            isCustomItem: false,
          },
        ],
        billDiscount: 0,
        paymentMethod: 'SPLIT',
        paymentBreakdown: { cashAmount: 1000, upiAmount: 500, bankAmount: 0, careOfAmount: 0 },
        customerName: 'Edited Customer',
      },
      'owner-1',
      'Owner 1'
    );

    expect(stockStore['var-1'].stockQty).toBe(9); // restored 2 back (7 + 2)
    expect(stockStore['var-2'].stockQty).toBe(0); // deducted 1 (1 - 1)
    expect(edited.grandTotal).toBe(1500);
    expect(edited.paymentMethod).toBe('SPLIT');
    expect(edited.paymentBreakdown.cashAmount).toBe(1000);
    expect(edited.paymentBreakdown.upiAmount).toBe(500);
    expect(edited.customerName).toBe('Edited Customer');
  });

  it('enforces MRP and minimum selling price range when variant has MRP set', async () => {
    const { billRepo, stockMovementRepo } = createMocks();
    const mrpVariantRepo = {
      findById: vi.fn(async () => ({
        _id: 'var-mrp',
        productId: 'prod-1',
        sku: 'SKU-MRP',
        variantLabel: 'Senior / L',
        attributes: {},
        costPrice: 500,
        mrp: 1000,
        sellingPrice: 850,
        stockQty: 10,
        damagedQty: 0,
        lowStockThreshold: 5,
        isActive: true,
        createdBy: 'owner-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      adjustStockAtomic: vi.fn(async () => ({
        _id: 'var-mrp',
        productId: 'prod-1',
        stockQty: 9,
      })),
    } as unknown as IVariantRepository;

    const service = new BillService(billRepo, mrpVariantRepo, stockMovementRepo);

    // Rejects selling below minimum selling price (800 < 850)
    await expect(
      service.createBill(
        {
          items: [
            {
              productId: 'prod-1',
              variantId: 'var-mrp',
              productName: 'Pro Boots',
              variantLabel: 'Senior / L',
              quantity: 1,
              unitPrice: 800,
              itemDiscount: 0,
              isCustomItem: false,
            },
          ],
          billDiscount: 0,
          paymentMethod: 'CASH',
          paymentBreakdown: { cashAmount: 800, upiAmount: 0, bankAmount: 0, careOfAmount: 0 },
        },
        'owner-1',
        'Owner 1'
      )
    ).rejects.toThrow(/minimum selling price/i);

    // Rejects billDiscount dropping net item price below minimum selling price (900 - 100 = 800 < 850)
    await expect(
      service.createBill(
        {
          items: [
            {
              productId: 'prod-1',
              variantId: 'var-mrp',
              productName: 'Pro Boots',
              variantLabel: 'Senior / L',
              quantity: 1,
              unitPrice: 900,
              itemDiscount: 0,
              isCustomItem: false,
            },
          ],
          billDiscount: 100,
          paymentMethod: 'CASH',
          paymentBreakdown: { cashAmount: 800, upiAmount: 0, bankAmount: 0, careOfAmount: 0 },
        },
        'owner-1',
        'Owner 1'
      )
    ).rejects.toThrow(/minimum selling price/i);

    // Allows selling between sellingPrice and MRP (e.g. 920)
    const bill = await service.createBill(
      {
        items: [
          {
            productId: 'prod-1',
            variantId: 'var-mrp',
            productName: 'Pro Boots',
            variantLabel: 'Senior / L',
            quantity: 1,
            unitPrice: 920,
            itemDiscount: 0,
            isCustomItem: false,
          },
        ],
        billDiscount: 0,
        paymentMethod: 'CASH',
        paymentBreakdown: { cashAmount: 920, upiAmount: 0, bankAmount: 0, careOfAmount: 0 },
      },
      'owner-1',
      'Owner 1'
    );
    expect(bill.grandTotal).toBe(920);
    expect(bill.totalProfit).toBe(420);
  });

  it('restores stock exactly once per item even when voidBill is called 3 times concurrently', async () => {
    const bootTrouserBagStore: Record<string, { stockQty: number; productId: string }> = {
      'var-boot': { stockQty: 5, productId: 'prod-boot' },
      'var-trouser': { stockQty: 4, productId: 'prod-trouser' },
      'var-bag': { stockQty: 3, productId: 'prod-bag' },
    };

    const billStore: Record<string, any> = {
      'bill-3items': {
        _id: 'bill-3items',
        billNumber: 'INV-0099',
        status: 'COMPLETED',
        items: [
          {
            productId: 'prod-boot',
            variantId: 'var-boot',
            productName: 'Boot',
            variantLabel: '8 / Black',
            quantity: 1,
            unitPrice: 1200,
            itemDiscount: 0,
            lineTotal: 1200,
            isCustomItem: false,
          },
          {
            productId: 'prod-trouser',
            variantId: 'var-trouser',
            productName: 'Trouser',
            variantLabel: 'L / Navy',
            quantity: 1,
            unitPrice: 700,
            itemDiscount: 0,
            lineTotal: 700,
            isCustomItem: false,
          },
          {
            productId: 'prod-bag',
            variantId: 'var-bag',
            productName: 'Bag',
            variantLabel: 'Standard',
            quantity: 1,
            unitPrice: 900,
            itemDiscount: 0,
            lineTotal: 900,
            isCustomItem: false,
          },
        ],
        subtotal: 2800,
        billDiscount: 0,
        grandTotal: 2800,
        paymentMethod: 'CASH',
        paymentBreakdown: { cashAmount: 2800, upiAmount: 0, bankAmount: 0, careOfAmount: 0 },
      },
    };

    const concurrentBillRepo = {
      findById: vi.fn(async (id: string) => {
        await Promise.resolve();
        return billStore[id] ?? null;
      }),
      claimForVoid: vi.fn(
        async (id: string, meta: { voidedBy: string; voidedAt: Date; voidReason: string }) => {
          const b = billStore[id];
          if (!b || b.status !== 'COMPLETED') return null;
          billStore[id] = { ...b, status: 'VOIDED', ...meta };
          return billStore[id];
        }
      ),
      updateById: vi.fn(),
    } as unknown as IBillRepository;

    const concurrentVariantRepo = {
      findById: vi.fn(async (id: string) => {
        const s = bootTrouserBagStore[id];
        return s ? { _id: id, productId: s.productId, stockQty: s.stockQty } : null;
      }),
      adjustStockAtomic: vi.fn(async (id: string, delta: number) => {
        const s = bootTrouserBagStore[id];
        if (!s) return null;
        s.stockQty += delta;
        return { _id: id, productId: s.productId, stockQty: s.stockQty };
      }),
    } as unknown as IVariantRepository;

    const stockMovementRepo = {
      create: vi.fn(async (d) => ({ ...d, _id: 'mov-x', createdAt: new Date() })),
    } as unknown as IStockMovementRepository;

    const service = new BillService(concurrentBillRepo, concurrentVariantRepo, stockMovementRepo);

    const results = await Promise.allSettled([
      service.voidBill('bill-3items', { reason: 'Wrong bill' }, 'admin-1', 'Rasheed'),
      service.voidBill('bill-3items', { reason: 'Wrong bill' }, 'admin-1', 'Rasheed'),
      service.voidBill('bill-3items', { reason: 'Wrong bill' }, 'admin-1', 'Rasheed'),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(2);
    expect(bootTrouserBagStore['var-boot'].stockQty).toBe(6); // 5 + 1 (not +3!)
    expect(bootTrouserBagStore['var-trouser'].stockQty).toBe(5); // 4 + 1 (not +3!)
    expect(bootTrouserBagStore['var-bag'].stockQty).toBe(4); // 3 + 1 (not +3!)
  });
});
