import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDebounce } from '../hooks/useDebounce';
import { expenseApi } from '../services/expense.service';
import { inventoryApi } from '../services/inventory.service';
import { Category, Expense, ExpenseCategory, ExpenseSummary, Product } from '../types';
import { formatDateOnly, formatINR } from '../utils/format';

const FIT_OPTIONS = ['Senior', 'Junior', 'Kids', 'Unisex / Free Fit'];

const EXPENSE_CATEGORIES: Array<{ value: ExpenseCategory; label: string }> = [
  { value: 'STOCK_PURCHASE', label: 'Product Stock Purchase' },
  { value: 'OTHER', label: 'Other Shop Cost' },
];

interface DraftPurchaseItem {
  itemName: string;
  quantity: string;
  unitPrice: string;
  addToInventory: boolean;
  inventoryMode: 'NEW' | 'EXISTING';
  categoryId: string;
  brand: string;
  sellingPrice: string;
  fit: string;
  size: string;
  color: string;
  barcode: string;
  existingProductId: string;
  existingVariantId: string;
}

const createEmptyItem = (defaultCatId = ''): DraftPurchaseItem => ({
  itemName: '',
  quantity: '1',
  unitPrice: '',
  addToInventory: false,
  inventoryMode: 'NEW',
  categoryId: defaultCatId,
  brand: '',
  sellingPrice: '',
  fit: 'Senior',
  size: '',
  color: '',
  barcode: '',
  existingProductId: '',
  existingVariantId: '',
});

