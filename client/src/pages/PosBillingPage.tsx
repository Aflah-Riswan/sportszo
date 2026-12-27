import React, { useCallback, useEffect, useState } from 'react';
import {
  Barcode,
  Camera,
  Edit3,
  FileText,
  Plus,
  PlusCircle,
  Printer,
  ReceiptIndianRupee,
  Search,
  ShoppingCart,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BillDetailsModal } from '../components/pos/BillDetailsModal';
import { CartPanel } from '../components/pos/CartPanel';
import { CheckoutModal } from '../components/pos/CheckoutModal';
import { CustomItemModal } from '../components/pos/CustomItemModal';
import { EditBillModal } from '../components/pos/EditBillModal';
import { SettleCareOfModal } from '../components/pos/SettleCareOfModal';
import { VariantPickerModal } from '../components/pos/VariantPickerModal';
import { PrintBillModal } from '../components/print/PrintBillModal';
import { CameraScannerModal } from '../components/scanner/CameraScannerModal';
import { QuickRegisterBarcodeModal } from '../components/scanner/QuickRegisterBarcodeModal';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useBarcodeKeyboard } from '../hooks/useBarcodeKeyboard';
import { useDebounce } from '../hooks/useDebounce';
import { billApi } from '../services/bill.service';
import { inventoryApi } from '../services/inventory.service';
import { Bill, Category, PaymentChannelSummary, Product } from '../types';
import { formatDateTime, formatINR } from '../utils/format';

