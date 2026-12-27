import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  BadgeIndianRupee,
  Calendar,
  Clock3,
  IndianRupee,
  PackageCheck,
  Receipt,
  Search,
  ShoppingBag,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDebounce } from '../hooks/useDebounce';
import { analyticsApi } from '../services/analytics.service';
import { inventoryApi } from '../services/inventory.service';
import { Category, Product, ProfitSummaryReport } from '../types';
import { formatDateTime, formatINR } from '../utils/format';

type PeriodPreset = 'today' | 'yesterday' | 'week' | 'month' | 'all' | 'custom';
type SortBy = 'recent' | 'oldest' | 'sales' | 'profit' | 'qty';

function toYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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

export const ProfitSummaryPage: React.FC = () => {
  const [preset, setPreset] = useState<PeriodPreset>('month');
  const [startDate, setStartDate] = useState(() => getPresetDates('month').startDate || '');
  const [endDate, setEndDate] = useState(() => getPresetDates('month').endDate || '');
  const [categoryId, setCategoryId] = useState('');
  const [productId, setProductId] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 220);
  const [sortBy, setSortBy] = useState<SortBy>('recent');

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [report, setReport] = useState<ProfitSummaryReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      inventoryApi.getCategories(true).catch(() => [] as Category[]),
      inventoryApi.getProducts({ limit: 200 }).then((r) => r.items).catch(() => [] as Product[]),
    ]).then(([cats, prods]) => {
      setCategories(cats);
      setProducts(prods);
    });
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const data = await analyticsApi.getProfitSummary({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        categoryId: categoryId || undefined,
        productId: productId || undefined,
        search: debouncedSearch || undefined,
      });
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, categoryId, productId, debouncedSearch]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handlePresetSelect = (next: Exclude<PeriodPreset, 'custom'>) => {
    setPreset(next);
    const range = getPresetDates(next);
    setStartDate(range.startDate || '');
    setEndDate(range.endDate || '');
  };

  const filteredProductOptions = useMemo(() => {
    if (!categoryId) return products;
    return products.filter((p) => p.categoryId === categoryId);
  }, [products, categoryId]);

  const sortedItems = useMemo(() => {
    if (!report) return [];
    const copy = [...report.items];
    if (sortBy === 'recent') {
      copy.sort((a, b) => {
        const ta = a.lastSoldAt ? new Date(a.lastSoldAt).getTime() : 0;
        const tb = b.lastSoldAt ? new Date(b.lastSoldAt).getTime() : 0;
        return tb - ta;
      });
    } else if (sortBy === 'oldest') {
      copy.sort((a, b) => {
        const ta = a.firstSoldAt ? new Date(a.firstSoldAt).getTime() : 0;
        const tb = b.firstSoldAt ? new Date(b.firstSoldAt).getTime() : 0;
        return ta - tb;
      });
    } else if (sortBy === 'sales') {
      copy.sort((a, b) => b.totalSales - a.totalSales);
    } else if (sortBy === 'qty') {
      copy.sort((a, b) => b.qtySold - a.qtySold);
    } else {
      copy.sort((a, b) => b.totalProfit - a.totalProfit);
    }
    return copy;
  }, [report, sortBy]);

  const hasItemFilter = Boolean(categoryId || productId || debouncedSearch.trim());

  const totalSales = report?.periodSummary.grandTotal ?? 0;
  const costOfSoldItems = report?.periodSummary.totalCost ?? 0;
  const saleProfit = report?.periodSummary.totalProfit ?? 0;
  const stockExpense = report?.expenseSummary.stockPurchaseAmount ?? 0;
  const otherExpense = report?.expenseSummary.shopExpenseAmount ?? 0;
  const totalExpense = report?.expenseSummary.totalAmount ?? 0;
  const totalProfit = saleProfit - otherExpense;
  const totalCashInHand = totalSales - totalExpense;
  const careOfPending = report?.periodSummary.totalCareOf ?? 0;
  const careOfBillCount = report?.periodSummary.careOfBillCount ?? 0;

  const filteredMarginPct =
    report && report.itemSummary.itemSales > 0
      ? Math.round((report.itemSummary.itemProfit / report.itemSummary.itemSales) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl max-sm:text-xl font-extrabold tracking-tight text-slate-900">
            Profit Summary
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Filter by date, category, or item to inspect sales, cost of sold items, expenses &amp; profit
          </p>
        </div>

        <Link
          to="/dashboard"
          className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs sm:text-sm font-bold text-slate-700"
        >
          ← Back to Dashboard
        </Link>
      </div>

      {/* Filters Card */}
      <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:no-scrollbar max-sm:w-full">
            {PRESET_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => handlePresetSelect(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all max-sm:shrink-0 ${
                  preset === tab.id
                    ? 'bg-emerald-600 text-white shadow-sm'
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

        {/* Item Search + Product Select + Sort */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item, variant, or SKU..."
              className="w-full pl-10 pr-8 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-400 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-medium"
          >
            <option value="">All Items ({filteredProductOptions.length})</option>
            {filteredProductOptions.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-medium"
          >
            <option value="recent">Sort: Order of Sales (Latest First)</option>
            <option value="oldest">Sort: Order of Sales (Oldest First)</option>
            <option value="sales">Sort: Highest Sales</option>
            <option value="profit">Sort: Highest Profit</option>
            <option value="qty">Sort: Most Units Sold</option>
          </select>
        </div>

        {/* Clickable Category Filter Buttons */}
        {categories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => {
                setCategoryId('');
                setProductId('');
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                categoryId === ''
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => {
              const active = categoryId === cat._id;
              return (
                <button
                  key={cat._id}
                  type="button"
                  onClick={() => {
                    setCategoryId(active ? '' : cat._id);
                    setProductId('');
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Period Financial Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 max-sm:gap-2.5">
        <div className="bg-white p-4 rounded-2xl border border-sky-200 shadow-xs">
          <div className="flex items-center justify-between text-sky-800 text-[11px] font-bold uppercase">
            <span>Total Sales</span>
            <IndianRupee className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-sky-950 mt-1">
            {formatINR(totalSales)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {report?.periodSummary.billCount ?? 0} paid bill(s)
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-700 text-[11px] font-bold uppercase">
            <span>Cost of Sold Items</span>
            <PackageCheck className="w-4 h-4 text-slate-600" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
            {formatINR(costOfSoldItems)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Purchase cost of billed items</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs">
          <div className="flex items-center justify-between text-emerald-800 text-[11px] font-bold uppercase">
            <span>Total Sales Profit</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p
            className={`text-xl sm:text-2xl font-extrabold mt-1 ${
              saleProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatINR(saleProfit)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Total Sales − Cost of Sold Items</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-orange-200 shadow-xs">
          <div className="flex items-center justify-between text-orange-800 text-[11px] font-bold uppercase">
            <span>Total Stock Expense</span>
            <ShoppingBag className="w-4 h-4 text-orange-600" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-orange-900 mt-1">
            {formatINR(stockExpense)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {report?.expenseSummary.stockPurchaseCount ?? 0} purchase bill(s) paid
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-fuchsia-200 shadow-xs">
          <div className="flex items-center justify-between text-fuchsia-800 text-[11px] font-bold uppercase">
            <span>Other Expenditure</span>
            <Receipt className="w-4 h-4 text-fuchsia-600" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-fuchsia-950 mt-1">
            {formatINR(otherExpense)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Electricity, Rent, Salary, Sponsorship &amp; Other
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-xs">
          <div className="flex items-center justify-between text-rose-800 text-[11px] font-bold uppercase">
            <span>Total Expense</span>
            <ArrowDownRight className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-rose-900 mt-1">
            {formatINR(totalExpense)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Stock + Other Expenditure</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-indigo-200 shadow-xs">
          <div className="flex items-center justify-between text-indigo-800 text-[11px] font-bold uppercase">
            <span>Total Profit</span>
            <BadgeIndianRupee className="w-4 h-4 text-indigo-600" />
          </div>
          <p
            className={`text-xl sm:text-2xl font-extrabold mt-1 ${
              totalProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatINR(totalProfit)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Sale Profit − Other Expenditure</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-teal-200 shadow-xs">
          <div className="flex items-center justify-between text-teal-800 text-[11px] font-bold uppercase">
            <span>Total Cash (In Hand)</span>
            <Wallet className="w-4 h-4 text-teal-600" />
          </div>
          <p
            className={`text-xl sm:text-2xl font-extrabold mt-1 ${
              totalCashInHand >= 0 ? 'text-teal-800' : 'text-rose-700'
            }`}
          >
            {formatINR(totalCashInHand)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Total Sales − Total Expense</p>
        </div>

        <Link
          to="/sales?paymentMethod=CARE_OF"
          className="bg-amber-50/70 hover:bg-amber-50 p-4 rounded-2xl border border-amber-300 shadow-xs block max-sm:col-span-2"
        >
          <div className="flex items-center justify-between text-amber-900 text-[11px] font-bold uppercase">
            <span>Care Of Pending</span>
            <Clock3 className="w-4 h-4 text-amber-700" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-amber-950 mt-1">
            {formatINR(careOfPending)}
          </p>
          <p className="text-[11px] text-amber-800 mt-0.5">
            {careOfBillCount} bill(s) • Excluded from Sales until paid →
          </p>
        </Link>
      </div>

      {/* Filtered Items Totals Strip */}
      {hasItemFilter && report && (
        <div className="bg-gradient-to-r from-indigo-600 to-emerald-600 text-white rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase text-white/80">
              Filtered Items Summary ({sortedItems.length} variant(s))
            </p>
            <p className="text-sm font-bold mt-0.5">
              {report.itemSummary.qtySold} units sold
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <div>
              <span className="text-white/75 text-xs block">Item Sales</span>
              <span className="font-extrabold">{formatINR(report.itemSummary.itemSales)}</span>
            </div>
            <div>
              <span className="text-white/75 text-xs block">Item Cost</span>
              <span className="font-extrabold">{formatINR(report.itemSummary.itemCost)}</span>
            </div>
            <div>
              <span className="text-white/75 text-xs block">Discounts Given</span>
              <span className="font-extrabold">{formatINR(report.itemSummary.itemDiscount)}</span>
            </div>
            <div>
              <span className="text-white/75 text-xs block">Item Profit</span>
              <span className="font-extrabold">
                {formatINR(report.itemSummary.itemProfit)} ({filteredMarginPct}%)
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Item-wise Profit Breakdown */}
      <div className="bg-white rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div>
            <h3 className="font-extrabold text-slate-900">Item-Wise Profit Breakdown</h3>
            <p className="text-xs text-slate-500">
              Exact revenue, purchase cost, discount, and net item profit across paid bills
            </p>
          </div>
          <span className="text-xs font-bold text-slate-500">
            {sortedItems.length} item(s)
          </span>
        </div>

        {loading ? (
          <div className="p-5 space-y-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : sortedItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No sold items found for the selected date &amp; item filter.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
                  <tr>
                    <th className="text-left px-5 py-3 font-bold">Product &amp; Variant</th>
                    <th className="text-left px-3 py-3 font-bold">Category</th>
                    <th className="text-right px-3 py-3 font-bold">Qty Sold</th>
                    <th className="text-right px-3 py-3 font-bold">Sales</th>
                    <th className="text-right px-3 py-3 font-bold">Discount</th>
                    <th className="text-right px-3 py-3 font-bold">Item Cost</th>
                    <th className="text-right px-3 py-3 font-bold">Profit</th>
                    <th className="text-right px-5 py-3 font-bold">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedItems.map((row, idx) => {
                    const marginPct =
                      row.totalSales > 0
                        ? Math.round((row.totalProfit / row.totalSales) * 100)
                        : 0;
                    return (
                      <tr key={`${row.variantId || row.productName}-${idx}`} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <p className="font-bold text-slate-900">{row.productName}</p>
                          <p className="text-xs text-slate-500">
                            {row.variantLabel} • {row.billCount} bill(s)
                            {row.lastSoldAt ? ` • Last sold ${formatDateTime(row.lastSoldAt)}` : ''}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                            {row.categoryName}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-bold text-slate-800">
                          {row.qtySold}
                        </td>
                        <td className="px-3 py-3 text-right font-bold text-sky-800">
                          {formatINR(row.totalSales)}
                        </td>
                        <td className="px-3 py-3 text-right text-rose-600 font-semibold">
                          {row.totalDiscount > 0 ? `-${formatINR(row.totalDiscount)}` : '—'}
                        </td>
                        <td className="px-3 py-3 text-right text-slate-600">
                          {formatINR(row.totalCost)}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-extrabold ${
                            row.totalProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {row.totalProfit >= 0 ? '+' : ''}
                          {formatINR(row.totalProfit)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                              marginPct >= 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {marginPct}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {sortedItems.map((row, idx) => {
                const marginPct =
                  row.totalSales > 0 ? Math.round((row.totalProfit / row.totalSales) * 100) : 0;
                return (
                  <div key={`${row.variantId || row.productName}-m-${idx}`} className="p-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 truncate">{row.productName}</p>
                        <p className="text-[11px] text-slate-500">
                          {row.variantLabel} • {row.categoryName} • Qty {row.qtySold}
                          {row.lastSoldAt ? ` • ${formatDateTime(row.lastSoldAt)}` : ''}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-extrabold shrink-0 ${
                          row.totalProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {row.totalProfit >= 0 ? '+' : ''}
                        {formatINR(row.totalProfit)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span>Sales: <strong>{formatINR(row.totalSales)}</strong></span>
                      {row.totalDiscount > 0 && (
                        <span className="text-rose-600 font-semibold">
                          Disc: -{formatINR(row.totalDiscount)}
                        </span>
                      )}
                      <span>Cost: <strong>{formatINR(row.totalCost)}</strong></span>
                      <span className="font-bold text-emerald-700">{marginPct}% margin</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