export const ExpensesPage: React.FC = () => {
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
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [hideAllDetails, setHideAllDetails] = useState(false);
  const [cardDetailOverrides, setCardDetailOverrides] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  // Add Purchase Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [category, setCategory] = useState<ExpenseCategory>('STOCK_PURCHASE');
  const [title, setTitle] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [useItemized, setUseItemized] = useState(true);
  const [draftItems, setDraftItems] = useState<DraftPurchaseItem[]>([createEmptyItem()]);
  const [flatAmount, setFlatAmount] = useState('');
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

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
          includeDeleted,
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
  }, [filterCat, filterMode, filterSupplier, filterPayStatus, includeDeleted, debouncedSearch]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const itemizedTotal = useMemo(() => {
    return draftItems.reduce((sum, item) => {
      const qty = Math.max(0, Number(item.quantity) || 0);
      const price = Math.max(0, Number(item.unitPrice) || 0);
      return sum + qty * price;
    }, 0);
  }, [draftItems]);

  const computedTotalBill = useItemized ? itemizedTotal : Math.max(0, Number(flatAmount) || 0);
  const computedPaidNow =
    paidAmountInput.trim() === ''
      ? computedTotalBill
      : Math.max(0, Math.min(computedTotalBill, Number(paidAmountInput) || 0));
  const computedRemaining = Math.max(0, computedTotalBill - computedPaidNow);

  const openAddPurchase = () => {
    setFormError(null);
    setCategory('STOCK_PURCHASE');
    setTitle('');
    setSupplierName('');
    setUseItemized(true);
    setDraftItems([createEmptyItem(categories[0]?._id || '')]);
    setFlatAmount('');
    setPaidAmountInput('');
    setPaymentMethod('CASH');
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setNotes('');
    setShowAddModal(true);
  };

  const handleAddItemRow = () => {
    setDraftItems((prev) => [...prev, createEmptyItem(categories[0]?._id || '')]);
  };

  const handleRemoveItemRow = (idx: number) => {
    setDraftItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleUpdateItemRow = (
    idx: number,
    field: keyof DraftPurchaseItem,
    value: string | boolean
  ) => {
    setDraftItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, [field]: value };
        if (field === 'addToInventory' && value === true && !next.categoryId && categories[0]) {
          next.categoryId = categories[0]._id;
        }
        if (field === 'existingProductId') {
          const prod = inventoryProducts.find((p) => p._id === value);
          next.existingVariantId = prod?.variants[0]?._id || '';
          if (prod && !next.itemName.trim()) {
            next.itemName = prod.name;
          }
        }
        return next;
      })
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError('Please enter a purchase name / title.');
      return;
    }

    if (useItemized) {
      const nonEmptyRows = draftItems.filter((r) => r.itemName.trim());
      if (nonEmptyRows.length === 0 || itemizedTotal <= 0) {
        setFormError('Add at least one item with item name, quantity, and price.');
        return;
      }

      for (const r of nonEmptyRows) {
        if (!r.addToInventory) continue;
        if (r.inventoryMode === 'EXISTING') {
          if (!r.existingVariantId) {
            setFormError(`Please select an existing product & variant for "${r.itemName}".`);
            return;
          }
        } else {
          if (!r.categoryId) {
            setFormError(`Please select a category to add "${r.itemName}" into Inventory.`);
            return;
          }
          if (r.sellingPrice.trim() === '' || Number(r.sellingPrice) < 0) {
            setFormError(`Please enter a valid Selling Price for "${r.itemName}".`);
            return;
          }
        }
      }

      const parsedItems = nonEmptyRows.map((r) => ({
        itemName: r.itemName.trim(),
        quantity: Math.max(1, parseInt(r.quantity, 10) || 1),
        unitPrice: Math.max(0, Number(r.unitPrice) || 0),
        ...(r.addToInventory
          ? r.inventoryMode === 'EXISTING'
            ? {
                addToInventory: true,
                inventoryMode: 'EXISTING' as const,
                productId: r.existingProductId || undefined,
                variantId: r.existingVariantId,
              }
            : {
                addToInventory: true,
                inventoryMode: 'NEW' as const,
                categoryId: r.categoryId,
                brand: r.brand.trim() || undefined,
                sellingPrice: Math.max(0, Number(r.sellingPrice) || 0),
                fit: r.fit.trim() || undefined,
                size: r.size.trim() || undefined,
                color: r.color.trim() || undefined,
                barcode: r.barcode.trim() || undefined,
              }
          : {}),
      }));

      setSaving(true);
      try {
        await expenseApi.create({
          title: title.trim(),
          category,
          supplierName: supplierName.trim() || undefined,
          items: parsedItems,
          paidAmount: computedPaidNow,
          paymentMethod,
          expenseDate,
          notes: notes.trim() || undefined,
        });
        setShowAddModal(false);
        await loadExpenses();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Failed to save purchase');
      } finally {
        setSaving(false);
      }
    } else {
      const amt = Number(flatAmount);
      if (!Number.isFinite(amt) || amt <= 0) {
        setFormError('Please enter a valid total amount.');
        return;
      }
      setSaving(true);
      try {
        await expenseApi.create({
          title: title.trim(),
          category,
          supplierName: supplierName.trim() || undefined,
          amount: amt,
          paidAmount: computedPaidNow,
          paymentMethod,
          expenseDate,
          notes: notes.trim() || undefined,
        });
        setShowAddModal(false);
        await loadExpenses();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Failed to save expense');
      } finally {
        setSaving(false);
      }
    }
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

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer px-2 py-1.5 max-sm:col-span-2">
          <input
            type="checkbox"
            checked={includeDeleted}
            onChange={(e) => setIncludeDeleted(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600"
          />
          <span>Show marked deleted</span>
        </label>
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
                      {!isDeleted && (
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
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col border border-slate-200">
            <div className="px-6 py-4 bg-gradient-to-r from-rose-600 to-pink-600 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Add Seller Purchase / Expense</h3>
                <p className="text-xs text-rose-100">
                  List purchased items, seller name, and paid vs remaining installment amount.
                </p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-xl text-rose-100 hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4 overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Purchase Name / Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. King Sports Batch #1"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Seller / Supplier Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. King Sports"
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    list="seller-suggestions"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  <datalist id="seller-suggestions">
                    {suppliers.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Purchase Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => {
                      const val = e.target.value as ExpenseCategory;
                      setCategory(val);
                      if (val === 'OTHER') setUseItemized(false);
                      else setUseItemized(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Purchase Date
                  </label>
                  <input
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              {/* Mode toggle */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <span className="text-xs font-extrabold uppercase text-slate-600">
                  {useItemized ? 'Items Purchased' : 'Flat Expense Amount'}
                </span>
                <button
                  type="button"
                  onClick={() => setUseItemized((v) => !v)}
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  {useItemized ? 'Switch to single total amount' : 'Switch to itemized list'}
                </button>
              </div>

              {useItemized ? (
                <div className="space-y-2.5">
                  {draftItems.map((row, idx) => {
                    const line =
                      (Math.max(0, Number(row.quantity) || 0) *
                        Math.max(0, Number(row.unitPrice) || 0)) ||
                      0;
                    const chosenProduct = inventoryProducts.find(
                      (p) => p._id === row.existingProductId
                    );
                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-2xl border space-y-2.5 transition-all ${
                          row.addToInventory
                            ? 'bg-emerald-50/50 border-emerald-300'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="grid grid-cols-12 gap-2 items-end">
                          <div className="col-span-12 sm:col-span-5">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Item Name *
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. Socks, Boots, Jersey"
                              value={row.itemName}
                              onChange={(e) => handleUpdateItemRow(idx, 'itemName', e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                            />
                          </div>
                          <div className="col-span-4 sm:col-span-2">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Qty *
                            </label>
                            <input
                              type="number"
                              min="1"
                              required
                              value={row.quantity}
                              onChange={(e) => handleUpdateItemRow(idx, 'quantity', e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                            />
                          </div>
                          <div className="col-span-5 sm:col-span-3">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Cost Price (₹) *
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              required
                              placeholder="0"
                              value={row.unitPrice}
                              onChange={(e) => handleUpdateItemRow(idx, 'unitPrice', e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                            />
                          </div>
                          <div className="col-span-3 sm:col-span-2 flex items-center justify-between gap-1 pb-1.5">
                            <span className="text-xs font-extrabold text-slate-800">
                              {formatINR(line)}
                            </span>
                            {draftItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveItemRow(idx)}
                                className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Add directly to Inventory toggle */}
                        <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
                          <label className="inline-flex items-center gap-2 text-xs font-bold text-emerald-900 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={row.addToInventory}
                              onChange={(e) =>
                                handleUpdateItemRow(idx, 'addToInventory', e.target.checked)
                              }
                              className="rounded border-emerald-400 text-emerald-600"
                            />
                            <PackageCheck className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Also add this item directly into Inventory (+{row.quantity || 1} stock)</span>
                          </label>

                          {row.addToInventory && (
                            <div className="p-3 rounded-xl bg-white border border-emerald-200 space-y-2.5">
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateItemRow(idx, 'inventoryMode', 'NEW')}
                                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border ${
                                    row.inventoryMode === 'NEW'
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'bg-slate-50 border-slate-200 text-slate-600'
                                  }`}
                                >
                                  Create New Product
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateItemRow(idx, 'inventoryMode', 'EXISTING')
                                  }
                                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border ${
                                    row.inventoryMode === 'EXISTING'
                                      ? 'bg-indigo-600 border-indigo-600 text-white'
                                      : 'bg-slate-50 border-slate-200 text-slate-600'
                                  }`}
                                >
                                  Restock Existing Product
                                </button>
                              </div>

                              {row.inventoryMode === 'EXISTING' ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                                      Select Existing Product *
                                    </label>
                                    <select
                                      value={row.existingProductId}
                                      onChange={(e) =>
                                        handleUpdateItemRow(idx, 'existingProductId', e.target.value)
                                      }
                                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                                    >
                                      <option value="">-- Choose Product --</option>
                                      {inventoryProducts.map((p) => (
                                        <option key={p._id} value={p._id}>
                                          {p.name} ({p.categoryName})
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                                      Select Variant *
                                    </label>
                                    <select
                                      value={row.existingVariantId}
                                      onChange={(e) =>
                                        handleUpdateItemRow(idx, 'existingVariantId', e.target.value)
                                      }
                                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                                    >
                                      <option value="">-- Choose Variant --</option>
                                      {(chosenProduct?.variants || []).map((v) => (
                                        <option key={v._id} value={v._id}>
                                          {v.variantLabel} (Stock: {v.stockQty} • Sell:{' '}
                                          {formatINR(v.sellingPrice)})
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              ) : (
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                  <div>
                                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                                      Category *
                                    </label>
                                    <select
                                      value={row.categoryId}
                                      onChange={(e) =>
                                        handleUpdateItemRow(idx, 'categoryId', e.target.value)
                                      }
                                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                                    >
                                      <option value="">Select Category</option>
                                      {categories.map((c) => (
                                        <option key={c._id} value={c._id}>
                                          {c.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                                      Selling Price (₹) *
                                    </label>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      required
                                      placeholder="e.g. 599"
                                      value={row.sellingPrice}
                                      onChange={(e) =>
                                        handleUpdateItemRow(idx, 'sellingPrice', e.target.value)
                                      }
                                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                                      Fit Type
                                    </label>
                                    <select
                                      value={row.fit}
                                      onChange={(e) => handleUpdateItemRow(idx, 'fit', e.target.value)}
                                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                                    >
                                      <option value="">Standard</option>
                                      {FIT_OPTIONS.map((f) => (
                                        <option key={f} value={f}>
                                          {f}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                                      Size (Opt)
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="e.g. L, UK 8"
                                      value={row.size}
                                      onChange={(e) =>
                                        handleUpdateItemRow(idx, 'size', e.target.value)
                                      }
                                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                                      Color (Opt)
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="e.g. Black"
                                      value={row.color}
                                      onChange={(e) =>
                                        handleUpdateItemRow(idx, 'color', e.target.value)
                                      }
                                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                                      Brand (Opt)
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="e.g. Nivia"
                                      value={row.brand}
                                      onChange={(e) =>
                                        handleUpdateItemRow(idx, 'brand', e.target.value)
                                      }
                                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                                    />
                                  </div>
                                  <div className="col-span-2 sm:col-span-3">
                                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                                      Barcode (Optional)
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="Scan or type barcode"
                                      value={row.barcode}
                                      onChange={(e) =>
                                        handleUpdateItemRow(idx, 'barcode', e.target.value)
                                      }
                                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-mono bg-white"
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Another Item
                  </button>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Total Bill Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    placeholder="e.g. 7000"
                    value={flatAmount}
                    onChange={(e) => setFlatAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
              )}

              {/* Payment & Remaining Box */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-50 to-amber-50/50 border border-amber-200 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Total Bill Amount:</span>
                  <span className="text-base font-extrabold text-slate-900">
                    {formatINR(computedTotalBill)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Amount Paid Now (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={computedTotalBill || undefined}
                      step="0.01"
                      placeholder={String(computedTotalBill || 0)}
                      value={paidAmountInput}
                      onChange={(e) => setPaidAmountInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold bg-white"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Leave empty to mark full bill paid now; enter partial amount (e.g. 3000) for installments.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Payment Mode
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as 'CASH' | 'UPI')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="CASH">Hand Cash</option>
                      <option value="UPI">QR Code</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-amber-200/80 text-xs">
                  <span className="font-bold text-amber-900">Remaining Payable to Seller:</span>
                  <span className="text-base font-extrabold text-amber-800">
                    {formatINR(computedRemaining)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Bill number or delivery remark"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm"
                >
                  {saving ? 'Saving...' : 'Save Purchase'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