export const PosBillingPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const { addVariantToCart, addCustomItemToCart, totalItemsCount, grandTotal } = useCart();

  // Recent bills & Today's summary state
  const [recentBills, setRecentBills] = useState<Bill[]>([]);
  const [todaySummary, setTodaySummary] = useState<PaymentChannelSummary | null>(null);
  const [billsLoading, setBillsLoading] = useState(true);
  const [printingBill, setPrintingBill] = useState<Bill | null>(null);
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [settlingBill, setSettlingBill] = useState<Bill | null>(null);

  // Quick product search & category browser
  const [categories, setCategories] = useState<Category[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [productQuery, setProductQuery] = useState('');
  const debouncedQuery = useDebounce(productQuery, 200);
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searchingProducts, setSearchingProducts] = useState(false);

  // Barcode & modals
  const [barcodeInput, setBarcodeInput] = useState('');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [unknownBarcode, setUnknownBarcode] = useState<string | null>(null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'info' | 'error'; msg: string } | null>(
    null
  );

  const showToast = useCallback((type: 'success' | 'info' | 'error', msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const loadRecentBills = useCallback(async () => {
    setBillsLoading(true);
    try {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')}`;
      const [res, todayRes] = await Promise.all([
        billApi.listBills({
          includeVoided: false,
          limit: 20,
        }),
        billApi.listBills({
          startDate: today,
          endDate: today,
          includeVoided: false,
          limit: 1,
        }),
      ]);
      setRecentBills(res.bills.items);
      setTodaySummary(todayRes.summary);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load recent bills');
    } finally {
      setBillsLoading(false);
    }
  }, [showToast]);

  const loadCatalogMeta = useCallback(async () => {
    try {
      const [cats, prodRes] = await Promise.all([
        inventoryApi.getCategories(true),
        inventoryApi.getProducts({ limit: 200 }),
      ]);
      setCategories(cats);
      setAllProducts(prodRes.items);
    } catch {
      // Non-blocking for initial bill view
    }
  }, []);

  useEffect(() => {
    loadRecentBills();
    loadCatalogMeta();
  }, [loadRecentBills, loadCatalogMeta]);

  useEffect(() => {
    const q = debouncedQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }

    let cancelled = false;
    setSearchingProducts(true);
    inventoryApi
      .getProducts({ search: q, limit: 15 })
      .then((res) => {
        if (!cancelled) setSearchResults(res.items);
      })
      .catch(() => {
        if (!cancelled) setSearchResults([]);
      })
      .finally(() => {
        if (!cancelled) setSearchingProducts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  const handleBarcodeScanned = useCallback(
    async (rawBarcode: string) => {
      const code = rawBarcode.trim();
      if (!code) return;

      try {
        const res = await inventoryApi.lookupBarcode(code);
        if (res.found && res.variant && res.variant.product) {
          if (!res.variant.product.isCustomService && res.variant.stockQty <= 0) {
            showToast(
              'error',
              `${res.variant.product.name} (${res.variant.variantLabel}) is out of stock!`
            );
            return;
          }
          addVariantToCart(res.variant.product, res.variant);
          showToast(
            'success',
            `Added ${res.variant.product.name} (${res.variant.variantLabel})`
          );
        } else if (!isAdmin) {
          showToast(
            'error',
            `Unknown barcode "${code}". Ask Admin to register it in Inventory.`
          );
        } else {
          setUnknownBarcode(code);
        }
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Barcode lookup failed');
      }
    },
    [addVariantToCart, isAdmin, showToast]
  );

  useBarcodeKeyboard(handleBarcodeScanned, !showCheckout && !unknownBarcode && !showCameraScanner);

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    const code = barcodeInput.trim();
    setBarcodeInput('');
    handleBarcodeScanned(code);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-5 lg:h-[calc(100vh-3.5rem)] max-sm:pb-20">
      {/* Left: Quick Add Controls + Recent Bills */}
      <div className="flex-1 flex flex-col min-w-0 gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl max-sm:text-xl font-extrabold tracking-tight text-slate-900">
              Create a Bill
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Scan a barcode, search an item, or add a custom item to build a bill
            </p>
          </div>

          <button
            onClick={() => setShowCustomModal(true)}
            className="px-4 py-2.5 max-sm:w-full max-sm:justify-center rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Custom Item</span>
          </button>
        </div>

        {toast && (
          <div
            className={`px-4 py-2.5 rounded-2xl text-sm font-semibold shadow-sm flex items-center justify-between ${
              toast.type === 'success'
                ? 'bg-teal-600 text-white'
                : toast.type === 'error'
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-800 text-white'
            }`}
          >
            <span>{toast.msg}</span>
            <button onClick={() => setToast(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Barcode Scanner Bar */}
        <form
          onSubmit={handleBarcodeSubmit}
          className="bg-white p-3 max-sm:p-2.5 rounded-2xl border border-sky-200/80 shadow-xs flex flex-wrap max-sm:grid max-sm:grid-cols-2 items-center gap-2.5 max-sm:gap-2"
        >
          <div className="relative flex-1 min-w-[200px] max-sm:min-w-0 max-sm:col-span-2">
            <Barcode className="w-4 h-4 text-sky-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="Scan or enter barcode & press Enter..."
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono focus:bg-white focus:ring-2 focus:ring-sky-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold max-sm:w-full"
          >
            Add by Barcode
          </button>

          <button
            type="button"
            onClick={() => setShowCameraScanner(true)}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 max-sm:w-full"
          >
            <Camera className="w-4 h-4 text-sky-400" />
            <span>Camera Scan</span>
          </button>
        </form>

        {/* Quick Search & Category Filter Buttons */}
        <div className="relative space-y-2.5">
          <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs space-y-2.5">
            <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-2.5 py-1 bg-slate-50/70 focus-within:bg-white focus-within:ring-2 focus-within:ring-sky-400">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="Type item name to add to bill (e.g. Jersey, Boots, Socks)..."
                className="w-full py-1.5 pr-2 text-sm bg-transparent focus:outline-none"
              />
              {productQuery && (
                <button
                  onClick={() => setProductQuery('')}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {categories.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedCategoryId((prev) => (prev === '' ? null : ''))
                  }
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all border ${
                    selectedCategoryId === ''
                      ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  All Items
                </button>
                {categories.map((cat) => {
                  const active = selectedCategoryId === cat._id;
                  return (
                    <button
                      key={cat._id}
                      type="button"
                      onClick={() =>
                        setSelectedCategoryId(active ? null : cat._id)
                      }
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all border ${
                        active
                          ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
                {selectedCategoryId !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId(null)}
                    className="px-2.5 py-1.5 rounded-full text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1"
                  >
                    <X className="w-3 h-3" />
                    <span>Hide</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {selectedCategoryId !== null && !productQuery.trim() && (() => {
            const catProducts = allProducts.filter(
              (p) => !selectedCategoryId || p.categoryId === selectedCategoryId
            );
            return (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3 max-h-64 overflow-y-auto">
                {catProducts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No products found in this category.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                    {catProducts.map((product) => {
                      const prices = product.variants.map((v) => v.sellingPrice);
                      const minPrice = prices.length ? Math.min(...prices) : 0;
                      const maxPrice = prices.length ? Math.max(...prices) : 0;
                      const totalStock = product.variants.reduce((s, v) => s + v.stockQty, 0);
                      const isOutOfStock = !product.isCustomService && totalStock <= 0;

                      return (
                        <div
                          key={product._id}
                          className="p-2.5 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-sky-50/40 flex items-center justify-between gap-2 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-slate-900 truncate">
                              {product.name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {product.categoryName} •{' '}
                              {product.isCustomService ? 'Service' : `${totalStock} left`}
                            </p>
                            <p className="text-xs font-extrabold text-sky-700 mt-0.5">
                              {minPrice === maxPrice
                                ? formatINR(minPrice)
                                : `${formatINR(minPrice)}–${formatINR(maxPrice)}`}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={isOutOfStock}
                            onClick={() => {
                              if (product.variants.length === 1 && !product.isCustomService) {
                                addVariantToCart(product, product.variants[0]);
                                showToast('success', `Added ${product.name}`);
                              } else {
                                setActiveProduct(product);
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 text-white text-xs font-bold shrink-0 flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{product.variants.length === 1 ? 'Add' : 'Pick'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {productQuery.trim() && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white rounded-2xl border border-slate-200 shadow-xl max-h-72 overflow-y-auto divide-y divide-slate-100">
              {searchingProducts ? (
                <div className="p-4 text-xs text-slate-500">Searching items...</div>
              ) : searchResults.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 flex items-center justify-between">
                  <span>No matching product found.</span>
                  <button
                    onClick={() => {
                      setProductQuery('');
                      setShowCustomModal(true);
                    }}
                    className="text-indigo-600 font-bold hover:underline"
                  >
                    + Add Custom Item
                  </button>
                </div>
              ) : (
                searchResults.map((product) => {
                  const prices = product.variants.map((v) => v.sellingPrice);
                  const minPrice = prices.length ? Math.min(...prices) : 0;
                  const maxPrice = prices.length ? Math.max(...prices) : 0;
                  const totalStock = product.variants.reduce((s, v) => s + v.stockQty, 0);
                  const isOutOfStock = !product.isCustomService && totalStock <= 0;

                  return (
                    <div
                      key={product._id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-sky-50/50"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 truncate">{product.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {product.categoryName} •{' '}
                          {product.isCustomService ? 'Service' : `${totalStock} in stock`}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-extrabold text-sm text-slate-900">
                          {minPrice === maxPrice
                            ? formatINR(minPrice)
                            : `${formatINR(minPrice)} – ${formatINR(maxPrice)}`}
                        </span>
                        <button
                          disabled={isOutOfStock}
                          onClick={() => {
                            if (product.variants.length === 1 && !product.isCustomService) {
                              addVariantToCart(product, product.variants[0]);
                              showToast('success', `Added ${product.name}`);
                              setProductQuery('');
                            } else {
                              setActiveProduct(product);
                              setProductQuery('');
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{product.variants.length === 1 ? 'Add' : 'Select'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Today's Sales Quick Summary */}
        {todaySummary && (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  Today&apos;s Sales
                </span>
                <span className="font-extrabold text-sm text-slate-900">
                  {formatINR(todaySummary.grandTotal)}
                </span>
                <span className="text-[11px] text-slate-500 ml-1">
                  ({todaySummary.billCount} bill)
                </span>
              </div>
              <div className="h-6 w-px bg-slate-200 hidden sm:block" />
              <div>
                <span className="text-[10px] font-bold uppercase text-teal-600 block">
                  Hand Cash
                </span>
                <span className="font-bold text-teal-800">
                  {formatINR(todaySummary.totalCash)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-violet-600 block">
                  QR Code
                </span>
                <span className="font-bold text-violet-800">
                  {formatINR(todaySummary.totalUpi)}
                </span>
              </div>
              {(todaySummary.totalCareOf ?? 0) > 0 && (
                <div>
                  <span className="text-[10px] font-bold uppercase text-amber-600 block">
                    Care Of
                  </span>
                  <span className="font-bold text-amber-800">
                    {formatINR(todaySummary.totalCareOf ?? 0)}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/shop-expenses"
                className="px-3 py-1.5 rounded-xl bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-800 text-xs font-bold"
              >
                + Shop Expense
              </Link>
              <Link
                to="/sales"
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
              >
                Sale History →
              </Link>
            </div>
          </div>
        )}

        {/* Recent Bills Section */}
        <div className="flex-1 bg-white rounded-3xl border border-slate-200/80 shadow-xs flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-2">
              <ReceiptIndianRupee className="w-5 h-5 text-sky-600" />
              <h3 className="font-extrabold text-slate-900">Recent Bills</h3>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              Latest {recentBills.length} bill(s)
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {billsLoading ? (
              <div className="p-4 space-y-2.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-16 rounded-2xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : recentBills.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-10 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <FileText className="w-6 h-6" />
                </div>
                <p className="font-bold text-slate-800">No recent bills yet</p>
                <p className="text-xs text-slate-500 max-w-xs">
                  Scan a barcode, search a product above, or click &quot;Add Custom Item&quot; to
                  create your first bill.
                </p>
              </div>
            ) : (
              recentBills.map((bill) => (
                <div
                  key={bill._id}
                  onClick={() => setSelectedBill(bill)}
                  className={`px-4 sm:px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/80 transition-colors ${
                    bill.status === 'VOIDED' ? 'opacity-60 bg-rose-50/30' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-extrabold text-sm text-slate-900">
                        {bill.billNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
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
                              ? `Split (${formatINR(bill.paymentBreakdown.cashAmount)}+${formatINR(bill.paymentBreakdown.upiAmount)})`
                              : `C/O ${bill.careOfOwnerName || bill.createdByName}`}
                      </span>
                      {bill.status === 'VOIDED' && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                          VOIDED
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500">
                        {formatDateTime(bill.createdAt)} • {bill.createdByName}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 truncate">
                      {bill.items
                        .map((it) => `${it.productName} (${it.variantLabel}) × ${it.quantity}`)
                        .join(', ')}
                    </p>
                    {bill.notes && (
                      <p className="text-[11px] text-amber-800 truncate">Note: {bill.notes}</p>
                    )}
                  </div>

                  <div
                    className="flex items-center justify-between sm:justify-end gap-2 shrink-0 max-sm:w-full max-sm:pt-1.5 max-sm:border-t max-sm:border-slate-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="text-left sm:text-right mr-1">
                      <p className="font-extrabold text-sm text-slate-900">
                        {formatINR(bill.grandTotal)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {bill.items.reduce((s, it) => s + it.quantity, 0)} item(s)
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isAdmin && bill.status === 'COMPLETED' && (
                        <button
                          onClick={() => setEditingBill(bill)}
                          className="px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center gap-1"
                          title="Edit Bill"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      )}

                      {bill.status === 'COMPLETED' && bill.paymentMethod === 'CARE_OF' && (
                        <button
                          onClick={() => setSettlingBill(bill)}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
                        >
                          Mark Paid
                        </button>
                      )}

                      <button
                        onClick={() => setPrintingBill(bill)}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Right: Always-Ready Current Bill Panel */}
      <div className="hidden md:block md:w-[340px] xl:w-[370px] shrink-0">
        <CartPanel onCheckout={() => setShowCheckout(true)} />
      </div>

      {/* Mobile / Portrait Floating Cart Bar */}
      <div className="md:hidden fixed bottom-16 max-sm:bottom-[4.85rem] inset-x-3 max-sm:inset-x-2.5 z-20">
        <button
          onClick={() => setMobileCartOpen(true)}
          className="w-full py-3.5 max-sm:py-3 px-4 rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-600 max-sm:from-indigo-600 max-sm:via-blue-600 max-sm:to-cyan-600 text-white shadow-xl max-sm:shadow-2xl max-sm:shadow-indigo-950/35 max-sm:ring-1 max-sm:ring-white/25 flex items-center justify-between"
        >
          <div className="flex items-center gap-2.5">
            <span className="max-sm:w-8 max-sm:h-8 max-sm:rounded-xl max-sm:bg-white/20 max-sm:flex max-sm:items-center max-sm:justify-center">
              <ShoppingCart className="w-5 h-5 max-sm:w-4 max-sm:h-4 text-sky-100" />
            </span>
            <span className="font-bold text-sm">{totalItemsCount} items in bill</span>
          </div>
          <span className="font-extrabold text-base max-sm:text-sm max-sm:bg-white max-sm:text-indigo-950 max-sm:px-3 max-sm:py-1.5 max-sm:rounded-xl">
            {formatINR(grandTotal)} • Pay
          </span>
        </button>
      </div>

      {/* Mobile Cart Drawer */}
      {mobileCartOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-slate-950/60 max-sm:backdrop-blur-xs flex flex-col justify-end">
          <div className="bg-white rounded-t-3xl max-sm:rounded-t-[2rem] h-[85vh] max-sm:h-[88vh] flex flex-col overflow-hidden">
            <div className="sm:hidden w-12 h-1.5 bg-slate-300 rounded-full mx-auto mt-2.5 mb-0.5 shrink-0" />
            <div className="px-4 py-3 border-b border-slate-200 flex justify-between items-center">
              <span className="font-bold text-slate-900">Bill Summary</span>
              <button
                onClick={() => setMobileCartOpen(false)}
                className="p-2 rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden p-2">
              <CartPanel
                onCheckout={() => {
                  setMobileCartOpen(false);
                  setShowCheckout(true);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <VariantPickerModal
        product={activeProduct}
        onClose={() => setActiveProduct(null)}
        onSelect={(prod, variant, note) => {
          addVariantToCart(prod, variant, note);
          showToast('success', `Added ${prod.name} (${variant.variantLabel})`);
        }}
      />

      <CustomItemModal
        isOpen={showCustomModal}
        onClose={() => setShowCustomModal(false)}
        onAdd={(item) => {
          addCustomItemToCart(item);
          showToast('success', `Added ${item.productName}`);
        }}
      />

      <CameraScannerModal
        isOpen={showCameraScanner}
        onClose={() => setShowCameraScanner(false)}
        onDetected={handleBarcodeScanned}
      />

      {isAdmin && (
        <QuickRegisterBarcodeModal
          barcode={unknownBarcode}
          categories={categories}
          existingProducts={allProducts}
          onClose={() => setUnknownBarcode(null)}
          onRegistered={({ product, variant, addToCart }) => {
            loadCatalogMeta();
            if (addToCart) {
              addVariantToCart(product, variant);
              showToast('success', `Saved & added ${product.name} (${variant.variantLabel})`);
            } else {
              showToast('success', `Saved ${product.name} (${variant.variantLabel}) to inventory`);
            }
          }}
        />
      )}

      <CheckoutModal
        isOpen={showCheckout}
        onClose={() => setShowCheckout(false)}
        onBillCreated={(bill) => {
          loadRecentBills();
          setPrintingBill(bill);
          showToast('success', `Bill ${bill.billNumber} saved!`);
        }}
      />

      <BillDetailsModal
        bill={selectedBill}
        onClose={() => setSelectedBill(null)}
        onPrint={(b) => setPrintingBill(b)}
        onEdit={isAdmin ? (b) => setEditingBill(b) : undefined}
        onSettleCareOf={(b) => setSettlingBill(b)}
        onUpdated={(updated) => {
          setSelectedBill(updated);
          loadRecentBills();
        }}
      />

      <EditBillModal
        bill={editingBill}
        onClose={() => setEditingBill(null)}
        onUpdated={() => {
          loadRecentBills();
          loadCatalogMeta();
          showToast('success', 'Bill updated & inventory adjusted');
        }}
      />

      <SettleCareOfModal
        bill={settlingBill}
        onClose={() => setSettlingBill(null)}
        onSettled={() => {
          loadRecentBills();
          showToast('success', 'Care Of bill marked as paid!');
        }}
      />

      <PrintBillModal
        bill={printingBill}
        onClose={() => setPrintingBill(null)}
        onPrinted={() => {
          setMobileCartOpen(false);
          setProductQuery('');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
};
