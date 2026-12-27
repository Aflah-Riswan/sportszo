import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Eye,
  EyeOff,
  PackageCheck,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { SellerPurchaseModal } from '../components/expenses/SellerPurchaseModal';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { expenseApi } from '../services/expense.service';
import { inventoryApi } from '../services/inventory.service';
import { Category, Expense, ExpenseCategory, ExpenseSummary, Product } from '../types';
import { formatDateOnly, formatINR } from '../utils/format';

const EXPENSE_CATEGORIES: Array<{ value: ExpenseCategory; label: string }> = [
  { value: 'STOCK_PURCHASE', label: 'Product Stock Purchase' },
  { value: 'OTHER', label: 'Other Shop Cost' },
];

export const ExpensesPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [suppliers, setSuppliers] = useState<string[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [inventoryProducts, setInventoryProducts] = useState<Product[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary>({
    totalAmount: 0,
    totalBilled: 0,
    totalRemaining: 0,
    totalReturned: 0,
    cashAmount: 0,
    upiAmount: 0,
    bankAmount: 0,
    expenseCount: 0,
    pendingCount: 0,
  });
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterCat, setFilterCat] = useState<ExpenseCategory | ''>('');
  const [filterMode, setFilterMode] = useState<'CASH' | 'UPI' | ''>('');
  const [filterSupplier, setFilterSupplier] = useState('');
  const [filterPayStatus, setFilterPayStatus] = useState<'PAID' | 'PENDING' | ''>('');
  const [hideAllDetails, setHideAllDetails] = useState(false);
  const [cardDetailOverrides, setCardDetailOverrides] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  // Add Purchase Modal
  const [showAddModal, setShowAddModal] = useState(false);

  // Add Installment Modal
  const [payingExpense, setPayingExpense] = useState<Expense | null>(null);
  const [installmentAmt, setInstallmentAmt] = useState('');
  const [installmentMethod, setInstallmentMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [installmentDate, setInstallmentDate] = useState(new Date().toISOString().slice(0, 10));
  const [installmentNote, setInstallmentNote] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Return to Seller Modal
  const [returningExpense, setReturningExpense] = useState<Expense | null>(null);
  const [returnItemIdx, setReturnItemIdx] = useState(0);
  const [returnQty, setReturnQty] = useState('1');
  const [returnReason, setReturnReason] = useState('');

  // Mark as Deleted Modal
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const [deleteReason, setDeleteReason] = useState('');

  // Edit Seller Purchase Modal (Admin only)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSupplier, setEditSupplier] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editMethod, setEditMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [editNotes, setEditNotes] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editItems, setEditItems] = useState<
    Array<{ itemName: string; quantity: string; unitPrice: string; returnedQty: number }>
  >([]);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const [res, supplierList, catList, prodRes] = await Promise.all([
        expenseApi.list({
          category: filterCat,
          categoryGroup: filterCat ? undefined : 'PURCHASES',
          paymentMethod: filterMode,
          supplierName: filterSupplier || undefined,
          paymentStatus: filterPayStatus,
          includeDeleted: false,
          search: debouncedSearch || undefined,
          limit: 120,
        }),
        inventoryApi.listSuppliers().catch(() => [] as string[]),
        inventoryApi.getCategories(true).catch(() => [] as Category[]),
        inventoryApi.getProducts({ limit: 200 }).catch(() => ({ items: [] as Product[] })),
      ]);
      setExpenses(res.expenses.items);
      setSummary(res.summary);
      setSuppliers(supplierList);
      setCategories(catList);
      setInventoryProducts(prodRes.items.filter((p) => !p.isCustomService));
    } finally {
      setLoading(false);
    }
  }, [filterCat, filterMode, filterSupplier, filterPayStatus, debouncedSearch]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const openAddPurchase = () => {
    setShowAddModal(true);
  };

  const openPayModal = (exp: Expense) => {
    const remaining =
      exp.remainingAmount !== undefined
        ? exp.remainingAmount
        : Math.max(0, (exp.totalAmount ?? exp.amount) - (exp.paidAmount ?? exp.amount));
    setPayingExpense(exp);
    setInstallmentAmt(String(remaining));
    setInstallmentMethod('CASH');
    setInstallmentDate(new Date().toISOString().slice(0, 10));
    setInstallmentNote('');
    setActionError(null);
  };

  const handleConfirmInstallment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingExpense) return;
    setActionError(null);
    const amt = Number(installmentAmt);
    if (!Number.isFinite(amt) || amt <= 0) {
      setActionError('Enter a valid payment amount greater than 0');
      return;
    }
    setActionBusy(true);
    try {
      await expenseApi.addPayment(payingExpense._id, {
        amount: amt,
        paymentMethod: installmentMethod,
        paidAt: installmentDate,
        note: installmentNote.trim() || undefined,
      });
      setPayingExpense(null);
      await loadExpenses();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to record installment');
    } finally {
      setActionBusy(false);
    }
  };

  const openReturnModal = (exp: Expense, idx = 0) => {
    setReturningExpense(exp);
    setReturnItemIdx(idx);
    setReturnQty('1');
    setReturnReason('');
    setActionError(null);
  };

  const handleConfirmReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningExpense) return;
    setActionError(null);
    if (returnReason.trim().length < 2) {
      setActionError('Please enter a return reason');
      return;
    }
    setActionBusy(true);
    try {
      await expenseApi.returnItem(returningExpense._id, {
        itemIndex: returnItemIdx,
        quantity: Math.max(1, parseInt(returnQty, 10) || 1),
        reason: returnReason.trim(),
      });
      setReturningExpense(null);
      await loadExpenses();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to record return');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmSoftDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletingExpense) return;
    setActionError(null);
    if (deleteReason.trim().length < 2) {
      setActionError('Please enter a short reason for marking deleted');
      return;
    }
    setActionBusy(true);
    try {
      await expenseApi.softDelete(deletingExpense._id, deleteReason.trim());
      setDeletingExpense(null);
      setDeleteReason('');
      await loadExpenses();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to mark deleted');
    } finally {
      setActionBusy(false);
    }
  };

  const openEditPurchaseModal = (exp: Expense) => {
    setEditingExpense(exp);
    setEditTitle(exp.title);
    setEditSupplier(exp.supplierName || '');
    setEditDate(new Date(exp.expenseDate).toISOString().slice(0, 10));
    setEditMethod(exp.paymentMethod);
    setEditNotes(exp.notes || '');
    setEditAmount(String(exp.grossAmount ?? exp.totalAmount ?? exp.amount));
    setEditItems(
      (exp.items ?? []).map((it) => ({
        itemName: it.itemName,
        quantity: String(it.quantity),
        unitPrice: String(it.unitPrice),
        returnedQty: it.returnedQty ?? 0,
      }))
    );
    setEditError(null);
  };

  const handleConfirmEditPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExpense) return;
    setEditError(null);
    if (editTitle.trim().length < 2) {
      setEditError('Please enter a purchase title');
      return;
    }

    const hasItems = editItems.length > 0;
    const parsedItems = editItems.map((it) => ({
      itemName: it.itemName.trim(),
      quantity: Math.max(1, parseInt(it.quantity, 10) || 0),
      unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      returnedQty: it.returnedQty,
    }));

    if (hasItems) {
      for (const it of parsedItems) {
        if (!it.itemName) {
          setEditError('Every item must have a name');
          return;
        }
        if (it.quantity < it.returnedQty) {
          setEditError(`Quantity for "${it.itemName}" cannot be less than returned (${it.returnedQty})`);
          return;
        }
      }
    }

    const legacyAmount = Number(editAmount || 0);
    if (!hasItems && (!Number.isFinite(legacyAmount) || legacyAmount <= 0)) {
      setEditError('Total purchase amount must be greater than 0');
      return;
    }

    setEditBusy(true);
    try {
      await expenseApi.update(editingExpense._id, {
        title: editTitle.trim(),
        supplierName: editSupplier.trim(),
        expenseDate: editDate || undefined,
        paymentMethod: editMethod,
        notes: editNotes.trim(),
        ...(hasItems
          ? {
              items: parsedItems.map(({ itemName, quantity, unitPrice }) => ({
                itemName,
                quantity,
                unitPrice,
              })),
            }
          : { amount: legacyAmount }),
      });
      setEditingExpense(null);
      await loadExpenses();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update purchase');
    } finally {
      setEditBusy(false);
    }
  };

  const catLabel = (val: ExpenseCategory) =>
    EXPENSE_CATEGORIES.find((c) => c.value === val)?.label || val;

  const isDetailsVisible = (id: string) => {
    if (cardDetailOverrides[id] !== undefined) {
      return cardDetailOverrides[id];
    }
    return !hideAllDetails;
  };

  const toggleCardDetails = (id: string) => {
    setCardDetailOverrides((prev) => ({
      ...prev,
      [id]: !isDetailsVisible(id),
    }));
  };

  const toggleAllDetails = () => {
    setHideAllDetails((prev) => !prev);
    setCardDetailOverrides({});
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Quick Tab Switcher for Mobile & Seamless Costs Navigation */}
      <div className="inline-flex max-sm:grid max-sm:grid-cols-2 max-sm:w-full p-1 rounded-2xl bg-slate-200/75 border border-slate-200 gap-1">
        <Link
          to="/expenses"
          className="px-4 py-2 rounded-xl bg-white text-rose-700 shadow-xs text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5"
        >
          <Wallet className="w-4 h-4" />
          <span>Seller Purchases</span>
        </Link>
        <Link
          to="/shop-expenses"
          className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1.5 transition-all"
        >
          <Building2 className="w-4 h-4" />
          <span>Shop Expenses</span>
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-2xl max-sm:text-xl font-extrabold tracking-tight text-slate-900">
            Seller Purchases &amp; Expenditure
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Log itemized seller bills, pay in installments, return items, and track remaining balances.
          </p>
        </div>

        <div className="flex items-center gap-2 max-sm:grid max-sm:grid-cols-2 max-sm:w-full">
          <button
            type="button"
            onClick={toggleAllDetails}
            className={`px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-xs ${
              hideAllDetails
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {hideAllDetails ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>{hideAllDetails ? 'Show Details' : 'Hide Details'}</span>
          </button>

          <button
            onClick={openAddPurchase}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Purchase</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 max-sm:gap-2.5">
        <div className="bg-gradient-to-br from-rose-50 to-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-rose-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-rose-800">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase leading-tight">
              Paid So Far
            </span>
            <Wallet className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-2xl max-sm:text-lg font-extrabold text-rose-950 mt-1.5 truncate">
            {formatINR(summary.totalAmount)}
          </p>
          <p className="text-[11px] max-sm:text-[10px] text-rose-700 mt-1 leading-snug">
            {summary.expenseCount} bill(s) • Net {formatINR(summary.totalBilled ?? summary.totalAmount)}
          </p>
        </div>

        <div className="bg-gradient-to-br from-amber-50 to-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-amber-200/90 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-amber-800">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase leading-tight">
              Pending Due
            </span>
            <AlertCircle className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-2xl max-sm:text-lg font-extrabold text-amber-950 mt-1.5 truncate">
            {formatINR(summary.totalRemaining ?? 0)}
          </p>
          <p className="text-[11px] max-sm:text-[10px] text-amber-700 mt-1 leading-snug">
            {summary.pendingCount ?? 0} pending bill(s)
          </p>
        </div>

        <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-teal-700">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase leading-tight">
              Hand Cash
            </span>
            <Banknote className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-2xl max-sm:text-lg font-extrabold text-slate-900 mt-1.5 truncate">
            {formatINR(summary.cashAmount)}
          </p>
        </div>

        <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-violet-700">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase leading-tight">
              QR Code
            </span>
            <QrCode className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-2xl max-sm:text-lg font-extrabold text-slate-900 mt-1.5 truncate">
            {formatINR(summary.upiAmount)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center gap-3 max-sm:grid max-sm:grid-cols-2 max-sm:gap-2">
        <div className="relative flex-1 min-w-[200px] max-sm:min-w-0 max-sm:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search purchase name, seller, or item..."
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <select
          value={filterSupplier}
          onChange={(e) => setFilterSupplier(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm max-sm:text-xs bg-white font-medium w-full sm:w-auto min-w-0"
        >
          <option value="">All Sellers ({suppliers.length})</option>
          {suppliers.map((s) => (
            <option key={s} value={s}>
              Seller: {s}
            </option>
          ))}
        </select>

        <select
          value={filterPayStatus}
          onChange={(e) => setFilterPayStatus(e.target.value as 'PAID' | 'PENDING' | '')}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm max-sm:text-xs bg-white font-medium w-full sm:w-auto min-w-0"
        >
          <option value="">All Balances</option>
          <option value="PENDING">Remaining Pending</option>
          <option value="PAID">Fully Paid</option>
        </select>

        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value as ExpenseCategory | '')}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm max-sm:text-xs bg-white font-medium w-full sm:w-auto min-w-0"
        >
          <option value="">All Types</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          value={filterMode}
          onChange={(e) => setFilterMode(e.target.value as 'CASH' | 'UPI' | '')}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm max-sm:text-xs bg-white font-medium w-full sm:w-auto min-w-0"
        >
          <option value="">All Modes</option>
          <option value="CASH">Hand Cash</option>
          <option value="UPI">QR Code</option>
        </select>
      </div>

      {/* Purchase List */}
      <div className="space-y-3">
        {loading ? (
          <div className="h-36 rounded-3xl bg-slate-200 animate-pulse" />
        ) : expenses.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            No seller purchases match your filter. Click &quot;Add Seller Purchase&quot; to log one.
          </div>
        ) : (
          expenses.map((exp) => {
            const isDeleted = exp.status === 'DELETED';
            const netTotal = exp.totalAmount ?? exp.amount;
            const paidSoFar = exp.paidAmount ?? exp.amount;
            const remaining =
              exp.remainingAmount !== undefined
                ? exp.remainingAmount
                : Math.max(0, netTotal - paidSoFar);
            const pctPaid = netTotal > 0 ? Math.min(100, Math.round((paidSoFar / netTotal) * 100)) : 100;
            const hasDetails = Boolean(
              (exp.items && exp.items.length > 0) ||
                (exp.payments && exp.payments.length > 0) ||
                (exp.returns && exp.returns.length > 0) ||
                exp.notes
            );
            const showDetails = isDetailsVisible(exp._id);

            return (
              <div
                key={exp._id}
                className={`rounded-3xl max-sm:rounded-2xl border p-4 sm:p-5 max-sm:p-3.5 shadow-xs space-y-3 transition-all ${
                  isDeleted
                    ? 'bg-slate-100/80 border-slate-300 opacity-75'
                    : remaining > 0
                    ? 'bg-white border-amber-200'
                    : 'bg-white border-slate-200/90'
                }`}
              >
                {/* Top header */}
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-lg bg-rose-50 text-rose-800 text-[11px] max-sm:text-[10px] font-bold">
                        {catLabel(exp.category)}
                      </span>
                      {exp.supplierName && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] max-sm:text-[10px] font-bold inline-flex items-center gap-1">
                          <Building2 className="w-3 h-3" />
                          {exp.supplierName}
                        </span>
                      )}
                      {isDeleted ? (
                        <span className="px-2.5 py-0.5 rounded-lg bg-rose-600 text-white text-[11px] max-sm:text-[10px] font-extrabold">
                          MARKED DELETED
                        </span>
                      ) : remaining > 0 ? (
                        <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] max-sm:text-[10px] font-extrabold">
                          Pending: {formatINR(remaining)}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-lg bg-teal-100 text-teal-800 text-[11px] max-sm:text-[10px] font-bold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Paid in Full
                        </span>
                      )}
                      {(exp.returnedAmount ?? 0) > 0 && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-purple-100 text-purple-800 text-[11px] max-sm:text-[10px] font-bold">
                          Returned: {formatINR(exp.returnedAmount ?? 0)}
                        </span>
                      )}
                    </div>

                    <h3
                      className={`font-extrabold text-base sm:text-lg leading-snug break-words ${
                        isDeleted ? 'line-through text-slate-500' : 'text-slate-900'
                      }`}
                    >
                      {exp.title}
                    </h3>

                    <p className="text-xs max-sm:text-[11px] text-slate-500">
                      Date: {formatDateOnly(exp.expenseDate)} • By{' '}
                      <strong className="text-slate-700">{exp.recordedByName}</strong>
                      {exp.items && exp.items.length > 0 ? ` • ${exp.items.length} item(s)` : ''}
                    </p>
                  </div>

                  {/* Totals + Buttons */}
                  <div className="flex flex-col sm:items-end gap-2 sm:shrink-0">
                    <div className="flex sm:flex-col items-center sm:items-end justify-between max-sm:bg-slate-50 max-sm:px-3.5 max-sm:py-2 max-sm:rounded-2xl max-sm:border max-sm:border-slate-200/80">
                      <p className="text-[11px] max-sm:text-[10.5px] font-bold uppercase text-slate-500">
                        Paid {formatINR(paidSoFar)} / {formatINR(netTotal)}
                      </p>
                      <p className="text-xl max-sm:text-lg font-extrabold text-slate-900">
                        {remaining > 0 ? (
                          <span className="text-amber-700">Due {formatINR(remaining)}</span>
                        ) : (
                          <span className="text-rose-700">{formatINR(paidSoFar)}</span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center sm:justify-end gap-1.5 max-sm:grid max-sm:grid-cols-2">
                      {hasDetails && (
                        <button
                          type="button"
                          onClick={() => toggleCardDetails(exp._id)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1"
                        >
                          {showDetails ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              <span>Hide Details</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              <span>Show Details</span>
                            </>
                          )}
                        </button>
                      )}
                      {!isDeleted && remaining > 0 && (
                        <button
                          onClick={() => openPayModal(exp)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>+ Add Payment</span>
                        </button>
                      )}
                      {!isDeleted && exp.items && exp.items.length > 0 && (
                        <button
                          onClick={() => openReturnModal(exp, 0)}
                          className="px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Return Items</span>
                        </button>
                      )}
                      {isAdmin && !isDeleted && (
                        <>
                          <button
                            onClick={() => openEditPurchaseModal(exp)}
                            className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-xs font-bold flex items-center justify-center gap-1"
                            title="Edit purchase details"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => {
                              setDeletingExpense(exp);
                              setDeleteReason('');
                              setActionError(null);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-center gap-1"
                            title="Mark as Deleted (records remain archived)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Mark Deleted</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Payment progress bar */}
                {netTotal > 0 && !isDeleted && (
                  <div className="space-y-1">
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          remaining > 0 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${pctPaid}%` }}
                      />
                    </div>
                  </div>
                )}

                {isDeleted && exp.deleteReason && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    <strong>Marked deleted by {exp.deletedByName}:</strong> {exp.deleteReason}
                  </div>
                )}

                {/* Collapsible Details Section */}
                {showDetails && (
                  <>
                    {/* Itemized List */}
                    {exp.items && exp.items.length > 0 && (
                  <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50/70">
                    <table className="w-full text-xs">
                      <thead className="border-b border-slate-200 text-slate-600 bg-slate-100/70">
                        <tr>
                          <th className="text-left px-3 py-2 font-bold">Item</th>
                          <th className="text-right px-3 py-2 font-bold">Qty</th>
                          <th className="text-right px-3 py-2 font-bold">Unit Price</th>
                          <th className="text-right px-3 py-2 font-bold">Returned</th>
                          <th className="text-right px-3 py-2 font-bold">Line Total</th>
                          {!isDeleted && <th className="text-right px-3 py-2 font-bold">Action</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 bg-white">
                        {exp.items.map((item, idx) => {
                          const remQty = item.quantity - (item.returnedQty ?? 0);
                          return (
                            <tr key={idx}>
                              <td className="px-3 py-2 font-semibold text-slate-900">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span>{item.itemName}</span>
                                  {item.variantId && (
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold inline-flex items-center gap-1">
                                      <PackageCheck className="w-3 h-3" />
                                      In Inventory
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-right">{item.quantity}</td>
                              <td className="px-3 py-2 text-right">{formatINR(item.unitPrice)}</td>
                              <td className="px-3 py-2 text-right">
                                {(item.returnedQty ?? 0) > 0 ? (
                                  <span className="text-purple-700 font-bold">
                                    -{item.returnedQty} ({formatINR(item.returnedAmount ?? 0)})
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-right font-bold text-slate-900">
                                {formatINR(item.lineTotal - (item.returnedAmount ?? 0))}
                              </td>
                              {!isDeleted && (
                                <td className="px-3 py-2 text-right">
                                  {remQty > 0 && (
                                    <button
                                      onClick={() => openReturnModal(exp, idx)}
                                      className="text-[11px] font-bold text-purple-700 hover:underline"
                                    >
                                      Return
                                    </button>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Installments & Return Audit Trail */}
                {((exp.payments && exp.payments.length > 0) ||
                  (exp.returns && exp.returns.length > 0) ||
                  exp.notes) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs pt-1">
                    {exp.payments && exp.payments.length > 0 && (
                      <div className="p-3 rounded-2xl bg-emerald-50/50 border border-emerald-200/70 space-y-1.5">
                        <p className="text-[11px] font-extrabold uppercase text-emerald-900">
                          Installments Paid ({exp.payments.length})
                        </p>
                        {exp.payments.map((p, i) => (
                          <div key={i} className="flex justify-between items-center text-slate-700">
                            <span>
                              {formatDateOnly(p.paidAt)} •{' '}
                              <strong
                                className={
                                  p.paymentMethod === 'CASH' ? 'text-teal-700' : 'text-violet-700'
                                }
                              >
                                {p.paymentMethod === 'CASH' ? 'Hand Cash' : 'QR Code'}
                              </strong>
                              {p.note ? ` (${p.note})` : ''}
                            </span>
                            <span className="font-bold text-emerald-800">{formatINR(p.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {exp.returns && exp.returns.length > 0 && (
                      <div className="p-3 rounded-2xl bg-purple-50/50 border border-purple-200/70 space-y-1.5">
                        <p className="text-[11px] font-extrabold uppercase text-purple-900">
                          Returned to Seller ({exp.returns.length})
                        </p>
                        {exp.returns.map((r, i) => (
                          <div key={i} className="flex justify-between items-center text-slate-700">
                            <span>
                              {r.quantity}× {r.itemName} — {r.reason}
                            </span>
                            <span className="font-bold text-purple-800">
                              -{formatINR(r.returnAmount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {exp.notes && (
                      <div className="md:col-span-2 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                        <strong>Notes:</strong> {exp.notes}
                      </div>
                    )}
                  </div>
                )}
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Seller Purchase Modal */}
      <SellerPurchaseModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSaved={loadExpenses}
        suppliers={suppliers}
        categories={categories}
        inventoryProducts={inventoryProducts}
      />

      {/* Add Installment Payment Modal */}
      {payingExpense && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-emerald-600 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Pay Seller Installment</h3>
                <p className="text-xs text-emerald-100">
                  {payingExpense.title} {payingExpense.supplierName ? `• ${payingExpense.supplierName}` : ''}
                </p>
              </div>
              <button
                onClick={() => setPayingExpense(null)}
                className="p-1.5 rounded-xl text-emerald-100 hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmInstallment} className="p-6 space-y-4">
              {actionError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {actionError}
                </div>
              )}
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs flex justify-between font-bold text-amber-900">
                <span>Remaining Balance:</span>
                <span>
                  {formatINR(
                    payingExpense.remainingAmount ??
                      Math.max(
                        0,
                        (payingExpense.totalAmount ?? payingExpense.amount) -
                          (payingExpense.paidAmount ?? payingExpense.amount)
                      )
                  )}
                </span>
              </div>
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
                    value={installmentAmt}
                    onChange={(e) => setInstallmentAmt(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mode</label>
                  <select
                    value={installmentMethod}
                    onChange={(e) => setInstallmentMethod(e.target.value as 'CASH' | 'UPI')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="CASH">Hand Cash</option>
                    <option value="UPI">QR Code</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Payment Date</label>
                <input
                  type="date"
                  value={installmentDate}
                  onChange={(e) => setInstallmentDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 2nd installment paid"
                  value={installmentNote}
                  onChange={(e) => setInstallmentNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPayingExpense(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  {actionBusy ? 'Saving...' : 'Record Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return to Seller Modal */}
      {returningExpense && returningExpense.items && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-purple-600 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Return Products to Seller</h3>
                <p className="text-xs text-purple-100">{returningExpense.supplierName || returningExpense.title}</p>
              </div>
              <button
                onClick={() => setReturningExpense(null)}
                className="p-1.5 rounded-xl text-purple-100 hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmReturn} className="p-6 space-y-4">
              {actionError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {actionError}
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Select Item *</label>
                <select
                  value={returnItemIdx}
                  onChange={(e) => setReturnItemIdx(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {returningExpense.items.map((it, idx) => {
                    const rem = it.quantity - (it.returnedQty ?? 0);
                    return (
                      <option key={idx} value={idx} disabled={rem <= 0}>
                        {it.itemName} (Remaining to return: {rem} • {formatINR(it.unitPrice)} each)
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Return Quantity *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={returnQty}
                  onChange={(e) => setReturnQty(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Return Reason *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Wrong size / defective pieces"
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReturningExpense(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
                >
                  {actionBusy ? 'Saving...' : 'Confirm Return'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Purchase Modal (Admin Only) */}
      {editingExpense && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-gradient-to-r from-sky-700 to-indigo-700 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Edit Seller Purchase (Admin)</h3>
                <p className="text-[11px] text-sky-100">
                  Changes to linked item quantities also update inventory stock automatically
                </p>
              </div>
              <button
                onClick={() => setEditingExpense(null)}
                className="p-1.5 rounded-xl text-sky-100 hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={handleConfirmEditPurchase}
              className="p-6 space-y-4 max-h-[82vh] overflow-y-auto"
            >
              {editError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {editError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Purchase Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Seller / Supplier Name
                  </label>
                  <input
                    type="text"
                    value={editSupplier}
                    onChange={(e) => setEditSupplier(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={editMethod}
                    onChange={(e) => setEditMethod(e.target.value as 'CASH' | 'UPI')}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="CASH">Hand Cash</option>
                    <option value="UPI">QR Code</option>
                  </select>
                </div>
              </div>

              {editItems.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">Purchased Items</label>
                    <span className="text-xs font-extrabold text-slate-900">
                      New Gross:{' '}
                      {formatINR(
                        editItems.reduce(
                          (s, it) =>
                            s +
                            Math.max(1, parseInt(it.quantity, 10) || 0) *
                              Math.max(0, Number(it.unitPrice) || 0),
                          0
                        )
                      )}
                    </span>
                  </div>
                  <div className="space-y-2 rounded-2xl border border-slate-200 p-3 bg-slate-50/70">
                    {editItems.map((it, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-6">
                          <input
                            type="text"
                            value={it.itemName}
                            onChange={(e) =>
                              setEditItems((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx ? { ...row, itemName: e.target.value } : row
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
                            placeholder="Item name"
                          />
                        </div>
                        <div className="col-span-3">
                          <input
                            type="number"
                            min={Math.max(1, it.returnedQty)}
                            value={it.quantity}
                            onChange={(e) =>
                              setEditItems((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx ? { ...row, quantity: e.target.value } : row
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-bold"
                            title="Quantity"
                          />
                        </div>
                        <div className="col-span-3">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={it.unitPrice}
                            onChange={(e) =>
                              setEditItems((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx ? { ...row, unitPrice: e.target.value } : row
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-bold"
                            title="Unit price"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    required
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingExpense(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editBusy}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-bold"
                >
                  {editBusy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Soft Delete Modal */}
      {deletingExpense && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-rose-600 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">Mark Purchase as Deleted</h3>
              <button
                onClick={() => setDeletingExpense(null)}
                className="p-1.5 rounded-xl text-rose-100 hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmSoftDelete} className="p-6 space-y-4">
              {actionError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {actionError}
                </div>
              )}
              <p className="text-xs text-slate-600">
                Purchase <strong>{deletingExpense.title}</strong> will be excluded from totals and
                marked as <strong>DELETED</strong> (the record stays archived for audit safety).
                {(deletingExpense.items?.some((it) => Boolean(it.variantId)) ||
                  (deletingExpense.variantId && (deletingExpense.quantityAdded ?? 0) > 0)) && (
                  <span className="block mt-1.5 font-semibold text-rose-700">
                    Stock quantities previously added into inventory from this purchase will also be
                    reduced automatically.
                  </span>
                )}
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Reason for marking deleted *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Entered twice by mistake"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingExpense(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                >
                  {actionBusy ? 'Marking...' : 'Mark as Deleted'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
