import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  Calendar,
  IndianRupee,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { SalesExpenseChart } from '../components/dashboard/SalesExpenseChart';
import { analyticsApi } from '../services/analytics.service';
import { DashboardMetrics } from '../types';
import { formatINR } from '../utils/format';

type PeriodPreset = 'today' | 'yesterday' | 'week' | 'month' | 'all' | 'custom';

function toYmd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getPresetDates(preset: Exclude<PeriodPreset, 'custom'>): {
  startDate?: string;
  endDate?: string;
} {
  const now = new Date();
  if (preset === 'today') {
    const today = toYmd(now);
    return { startDate: today, endDate: today };
  }
  if (preset === 'yesterday') {
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    const ymd = toYmd(y);
    return { startDate: ymd, endDate: ymd };
  }
  if (preset === 'week') {
    const w = new Date(now);
    w.setDate(now.getDate() - 6);
    return { startDate: toYmd(w), endDate: toYmd(now) };
  }
  if (preset === 'month') {
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    return { startDate: toYmd(first), endDate: toYmd(now) };
  }
  return {};
}

const PRESET_TABS: Array<{ id: Exclude<PeriodPreset, 'custom'>; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'week', label: 'Last 7 Days' },
  { id: 'month', label: 'This Month' },
  { id: 'all', label: 'All Time' },
];

