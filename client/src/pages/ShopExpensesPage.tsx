import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Gift,
  Home,
  Package,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  Users,
  Wallet,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { expenseApi } from '../services/expense.service';
import { inventoryApi } from '../services/inventory.service';
import { Expense, ExpenseCategory, ExpenseSummary, Product, SponsorType } from '../types';
import { formatDateOnly, formatINR } from '../utils/format';

type ShopExpenseCat = 'ELECTRICITY' | 'RENT' | 'SALARY' | 'MAINTENANCE' | 'SPONSORSHIP' | 'OTHER';

interface SponsorItemDraft {
  uid: string;
  productId: string;
  variantId: string;
  itemName: string;
  maxStock: number;
  quantity: string;
  unitCost: number;
}

const SHOP_EXPENSE_CATEGORIES: Array<{
  value: ShopExpenseCat;
  label: string;
  placeholder: string;
  paidToLabel: string;
  paidToPlaceholder: string;
  badgeClass: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    value: 'ELECTRICITY',
    label: 'Electricity',
    placeholder: 'e.g. Monthly Electricity Bill',
    paidToLabel: 'Consumer / Board (Optional)',
    paidToPlaceholder: 'e.g. KSEB / Meter #12',
    badgeClass: 'bg-amber-100 text-amber-900',
    icon: Zap,
  },
  {
    value: 'RENT',
    label: 'Shop Rent',
    placeholder: 'e.g. December Shop Rent',
    paidToLabel: 'Landlord / Building Owner (Optional)',
    paidToPlaceholder: 'e.g. Building Owner Name',
    badgeClass: 'bg-sky-100 text-sky-900',
    icon: Home,
  },
  {
    value: 'SALARY',
    label: 'Employee Salary',
    placeholder: 'e.g. Monthly Staff Salary',
    paidToLabel: 'Employee / Staff Name',
    paidToPlaceholder: 'e.g. Rahul, Arun',
    badgeClass: 'bg-emerald-100 text-emerald-900',
    icon: Users,
  },
  {
    value: 'MAINTENANCE',
    label: 'Maintenance & Repairs',
    placeholder: 'e.g. AC Service / Light Repair',
    paidToLabel: 'Technician / Vendor (Optional)',
    paidToPlaceholder: 'e.g. Service Center',
    badgeClass: 'bg-indigo-100 text-indigo-900',
    icon: Wrench,
  },
  {
    value: 'SPONSORSHIP',
    label: 'Sponsorship',
    placeholder: 'e.g. EYCC Tournament Jersey / Cash Sponsor',
    paidToLabel: 'Sponsored To (Team / Event)',
    paidToPlaceholder: 'e.g. EYCC Club / Local Tournament',
    badgeClass: 'bg-pink-100 text-pink-900',
    icon: Gift,
  },
  {
    value: 'OTHER',
    label: 'Other Expense',
    placeholder: 'e.g. Carry Bags, Tea, Internet Bill',
    paidToLabel: 'Paid To (Optional)',
    paidToPlaceholder: 'Person or shop name',
    badgeClass: 'bg-slate-200 text-slate-800',
    icon: Receipt,
  },
];

