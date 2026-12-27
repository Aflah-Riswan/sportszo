import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  Layers,
  PackageCheck,
  PackagePlus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { expenseApi } from '../../services/expense.service';
import { Category, ExpenseCategory, Product, ProductVariant } from '../../types';
import { formatINR } from '../../utils/format';

const FIT_OPTIONS = ['Senior', 'Junior', 'Kids', 'Unisex / Free Fit'];

const EXPENSE_CATEGORIES: Array<{ value: ExpenseCategory; label: string }> = [
  { value: 'STOCK_PURCHASE', label: 'Product Stock Purchase' },
  { value: 'OTHER', label: 'Other Shop Cost' },
];

type DraftMode = 'EXISTING' | 'NEW_VARIANT' | 'NEW';

interface PurchaseBillLine {
  uid: string;
  itemName: string;
  quantity: string;
  unitPrice: string;
  addToInventory: boolean;
  mode: DraftMode;
  productId: string;
  variantId: string;
  variantLabel?: string;
  currentStock?: number;
  categoryId: string;
  brand: string;
  sellingPrice: string;
  fit: string;
  size: string;
  color: string;
  barcode: string;
}

interface SellerPurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  suppliers: string[];
  categories: Category[];
  inventoryProducts: Product[];
}

function makeUid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const SellerPurchaseModal: React.FC<SellerPurchaseModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  suppliers,
  categories,
  inventoryProducts,
}) => {
  // Left-side purchase metadata & bill list
  const [title, setTitle] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('STOCK_PURCHASE');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [useItemized, setUseItemized] = useState(true);
  const [billLines, setBillLines] = useState<PurchaseBillLine[]>([]);
  const [flatAmount, setFlatAmount] = useState('');
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Mobile view switch
  const [mobileTab, setMobileTab] = useState<'CATALOG' | 'BILL'>('CATALOG');

  // Right-side picker state
  const [pickerTab, setPickerTab] = useState<'EXISTING' | 'NEW_PRODUCT'>('EXISTING');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategoryId, setCatalogCategoryId] = useState('');
  const [focusedProductId, setFocusedProductId] = useState<string | null>(null);

  // Inline "Add New Variant to Focused Existing Product" form
  const [showNewVariantForm, setShowNewVariantForm] = useState(false);
  const [nvFit, setNvFit] = useState('Senior');
  const [nvSize, setNvSize] = useState('');
  const [nvColor, setNvColor] = useState('');
  const [nvBarcode, setNvBarcode] = useState('');
  const [nvQty, setNvQty] = useState('1');
  const [nvCost, setNvCost] = useState('');
  const [nvSell, setNvSell] = useState('');
  const [nvError, setNvError] = useState<string | null>(null);

  // "+ New Product (Not in Stock)" form
  const [npName, setNpName] = useState('');
  const [npCategoryId, setNpCategoryId] = useState('');
  const [npBrand, setNpBrand] = useState('');
  const [npFit, setNpFit] = useState('Senior');
  const [npSize, setNpSize] = useState('');
  const [npColor, setNpColor] = useState('');
  const [npBarcode, setNpBarcode] = useState('');
  const [npQty, setNpQty] = useState('1');
  const [npCost, setNpCost] = useState('');
  const [npSell, setNpSell] = useState('');
  const [npSyncStock, setNpSyncStock] = useState(true);
  const [npError, setNpError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFormError(null);
      setTitle('');
      setSupplierName('');
      setCategory('STOCK_PURCHASE');
      setExpenseDate(new Date().toISOString().slice(0, 10));
      setUseItemized(true);
      setBillLines([]);
      setFlatAmount('');
      setPaidAmountInput('');
      setPaymentMethod('CASH');
      setNotes('');
      setMobileTab('CATALOG');
      setPickerTab('EXISTING');
      setCatalogSearch('');
      setCatalogCategoryId('');
      setFocusedProductId(null);
      setShowNewVariantForm(false);
      setNpName('');
      setNpCategoryId(categories[0]?._id || '');
      setNpBrand('');
      setNpFit('Senior');
      setNpSize('');
      setNpColor('');
      setNpBarcode('');
      setNpQty('1');
      setNpCost('');
      setNpSell('');
      setNpSyncStock(true);
      setNpError(null);
      setNvError(null);
    }
  }, [isOpen, categories]);

  const focusedProduct = useMemo(
    () => inventoryProducts.find((p) => p._id === focusedProductId) || null,
    [inventoryProducts, focusedProductId]
  );

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return inventoryProducts.filter((p) => {
      if (catalogCategoryId && p.categoryId !== catalogCategoryId) return false;
      if (!q) return true;
      if (p.name.toLowerCase().includes(q)) return true;
      if (p.brand?.toLowerCase().includes(q)) return true;
      if (p.supplierName?.toLowerCase().includes(q)) return true;
      if (p.categoryName?.toLowerCase().includes(q)) return true;
      return p.variants.some(
        (v) =>
          v.variantLabel.toLowerCase().includes(q) ||
          v.sku.toLowerCase().includes(q) ||
          v.barcode?.toLowerCase().includes(q)
      );
    });
  }, [inventoryProducts, catalogSearch, catalogCategoryId]);

  const itemizedTotal = useMemo(
    () =>
      billLines.reduce((sum, row) => {
        const qty = Math.max(0, Number(row.quantity) || 0);
        const price = Math.max(0, Number(row.unitPrice) || 0);
        return sum + qty * price;
      }, 0),
    [billLines]
  );

  const computedTotalBill = useItemized ? itemizedTotal : Math.max(0, Number(flatAmount) || 0);
  const computedPaidNow =
    paidAmountInput.trim() === ''
      ? computedTotalBill
      : Math.max(0, Math.min(computedTotalBill, Number(paidAmountInput) || 0));
  const computedRemaining = Math.max(0, computedTotalBill - computedPaidNow);

  if (!isOpen) return null;

  const openProductPanel = (product: Product, openNewVariant = false) => {
    setPickerTab('EXISTING');
    setFocusedProductId(product._id);
    setShowNewVariantForm(openNewVariant);
    setNvFit('Senior');
    setNvSize('');
    setNvColor('');
    setNvBarcode('');
    setNvQty('1');
    setNvCost(String(product.variants[0]?.costPrice ?? ''));
    setNvSell(String(product.variants[0]?.sellingPrice ?? ''));
    setNvError(null);
    if (!title.trim() && supplierName.trim()) {
      setTitle(`${supplierName.trim()} Purchase`);
    }
  };

  const handleAddExistingVariantToBill = (product: Product, variant: ProductVariant) => {
    setUseItemized(true);
    setFormError(null);
    if (!supplierName.trim() && product.supplierName) {
      setSupplierName(product.supplierName);
    }

    setBillLines((prev) => {
      const existingIdx = prev.findIndex(
        (line) => line.mode === 'EXISTING' && line.variantId === variant._id
      );
      if (existingIdx >= 0) {
        return prev.map((line, i) =>
          i === existingIdx
            ? { ...line, quantity: String((parseInt(line.quantity, 10) || 1) + 1) }
            : line
        );
      }
      return [
        ...prev,
        {
          uid: makeUid(),
          itemName: `${product.name} (${variant.variantLabel})`,
          quantity: '1',
          unitPrice: String(variant.costPrice || ''),
          addToInventory: true,
          mode: 'EXISTING',
          productId: product._id,
          variantId: variant._id,
          variantLabel: variant.variantLabel,
          currentStock: variant.stockQty,
          categoryId: product.categoryId,
          brand: product.brand || '',
          sellingPrice: String(variant.sellingPrice),
          fit: variant.attributes.fit || '',
          size: variant.attributes.size || '',
          color: variant.attributes.color || '',
          barcode: variant.barcode || '',
        },
      ];
    });
  };

  const handleRemoveVariantFromBill = (variantId: string) => {
    setBillLines((prev) =>
      prev.filter((line) => !(line.mode === 'EXISTING' && line.variantId === variantId))
    );
  };

  const handleAddNewVariantForProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!focusedProduct) return;
    setNvError(null);

    const qtyNum = Math.max(1, parseInt(nvQty, 10) || 1);
    const costNum = Number(nvCost);
    const sellNum = Number(nvSell);
    if (nvCost.trim() === '' || Number.isNaN(costNum) || costNum < 0) {
      setNvError('Enter a valid purchase cost price.');
      return;
    }
    if (nvSell.trim() === '' || Number.isNaN(sellNum) || sellNum < 0) {
      setNvError('Enter a valid selling price.');
      return;
    }

    const attrs = [nvSize.trim(), nvColor.trim(), nvFit.trim()].filter(Boolean);
    const variantLabel = attrs.length > 0 ? attrs.join(' / ') : 'Standard';

    setUseItemized(true);
    setBillLines((prev) => [
      ...prev,
      {
        uid: makeUid(),
        itemName: `${focusedProduct.name} (${variantLabel})`,
        quantity: String(qtyNum),
        unitPrice: String(costNum),
        addToInventory: true,
        mode: 'NEW_VARIANT',
        productId: focusedProduct._id,
        variantId: '',
        variantLabel,
        categoryId: focusedProduct.categoryId,
        brand: focusedProduct.brand || '',
        sellingPrice: String(sellNum),
        fit: nvFit.trim(),
        size: nvSize.trim(),
        color: nvColor.trim(),
        barcode: nvBarcode.trim(),
      },
    ]);

    setNvSize('');
    setNvColor('');
    setNvBarcode('');
    setNvQty('1');
    setShowNewVariantForm(false);
  };

  const handleAddNewProductToBill = (e: React.FormEvent) => {
    e.preventDefault();
    setNpError(null);

    if (!npName.trim()) {
      setNpError('Enter the new product name.');
      return;
    }
    if (npSyncStock && !npCategoryId) {
      setNpError('Select a category so this product can be added to inventory.');
      return;
    }
    const costNum = Number(npCost);
    if (npCost.trim() === '' || Number.isNaN(costNum) || costNum < 0) {
      setNpError('Enter a valid purchase cost price.');
      return;
    }
    const sellNum = Number(npSell);
    if (npSyncStock && (npSell.trim() === '' || Number.isNaN(sellNum) || sellNum < 0)) {
      setNpError('Enter a valid selling price.');
      return;
    }

    const attrs = [npSize.trim(), npColor.trim(), npFit.trim()].filter(Boolean);
    const variantLabel = attrs.length > 0 ? attrs.join(' / ') : 'Standard';

    setUseItemized(true);
    setBillLines((prev) => [
      ...prev,
      {
        uid: makeUid(),
        itemName: npName.trim(),
        quantity: String(Math.max(1, parseInt(npQty, 10) || 1)),
        unitPrice: String(costNum),
        addToInventory: npSyncStock,
        mode: 'NEW',
        productId: '',
        variantId: '',
        variantLabel,
        categoryId: npCategoryId,
        brand: npBrand.trim(),
        sellingPrice: npSyncStock ? String(sellNum) : String(costNum),
        fit: npFit.trim(),
        size: npSize.trim(),
        color: npColor.trim(),
        barcode: npBarcode.trim(),
      },
    ]);

    setNpName('');
    setNpBrand('');
    setNpSize('');
    setNpColor('');
    setNpBarcode('');
    setNpQty('1');
    setNpCost('');
    setNpSell('');
  };

  const handleUpdateLine = (
    uid: string,
    field: keyof PurchaseBillLine,
    value: string | boolean
  ) => {
    setBillLines((prev) =>
      prev.map((row) => (row.uid === uid ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveLine = (uid: string) => {
    setBillLines((prev) => prev.filter((row) => row.uid !== uid));
  };

  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const autoTitle =
      title.trim() ||
      (supplierName.trim() ? `${supplierName.trim()} Stock Purchase` : '');
    if (!autoTitle) {
      setFormError('Please enter a Purchase Name / Title or Seller Name.');
      setMobileTab('BILL');
      return;
    }

    if (useItemized) {
      if (billLines.length === 0 || itemizedTotal <= 0) {
        setFormError(
          'Add at least one item to the Purchase Bill List (from Existing Products or + New Product) with cost price > 0.'
        );
        return;
      }

      for (const r of billLines) {
        if (!r.itemName.trim()) {
          setFormError('Every purchase bill item must have an item name.');
          return;
        }
        if ((Number(r.quantity) || 0) < 1) {
          setFormError(`Quantity must be at least 1 for "${r.itemName}".`);
          return;
        }
        if (r.addToInventory) {
          if (r.mode === 'EXISTING' && !r.variantId) {
            setFormError(`Missing variant link for "${r.itemName}".`);
            return;
          }
          if (r.mode === 'NEW_VARIANT' && (!r.productId || r.sellingPrice.trim() === '')) {
            setFormError(`Enter selling price for new variant "${r.itemName}".`);
            return;
          }
          if (r.mode === 'NEW' && (!r.categoryId || r.sellingPrice.trim() === '')) {
            setFormError(`Category & Selling Price are required for "${r.itemName}".`);
            return;
          }
        }
      }

      const parsedItems = billLines.map((r) => ({
        itemName: r.itemName.trim(),
        quantity: Math.max(1, parseInt(r.quantity, 10) || 1),
        unitPrice: Math.max(0, Number(r.unitPrice) || 0),
        ...(r.addToInventory
          ? r.mode === 'EXISTING'
            ? {
                addToInventory: true,
                inventoryMode: 'EXISTING' as const,
                productId: r.productId || undefined,
                variantId: r.variantId,
                sellingPrice:
                  r.sellingPrice.trim() !== '' ? Math.max(0, Number(r.sellingPrice) || 0) : undefined,
                barcode: r.barcode.trim() || undefined,
              }
            : r.mode === 'NEW_VARIANT'
              ? {
                  addToInventory: true,
                  inventoryMode: 'NEW_VARIANT' as const,
                  productId: r.productId,
                  sellingPrice: Math.max(0, Number(r.sellingPrice) || 0),
                  fit: r.fit.trim() || undefined,
                  size: r.size.trim() || undefined,
                  color: r.color.trim() || undefined,
                  barcode: r.barcode.trim() || undefined,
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
          title: autoTitle,
          category,
          supplierName: supplierName.trim() || undefined,
          items: parsedItems,
          paidAmount: computedPaidNow,
          paymentMethod,
          expenseDate,
          notes: notes.trim() || undefined,
        });
        onClose();
        await onSaved();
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
          title: autoTitle,
          category,
          supplierName: supplierName.trim() || undefined,
          amount: amt,
          paidAmount: computedPaidNow,
          paymentMethod,
          expenseDate,
          notes: notes.trim() || undefined,
        });
        onClose();
        await onSaved();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Failed to save purchase');
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-6xl overflow-hidden my-auto h-[94vh] max-h-[920px] flex flex-col border border-slate-200">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-rose-600 to-pink-600 text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-bold text-base sm:text-lg flex items-center gap-2">
              <ShoppingBag className="w-5 h-5" />
              <span>Add Seller Purchase &amp; Restock Inventory</span>
            </h3>
            <p className="text-[11px] sm:text-xs text-rose-100">
              Select existing products on the right to build your purchase bill on the left — or add new variants &amp; new products.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-rose-100 hover:bg-white/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="lg:hidden grid grid-cols-2 gap-1.5 p-2.5 bg-slate-100 border-b border-slate-200 shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab('CATALOG')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors ${
              mobileTab === 'CATALOG'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            1. Pick / New Products
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('BILL')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors ${
              mobileTab === 'BILL'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            2. Purchase Bill ({billLines.length}) • {formatINR(computedTotalBill)}
          </button>
        </div>

        {/* Two-Panel Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* LEFT PANEL: Purchase Bill List & Payment */}
          <form
            onSubmit={handleSavePurchase}
            className={`lg:col-span-6 border-r border-slate-200 flex-col min-h-0 bg-slate-50/40 ${
              mobileTab === 'BILL' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {formError}
                </div>
              )}

              {/* Purchase Header Meta */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-white p-3.5 rounded-2xl border border-slate-200/80">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Purchase Name / Title *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. King Sports Order #1"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Seller / Supplier Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. King Sports"
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    list="seller-purchase-suggestions"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                  <datalist id="seller-purchase-suggestions">
                    {suppliers.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Purchase Type
                  </label>
                  <select
                    value={category}
                    onChange={(e) => {
                      const val = e.target.value as ExpenseCategory;
                      setCategory(val);
                      if (val === 'OTHER') setUseItemized(false);
                      else setUseItemized(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Purchase Date
                  </label>
                  <input
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Purchase Bill List Header */}
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                  {useItemized
                    ? `Purchase Bill List (${billLines.length} item${billLines.length === 1 ? '' : 's'})`
                    : 'Flat Purchase Cost'}
                </span>
                <button
                  type="button"
                  onClick={() => setUseItemized((v) => !v)}
                  className="text-[11px] font-bold text-indigo-600 hover:underline"
                >
                  {useItemized ? 'Switch to single total amount' : 'Switch to itemized bill list'}
                </button>
              </div>

              {useItemized ? (
                billLines.length === 0 ? (
                  <div className="p-6 rounded-2xl border-2 border-dashed border-slate-300 bg-white text-center space-y-2">
                    <ShoppingBag className="w-7 h-7 text-slate-400 mx-auto" />
                    <p className="text-xs font-bold text-slate-700">
                      Your Purchase Bill List is empty
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Select an existing product on the right (or click{' '}
                      <strong className="text-emerald-700">+ New Product</strong>) to add items and variants here.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileTab('CATALOG');
                        setPickerTab('NEW_PRODUCT');
                      }}
                      className="lg:hidden mt-1 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Browse / Add Products
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {billLines.map((row) => {
                      const lineTotal =
                        (Math.max(0, Number(row.quantity) || 0) *
                          Math.max(0, Number(row.unitPrice) || 0)) ||
                        0;
                      const prodForLine = row.productId
                        ? inventoryProducts.find((p) => p._id === row.productId)
                        : undefined;

                      return (
                        <div
                          key={row.uid}
                          className={`p-3 rounded-2xl border bg-white space-y-2 shadow-2xs ${
                            !row.addToInventory
                              ? 'border-slate-200'
                              : row.mode === 'EXISTING'
                                ? 'border-indigo-200'
                                : row.mode === 'NEW_VARIANT'
                                  ? 'border-sky-200'
                                  : 'border-emerald-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    !row.addToInventory
                                      ? 'bg-slate-100 text-slate-700'
                                      : row.mode === 'EXISTING'
                                        ? 'bg-indigo-100 text-indigo-800'
                                        : row.mode === 'NEW_VARIANT'
                                          ? 'bg-sky-100 text-sky-800'
                                          : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  {!row.addToInventory
                                    ? 'Bill Only'
                                    : row.mode === 'EXISTING'
                                      ? 'Existing Stock'
                                      : row.mode === 'NEW_VARIANT'
                                        ? 'New Variant'
                                        : 'New Product'}
                                </span>
                                {row.currentStock !== undefined && (
                                  <span className="text-[10px] font-semibold text-slate-500">
                                    Current Stock: {row.currentStock} →{' '}
                                    {row.currentStock + (parseInt(row.quantity, 10) || 0)}
                                  </span>
                                )}
                              </div>
                              <input
                                type="text"
                                value={row.itemName}
                                onChange={(e) =>
                                  handleUpdateLine(row.uid, 'itemName', e.target.value)
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-900 bg-slate-50/70"
                              />
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {prodForLine && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    openProductPanel(prodForLine, true);
                                    setMobileTab('CATALOG');
                                  }}
                                  className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-[10.5px] font-bold border border-sky-200"
                                  title="Add another variant or new size/color for this product"
                                >
                                  + Variant
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveLine(row.uid)}
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                                title="Remove from purchase bill"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Qty / Cost / Sell / Line Total */}
                          <div className="grid grid-cols-12 gap-2 items-end">
                            <div className="col-span-3">
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                Qty *
                              </label>
                              <input
                                type="number"
                                min="1"
                                required
                                value={row.quantity}
                                onChange={(e) =>
                                  handleUpdateLine(row.uid, 'quantity', e.target.value)
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                              />
                            </div>
                            <div className="col-span-4">
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                Cost / Buy (₹) *
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                required
                                value={row.unitPrice}
                                onChange={(e) =>
                                  handleUpdateLine(row.uid, 'unitPrice', e.target.value)
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                              />
                            </div>
                            <div className="col-span-3">
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                Sell Price (₹)
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                required={row.addToInventory && row.mode !== 'EXISTING'}
                                value={row.sellingPrice}
                                onChange={(e) =>
                                  handleUpdateLine(row.uid, 'sellingPrice', e.target.value)
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                              />
                            </div>
                            <div className="col-span-2 text-right pb-1.5">
                              <span className="text-xs font-extrabold text-slate-900">
                                {formatINR(lineTotal)}
                              </span>
                            </div>
                          </div>

                          {/* Editable Variant Specs for New / New Variant + Inventory Sync */}
                          {(row.mode === 'NEW' || row.mode === 'NEW_VARIANT') && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                              {row.mode === 'NEW' && (
                                <select
                                  value={row.categoryId}
                                  onChange={(e) =>
                                    handleUpdateLine(row.uid, 'categoryId', e.target.value)
                                  }
                                  className="px-2 py-1.5 rounded-lg border border-slate-200 text-[11px] bg-white"
                                >
                                  <option value="">Category *</option>
                                  {categories.map((c) => (
                                    <option key={c._id} value={c._id}>
                                      {c.name}
                                    </option>
                                  ))}
                                </select>
                              )}
                              <select
                                value={row.fit}
                                onChange={(e) => handleUpdateLine(row.uid, 'fit', e.target.value)}
                                className="px-2 py-1.5 rounded-lg border border-slate-200 text-[11px] bg-white"
                              >
                                <option value="">Standard Fit</option>
                                {FIT_OPTIONS.map((f) => (
                                  <option key={f} value={f}>
                                    {f}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                placeholder="Size"
                                value={row.size}
                                onChange={(e) => handleUpdateLine(row.uid, 'size', e.target.value)}
                                className="px-2 py-1.5 rounded-lg border border-slate-200 text-[11px]"
                              />
                              <input
                                type="text"
                                placeholder="Color"
                                value={row.color}
                                onChange={(e) =>
                                  handleUpdateLine(row.uid, 'color', e.target.value)
                                }
                                className="px-2 py-1.5 rounded-lg border border-slate-200 text-[11px]"
                              />
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={row.addToInventory}
                                onChange={(e) =>
                                  handleUpdateLine(row.uid, 'addToInventory', e.target.checked)
                                }
                                className="rounded border-emerald-400 text-emerald-600"
                              />
                              <PackageCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Add +{row.quantity || 1} directly to Inventory Stock</span>
                            </label>

                            <input
                              type="text"
                              placeholder="Barcode (opt)"
                              value={row.barcode}
                              onChange={(e) =>
                                handleUpdateLine(row.uid, 'barcode', e.target.value)
                              }
                              className="w-32 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-mono"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                <div className="bg-white p-3.5 rounded-2xl border border-slate-200">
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
              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-white to-amber-50/70 border border-amber-200 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Total Purchase Bill:</span>
                  <span className="text-base font-extrabold text-slate-900">
                    {formatINR(computedTotalBill)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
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
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold bg-white"
                    />
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Leave empty if paid in full today.
                    </p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Payment Mode
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as 'CASH' | 'UPI')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                    >
                      <option value="CASH">Hand Cash</option>
                      <option value="UPI">QR Code</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-amber-200/70 text-xs">
                  <span className="font-bold text-amber-900">Remaining Due to Seller:</span>
                  <span className="text-sm font-extrabold text-amber-800">
                    {formatINR(computedRemaining)}
                  </span>
                </div>

                <input
                  type="text"
                  placeholder="Optional bill # or delivery notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                />
              </div>
            </div>

            {/* Sticky Left Footer */}
            <div className="px-4 py-3 bg-white border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm"
              >
                {saving
                  ? 'Saving & Updating Stock...'
                  : `Save Purchase (${formatINR(computedTotalBill)})`}
              </button>
            </div>
          </form>

          {/* RIGHT PANEL: Pick Existing Product / Variant OR Create New Product */}
          <div
            className={`lg:col-span-6 flex-col min-h-0 bg-white ${
              mobileTab === 'CATALOG' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Right Header Tabs */}
            <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 shrink-0">
              <div className="flex gap-1.5 bg-slate-200/70 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPickerTab('EXISTING')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    pickerTab === 'EXISTING'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Existing Products ({inventoryProducts.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab('NEW_PRODUCT')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    pickerTab === 'NEW_PRODUCT'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>+ New Product</span>
                </button>
              </div>

              {billLines.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMobileTab('BILL')}
                  className="lg:hidden px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                >
                  View Bill ({billLines.length})
                </button>
              )}
            </div>

            {pickerTab === 'EXISTING' ? (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                {/* Search + Category Filter */}
                <div className="p-3 border-b border-slate-100 flex flex-wrap sm:flex-nowrap gap-2 shrink-0">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      placeholder="Search existing product, SKU, barcode..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                  <select
                    value={catalogCategoryId}
                    onChange={(e) => setCatalogCategoryId(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-medium"
                  >
                    <option value="">All Categories</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                  {/* Focused Product Variant Selector + Add New Variant */}
                  {focusedProduct && (
                    <div className="p-3.5 rounded-2xl border-2 border-indigo-300 bg-indigo-50/40 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <button
                            type="button"
                            onClick={() => setFocusedProductId(null)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline mb-1"
                          >
                            <ArrowLeft className="w-3 h-3" />
                            Back to all products
                          </button>
                          <h4 className="font-extrabold text-sm text-slate-900">
                            {focusedProduct.name}
                          </h4>
                          <p className="text-[11px] text-slate-600">
                            {focusedProduct.categoryName}
                            {focusedProduct.supplierName
                              ? ` • Seller: ${focusedProduct.supplierName}`
                              : ''}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowNewVariantForm((v) => !v)}
                          className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{showNewVariantForm ? 'Hide Variant Form' : 'New Variant'}</span>
                        </button>
                      </div>

                      {/* Existing Variants List */}
                      <div className="space-y-1.5">
                        <p className="text-[10.5px] font-bold uppercase text-slate-500">
                          Existing Variants ({focusedProduct.variants.length})
                        </p>
                        {focusedProduct.variants.map((v) => {
                          const inBillRow = billLines.find(
                            (l) => l.mode === 'EXISTING' && l.variantId === v._id
                          );
                          return (
                            <div
                              key={v._id}
                              className={`p-2.5 rounded-xl border bg-white flex flex-wrap items-center justify-between gap-2 ${
                                inBillRow ? 'border-indigo-400 bg-indigo-50/40' : 'border-slate-200'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900">{v.variantLabel}</p>
                                <p className="text-[11px] text-slate-500">
                                  Stock: <strong>{v.stockQty}</strong> • Cost:{' '}
                                  <strong>{formatINR(v.costPrice ?? 0)}</strong> • Sell:{' '}
                                  <strong>{formatINR(v.sellingPrice)}</strong>
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {inBillRow && (
                                  <>
                                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold inline-flex items-center gap-1">
                                      <Check className="w-3 h-3" />
                                      In Bill (×{inBillRow.quantity})
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveVariantFromBill(v._id)}
                                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                                      title="Remove variant from bill"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleAddExistingVariantToBill(focusedProduct, v)}
                                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>{inBillRow ? '+1' : 'Add to Bill'}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Inline Add New Variant to This Existing Product */}
                      {showNewVariantForm && (
                        <form
                          onSubmit={handleAddNewVariantForProduct}
                          className="p-3 rounded-xl bg-white border border-sky-300 space-y-2.5"
                        >
                          <p className="text-[11px] font-extrabold uppercase text-sky-900">
                            Add New Size / Color Variant to {focusedProduct.name}
                          </p>
                          {nvError && (
                            <p className="text-xs font-semibold text-rose-600">{nvError}</p>
                          )}
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                Fit
                              </label>
                              <select
                                value={nvFit}
                                onChange={(e) => setNvFit(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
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
                              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                Size (e.g. L, UK 9)
                              </label>
                              <input
                                type="text"
                                value={nvSize}
                                onChange={(e) => setNvSize(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                Color
                              </label>
                              <input
                                type="text"
                                value={nvColor}
                                onChange={(e) => setNvColor(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                Qty *
                              </label>
                              <input
                                type="number"
                                min="1"
                                required
                                value={nvQty}
                                onChange={(e) => setNvQty(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                Cost Price (₹) *
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                required
                                value={nvCost}
                                onChange={(e) => setNvCost(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                Selling Price (₹) *
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                required
                                value={nvSell}
                                onChange={(e) => setNvSell(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                              />
                            </div>
                            <div className="col-span-2 sm:col-span-3">
                              <input
                                type="text"
                                placeholder="Barcode (optional)"
                                value={nvBarcode}
                                onChange={(e) => setNvBarcode(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                              />
                            </div>
                          </div>
                          <button
                            type="submit"
                            className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                          >
                            + Add New Variant to Purchase Bill
                          </button>
                        </form>
                      )}
                    </div>
                  )}

                  {/* Catalog Product List */}
                  {filteredProducts.length === 0 ? (
                    <div className="p-8 text-center space-y-2 text-slate-500 text-xs">
                      <p>No existing inventory products match your search.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setNpName(catalogSearch.trim());
                          setPickerTab('NEW_PRODUCT');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1.5"
                      >
                        <PackagePlus className="w-4 h-4" />
                        <span>Add "{catalogSearch.trim() || 'New Product'}" as New Product</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {filteredProducts.map((p) => {
                        const inBillCount = billLines.filter((l) => l.productId === p._id).length;
                        const totalStock = p.variants.reduce((s, v) => s + v.stockQty, 0);
                        const isFocused = p._id === focusedProductId;

                        return (
                          <button
                            key={p._id}
                            type="button"
                            onClick={() => openProductPanel(p)}
                            className={`text-left p-3 rounded-2xl border transition-all flex flex-col justify-between gap-1.5 ${
                              isFocused
                                ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-300'
                                : inBillCount > 0
                                  ? 'border-indigo-300 bg-indigo-50/30 hover:border-indigo-400'
                                  : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-indigo-300'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-bold uppercase text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-md truncate">
                                  {p.categoryName}
                                </span>
                                {inBillCount > 0 && (
                                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                                    {inBillCount} in bill
                                  </span>
                                )}
                              </div>
                              <p className="font-bold text-xs sm:text-sm text-slate-900 mt-1 line-clamp-1">
                                {p.name}
                              </p>
                              {p.supplierName && (
                                <p className="text-[10.5px] text-emerald-700 flex items-center gap-1 mt-0.5">
                                  <Building2 className="w-3 h-3" />
                                  {p.supplierName}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/70">
                              <span>{p.variants.length} variant(s)</span>
                              <span className="font-semibold text-slate-700">
                                Stock: {totalStock}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* + NEW PRODUCT TAB */
              <form
                onSubmit={handleAddNewProductToBill}
                className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3"
              >
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
                  Add a brand-new item that is <strong>not yet in inventory</strong>. It will be added to the Purchase Bill List on the left and saved into Inventory automatically.
                </div>

                {npError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {npError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Product Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Nivia Shining Star Football"
                      value={npName}
                      onChange={(e) => setNpName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Category *
                    </label>
                    <select
                      value={npCategoryId}
                      onChange={(e) => setNpCategoryId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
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
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Brand (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Nivia, Nike, Adidas"
                      value={npBrand}
                      onChange={(e) => setNpBrand(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Purchase Qty *
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={npQty}
                      onChange={(e) => setNpQty(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Purchase / Cost Price (₹) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      placeholder="e.g. 420"
                      value={npCost}
                      onChange={(e) => setNpCost(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Selling Price (₹) {npSyncStock ? '*' : ''}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required={npSyncStock}
                      placeholder="e.g. 650"
                      value={npSell}
                      onChange={(e) => setNpSell(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Fit Type</label>
                    <select
                      value={npFit}
                      onChange={(e) => setNpFit(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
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
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Size (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Size 5, L, UK 8"
                      value={npSize}
                      onChange={(e) => setNpSize(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Color (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. White / Blue"
                      value={npColor}
                      onChange={(e) => setNpColor(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Barcode (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="Scan or type barcode"
                      value={npBarcode}
                      onChange={(e) => setNpBarcode(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-emerald-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={npSyncStock}
                        onChange={(e) => setNpSyncStock(e.target.checked)}
                        className="rounded border-emerald-400 text-emerald-600"
                      />
                      <PackageCheck className="w-4 h-4 text-emerald-700" />
                      <span>Also create this product directly in Inventory (+stock)</span>
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Product to Purchase Bill</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
