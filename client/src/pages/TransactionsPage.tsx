import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Ban,
  Banknote,
  CheckCircle2,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Printer,
  QrCode,
  ReceiptIndianRupee,
  Search,
  StickyNote,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { BillDetailsModal } from '../components/pos/BillDetailsModal';
import { EditBillModal } from '../components/pos/EditBillModal';
import { SettleCareOfModal } from '../components/pos/SettleCareOfModal';
import { PrintBillModal } from '../components/print/PrintBillModal';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { authApi } from '../services/auth.service';
import { billApi } from '../services/bill.service';
import { Bill, Owner, PaymentChannelSummary, PaymentMethod } from '../types';
import { exportSalesToExcel, exportSalesToPdf } from '../utils/exportReports';
import { formatDateTime, formatINR } from '../utils/format';

const PAYMENT_FILTERS: Array<{ value: '' | PaymentMethod; label: string }> = [
  { value: '', label: 'All Funds' },
  { value: 'CASH', label: 'Hand Cash' },
  { value: 'UPI', label: 'QR Code' },
  { value: 'SPLIT', label: 'Split (Cash + GPay)' },
  { value: 'CARE_OF', label: 'Care Of (Pay Later)' },
];

function toLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const TransactionsPage: React.FC = () => {
  const { isAdmin, settings } = useAuth();
  const [searchParams] = useSearchParams();
  const initialPayment = (searchParams.get('paymentMethod') || '') as '' | PaymentMethod;
  const [bills, setBills] = useState<Bill[]>([]);
  const [summary, setSummary] = useState<PaymentChannelSummary>({
    totalCash: 0,
    totalUpi: 0,
    totalBank: 0,
    totalCareOf: 0,
    grandTotal: 0,
    totalCost: 0,
    totalProfit: 0,
    billCount: 0,
    cashBillCount: 0,
    upiBillCount: 0,
    bankBillCount: 0,
    careOfBillCount: 0,
    splitBillCount: 0,
  });
  const [owners, setOwners] = useState<Owner[]>([]);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);

  const [paymentFilter, setPaymentFilter] = useState<'' | PaymentMethod>(initialPayment);
  const [ownerFilter, setOwnerFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [loading, setLoading] = useState(true);

  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [printBill, setPrintBill] = useState<Bill | null>(null);
  const [settlingBill, setSettlingBill] = useState<Bill | null>(null);
  const [voidingBill, setVoidingBill] = useState<Bill | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidBusy, setVoidBusy] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);
  const voidLockRef = useRef(false);

  useEffect(() => {
    if (isAdmin) {
      authApi.listOwners().then(setOwners).catch(() => undefined);
    }
  }, [isAdmin]);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await billApi.listBills({
        paymentMethod: paymentFilter,
        ownerId: ownerFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: debouncedSearch || undefined,
        includeVoided: false,
        limit: 200,
      });
      setBills(res.bills.items);
      setSummary(res.summary);
    } finally {
      setLoading(false);
    }
  }, [paymentFilter, ownerFilter, startDate, endDate, debouncedSearch]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const setQuickRange = (type: 'today' | 'week' | 'month' | 'all') => {
    const now = new Date();
    if (type === 'today') {
      const today = toLocalYmd(now);
      setStartDate(today);
      setEndDate(today);
    } else if (type === 'week') {
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 6);
      setStartDate(toLocalYmd(weekAgo));
      setEndDate(toLocalYmd(now));
    } else if (type === 'month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(toLocalYmd(first));
      setEndDate(toLocalYmd(now));
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  const handleVoidConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidingBill || !voidReason.trim() || voidLockRef.current) return;
    voidLockRef.current = true;
    setVoidBusy(true);
    setVoidError(null);
    try {
      await billApi.voidBill(voidingBill._id, voidReason.trim());
      setVoidingBill(null);
      setVoidReason('');
      await loadTransactions();
    } catch (err) {
      setVoidError(err instanceof Error ? err.message : 'Failed to void bill');
    } finally {
      voidLockRef.current = false;
      setVoidBusy(false);
    }
  };

  const activeFilterLabel =
    PAYMENT_FILTERS.find((p) => p.value === paymentFilter)?.label || 'All Funds';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl max-sm:text-xl font-extrabold tracking-tight text-slate-900">
            {isAdmin ? 'Sales & Reports' : 'Sales & History'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            {isAdmin
              ? 'Track Hand Cash, QR Code & Care Of (Pay Later) bills — and export Excel / PDF reports.'
              : 'View all shop sales details, Hand Cash / QR breakdown, Care Of pending, and bill history.'}
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 max-sm:grid max-sm:grid-cols-2 max-sm:w-full">
            <button
              disabled={bills.length === 0}
              onClick={() =>
                exportSalesToExcel({
                  bills,
                  summary,
                  settings,
                  startDate,
                  endDate,
                  paymentFilterLabel: activeFilterLabel,
                })
              }
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Excel</span>
            </button>

            <button
              disabled={bills.length === 0}
              onClick={() =>
                exportSalesToPdf({
                  bills,
                  summary,
                  settings,
                  startDate,
                  endDate,
                  paymentFilterLabel: activeFilterLabel,
                })
              }
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
            >
              <FileText className="w-4 h-4 text-rose-400" />
              <span>Export PDF</span>
            </button>
          </div>
        )}
      </div>

      {/* Quick Date Pills */}
      <div className="flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-4 max-sm:gap-1.5">
        <button
          onClick={() => setQuickRange('today')}
          className="px-3.5 py-1.5 max-sm:px-2 max-sm:py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold hover:bg-slate-50"
        >
          Today
        </button>
        <button
          onClick={() => setQuickRange('week')}
          className="px-3.5 py-1.5 max-sm:px-2 max-sm:py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold hover:bg-slate-50"
        >
          This Week
        </button>
        <button
          onClick={() => setQuickRange('month')}
          className="px-3.5 py-1.5 max-sm:px-2 max-sm:py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold hover:bg-slate-50"
        >
          This Month
        </button>
        <button
          onClick={() => setQuickRange('all')}
          className="px-3.5 py-1.5 max-sm:px-2 max-sm:py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold hover:bg-slate-50"
        >
          All Time
        </button>
      </div>

      {/* Summary Cards */}
      <div
        className={`grid grid-cols-2 sm:grid-cols-3 ${
          isAdmin ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
        } gap-3.5 max-sm:gap-2.5`}
      >
        <div className="bg-white p-4 max-sm:p-3.5 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase">Total Sales</span>
            <ReceiptIndianRupee className="w-5 h-5 max-sm:w-4 max-sm:h-4 text-slate-700" />
          </div>
          <p className="text-2xl max-sm:text-xl font-extrabold text-slate-900 mt-1.5">
            {formatINR(summary.grandTotal)}
          </p>
          <p className="text-xs max-sm:text-[11px] text-slate-500 mt-1">
            {summary.billCount} paid bills (excl. C/O pending)
          </p>
        </div>

        {isAdmin && (
          <div className="bg-emerald-50/85 p-4 max-sm:p-3.5 rounded-3xl max-sm:rounded-2xl border border-emerald-200/80 shadow-xs">
            <div className="flex items-center justify-between text-emerald-800">
              <span className="text-[11px] max-sm:text-[10px] font-bold uppercase">
                Total Profit
              </span>
              <TrendingUp className="w-5 h-5 max-sm:w-4 max-sm:h-4 text-emerald-700" />
            </div>
            <p
              className={`text-2xl max-sm:text-xl font-extrabold mt-1.5 ${
                (summary.totalProfit ?? 0) >= 0 ? 'text-emerald-950' : 'text-rose-700'
              }`}
            >
              {formatINR(summary.totalProfit ?? 0)}
            </p>
            <p className="text-xs max-sm:text-[11px] text-emerald-700 mt-1">
              Item cost: {formatINR(summary.totalCost ?? 0)}
            </p>
          </div>
        )}

        <div className="bg-teal-50/80 p-4 max-sm:p-3.5 rounded-3xl max-sm:rounded-2xl border border-teal-200/80 shadow-xs">
          <div className="flex items-center justify-between text-teal-800">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase">Hand Cash</span>
            <Banknote className="w-5 h-5 max-sm:w-4 max-sm:h-4 text-teal-700" />
          </div>
          <p className="text-2xl max-sm:text-xl font-extrabold text-teal-950 mt-1.5">
            {formatINR(summary.totalCash)}
          </p>
          <p className="text-xs max-sm:text-[11px] text-teal-700 mt-1">
            {summary.cashBillCount} cash bills
          </p>
        </div>

        <div className="bg-violet-50/80 p-4 max-sm:p-3.5 rounded-3xl max-sm:rounded-2xl border border-violet-200/80 shadow-xs">
          <div className="flex items-center justify-between text-violet-800">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase">QR Code</span>
            <QrCode className="w-5 h-5 max-sm:w-4 max-sm:h-4 text-violet-700" />
          </div>
          <p className="text-2xl max-sm:text-xl font-extrabold text-violet-950 mt-1.5">
            {formatINR(summary.totalUpi)}
          </p>
          <p className="text-xs max-sm:text-[11px] text-violet-700 mt-1">
            {summary.upiBillCount} QR bills
          </p>
        </div>

        <div
          className={`bg-amber-50/80 p-4 max-sm:p-3.5 rounded-3xl max-sm:rounded-2xl border border-amber-200/80 shadow-xs ${
            isAdmin ? 'max-sm:col-span-2' : ''
          }`}
        >
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase">
              Care Of (Pending)
            </span>
            <UserCheck className="w-5 h-5 max-sm:w-4 max-sm:h-4 text-amber-700" />
          </div>
          <p className="text-2xl max-sm:text-xl font-extrabold text-amber-950 mt-1.5">
            {formatINR(summary.totalCareOf ?? 0)}
          </p>
          <p className="text-xs max-sm:text-[11px] text-amber-700 mt-1">
            {summary.careOfBillCount ?? 0} pending (added when paid)
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-2 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:no-scrollbar">
          {PAYMENT_FILTERS.map((f) => (
            <button
              key={f.label}
              onClick={() => setPaymentFilter(f.value)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors max-sm:shrink-0 ${
                paymentFilter === f.value
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            isAdmin ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
          } gap-3 max-sm:grid-cols-2 max-sm:gap-2`}
        >
          <div className="relative sm:col-span-2 lg:col-span-2 max-sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Bill #, Customer, Item, or UTR Ref..."
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm"
            />
          </div>

          {isAdmin && (
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white max-sm:col-span-2 w-full"
            >
              <option value="">All Owners</option>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          )}

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm w-full min-w-0"
          />

          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm w-full min-w-0"
          />
        </div>
      </div>

      {/* Transactions List */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : bills.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            No sales found for the selected filters.
          </div>
        ) : (
          bills.map((bill) => (
            <div
              key={bill._id}
              onClick={() => setSelectedBill(bill)}
              className={`bg-white rounded-2xl border p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 cursor-pointer hover:border-indigo-300 hover:shadow-sm transition-all ${
                bill.status === 'VOIDED'
                  ? 'border-rose-200 bg-rose-50/40 opacity-75'
                  : bill.paymentMethod === 'CARE_OF'
                    ? 'border-amber-200 bg-amber-50/20'
                    : 'border-slate-200/80'
              }`}
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-sm text-slate-900">
                    {bill.billNumber}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      bill.paymentMethod === 'CASH'
                        ? 'bg-teal-100 text-teal-800'
                        : bill.paymentMethod === 'UPI'
                          ? 'bg-violet-100 text-violet-800'
                          : bill.paymentMethod === 'SPLIT'
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {bill.paymentMethod === 'CASH'
                      ? 'Hand Cash'
                      : bill.paymentMethod === 'UPI'
                        ? 'QR Code'
                        : bill.paymentMethod === 'SPLIT'
                          ? `Split (${formatINR(bill.paymentBreakdown.cashAmount)} Cash + ${formatINR(bill.paymentBreakdown.upiAmount)} GPay)`
                          : `Care Of (${bill.careOfOwnerName || bill.createdByName})`}
                  </span>
                  {bill.isCareOfSettled && bill.careOfOwnerName && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      Settled (was C/O {bill.careOfOwnerName})
                    </span>
                  )}
                  {bill.status === 'VOIDED' && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                      VOIDED
                    </span>
                  )}
                  {(bill.customerReturns?.length ?? 0) > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold">
                      Return / Damaged ({bill.customerReturns?.length})
                    </span>
                  )}
                  <span className="text-xs text-slate-500">
                    {formatDateTime(bill.createdAt)} • By <strong>{bill.createdByName}</strong>
                  </span>
                </div>

                <p className="text-xs text-slate-600">
                  {bill.items
                    .map((it) => `${it.productName} (${it.variantLabel}) × ${it.quantity}`)
                    .join(', ')}
                </p>

                <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
                  {bill.paymentBreakdown.upiId && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-50 border border-violet-200 font-mono text-violet-800 font-semibold">
                      <QrCode className="w-3 h-3" />
                      UPI: {bill.paymentBreakdown.upiId}
                    </span>
                  )}
                  {bill.paymentBreakdown.referenceId && (
                    <span className="font-mono text-slate-500">
                      Ref: {bill.paymentBreakdown.referenceId}
                    </span>
                  )}
                  {bill.customerName && (
                    <span className="text-slate-600 font-medium">
                      Customer: {bill.customerName}
                      {bill.customerPhone ? ` (${bill.customerPhone})` : ''}
                    </span>
                  )}
                  {bill.notes && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                      <StickyNote className="w-3 h-3" />
                      {bill.notes}
                    </span>
                  )}
                </div>
              </div>

              <div className="shrink-0 flex flex-col sm:flex-row sm:items-center lg:justify-end gap-3 pt-2.5 lg:pt-0 border-t lg:border-0 border-slate-100">
                <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between sm:min-w-[105px] whitespace-nowrap">
                  <p className="text-lg font-extrabold text-slate-900">
                    {formatINR(bill.grandTotal)}
                  </p>
                  <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-0.5">
                    {isAdmin && bill.status === 'COMPLETED' && (
                      <p
                        className={`text-xs font-bold whitespace-nowrap ${
                          (bill.totalProfit ?? 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        Profit: {(bill.totalProfit ?? 0) >= 0 ? '+' : ''}
                        {formatINR(bill.totalProfit ?? 0)}
                      </p>
                    )}
                    {bill.billDiscount > 0 && (
                      <p className="text-[11px] text-rose-600 whitespace-nowrap">
                        Disc: -{formatINR(bill.billDiscount)}
                      </p>
                    )}
                  </div>
                </div>

                <div
                  className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 max-sm:w-full shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => setSelectedBill(bill)}
                    className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap shrink-0 max-sm:flex-1"
                    title="View Sale Details & Notes"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>Details</span>
                  </button>

                  {isAdmin && bill.status === 'COMPLETED' && (
                    <button
                      onClick={() => setEditingBill(bill)}
                      className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap shrink-0 max-sm:flex-1"
                      title="Edit Bill Items & Payment"
                    >
                      <Edit3 className="w-3.5 h-3.5 shrink-0" />
                      <span>Edit</span>
                    </button>
                  )}

                  {bill.status === 'COMPLETED' && bill.paymentMethod === 'CARE_OF' && (
                    <button
                      onClick={() => setSettlingBill(bill)}
                      className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap shrink-0 max-sm:flex-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Mark Paid</span>
                    </button>
                  )}

                  <button
                    onClick={() => setPrintBill(bill)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 max-sm:flex-1"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>Print</span>
                  </button>

                  {isAdmin && bill.status === 'COMPLETED' && (
                    <button
                      disabled={voidBusy}
                      onClick={() => {
                        if (voidBusy) return;
                        setVoidingBill(bill);
                        setVoidReason('');
                        setVoidError(null);
                      }}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-600 shrink-0"
                      title="Void Bill & Restore Stock"
                    >
                      <Ban className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Void Confirmation Modal */}
      {voidingBill && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleVoidConfirm}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4"
          >
            <h3 className="font-bold text-lg text-slate-900">
              Void Bill {voidingBill.billNumber}?
            </h3>
            {voidError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {voidError}
              </div>
            )}
            <p className="text-xs text-slate-600">
              Voiding this bill excludes it from revenue totals and returns all item quantities
              back to inventory stock.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Reason for Voiding *
              </label>
              <input
                type="text"
                required
                minLength={3}
                disabled={voidBusy}
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="e.g. Wrong entry / Customer returned"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={voidBusy}
                onClick={() => {
                  if (!voidBusy) setVoidingBill(null);
                }}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 disabled:opacity-50 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={voidBusy}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold"
              >
                {voidBusy ? 'Voiding...' : 'Confirm Void'}
              </button>
            </div>
          </form>
        </div>
      )}

      <BillDetailsModal
        bill={selectedBill}
        onClose={() => setSelectedBill(null)}
        onPrint={(b) => setPrintBill(b)}
        onEdit={isAdmin ? (b) => setEditingBill(b) : undefined}
        onSettleCareOf={(b) => setSettlingBill(b)}
        onUpdated={(updated) => {
          setSelectedBill(updated);
          loadTransactions();
        }}
      />

      {isAdmin && (
        <EditBillModal
          bill={editingBill}
          onClose={() => setEditingBill(null)}
          onUpdated={() => {
            loadTransactions();
          }}
        />
      )}

      <SettleCareOfModal
        bill={settlingBill}
        onClose={() => setSettlingBill(null)}
        onSettled={loadTransactions}
      />

      <PrintBillModal bill={printBill} onClose={() => setPrintBill(null)} />
    </div>
  );
};
