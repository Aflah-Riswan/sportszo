import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  Building2,
  Camera,
  Edit3,
  Eye,
  FolderPlus,
  Layers,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { CategoryFormModal } from '../components/inventory/CategoryFormModal';
import { ProductDetailsModal } from '../components/inventory/ProductDetailsModal';
import { ProductFormModal } from '../components/inventory/ProductFormModal';
import { VariantManagerModal } from '../components/inventory/VariantManagerModal';
import { BarcodeLookupModal } from '../components/scanner/BarcodeLookupModal';
import { CameraScannerModal } from '../components/scanner/CameraScannerModal';
import { QuickRegisterBarcodeModal } from '../components/scanner/QuickRegisterBarcodeModal';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useBarcodeKeyboard } from '../hooks/useBarcodeKeyboard';
import { useDebounce } from '../hooks/useDebounce';
import { inventoryApi } from '../services/inventory.service';
import { Category, Product, ProductVariant } from '../types';
import { getCategoryTheme } from '../utils/categoryTheme';
import { formatINR } from '../utils/format';

export const InventoryPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const { addVariantToCart } = useCart();

  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<string[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 220);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [managingProduct, setManagingProduct] = useState<Product | null>(null);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);

  const [showScanner, setShowScanner] = useState(false);
  const [scannedVariant, setScannedVariant] = useState<ProductVariant | null>(null);
  const [unknownBarcode, setUnknownBarcode] = useState<string | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, supplierList, prodRes] = await Promise.all([
        inventoryApi.getCategories(false),
        isAdmin ? inventoryApi.listSuppliers().catch(() => [] as string[]) : Promise.resolve([] as string[]),
        inventoryApi.getProducts({
          categoryId: selectedCategoryId || undefined,
          supplierName: selectedSupplier || undefined,
          search: debouncedSearch || undefined,
          limit: 200,
        }),
      ]);
      setCategories(cats);
      setSuppliers(supplierList);
      setProducts(prodRes.items);
      setManagingProduct((prev) =>
        prev ? prodRes.items.find((p) => p._id === prev._id) || prev : null
      );
      setViewingProduct((prev) =>
        prev ? prodRes.items.find((p) => p._id === prev._id) || prev : null
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin, selectedCategoryId, selectedSupplier, debouncedSearch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBarcodeLookup = useCallback(
    async (raw: string) => {
      const code = raw.trim();
      if (!code) return;
      const res = await inventoryApi.lookupBarcode(code);
      if (res.found && res.variant) {
        setScannedVariant(res.variant);
      } else if (isAdmin) {
        setUnknownBarcode(code);
      } else {
        setToast(`Barcode "${code}" not found in inventory. Ask Admin to add it.`);
      }
    },
    [isAdmin]
  );

  useBarcodeKeyboard(
    handleBarcodeLookup,
    !showProductForm &&
      !showCategoryForm &&
      !managingProduct &&
      !showScanner &&
      !unknownBarcode &&
      !deletingProduct
  );

  const handleConfirmDeleteProduct = async () => {
    if (!deletingProduct) return;
    setDeleteBusy(true);
    try {
      await inventoryApi.deleteProduct(deletingProduct._id);
      const removedName = deletingProduct.name;
      setDeletingProduct(null);
      setViewingProduct((prev) => (prev?._id === deletingProduct._id ? null : prev));
      setManagingProduct((prev) => (prev?._id === deletingProduct._id ? null : prev));
      await loadData();
      setToast(`Removed "${removedName}" from inventory`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Failed to remove product');
    } finally {
      setDeleteBusy(false);
    }
  };

  const visibleProducts = lowStockOnly
    ? products.filter(
        (p) =>
          !p.isCustomService &&
          p.variants.some((v) => v.stockQty <= v.lowStockThreshold)
      )
    : products;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl max-sm:text-xl font-extrabold tracking-tight text-slate-900">
            Inventory &amp; Variants
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Add categories, add products with fit/color/size/stock, or scan barcodes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-sm:grid max-sm:grid-cols-2 max-sm:w-full">
          <button
            onClick={() => setShowScanner(true)}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-sky-50 border border-sky-200 text-sky-800 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-xs"
          >
            <Camera className="w-4 h-4 text-sky-600" />
            <span>Scan Barcode</span>
          </button>

          {isAdmin && (
            <>
              <button
                onClick={() => {
                  setEditingCategory(null);
                  setShowCategoryForm(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-xs"
              >
                <FolderPlus className="w-4 h-4 text-amber-600" />
                <span>Categories</span>
              </button>

              <button
                onClick={() => {
                  setEditingProduct(null);
                  setShowProductForm(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm max-sm:col-span-2"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </>
          )}
        </div>
      </div>

      {toast && (
        <div className="p-3.5 rounded-2xl bg-teal-600 text-white text-sm font-semibold flex justify-between items-center shadow-sm">
          <span>{toast}</span>
          <button onClick={() => setToast(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white p-4 max-sm:p-3 rounded-3xl max-sm:rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-wrap max-sm:grid max-sm:grid-cols-2 items-center gap-3 max-sm:gap-2">
          <div className="relative flex-1 min-w-[220px] max-sm:min-w-0 max-sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name, SKU, barcode, size or color..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none"
            />
          </div>

          {isAdmin && (
            <select
              value={selectedSupplier}
              onChange={(e) => setSelectedSupplier(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm max-sm:text-xs bg-white font-medium max-sm:w-full"
            >
              <option value="">All Sellers ({suppliers.length})</option>
              {suppliers.map((sup) => (
                <option key={sup} value={sup}>
                  Seller: {sup}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => setLowStockOnly((v) => !v)}
            className={`px-3.5 py-2.5 rounded-xl border text-sm max-sm:text-xs font-bold flex items-center justify-center gap-1.5 max-sm:w-full ${
              isAdmin ? '' : 'max-sm:col-span-2'
            } ${
              lowStockOnly
                ? 'bg-amber-50 border-amber-400 text-amber-800'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span>Low Stock Only</span>
          </button>
        </div>

        {/* Category Filter Buttons */}
        {categories.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all border ${
                selectedCategoryId === ''
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
              }`}
            >
              All Items
            </button>
            {categories.map((c) => {
              const active = selectedCategoryId === c._id;
              return (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => setSelectedCategoryId(active ? '' : c._id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all border ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
            {isAdmin && selectedCategoryId && (
              <button
                type="button"
                onClick={() => {
                  const cat = categories.find((c) => c._id === selectedCategoryId) || null;
                  setEditingCategory(cat);
                  setShowCategoryForm(true);
                }}
                className="px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold inline-flex items-center gap-1"
                title="Rename Selected Category"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Rename</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Inventory Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-32 rounded-3xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : visibleProducts.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
          <Barcode className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="font-semibold text-slate-700">No products match your filter</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {visibleProducts.map((product, idx) => {
            const totalStock = product.variants.reduce((s, v) => s + v.stockQty, 0);
            const totalDamaged = product.variants.reduce((s, v) => s + (v.damagedQty ?? 0), 0);
            const hasLow =
              !product.isCustomService &&
              product.variants.some((v) => v.stockQty <= v.lowStockThreshold);
            const theme = getCategoryTheme(product.categoryName, idx);

            return (
              <div
                key={product._id}
                onClick={() => setViewingProduct(product)}
                className={`${theme.cardBg} cursor-pointer rounded-3xl max-sm:rounded-2xl border ${theme.cardBorder} shadow-xs hover:shadow-md transition-all p-4 sm:p-5 max-sm:p-3.5 flex flex-col justify-between gap-3`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 sm:gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-lg ${theme.pillBg} ${theme.pillText}`}
                      >
                        {product.categoryName}
                      </span>
                      {product.supplierName && (
                        <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100/90 px-2.5 py-0.5 rounded-lg inline-flex items-center gap-1">
                          <Building2 className="w-3 h-3" />
                          {product.supplierName}
                        </span>
                      )}
                      {hasLow && (
                        <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-lg">
                          Low Stock
                        </span>
                      )}
                      {totalDamaged > 0 && (
                        <span className="text-[11px] font-bold text-rose-800 bg-rose-100 px-2.5 py-0.5 rounded-lg">
                          Damaged: {totalDamaged}
                        </span>
                      )}
                    </div>
                    <h3 className="font-extrabold text-base text-slate-900 mt-1.5 break-words">
                      {product.name}
                    </h3>
                    {product.brand && (
                      <p className="text-xs text-slate-500">Brand: {product.brand}</p>
                    )}
                  </div>

                  <div
                    className="flex items-center justify-end gap-1.5 shrink-0 max-sm:w-full max-sm:pt-2 max-sm:border-t max-sm:border-slate-200/60"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => setViewingProduct(product)}
                      className="px-2.5 py-2 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 text-indigo-700 text-xs font-bold flex items-center gap-1"
                      title="View Product & Seller Details"
                    >
                      <Eye className="w-4 h-4" />
                      <span className="sm:hidden">Details</span>
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => {
                          setEditingProduct(product);
                          setShowProductForm(true);
                        }}
                        className="p-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700"
                        title="Edit Product"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => setManagingProduct(product)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 max-sm:flex-1 max-sm:justify-center ${theme.pillBg} ${theme.pillText}`}
                    >
                      <Layers className="w-4 h-4" />
                      <span>
                        {isAdmin ? `Variants (${product.variants.length})` : `Stock (${product.variants.length})`}
                      </span>
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => setDeletingProduct(product)}
                        className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600"
                        title="Delete Product from App"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {product.variants.slice(0, 6).map((v) => (
                    <span
                      key={v._id}
                      className={`text-xs px-2.5 py-1 rounded-xl border bg-white/90 ${
                        !product.isCustomService && v.stockQty <= v.lowStockThreshold
                          ? 'border-rose-200 text-rose-800'
                          : 'border-slate-200 text-slate-700'
                      }`}
                    >
                      {v.variantLabel} •{' '}
                      <strong className={theme.priceText}>{formatINR(v.sellingPrice)}</strong> (
                      {product.isCustomService ? 'Svc' : v.stockQty})
                    </span>
                  ))}
                  {product.variants.length > 6 && (
                    <span className="text-xs px-2 py-1 text-slate-500">
                      +{product.variants.length - 6} more
                    </span>
                  )}
                </div>

                <div className="pt-2.5 border-t border-slate-200/60 flex items-center justify-between text-xs text-slate-600">
                  <span>
                    Total Stock:{' '}
                    <strong className="text-slate-900">
                      {product.isCustomService ? 'Service Item' : `${totalStock} units`}
                    </strong>
                  </span>
                  <span>
                    {product.variants.some((v) => v.barcode) ? 'Barcoded' : 'Manual Added'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <CategoryFormModal
        isOpen={showCategoryForm}
        categories={categories}
        initialEditCategory={editingCategory}
        onClose={() => {
          setShowCategoryForm(false);
          setEditingCategory(null);
        }}
        onCreated={(msg) => {
          loadData();
          setToast(msg || 'Category saved!');
        }}
      />

      <ProductFormModal
        isOpen={showProductForm}
        categories={categories}
        editingProduct={editingProduct}
        onClose={() => setShowProductForm(false)}
        onOpenNewCategory={() => setShowCategoryForm(true)}
        onSaved={() => {
          loadData();
          setToast('Product saved successfully');
        }}
      />

      <VariantManagerModal
        product={managingProduct}
        readOnly={!isAdmin}
        onClose={() => setManagingProduct(null)}
        onUpdated={loadData}
      />

      <ProductDetailsModal
        product={viewingProduct}
        readOnly={!isAdmin}
        onClose={() => setViewingProduct(null)}
        onEdit={(p) => {
          setEditingProduct(p);
          setShowProductForm(true);
        }}
        onManageVariants={(p) => setManagingProduct(p)}
        onDelete={
          isAdmin
            ? (p) => {
                setViewingProduct(null);
                setDeletingProduct(p);
              }
            : undefined
        }
      />

      {deletingProduct && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4 border border-slate-200">
            <h3 className="font-extrabold text-lg text-slate-900">
              Delete {deletingProduct.name}?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              This will remove <strong>{deletingProduct.name}</strong> and all of its variants from
              Inventory and POS search. Past bills and sales history stay safely stored in the
              database.
            </p>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeletingProduct(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleConfirmDeleteProduct}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold"
              >
                {deleteBusy ? 'Removing...' : 'Delete Product'}
              </button>
            </div>
          </div>
        </div>
      )}

      <CameraScannerModal
        isOpen={showScanner}
        onClose={() => setShowScanner(false)}
        onDetected={handleBarcodeLookup}
        title="Scan Barcode to Lookup or Register"
      />

      <BarcodeLookupModal
        variant={scannedVariant}
        onClose={() => setScannedVariant(null)}
        onAddToCart={(variant) => {
          if (variant.product) {
            addVariantToCart(variant.product, variant);
            setToast(`Added ${variant.product.name} (${variant.variantLabel}) to current bill`);
          }
        }}
      />

      <QuickRegisterBarcodeModal
        barcode={unknownBarcode}
        categories={categories}
        existingProducts={products}
        allowAddToCart={false}
        onClose={() => setUnknownBarcode(null)}
        onRegistered={({ product, variant }) => {
          loadData();
          setToast(`Registered ${product.name} (${variant.variantLabel}) in inventory`);
        }}
      />
    </div>
  );
};