export const DashboardPage: React.FC = () => {
  const [preset, setPreset] = useState<PeriodPreset>('week');
  const [startDate, setStartDate] = useState(() => getPresetDates('week').startDate || '');
  const [endDate, setEndDate] = useState(() => getPresetDates('week').endDate || '');
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMetrics = useCallback(async (s?: string, e?: string) => {
    setLoading(true);
    try {
      const data = await analyticsApi.getDashboard(s || undefined, e || undefined);
      setMetrics(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetrics(startDate, endDate);
  }, [loadMetrics, startDate, endDate]);

  const handlePresetSelect = (next: Exclude<PeriodPreset, 'custom'>) => {
    setPreset(next);
    const range = getPresetDates(next);
    setStartDate(range.startDate || '');
    setEndDate(range.endDate || '');
  };

  if (loading && !metrics) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-32 rounded-3xl bg-slate-200 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-3xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  if (!metrics) return null;

  const netBalance = metrics.periodSummary.grandTotal - metrics.totalExpense.totalAmount;
  const totalProfit = metrics.periodSummary.totalProfit ?? 0;
  const totalCost = metrics.periodSummary.totalCost ?? 0;
  const profitMarginPct =
    metrics.periodSummary.grandTotal > 0
      ? Math.round((totalProfit / metrics.periodSummary.grandTotal) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Header + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl max-sm:text-xl font-extrabold tracking-tight text-slate-900">
            Shop Dashboard
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Choose a time filter below to view sales, expenditure &amp; trends
          </p>
        </div>

        <div className="flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-2 max-sm:w-full">
          <Link
            to="/pos"
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors max-sm:text-center"
          >
            + Create a Bill
          </Link>
          <Link
            to="/expenses"
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs sm:text-sm font-bold transition-colors max-sm:text-center"
          >
            + Add Expense
          </Link>
        </div>
      </div>

      {/* Period Filter Bar */}
      <div className="bg-white p-3.5 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:no-scrollbar max-sm:w-full">
          {PRESET_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handlePresetSelect(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all max-sm:shrink-0 ${
                preset === tab.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs max-sm:grid max-sm:grid-cols-[1fr_auto_1fr] max-sm:w-full">
          <Calendar className="w-4 h-4 text-slate-400 hidden sm:block" />
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setPreset('custom');
              setStartDate(e.target.value);
            }}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-medium max-sm:w-full"
          />
          <span className="text-slate-400 font-semibold text-center">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setPreset('custom');
              setEndDate(e.target.value);
            }}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-medium max-sm:w-full"
          />
        </div>
      </div>

      {/* 4-Card Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 max-sm:grid-cols-2 max-sm:gap-2.5">
        <div className="bg-gradient-to-br from-sky-50 via-white to-indigo-50 p-5 max-sm:p-3.5 rounded-3xl max-sm:rounded-2xl border border-sky-200/80 shadow-xs">
          <div className="flex items-center justify-between text-sky-800">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide">
              Total Sales
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <IndianRupee className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p className="text-3xl max-sm:text-xl font-extrabold text-sky-900 mt-2 max-sm:mt-1.5">
            {formatINR(metrics.periodSummary.grandTotal)}
          </p>
          <p className="text-xs max-sm:text-[10.5px] text-slate-600 mt-1.5 max-sm:mt-1">
            {metrics.periodSummary.billCount} bill(s) • Hand Cash{' '}
            <span className="font-semibold text-teal-700">
              {formatINR(metrics.periodSummary.totalCash)}
            </span>{' '}
            • QR Code{' '}
            <span className="font-semibold text-violet-700">
              {formatINR(metrics.periodSummary.totalUpi)}
            </span>
            {(metrics.periodSummary.totalCareOf ?? 0) > 0 && (
              <>
                {' '}
                • Care Of{' '}
                <span className="font-semibold text-amber-700">
                  {formatINR(metrics.periodSummary.totalCareOf)}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-5 max-sm:p-3.5 rounded-3xl max-sm:rounded-2xl border border-emerald-200/80 shadow-xs">
          <div className="flex items-center justify-between text-emerald-800">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide">
              Total Profit
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p
            className={`text-3xl max-sm:text-xl font-extrabold mt-2 max-sm:mt-1.5 ${
              totalProfit >= 0 ? 'text-emerald-800' : 'text-rose-700'
            }`}
          >
            {formatINR(totalProfit)}
          </p>
          <p className="text-xs max-sm:text-[10.5px] text-slate-600 mt-1.5 max-sm:mt-1">
            Item Cost <span className="font-semibold text-slate-800">{formatINR(totalCost)}</span> •{' '}
            <span className="font-semibold text-emerald-700">{profitMarginPct}% margin</span>
          </p>
        </div>

        <div className="bg-gradient-to-br from-rose-50 via-white to-amber-50/40 p-5 max-sm:p-3.5 rounded-3xl max-sm:rounded-2xl border border-rose-200/80 shadow-xs">
          <div className="flex items-center justify-between text-rose-800">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide">
              Total Expenditure
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
              <ArrowDownRight className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p className="text-3xl max-sm:text-xl font-extrabold text-rose-900 mt-2 max-sm:mt-1.5">
            {formatINR(metrics.totalExpense.totalAmount)}
          </p>
          <p className="text-xs max-sm:text-[10.5px] text-slate-600 mt-1.5 max-sm:mt-1">
            {metrics.totalExpense.expenseCount} purchase(s) • Hand Cash{' '}
            {formatINR(metrics.totalExpense.cashAmount)} • QR Code{' '}
            {formatINR(metrics.totalExpense.upiAmount)}
          </p>
        </div>

        <div className="bg-gradient-to-br from-teal-50 via-white to-emerald-50/60 p-5 max-sm:p-3.5 rounded-3xl max-sm:rounded-2xl border border-teal-200/80 shadow-xs">
          <div className="flex items-center justify-between text-teal-800">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide">
              Net Cash Balance
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p
            className={`text-3xl max-sm:text-xl font-extrabold mt-2 max-sm:mt-1.5 ${
              netBalance >= 0 ? 'text-teal-800' : 'text-rose-700'
            }`}
          >
            {formatINR(netBalance)}
          </p>
          <p className="text-xs max-sm:text-[10.5px] text-slate-600 mt-1.5 max-sm:mt-1">
            Sales minus Stock Expenditure
          </p>
        </div>
      </div>

      {/* Interactive Sales vs Expenditure Graph & Payment Mode Donut */}
      <SalesExpenseChart
        weeklyTrend={metrics.weeklyTrend}
        periodSummary={metrics.periodSummary}
        chartSubtitle={
          preset === 'today' || preset === 'yesterday'
            ? 'Showing 7-day trend context leading up to selected day'
            : 'Daily sales vs expenditure for the selected filter'
        }
      />

      {/* Owner-wise Sales & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" />
            <h3 className="font-extrabold text-slate-900">Owner-Wise Sales</h3>
          </div>
          {metrics.ownerWiseSales.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">No sales in this period.</p>
          ) : (
            <div className="space-y-2.5">
              {metrics.ownerWiseSales.map((row) => (
                <div
                  key={row.ownerId}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-wrap justify-between items-center gap-2"
                >
                  <div>
                    <p className="font-bold text-sm text-slate-900">{row.ownerName}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {row.billCount} bills • Hand Cash {formatINR(row.cashTotal)} • QR Code{' '}
                      {formatINR(row.upiTotal)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-extrabold text-indigo-700 text-base block">
                      {formatINR(row.totalSales)}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700">
                      Profit: {formatINR(row.totalProfit ?? 0)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <h3 className="font-extrabold text-slate-900">
                Low Stock Alerts ({metrics.lowStockCount})
              </h3>
            </div>
            <Link to="/inventory" className="text-xs font-bold text-indigo-600 hover:underline">
              Manage Stock →
            </Link>
          </div>

          {metrics.lowStockItems.length === 0 ? (
            <p className="text-sm text-emerald-700 py-4">All items have healthy stock levels.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {metrics.lowStockItems.map((v) => (
                <div
                  key={v._id}
                  className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex justify-between items-center"
                >
                  <div>
                    <p className="font-bold text-sm text-slate-900">
                      {v.product?.name || 'Product'}
                    </p>
                    <p className="text-xs text-slate-600">{v.variantLabel}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-rose-100 text-rose-800 text-xs font-bold">
                    {v.stockQty} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top Selling Products */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-3">
        <h3 className="font-extrabold text-slate-900">Top Selling Products</h3>
        {metrics.topProducts.length === 0 ? (
          <p className="text-sm text-slate-500">No product sales in this period.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {metrics.topProducts.map((tp, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5"
              >
                <p className="font-bold text-sm text-slate-900 truncate">{tp.productName}</p>
                <p className="text-xs text-slate-500 truncate">{tp.variantLabel}</p>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-xs">
                  <span className="font-semibold text-slate-700">{tp.totalQty} sold</span>
                  <div className="text-right">
                    <span className="font-extrabold text-indigo-700 block">
                      {formatINR(tp.totalRevenue)}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700">
                      Profit {formatINR(tp.totalProfit ?? 0)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
