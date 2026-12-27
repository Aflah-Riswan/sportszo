import {
  IBillRepository,
  IExpenseRepository,
  IVariantRepository,
  ProfitSummaryFilter,
} from '../types/repository.types';
import { DailyTrendPoint, IAnalyticsService } from '../types/service.types';

function formatYmdIST(date: Date): string {
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  const ist = new Date(istMs);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export class AnalyticsService implements IAnalyticsService {
  constructor(
    private readonly billRepo: IBillRepository,
    private readonly variantRepo: IVariantRepository,
    private readonly expenseRepo: IExpenseRepository
  ) {}

  async getDashboardMetrics(startDate?: Date, endDate?: Date) {
    const now = new Date();

    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);

    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);
    const yesterdayEnd = new Date(todayEnd);
    yesterdayEnd.setDate(yesterdayEnd.getDate() - 1);

    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 6);

    // Determine chart window based on selected filter
    let chartStart = startDate ? new Date(startDate) : new Date(weekStart);
    let chartEnd = endDate ? new Date(endDate) : new Date(todayEnd);
    chartStart.setHours(0, 0, 0, 0);
    chartEnd.setHours(23, 59, 59, 999);

    const daySpan = Math.round((chartEnd.getTime() - chartStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    // If single day (e.g., Today / Yesterday), show 7-day context ending on chartEnd so chart stays rich
    if (daySpan <= 1) {
      chartStart = new Date(chartEnd);
      chartStart.setDate(chartEnd.getDate() - 6);
      chartStart.setHours(0, 0, 0, 0);
    } else if (daySpan > 31) {
      chartStart = new Date(chartEnd);
      chartStart.setDate(chartEnd.getDate() - 30);
      chartStart.setHours(0, 0, 0, 0);
    }

    const [
      todaySummary,
      yesterdaySummary,
      thisWeekSummary,
      periodSummary,
      todayExpense,
      yesterdayExpense,
      thisWeekExpense,
      totalExpense,
      dailySales,
      dailyExpenses,
      lowStockItems,
      topProducts,
      ownerWiseSales,
      pendingInstallments,
      sellerPayables,
      damagedVariants,
    ] = await Promise.all([
      this.billRepo.getPaymentSummary({ startDate: todayStart, endDate: todayEnd }),
      this.billRepo.getPaymentSummary({ startDate: yesterdayStart, endDate: yesterdayEnd }),
      this.billRepo.getPaymentSummary({ startDate: weekStart, endDate: todayEnd }),
      this.billRepo.getPaymentSummary({ startDate, endDate }),
      this.expenseRepo.getExpenseSummary({ startDate: todayStart, endDate: todayEnd }),
      this.expenseRepo.getExpenseSummary({ startDate: yesterdayStart, endDate: yesterdayEnd }),
      this.expenseRepo.getExpenseSummary({ startDate: weekStart, endDate: todayEnd }),
      this.expenseRepo.getExpenseSummary({ startDate, endDate }),
      this.billRepo.getDailySalesTrend(chartStart, chartEnd),
      this.expenseRepo.getDailyExpenseTrend(chartStart, chartEnd),
      this.variantRepo.findLowStock(25),
      this.billRepo.getTopSellingProducts(startDate, endDate, 8),
      this.billRepo.getOwnerWiseSales(startDate, endDate),
      this.expenseRepo.findPendingInstallments(20),
      this.expenseRepo.getSellerPayablesSummary(false),
      this.variantRepo.findDamagedVariants(25),
    ]);

    const salesMap = new Map(dailySales.map((d) => [d.date, d]));
    const expenseMap = new Map(dailyExpenses.map((d) => [d.date, d.expenseTotal]));

    const totalChartDays =
      Math.round((chartEnd.getTime() - chartStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    const weeklyTrend: DailyTrendPoint[] = [];
    for (let i = 0; i < totalChartDays; i++) {
      const day = new Date(chartStart);
      day.setDate(chartStart.getDate() + i);
      const ymd = formatYmdIST(day);
      const s = salesMap.get(ymd);
      weeklyTrend.push({
        date: ymd,
        label:
          totalChartDays <= 10
            ? day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })
            : day.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        salesTotal: s?.salesTotal ?? 0,
        profitTotal: s?.profitTotal ?? 0,
        expenseTotal: expenseMap.get(ymd) ?? 0,
        cashTotal: s?.cashTotal ?? 0,
        upiTotal: s?.upiTotal ?? 0,
        bankTotal: s?.bankTotal ?? 0,
        billCount: s?.billCount ?? 0,
      });
    }

    const totalDamagedUnits = damagedVariants.reduce(
      (sum, v) => sum + (v.damagedQty ?? 0),
      0
    );

    return {
      todaySummary,
      yesterdaySummary,
      thisWeekSummary,
      periodSummary,
      todayExpense,
      yesterdayExpense,
      thisWeekExpense,
      totalExpense,
      weeklyTrend,
      lowStockCount: lowStockItems.length,
      lowStockItems,
      topProducts,
      ownerWiseSales,
      pendingInstallments,
      sellerPayables,
      damagedSummary: {
        totalDamagedUnits,
        damagedVariants,
      },
    };
  }

  async getProfitSummary(filter: ProfitSummaryFilter) {
    const [periodSummary, expenseSummary, items] = await Promise.all([
      this.billRepo.getPaymentSummary({
        startDate: filter.startDate,
        endDate: filter.endDate,
      }),
      this.expenseRepo.getExpenseSummary({
        startDate: filter.startDate,
        endDate: filter.endDate,
      }),
      this.billRepo.getItemProfitBreakdown(filter),
    ]);

    const itemSummary = items.reduce(
      (acc, row) => ({
        qtySold: acc.qtySold + row.qtySold,
        itemSales: acc.itemSales + row.totalSales,
        itemCost: acc.itemCost + row.totalCost,
        itemDiscount: acc.itemDiscount + row.totalDiscount,
        itemProfit: acc.itemProfit + row.totalProfit,
        billCount: Math.max(acc.billCount, row.billCount),
      }),
      {
        qtySold: 0,
        itemSales: 0,
        itemCost: 0,
        itemDiscount: 0,
        itemProfit: 0,
        billCount: 0,
      }
    );

    return {
      periodSummary,
      expenseSummary,
      itemSummary,
      items,
    };
  }
}
