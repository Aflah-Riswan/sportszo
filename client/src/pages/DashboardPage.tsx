import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  BadgeIndianRupee,
  Building2,
  Calendar,
  Clock3,
  CreditCard,
  IndianRupee,
  PackageCheck,
  PackageX,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { SalesExpenseChart } from '../components/dashboard/SalesExpenseChart';
import { analyticsApi } from '../services/analytics.service';
import { expenseApi } from '../services/expense.service';
import { DashboardMetrics, Expense } from '../types';
import { formatDateOnly, formatINR } from '../utils/format';

type PeriodPreset = 'today' | 'yesterday' | 'week' | 'month' | 'all' | 'custom';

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

export const DashboardPage: React.FC = () => {
  const [preset, setPreset] = useState<PeriodPreset>('week');
  const [startDate, setStartDate] = useState(() => getPresetDates('week').startDate || '');
  const [endDate, setEndDate] = useState(() => getPresetDates('week').endDate || '');
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  const [payingInstallment, setPayingInstallment] = useState<Expense | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'CASH' | 'UPI'>('CASH');
  const [payNote, setPayNote] = useState('');
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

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

  const openQuickPay = (exp: Expense) => {
    const rem =
      exp.remainingAmount !== undefined
        ? exp.remainingAmount
        : Math.max(0, (exp.totalAmount ?? exp.amount) - (exp.paidAmount ?? exp.amount));
    setPayingInstallment(exp);
    setPayAmount(String(rem));
    setPayMode('CASH');
    setPayNote('');
    setPayError(null);
  };

  const handleQuickPaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInstallment) return;
    setPayError(null);
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError('Please enter a valid payment amount');
      return;
    }
    setPayBusy(true);
    try {
      await expenseApi.addPayment(payingInstallment._id, {
        amount: amt,
        paymentMethod: payMode,
        note: payNote.trim() || undefined,
      });
      setPayingInstallment(null);
      await loadMetrics(startDate, endDate);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setPayBusy(false);
    }
  };

  if (loading && !metrics) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-32 rounded-3xl bg-slate-200 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-3xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  if (!metrics) return null;

  const totalExpensePaid = metrics.totalExpense.totalAmount ?? 0;
  const stockPurchasePaid = metrics.totalExpense.stockPurchaseAmount ?? 0;
  const stockBilledAmount = metrics.totalExpense.stockBilledAmount ?? stockPurchasePaid;
  const stockPurchaseCount = metrics.totalExpense.stockPurchaseCount ?? 0;
  const otherExpenses = metrics.totalExpense.shopExpenseAmount ?? 0;
  const otherExpenseCount = metrics.totalExpense.shopExpenseCount ?? 0;
  const totalCashInHand = metrics.periodSummary.grandTotal - totalExpensePaid;
  const saleProfit = metrics.periodSummary.totalProfit ?? 0;
  const totalCost = metrics.periodSummary.totalCost ?? 0;
  const totalProfit = saleProfit - otherExpenses;
  const careOfPending = metrics.periodSummary.totalCareOf ?? 0;
  const careOfBillCount = metrics.periodSummary.careOfBillCount ?? 0;
  const profitMarginPct =
    metrics.periodSummary.grandTotal > 0
      ? Math.round((saleProfit / metrics.periodSummary.grandTotal) * 100)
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
            to="/profit-summary"
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors max-sm:text-center max-sm:col-span-2"
          >
            Profit Summary
          </Link>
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

      {/* 9-Card Summary Grid (every metric shown separately) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-sm:grid-cols-2 max-sm:gap-2.5">
        {/* 1. Total Sales (Care Of Pending excluded) */}
        <div className="bg-gradient-to-br from-sky-50 via-white to-indigo-50 p-5 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-sky-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-sky-800">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide leading-tight">
              Total Sales
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <IndianRupee className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p className="text-3xl max-sm:text-lg font-extrabold text-sky-900 mt-2 max-sm:mt-1 truncate">
            {formatINR(metrics.periodSummary.grandTotal)}
          </p>
          <p className="text-xs max-sm:text-[10px] text-slate-600 mt-1.5 max-sm:mt-1 leading-snug">
            {metrics.periodSummary.billCount} paid bill(s) • Cash{' '}
            <span className="font-semibold text-teal-700">
              {formatINR(metrics.periodSummary.totalCash)}
            </span>{' '}
            • QR{' '}
            <span className="font-semibold text-violet-700">
              {formatINR(metrics.periodSummary.totalUpi)}
            </span>
          </p>
        </div>

        {/* 2. Cost of Sold Items */}
        <div className="bg-gradient-to-br from-slate-50 via-white to-zinc-100/70 p-5 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-slate-200 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-slate-700">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide leading-tight">
              Cost of Sold Items
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-slate-200/80 text-slate-700 flex items-center justify-center shrink-0">
              <PackageCheck className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p className="text-3xl max-sm:text-lg font-extrabold text-slate-900 mt-2 max-sm:mt-1 truncate">
            {formatINR(totalCost)}
          </p>
          <p className="text-xs max-sm:text-[10px] text-slate-600 mt-1.5 max-sm:mt-1 leading-snug">
            Purchase cost of items in {metrics.periodSummary.billCount} paid bill(s)
          </p>
        </div>

        {/* 3. Total Sales Profit */}
        <div className="bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-5 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-emerald-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-emerald-800">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide leading-tight">
              Total Sales Profit
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p
            className={`text-3xl max-sm:text-lg font-extrabold mt-2 max-sm:mt-1 truncate ${
              saleProfit >= 0 ? 'text-emerald-800' : 'text-rose-700'
            }`}
          >
            {formatINR(saleProfit)}
          </p>
          <p className="text-xs max-sm:text-[10px] text-slate-600 mt-1.5 max-sm:mt-1 leading-snug">
            Total Sales − Cost of Sold Items •{' '}
            <span className="font-semibold text-emerald-700">{profitMarginPct}% margin</span>
          </p>
        </div>

        {/* 4. Total Stock Expense */}
        <Link
          to="/expenses"
          className="bg-gradient-to-br from-orange-50 via-white to-amber-50/70 p-5 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-orange-200/80 shadow-xs hover:shadow-md transition-shadow min-w-0 block"
        >
          <div className="flex items-center justify-between gap-1 text-orange-800">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide leading-tight">
              Total Stock Expense
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p className="text-3xl max-sm:text-lg font-extrabold text-orange-950 mt-2 max-sm:mt-1 truncate">
            {formatINR(stockPurchasePaid)}
          </p>
          <p className="text-xs max-sm:text-[10px] text-slate-600 mt-1.5 max-sm:mt-1 leading-snug">
            {stockPurchaseCount} purchase bill(s) paid
            {stockBilledAmount > stockPurchasePaid
              ? ` • Billed ${formatINR(stockBilledAmount)}`
              : ''}
          </p>
        </Link>

        {/* 5. Other Expenditure */}
        <Link
          to="/shop-expenses"
          className="bg-gradient-to-br from-fuchsia-50 via-white to-purple-50/70 p-5 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-fuchsia-200/80 shadow-xs hover:shadow-md transition-shadow min-w-0 block"
        >
          <div className="flex items-center justify-between gap-1 text-fuchsia-800">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide leading-tight">
              Other Expenditure
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-fuchsia-100 text-fuchsia-700 flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p className="text-3xl max-sm:text-lg font-extrabold text-fuchsia-950 mt-2 max-sm:mt-1 truncate">
            {formatINR(otherExpenses)}
          </p>
          <p className="text-xs max-sm:text-[10px] text-slate-600 mt-1.5 max-sm:mt-1 leading-snug">
            {otherExpenseCount} entry(s) • Rent, Power, Salary, Sponsor
          </p>
        </Link>

        {/* 6. Total Expense (Stock + Other) */}
        <div className="bg-gradient-to-br from-rose-50 via-white to-amber-50/40 p-5 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-rose-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-rose-800">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide leading-tight">
              Total Expense
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
              <ArrowDownRight className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p className="text-3xl max-sm:text-lg font-extrabold text-rose-900 mt-2 max-sm:mt-1 truncate">
            {formatINR(totalExpensePaid)}
          </p>
          <p className="text-xs max-sm:text-[10px] text-slate-600 mt-1.5 max-sm:mt-1 leading-snug">
            Stock {formatINR(stockPurchasePaid)} + Other {formatINR(otherExpenses)}
          </p>
          <p className="text-[11px] max-sm:text-[10px] text-slate-500 leading-snug">
            Cash {formatINR(metrics.totalExpense.cashAmount)} • QR{' '}
            {formatINR(metrics.totalExpense.upiAmount)}
          </p>
          {(metrics.totalExpense.totalRemaining ?? 0) > 0 && (
            <p className="text-[11px] max-sm:text-[10px] font-extrabold text-amber-800 bg-amber-100/90 px-2 py-0.5 rounded-lg inline-block mt-1">
              Seller Due: {formatINR(metrics.totalExpense.totalRemaining ?? 0)}
            </p>
          )}
        </div>

        {/* 7. Total Profit (Sale Profit - Other Expenditure) */}
        <div className="bg-gradient-to-br from-indigo-50 via-white to-emerald-50/60 p-5 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-indigo-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-indigo-900">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide leading-tight">
              Total Profit
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <BadgeIndianRupee className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p
            className={`text-3xl max-sm:text-lg font-extrabold mt-2 max-sm:mt-1 truncate ${
              totalProfit >= 0 ? 'text-emerald-800' : 'text-rose-700'
            }`}
          >
            {formatINR(totalProfit)}
          </p>
          <p className="text-xs max-sm:text-[10px] text-slate-600 mt-1.5 max-sm:mt-1 leading-snug">
            Sale Profit minus Other Expenditure
          </p>
        </div>

        {/* 8. Total Cash in Hand (Total Sales - Total Expense) */}
        <div className="bg-gradient-to-br from-teal-50 via-white to-cyan-50/70 p-5 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-teal-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-teal-800">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide leading-tight">
              Total Cash (In Hand)
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p
            className={`text-3xl max-sm:text-lg font-extrabold mt-2 max-sm:mt-1 truncate ${
              totalCashInHand >= 0 ? 'text-teal-800' : 'text-rose-700'
            }`}
          >
            {formatINR(totalCashInHand)}
          </p>
          <p className="text-xs max-sm:text-[10px] text-slate-600 mt-1.5 max-sm:mt-1 leading-snug">
            Total Sales minus Total Expense
          </p>
        </div>

        {/* 9. Care Of Pending (Separate Card — Excluded from Sales until Paid) */}
        <Link
          to="/sales?paymentMethod=CARE_OF"
          className="bg-gradient-to-br from-amber-50 via-white to-yellow-50/70 p-5 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-amber-300/80 shadow-xs hover:shadow-md transition-shadow min-w-0 block max-sm:col-span-2"
        >
          <div className="flex items-center justify-between gap-1 text-amber-900">
            <span className="text-xs max-sm:text-[10px] font-bold uppercase tracking-wide leading-tight">
              Care Of Pending
            </span>
            <span className="w-8 h-8 max-sm:w-7 max-sm:h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Clock3 className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" />
            </span>
          </div>
          <p className="text-3xl max-sm:text-lg font-extrabold text-amber-900 mt-2 max-sm:mt-1 truncate">
            {formatINR(careOfPending)}
          </p>
          <p className="text-xs max-sm:text-[10px] text-slate-600 mt-1.5 max-sm:mt-1 leading-snug">
            {careOfBillCount} pending bill(s) • Excluded from Sales until paid →
          </p>
        </Link>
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

      {/* Seller Installments & Remaining Payables + Damaged Stock Alert */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-3xl max-sm:rounded-2xl border border-amber-200/90 shadow-sm p-5 sm:p-6 max-sm:p-4 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-extrabold text-slate-900 max-sm:text-sm leading-snug">
                  Seller Installments &amp; Remaining Balances
                </h3>
                <p className="text-xs max-sm:text-[11px] text-slate-500">
                  Pending supplier amounts across purchases with quick payment updates
                </p>
              </div>
            </div>
            <Link to="/expenses" className="text-xs font-bold text-indigo-600 hover:underline shrink-0 pt-0.5">
              All →
            </Link>
          </div>

          {!metrics.pendingInstallments || metrics.pendingInstallments.length === 0 ? (
            <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-xs sm:text-sm text-emerald-800 font-semibold">
              All seller balances are cleared! Zero pending installments.
            </div>
          ) : (
            <div className="space-y-2.5">
              {metrics.sellerPayables && metrics.sellerPayables.length > 0 && (
                <div className="flex flex-wrap gap-2 pb-1">
                  {metrics.sellerPayables.map((sp) => (
                    <div
                      key={sp.supplierName}
                      className="px-3 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-xs max-sm:w-full max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-2"
                    >
                      <span className="font-extrabold text-slate-900 truncate">
                        {sp.supplierName}
                      </span>
                      <span className="max-sm:hidden mx-1.5 text-slate-400">•</span>
                      <div className="inline sm:inline text-right shrink-0">
                        <span className="font-bold text-amber-800">
                          Due {formatINR(sp.totalRemaining)}
                        </span>
                        <span className="text-slate-500 ml-1 max-sm:block max-sm:ml-0 max-sm:text-[10.5px]">
                          (Paid {formatINR(sp.totalPaid)} / {formatINR(sp.totalBilled)})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {metrics.pendingInstallments.map((exp) => {
                  const netTotal = exp.totalAmount ?? exp.amount;
                  const paid = exp.paidAmount ?? 0;
                  const remaining = exp.remainingAmount ?? Math.max(0, netTotal - paid);
                  const pct = netTotal > 0 ? Math.min(100, Math.round((paid / netTotal) * 100)) : 0;

                  return (
                    <div
                      key={exp._id}
                      className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-sm text-slate-900 break-words">{exp.title}</p>
                          {exp.supplierName && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                              {exp.supplierName}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {formatDateOnly(exp.expenseDate)} • Paid{' '}
                          <strong className="text-emerald-700">{formatINR(paid)}</strong> of{' '}
                          <strong className="text-slate-800">{formatINR(netTotal)}</strong>
                        </p>
                        <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden sm:max-w-xs">
                          <div
                            className="h-full bg-amber-500 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 max-sm:pt-2 max-sm:border-t max-sm:border-slate-200">
                        <div className="sm:text-right">
                          <span className="block text-[10px] uppercase font-bold text-amber-700">
                            Remaining
                          </span>
                          <span className="text-base font-extrabold text-amber-900">
                            {formatINR(remaining)}
                          </span>
                        </div>
                        <button
                          onClick={() => openQuickPay(exp)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Pay</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Damaged Stock Summary Card */}
        <div className="bg-white rounded-3xl border border-rose-200/80 shadow-sm p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                <PackageX className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900">Damaged Items</h3>
                <p className="text-xs text-slate-500">
                  {metrics.damagedSummary?.totalDamagedUnits ?? 0} total damaged unit(s)
                </p>
              </div>
            </div>
            <Link to="/inventory" className="text-xs font-bold text-indigo-600 hover:underline">
              Inventory →
            </Link>
          </div>

          {!metrics.damagedSummary || metrics.damagedSummary.damagedVariants.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">No damaged items recorded.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {metrics.damagedSummary.damagedVariants.map((v) => (
                <div
                  key={v._id}
                  className="p-3 rounded-2xl bg-rose-50/70 border border-rose-200/80 flex justify-between items-center gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-xs text-slate-900 truncate">
                      {v.product?.name || 'Product'}
                    </p>
                    <p className="text-[11px] text-slate-600 truncate">
                      {v.variantLabel}
                      {v.product?.supplierName ? ` • ${v.product.supplierName}` : ''}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-rose-600 text-white text-xs font-bold shrink-0">
                    {v.damagedQty} dmg
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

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
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 truncate">{row.ownerName}</p>
                    <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                      {row.billCount} bills • Cash {formatINR(row.cashTotal)} • QR{' '}
                      {formatINR(row.upiTotal)}
                    </p>
                  </div>
                  <div className="flex sm:block items-center justify-between sm:text-right shrink-0 max-sm:pt-1.5 max-sm:border-t max-sm:border-slate-200/70">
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
                  className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex justify-between items-center gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 truncate">
                      {v.product?.name || 'Product'}
                    </p>
                    <p className="text-xs text-slate-600 truncate">{v.variantLabel}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-rose-100 text-rose-800 text-xs font-bold shrink-0">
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

      {/* Quick Installment Payment Modal */}
      {payingInstallment && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-emerald-600 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Pay Seller Installment</h3>
                <p className="text-xs text-emerald-100">
                  {payingInstallment.title}{' '}
                  {payingInstallment.supplierName ? `• ${payingInstallment.supplierName}` : ''}
                </p>
              </div>
              <button
                onClick={() => setPayingInstallment(null)}
                className="p-1.5 rounded-xl text-emerald-100 hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleQuickPaySubmit} className="p-6 space-y-4">
              {payError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {payError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Amount Given (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mode</label>
                  <select
                    value={payMode}
                    onChange={(e) => setPayMode(e.target.value as 'CASH' | 'UPI')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="CASH">Hand Cash</option>
                    <option value="UPI">QR Code</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Paid balance"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPayingInstallment(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={payBusy}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  {payBusy ? 'Saving...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
