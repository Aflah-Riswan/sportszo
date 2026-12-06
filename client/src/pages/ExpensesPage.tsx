import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  PackageCheck,
  Plus,
  QrCode,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useDebounce } from '../hooks/useDebounce';
import { expenseApi } from '../services/expense.service';
import { inventoryApi } from '../services/inventory.service';
import { Expense, ExpenseCategory, ExpenseSummary, Product } from '../types';
import { formatDateOnly, formatINR } from '../utils/format';

const EXPENSE_CATEGORIES: Array<{ value: ExpenseCategory; label: string }> = [
  { value: 'STOCK_PURCHASE', label: 'Product Stock Purchase' },
  { value: 'OTHER', label: 'Other Product Cost' },
];

export const ExpensesPage: React.FC = () => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary>({
    totalAmount: 0,
    cashAmount: 0,
    upiAmount: 0,
    bankAmount: 0,
    expenseCount: 0,
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  const [filterCat, setFilterCat] = useState<ExpenseCategory | ''>('');
  const [filterMode, setFilterMode] = useState<'CASH' | 'UPI' | ''>('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  // Form states
  const [category, setCategory] = useState<ExpenseCategory>('STOCK_PURCHASE');
  const [title, setTitle] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [quantityAdded, setQuantityAdded] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await expenseApi.list({
        category: filterCat,
        paymentMethod: filterMode,
        search: debouncedSearch || undefined,
        limit: 100,
      });
      setExpenses(res.expenses.items);
      setSummary(res.summary);
    } finally {
      setLoading(false);
    }
  }, [filterCat, filterMode, debouncedSearch]);

  const loadProducts = useCallback(async () => {
    try {
      const prodRes = await inventoryApi.getProducts({ limit: 200 });
      setProducts(prodRes.items.filter((p) => !p.isCustomService));
    } catch {
      // Ignore non-critical error
    }
  }, []);

  useEffect(() => {
    loadExpenses();
    loadProducts();
  }, [loadExpenses, loadProducts]);

  const selectedProduct = useMemo(
    () => products.find((p) => p._id === selectedProductId) || null,
    [products, selectedProductId]
  );

  const selectedVariant = useMemo(
    () => selectedProduct?.variants.find((v) => v._id === selectedVariantId) || null,
    [selectedProduct, selectedVariantId]
  );

  const handleProductChange = (pid: string) => {
    setSelectedProductId(pid);
    const prod = products.find((p) => p._id === pid);
    if (prod && prod.variants.length > 0) {
      setSelectedVariantId(prod.variants[0]._id);
      if (!title.trim()) {
        setTitle(`Stock Purchase - ${prod.name}`);
      }
    } else {
      setSelectedVariantId('');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const numAmt = Number(amount);
    if (!title.trim() || !Number.isFinite(numAmt) || numAmt <= 0) {
      setFormError('Please enter a valid title and purchase amount.');
      return;
    }

    const qtyNum = parseInt(quantityAdded, 10) || 0;
    if (selectedVariantId && qtyNum <= 0) {
      setFormError('Please enter the number of stocks bought for the selected product.');
      return;
    }

    setSaving(true);
    try {
      await expenseApi.create({
        title: title.trim(),
        category,
        amount: numAmt,
        paymentMethod,
        expenseDate,
        supplierName: supplierName.trim() || undefined,
        ...(selectedVariantId
          ? {
              productId: selectedProductId,
              variantId: selectedVariantId,
              quantityAdded: qtyNum,
            }
          : {}),
        notes: notes.trim() || undefined,
      });

      setTitle('');
      setSupplierName('');
      setSelectedProductId('');
      setSelectedVariantId('');
      setQuantityAdded('');
      setAmount('');
      setNotes('');
      setShowAddModal(false);
      await Promise.all([loadExpenses(), loadProducts()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save purchase expense');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await expenseApi.remove(id);
    await Promise.all([loadExpenses(), loadProducts()]);
  };

  const catLabel = (val: ExpenseCategory) =>
    EXPENSE_CATEGORIES.find((c) => c.value === val)?.label || val;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl max-sm:text-xl font-extrabold tracking-tight text-slate-900">
            Product Purchases &amp; Expenses
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Record product stock bought from sellers and automatically add stock to inventory.
          </p>
        </div>

        <button
          onClick={() => {
            setFormError(null);
            setShowAddModal(true);
          }}
          className="px-4 py-2.5 max-sm:w-full max-sm:justify-center rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold flex items-center gap-2 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product Purchase</span>
        </button>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 max-sm:grid-cols-2 max-sm:gap-2.5">
        <div className="bg-rose-50/80 p-4 max-sm:p-3.5 rounded-3xl max-sm:rounded-2xl border border-rose-200/80 shadow-xs max-sm:col-span-2">
          <div className="flex items-center justify-between text-rose-800">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase">
              Total Expenditure
            </span>
            <Wallet className="w-4 h-4" />
          </div>
          <p className="text-2xl max-sm:text-xl font-extrabold text-rose-950 mt-1.5">
            {formatINR(summary.totalAmount)}
          </p>
          <p className="text-xs text-rose-700 mt-1">{summary.expenseCount} purchase(s)</p>
        </div>

        <div className="bg-white p-4 max-sm:p-3.5 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-teal-700">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase">
              Paid by Hand Cash
            </span>
            <Banknote className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-2xl max-sm:text-xl font-extrabold text-slate-900 mt-1.5">
            {formatINR(summary.cashAmount)}
          </p>
        </div>

        <div className="bg-white p-4 max-sm:p-3.5 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-violet-700">
            <span className="text-[11px] max-sm:text-[10px] font-bold uppercase">
              Paid by QR Code
            </span>
            <QrCode className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-2xl max-sm:text-xl font-extrabold text-slate-900 mt-1.5">
            {formatINR(summary.upiAmount)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3 max-sm:gap-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search item, seller name or notes..."
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value as ExpenseCategory | '')}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-medium"
        >
          <option value="">All Purchase Types</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          value={filterMode}
          onChange={(e) => setFilterMode(e.target.value as 'CASH' | 'UPI' | '')}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-medium"
        >
          <option value="">All Payment Modes</option>
          <option value="CASH">Hand Cash</option>
          <option value="UPI">QR Code</option>
        </select>
      </div>

      {/* Expense List */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="h-32 rounded-3xl bg-slate-200 animate-pulse" />
        ) : expenses.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            No product purchases recorded yet. Click &quot;Add Product Purchase&quot; to log stock
            bought from a seller.
          </div>
        ) : (
          expenses.map((exp) => (
            <div
              key={exp._id}
              className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-rose-50 text-rose-800 text-[11px] font-bold">
                    {catLabel(exp.category)}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                      exp.paymentMethod === 'CASH'
                        ? 'bg-teal-100 text-teal-800'
                        : 'bg-violet-100 text-violet-800'
                    }`}
                  >
                    {exp.paymentMethod === 'CASH' ? 'Hand Cash' : 'QR Code'}
                  </span>
                  {exp.quantityAdded && exp.quantityAdded > 0 && (
                    <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-bold inline-flex items-center gap-1">
                      <PackageCheck className="w-3 h-3" />+{exp.quantityAdded} stock added
                    </span>
                  )}
                  <span className="text-xs text-slate-500">
                    {formatDateOnly(exp.expenseDate)} • By <strong>{exp.recordedByName}</strong>
                  </span>
                </div>

                <h4 className="font-bold text-slate-900">{exp.title}</h4>
                <p className="text-xs text-slate-600">
                  {exp.productName ? `${exp.productName} (${exp.variantLabel})` : ''}
                  {exp.supplierName ? ` • Seller: ${exp.supplierName}` : ''}
                  {exp.notes ? ` • ${exp.notes}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-lg font-extrabold text-rose-700">
                  -{formatINR(exp.amount)}
                </span>
                <button
                  onClick={() => handleDelete(exp._id)}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  title="Delete entry & reverse added stock"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Product Purchase Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden my-auto border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900">Record Product Purchase</h3>
                <p className="text-xs text-slate-500">
                  Log stock bought from seller &amp; auto-update inventory count
                </p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-200/70"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Purchase Type *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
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
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Seller / Supplier Name
                  </label>
                  <input
                    type="text"
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    placeholder="e.g. Metro Sports Wholesale"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              {/* Product + Variant + Stock Qty Added */}
              <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200/80 space-y-3">
                <p className="text-xs font-extrabold text-indigo-900 uppercase tracking-wide">
                  Add Bought Stock to Inventory (Optional)
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Select Product
                    </label>
                    <select
                      value={selectedProductId}
                      onChange={(e) => handleProductChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      <option value="">-- No product linked --</option>
                      {products.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Select Variant (Size / Color)
                    </label>
                    <select
                      disabled={!selectedProduct}
                      value={selectedVariantId}
                      onChange={(e) => setSelectedVariantId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white disabled:bg-slate-100"
                    >
                      {!selectedProduct ? (
                        <option value="">Select product first</option>
                      ) : (
                        selectedProduct.variants.map((v) => (
                          <option key={v._id} value={v._id}>
                            {v.variantLabel} (Current: {v.stockQty})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                {selectedVariant && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Number of Stocks Bought (to add to inventory) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={quantityAdded}
                      onChange={(e) => setQuantityAdded(e.target.value)}
                      placeholder="e.g. 20"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Purchase Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. 20 Jerseys from Wholesale Seller"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Total Paid (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 4500"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Paid Using *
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
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Supplier bill number or remarks"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white font-bold text-sm"
                >
                  {saving ? 'Saving...' : 'Save Purchase & Add Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