export const ShopExpensesPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary>({
    totalAmount: 0,
    cashAmount: 0,
    upiAmount: 0,
    bankAmount: 0,
    expenseCount: 0,
  });
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterCat, setFilterCat] = useState<ShopExpenseCat | ''>('');
  const [filterMode, setFilterMode] = useState<'CASH' | 'UPI' | ''>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [hideAllDetails, setHideAllDetails] = useState(false);
  const [cardDetailOverrides, setCardDetailOverrides] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  // Add Expense Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [category, setCategory] = useState<ShopExpenseCat>('ELECTRICITY');
  const [title, setTitle] = useState('');
  const [paidTo, setPaidTo] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Sponsorship (Cash / Product Stock / Both)
  const [sponsorType, setSponsorType] = useState<SponsorType>('CASH');
  const [sponsorCashAmount, setSponsorCashAmount] = useState('');
  const [sponsorItems, setSponsorItems] = useState<SponsorItemDraft[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [sponsorSearch, setSponsorSearch] = useState('');
  const [selectedProdId, setSelectedProdId] = useState('');
  const [selectedVarId, setSelectedVarId] = useState('');
  const [sponsorItemQty, setSponsorItemQty] = useState('1');

  // Mark Deleted Modal
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Edit Expense Modal (Admin only)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editCategory, setEditCategory] = useState<ShopExpenseCat>('ELECTRICITY');
  const [editTitle, setEditTitle] = useState('');
  const [editPaidTo, setEditPaidTo] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editMethod, setEditMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await expenseApi.list({
        category: filterCat || undefined,
        categoryGroup: 'SHOP_EXPENSES',
        paymentMethod: filterMode,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        includeDeleted: false,
        search: debouncedSearch || undefined,
        limit: 150,
      });
      setExpenses(res.expenses.items);
      setSummary(res.summary);
    } finally {
      setLoading(false);
    }
  }, [filterCat, filterMode, startDate, endDate, debouncedSearch]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const categoryTotals = useMemo(() => {
    const map: Record<ShopExpenseCat, number> = {
      ELECTRICITY: 0,
      RENT: 0,
      SALARY: 0,
      MAINTENANCE: 0,
      SPONSORSHIP: 0,
      OTHER: 0,
    };
    expenses.forEach((e) => {
      if (e.status === 'DELETED') return;
      if (e.category in map) {
        map[e.category as ShopExpenseCat] += e.paidAmount ?? e.amount;
      }
    });
    return map;
  }, [expenses]);

  const selectedCatMeta =
    SHOP_EXPENSE_CATEGORIES.find((c) => c.value === category) || SHOP_EXPENSE_CATEGORIES[0];

  const loadSponsorProducts = useCallback(async () => {
    try {
      const res = await inventoryApi.getProducts({ limit: 200 });
      const activeProds = res.items.filter((p) => !p.isCustomService && p.variants.length > 0);
      setCatalogProducts(activeProds);
      if (activeProds.length > 0) {
        setSelectedProdId(activeProds[0]._id);
        setSelectedVarId(activeProds[0].variants[0]?._id || '');
      }
    } catch {
      // ignore non-blocking
    }
  }, []);

  const filteredSponsorProducts = useMemo(() => {
    const q = sponsorSearch.trim().toLowerCase();
    if (!q) return catalogProducts;
    return catalogProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q) ||
        p.variants.some((v) => v.variantLabel.toLowerCase().includes(q))
    );
  }, [catalogProducts, sponsorSearch]);

  const selectedSponsorProduct = useMemo(
    () => catalogProducts.find((p) => p._id === selectedProdId) || null,
    [catalogProducts, selectedProdId]
  );

  const handleAddSponsorItem = () => {
    if (!selectedSponsorProduct) return;
    const variant =
      selectedSponsorProduct.variants.find((v) => v._id === selectedVarId) ||
      selectedSponsorProduct.variants[0];
    if (!variant) return;
    const qty = Math.max(1, parseInt(sponsorItemQty, 10) || 1);
    if (variant.stockQty < qty) {
      setFormError(
        `Only ${variant.stockQty} unit(s) in stock for ${selectedSponsorProduct.name} (${variant.variantLabel}).`
      );
      return;
    }
    setFormError(null);
    setSponsorItems((prev) => {
      const existingIdx = prev.findIndex((it) => it.variantId === variant._id);
      if (existingIdx >= 0) {
        const nextQty = prev[existingIdx].quantity
          ? Number(prev[existingIdx].quantity) + qty
          : qty;
        if (nextQty > variant.stockQty) {
          setFormError(`Maximum available stock is ${variant.stockQty}.`);
          return prev;
        }
        return prev.map((it, idx) =>
          idx === existingIdx ? { ...it, quantity: String(nextQty) } : it
        );
      }
      return [
        ...prev,
        {
          uid: `${variant._id}-${Date.now()}`,
          productId: selectedSponsorProduct._id,
          variantId: variant._id,
          itemName: `${selectedSponsorProduct.name} (${variant.variantLabel})`,
          maxStock: variant.stockQty,
          quantity: String(qty),
          unitCost: variant.costPrice ?? 0,
        },
      ];
    });
    setSponsorItemQty('1');
  };

  const openAddModal = (presetCat: ShopExpenseCat = 'ELECTRICITY') => {
    setFormError(null);
    setCategory(presetCat);
    setTitle('');
    setPaidTo('');
    setAmount('');
    setPaymentMethod('CASH');
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setNotes('');
    setSponsorType('CASH');
    setSponsorCashAmount('');
    setSponsorItems([]);
    setSponsorSearch('');
    setSponsorItemQty('1');
    loadSponsorProducts();
    setShowAddModal(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError('Please enter an expense title.');
      return;
    }

    if (category === 'SPONSORSHIP') {
      const usesProducts = sponsorType === 'PRODUCT' || sponsorType === 'BOTH';
      const usesCash = sponsorType === 'CASH' || sponsorType === 'BOTH';
      const cashVal = Number(sponsorType === 'CASH' ? amount : sponsorCashAmount) || 0;

      if (usesProducts && sponsorItems.length === 0) {
        setFormError('Please add at least one product to sponsor from inventory.');
        return;
      }
      if (usesCash && cashVal <= 0) {
        setFormError('Please enter a cash sponsorship amount greater than 0.');
        return;
      }

      setSaving(true);
      try {
        await expenseApi.create({
          title: title.trim(),
          category: 'SPONSORSHIP',
          sponsorType,
          amount: sponsorType === 'CASH' ? cashVal : 0,
          sponsorCashAmount: usesCash ? cashVal : 0,
          items: usesProducts
            ? sponsorItems.map((it) => ({
                itemName: it.itemName,
                quantity: Math.max(1, parseInt(it.quantity, 10) || 1),
                unitPrice: isAdmin ? Math.max(0, it.unitCost) : 0,
                productId: it.productId,
                variantId: it.variantId,
              }))
            : undefined,
          paymentMethod,
          expenseDate,
          paidTo: paidTo.trim() || undefined,
          notes: notes.trim() || undefined,
        });
        setShowAddModal(false);
        await loadExpenses();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Failed to save sponsorship');
      } finally {
        setSaving(false);
      }
      return;
    }

    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError('Please enter an expense title and amount greater than 0.');
      return;
    }

    setSaving(true);
    try {
      await expenseApi.create({
        title: title.trim(),
        category,
        amount: amt,
        paidAmount: amt,
        paymentMethod,
        expenseDate,
        paidTo: paidTo.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setShowAddModal(false);
      await loadExpenses();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save expense');
    } finally {
      setSaving(false);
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

  const openEditModal = (exp: Expense) => {
    setEditingExpense(exp);
    const cat = SHOP_EXPENSE_CATEGORIES.some((c) => c.value === exp.category)
      ? (exp.category as ShopExpenseCat)
      : 'OTHER';
    setEditCategory(cat);
    setEditTitle(exp.title);
    setEditPaidTo(exp.paidTo || '');
    if (exp.category === 'SPONSORSHIP') {
      const hasItems = (exp.items?.length ?? 0) > 0;
      setEditAmount(String(hasItems ? exp.sponsorCashAmount ?? 0 : exp.sponsorCashAmount ?? exp.amount));
    } else {
      setEditAmount(String(exp.paidAmount ?? exp.amount));
    }
    setEditMethod(exp.paymentMethod);
    setEditDate(new Date(exp.expenseDate).toISOString().slice(0, 10));
    setEditNotes(exp.notes || '');
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExpense) return;
    setEditError(null);
    if (editTitle.trim().length < 2) {
      setEditError('Please enter a valid expense title.');
      return;
    }

    const isSponsor = editingExpense.category === 'SPONSORSHIP';
    const hasSponsorItems = isSponsor && (editingExpense.items?.length ?? 0) > 0;
    const numericAmt = Number(editAmount || 0);
    if ((!isSponsor || !hasSponsorItems) && (!Number.isFinite(numericAmt) || numericAmt <= 0)) {
      setEditError('Please enter an amount greater than 0.');
      return;
    }
    if (hasSponsorItems && (!Number.isFinite(numericAmt) || numericAmt < 0)) {
      setEditError('Extra cash amount cannot be negative.');
      return;
    }

    setEditBusy(true);
    try {
      await expenseApi.update(editingExpense._id, {
        title: editTitle.trim(),
        ...(isSponsor ? { sponsorCashAmount: numericAmt } : { category: editCategory, amount: numericAmt }),
        paymentMethod: editMethod,
        expenseDate: editDate || undefined,
        paidTo: editPaidTo.trim(),
        notes: editNotes.trim(),
      });
      setEditingExpense(null);
      await loadExpenses();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update expense');
    } finally {
      setEditBusy(false);
    }
  };

  const getCatMeta = (cat: ExpenseCategory) =>
    SHOP_EXPENSE_CATEGORIES.find((c) => c.value === cat) ||
    SHOP_EXPENSE_CATEGORIES[SHOP_EXPENSE_CATEGORIES.length - 1];

  const isDetailsVisible = (id: string) => {
    if (cardDetailOverrides[id] !== undefined) return cardDetailOverrides[id];
    return !hideAllDetails;
  };

  const toggleCardDetails = (id: string) => {
    setCardDetailOverrides((prev) => ({ ...prev, [id]: !isDetailsVisible(id) }));
  };

  const toggleAllDetails = () => {
    setHideAllDetails((prev) => !prev);
    setCardDetailOverrides({});
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Quick Tab Switcher for Mobile & Seamless Costs Navigation */}
      {isAdmin && (
        <div className="inline-flex max-sm:grid max-sm:grid-cols-2 max-sm:w-full p-1 rounded-2xl bg-slate-200/75 border border-slate-200 gap-1">
          <Link
            to="/expenses"
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1.5 transition-all"
          >
            <Wallet className="w-4 h-4" />
            <span>Seller Purchases</span>
          </Link>
          <Link
            to="/shop-expenses"
            className="px-4 py-2 rounded-xl bg-white text-fuchsia-800 shadow-xs text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5"
          >
            <Building2 className="w-4 h-4" />
            <span>Shop Expenses</span>
          </Link>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-2xl max-sm:text-xl font-extrabold tracking-tight text-slate-900">
            Shop Expenses (Rent, Power &amp; Staff)
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Track Electricity, Rent, Employee Salaries, Maintenance &amp; Other shop operating costs.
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
            onClick={() => openAddModal('ELECTRICITY')}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-violet-600 hover:from-fuchsia-700 hover:to-violet-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Shop Expense</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 max-sm:gap-2.5">
        <div className="bg-gradient-to-br from-fuchsia-50 to-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-fuchsia-200/90 shadow-xs max-sm:col-span-2 min-w-0">
          <div className="flex items-center justify-between gap-1 text-fuchsia-900">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase leading-tight">
              Total Shop Expenses
            </span>
            <Building2 className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-2xl max-sm:text-xl font-extrabold text-fuchsia-950 mt-1.5 truncate">
            {formatINR(summary.totalAmount)}
          </p>
          <p className="text-[11px] max-sm:text-[10px] text-fuchsia-800 mt-1">
            {summary.expenseCount} bill(s) • Cash {formatINR(summary.cashAmount)} • QR{' '}
            {formatINR(summary.upiAmount)}
          </p>
        </div>

        <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-amber-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-amber-800">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase leading-tight">
              Electricity
            </span>
            <Zap className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-xl max-sm:text-lg font-extrabold text-slate-900 mt-1.5 truncate">
            {formatINR(categoryTotals.ELECTRICITY)}
          </p>
        </div>

        <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-sky-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-sky-800">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase leading-tight">
              Rent
            </span>
            <Home className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-xl max-sm:text-lg font-extrabold text-slate-900 mt-1.5 truncate">
            {formatINR(categoryTotals.RENT)}
          </p>
        </div>

        <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-emerald-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-emerald-800">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase leading-tight">
              Employee Salary
            </span>
            <Users className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-xl max-sm:text-lg font-extrabold text-slate-900 mt-1.5 truncate">
            {formatINR(categoryTotals.SALARY)}
          </p>
        </div>

        <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-pink-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-pink-800">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase leading-tight">
              Sponsorship
            </span>
            <Gift className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-xl max-sm:text-lg font-extrabold text-slate-900 mt-1.5 truncate">
            {formatINR(categoryTotals.SPONSORSHIP)}
          </p>
        </div>

        <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-slate-700">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase leading-tight">
              Maint. &amp; Other
            </span>
            <Wrench className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-xl max-sm:text-lg font-extrabold text-slate-900 mt-1.5 truncate">
            {formatINR(categoryTotals.MAINTENANCE + categoryTotals.OTHER)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 max-sm:grid-cols-2 max-sm:gap-2 items-center">
        <div className="relative sm:col-span-2 max-sm:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, staff name, or note..."
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value as ShopExpenseCat | '')}
          className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white font-medium w-full min-w-0"
        >
          <option value="">All Categories</option>
          {SHOP_EXPENSE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          value={filterMode}
          onChange={(e) => setFilterMode(e.target.value as 'CASH' | 'UPI' | '')}
          className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white font-medium w-full min-w-0"
        >
          <option value="">All Modes</option>
          <option value="CASH">Hand Cash</option>
          <option value="UPI">QR Code</option>
        </select>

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

      {/* Expense List */}
      <div className="space-y-3">
        {loading ? (
          <div className="h-32 rounded-3xl bg-slate-200 animate-pulse" />
        ) : expenses.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-600">
              No shop expenses recorded for this filter yet.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {SHOP_EXPENSE_CATEGORIES.slice(0, 4).map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => openAddModal(value)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-fuchsia-50 hover:text-fuchsia-800 border border-slate-200 text-xs font-bold flex items-center gap-1.5"
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>+ Log {label}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          expenses.map((exp) => {
            const isDeleted = exp.status === 'DELETED';
            const meta = getCatMeta(exp.category);
            const Icon = meta.icon;
            const hasDetails = Boolean(exp.notes || exp.paidTo);
            const showDetails = isDetailsVisible(exp._id);

            return (
              <div
                key={exp._id}
                className={`rounded-3xl max-sm:rounded-2xl border p-4 sm:p-5 max-sm:p-3.5 shadow-xs space-y-2.5 transition-all ${
                  isDeleted ? 'bg-slate-100/80 border-slate-300 opacity-75' : 'bg-white border-slate-200/90'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-lg text-[11px] max-sm:text-[10px] font-bold inline-flex items-center gap-1 ${meta.badgeClass}`}
                      >
                        <Icon className="w-3 h-3" />
                        {meta.label}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-lg text-[11px] max-sm:text-[10px] font-bold ${
                          exp.paymentMethod === 'CASH'
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-violet-100 text-violet-800'
                        }`}
                      >
                        {exp.paymentMethod === 'CASH' ? 'Hand Cash' : 'QR Code'}
                      </span>
                      {exp.paidTo && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-800 text-[11px] max-sm:text-[10px] font-bold">
                          To: {exp.paidTo}
                        </span>
                      )}
                      {isDeleted && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-rose-600 text-white text-[11px] max-sm:text-[10px] font-extrabold">
                          MARKED DELETED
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
                      {exp.category === 'SPONSORSHIP' && exp.sponsorType && (
                        <span className="ml-2 px-2 py-0.5 rounded-md bg-pink-50 border border-pink-200 text-pink-800 font-bold text-[10px]">
                          {exp.sponsorType === 'PRODUCT'
                            ? 'Product Stock'
                            : exp.sponsorType === 'BOTH'
                              ? 'Product + Cash'
                              : 'Cash Sponsor'}
                        </span>
                      )}
                    </p>
                    {exp.category === 'SPONSORSHIP' && exp.items && exp.items.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {exp.items.map((it, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-pink-50/70 border border-pink-200 text-[11px] font-semibold text-pink-950"
                          >
                            <Package className="w-3 h-3 text-pink-700" />
                            <span>
                              {it.quantity}× {it.itemName}
                            </span>
                            {isAdmin && it.lineTotal > 0 && (
                              <span className="text-pink-700 font-bold">
                                ({formatINR(it.lineTotal)})
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 max-sm:pt-2 max-sm:border-t max-sm:border-slate-100">
                    <p className="text-xl max-sm:text-lg font-extrabold text-fuchsia-800">
                      {formatINR(exp.paidAmount ?? exp.amount)}
                    </p>

                    <div className="flex items-center gap-1.5">
                      {hasDetails && (
                        <button
                          type="button"
                          onClick={() => toggleCardDetails(exp._id)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                        >
                          {showDetails ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              <span className="max-sm:hidden">Hide</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              <span className="max-sm:hidden">Details</span>
                            </>
                          )}
                        </button>
                      )}

                      {isAdmin && !isDeleted && (
                        <>
                          <button
                            onClick={() => openEditModal(exp)}
                            className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-xs font-bold flex items-center gap-1"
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
                            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Mark Deleted</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {isDeleted && exp.deleteReason && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    <strong>Marked deleted by {exp.deletedByName}:</strong> {exp.deleteReason}
                  </div>
                )}

                {showDetails && exp.notes && (
                  <div className="text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                    <strong>Notes:</strong> {exp.notes}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Shop Expense Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden my-auto border border-slate-200">
            <div className="px-6 py-4 bg-gradient-to-r from-fuchsia-600 to-violet-600 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Add Shop Expense</h3>
                <p className="text-xs text-fuchsia-100">
                  Log Electricity, Rent, Employee Salary, Maintenance, or other shop bills.
                </p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-xl text-fuchsia-100 hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Expense Type *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SHOP_EXPENSE_CATEGORIES.map(({ value, label, icon: Icon }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setCategory(value)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all ${
                        category === value
                          ? 'border-fuchsia-600 bg-fuchsia-50 text-fuchsia-900 shadow-xs'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Expense Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder={selectedCatMeta.placeholder}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {selectedCatMeta.paidToLabel}
                  </label>
                  <input
                    type="text"
                    placeholder={selectedCatMeta.paidToPlaceholder}
                    value={paidTo}
                    onChange={(e) => setPaidTo(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                {(category !== 'SPONSORSHIP' || sponsorType === 'CASH') && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Amount (₹) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>
                )}

                {category === 'SPONSORSHIP' && sponsorType === 'BOTH' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Cash Given (₹) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      placeholder="0.00"
                      value={sponsorCashAmount}
                      onChange={(e) => setSponsorCashAmount(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>
                )}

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

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              {category === 'SPONSORSHIP' && (
                <div className="p-3.5 rounded-2xl bg-pink-50/70 border border-pink-200 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-pink-950 mb-1.5">
                      What are you sponsoring? *
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'CASH', label: 'Cash Only' },
                          { id: 'PRODUCT', label: 'Product Stock' },
                          { id: 'BOTH', label: 'Product + Cash' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSponsorType(opt.id)}
                          className={`py-2 px-2 rounded-xl border text-xs font-bold transition-all ${
                            sponsorType === opt.id
                              ? 'bg-pink-600 border-pink-600 text-white shadow-xs'
                              : 'bg-white border-pink-200 text-pink-900 hover:bg-pink-100/60'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(sponsorType === 'PRODUCT' || sponsorType === 'BOTH') && (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={sponsorSearch}
                        onChange={(e) => setSponsorSearch(e.target.value)}
                        placeholder="Filter inventory products..."
                        className="w-full px-3 py-2 rounded-xl border border-pink-200 bg-white text-xs"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Product
                          </label>
                          <select
                            value={selectedProdId}
                            onChange={(e) => {
                              const nextId = e.target.value;
                              setSelectedProdId(nextId);
                              const found = catalogProducts.find((p) => p._id === nextId);
                              setSelectedVarId(found?.variants[0]?._id || '');
                            }}
                            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                          >
                            {filteredSponsorProducts.map((p) => (
                              <option key={p._id} value={p._id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Variant &amp; Stock
                          </label>
                          <select
                            value={selectedVarId}
                            onChange={(e) => setSelectedVarId(e.target.value)}
                            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                          >
                            {(selectedSponsorProduct?.variants || []).map((v) => (
                              <option key={v._id} value={v._id}>
                                {v.variantLabel} ({v.stockQty} left
                                {isAdmin ? ` • Cost ${formatINR(v.costPrice ?? 0)}` : ''})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex items-end gap-1.5">
                          <div className="w-16">
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Qty
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={sponsorItemQty}
                              onChange={(e) => setSponsorItemQty(e.target.value)}
                              className="w-full px-2 py-2 rounded-xl border border-slate-300 text-xs bg-white text-center font-bold"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleAddSponsorItem}
                            className="px-3 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold shrink-0"
                          >
                            + Add
                          </button>
                        </div>
                      </div>

                      {sponsorItems.length > 0 && (
                        <div className="space-y-1.5 bg-white rounded-xl border border-pink-200 p-2.5">
                          {sponsorItems.map((it) => {
                            const qtyNum = Math.max(1, parseInt(it.quantity, 10) || 1);
                            return (
                              <div
                                key={it.uid}
                                className="flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="font-semibold text-slate-800 truncate">
                                  {qtyNum}× {it.itemName}
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  {isAdmin && (
                                    <span className="font-bold text-pink-800">
                                      Cost: {formatINR(it.unitCost * qtyNum)}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSponsorItems((prev) =>
                                        prev.filter((x) => x.uid !== it.uid)
                                      )
                                    }
                                    className="text-rose-600 hover:text-rose-800"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                          {isAdmin && (
                            <p className="text-[11px] font-bold text-pink-900 pt-1 border-t border-pink-100">
                              Sponsored Stock Cost:{' '}
                              {formatINR(
                                sponsorItems.reduce(
                                  (s, it) =>
                                    s + it.unitCost * Math.max(1, parseInt(it.quantity, 10) || 1),
                                  0
                                )
                              )}{' '}
                              (deducted from stock &amp; recorded in expenses)
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Bill period, receipt ref, etc."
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
                  className="px-6 py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm"
                >
                  {saving ? 'Saving...' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Shop Expense Modal (Admin Only) */}
      {editingExpense && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-gradient-to-r from-sky-700 to-indigo-700 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">Edit Expense (Admin)</h3>
              <button
                onClick={() => setEditingExpense(null)}
                className="p-1.5 rounded-xl text-sky-100 hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              {editError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {editError}
                </div>
              )}

              {editingExpense.category !== 'SPONSORSHIP' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as ShopExpenseCat)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                  >
                    {SHOP_EXPENSE_CATEGORIES.filter((c) => c.value !== 'SPONSORSHIP').map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {editingExpense.category === 'SPONSORSHIP' &&
                editingExpense.items &&
                editingExpense.items.length > 0 && (
                  <div className="p-3 rounded-xl bg-pink-50 border border-pink-200 text-xs text-pink-900 space-y-1">
                    <p className="font-bold">Sponsored Items (stock already deducted):</p>
                    {editingExpense.items.map((it, idx) => (
                      <p key={idx}>
                        • {it.quantity}× {it.itemName} ({formatINR(it.lineTotal)})
                      </p>
                    ))}
                  </div>
                )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {editingExpense.category === 'SPONSORSHIP' &&
                    (editingExpense.items?.length ?? 0) > 0
                      ? 'Extra Cash Given (₹)'
                      : 'Amount (₹) *'}
                  </label>
                  <input
                    type="number"
                    min={
                      editingExpense.category === 'SPONSORSHIP' &&
                      (editingExpense.items?.length ?? 0) > 0
                        ? 0
                        : 1
                    }
                    step="0.01"
                    required
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={editMethod}
                    onChange={(e) => setEditMethod(e.target.value as 'CASH' | 'UPI')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="CASH">Hand Cash</option>
                    <option value="UPI">QR Code</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Paid To</label>
                  <input
                    type="text"
                    value={editPaidTo}
                    onChange={(e) => setEditPaidTo(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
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

      {/* Mark Deleted Modal */}
      {deletingExpense && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-rose-600 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">Mark Expense as Deleted</h3>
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
                Expense <strong>{deletingExpense.title}</strong> will be excluded from totals and
                marked as <strong>DELETED</strong> (archived safely).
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
