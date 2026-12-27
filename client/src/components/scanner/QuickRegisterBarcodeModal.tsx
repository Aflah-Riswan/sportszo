import React, { useEffect, useState } from 'react';
import { Barcode, PlusCircle, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { inventoryApi } from '../../services/inventory.service';
import { Category, Product, ProductVariant } from '../../types';

const FIT_OPTIONS = ['Senior', 'Junior', 'Kids', 'Unisex / Free Fit'];

interface QuickRegisterBarcodeModalProps {
  barcode: string | null;
  categories: Category[];
  existingProducts: Product[];
  onClose: () => void;
  onRegistered: (result: {
    product: Product;
    variant: ProductVariant;
    addToCart: boolean;
  }) => void;
  allowAddToCart?: boolean;
}

export const QuickRegisterBarcodeModal: React.FC<QuickRegisterBarcodeModalProps> = ({
  barcode,
  categories,
  existingProducts,
  onClose,
  onRegistered,
  allowAddToCart = true,
}) => {
  const { isAdmin, settings } = useAuth();
  const defaultMinPct = settings?.defaultSellingPricePercent ?? 10;
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [existingProductId, setExistingProductId] = useState('');
  const [productName, setProductName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brand, setBrand] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [noSizeOrFit, setNoSizeOrFit] = useState(false);
  const [fit, setFit] = useState('Senior');
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [costPrice, setCostPrice] = useState('0');
  const [mrp, setMrp] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [stockQty, setStockQty] = useState('10');
  const [addToCart, setAddToCart] = useState(allowAddToCart);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (barcode) {
      setError(null);
      setProductName('');
      setBrand('');
      setSupplierName('');
      setNoSizeOrFit(false);
      setFit('Senior');
      setSize('');
      setColor('');
      setCostPrice('0');
      setMrp('');
      setSellingPrice('');
      setStockQty('10');
      setAddToCart(allowAddToCart);
      if (categories.length > 0 && !categoryId) {
        setCategoryId(categories[0]._id);
      }
      if (existingProducts.length > 0 && !existingProductId) {
        setExistingProductId(existingProducts[0]._id);
      }
    }
  }, [barcode, categories, existingProducts, allowAddToCart, categoryId, existingProductId]);

  if (!barcode) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const priceNum = Number(sellingPrice);
    if (!Number.isFinite(priceNum) || priceNum < 0 || sellingPrice.trim() === '') {
      setError('Please enter a valid minimum selling price');
      return;
    }
    const mrpNum = Number(mrp);
    if (mrp.trim() && mrpNum > 0 && priceNum > mrpNum) {
      setError(`Min Selling Price (₹${priceNum}) cannot be higher than MRP (₹${mrpNum}).`);
      return;
    }

    setSaving(true);
    try {
      const res = await inventoryApi.quickRegisterBarcode({
        barcode,
        ...(mode === 'existing'
          ? { existingProductId }
          : {
              productName: productName.trim(),
              categoryId,
              brand: brand.trim() || undefined,
              supplierName: isAdmin ? supplierName.trim() || undefined : undefined,
            }),
        attributes: {
          ...(!noSizeOrFit && fit.trim() ? { fit: fit.trim() } : {}),
          ...(!noSizeOrFit && size.trim() ? { size: size.trim() } : {}),
          ...(color.trim() ? { color: color.trim() } : {}),
        },
        costPrice: isAdmin ? Math.max(0, Number(costPrice) || 0) : 0,
        mrp: mrp.trim() && mrpNum > 0 ? mrpNum : undefined,
        sellingPrice: priceNum,
        stockQty: Math.max(0, parseInt(stockQty, 10) || 0),
        lowStockThreshold: 5,
      });

      onRegistered({
        product: res.product,
        variant: res.variant,
        addToCart,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden my-auto border border-slate-200">
        <div className="px-6 py-4 border-b border-amber-200 bg-amber-50 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-amber-800 font-bold">
              <Barcode className="w-5 h-5" />
              <span>Barcode Not Found — Add Details</span>
            </div>
            <p className="text-xs text-amber-700 mt-0.5 font-mono">Scanned: {barcode}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-amber-700 hover:bg-amber-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('new')}
              className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                mode === 'new' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              New Product + Variant
            </button>
            <button
              type="button"
              onClick={() => setMode('existing')}
              className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                mode === 'existing' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Add to Existing Product
            </button>
          </div>

          {mode === 'new' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="e.g. Football Boots / Grip Socks"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Category *
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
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
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Nivia, Cosco"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              {isAdmin && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Seller / Supplier Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    placeholder="e.g. King Sports"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Select Existing Product *
              </label>
              <select
                value={existingProductId}
                onChange={(e) => setExistingProductId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              >
                {existingProducts.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.categoryName})
                  </option>
                ))}
              </select>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={noSizeOrFit}
              onChange={(e) => setNoSizeOrFit(e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
            <span>No Size / Fit Type (for items like Bag, Ball, Guard)</span>
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {!noSizeOrFit && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Fit Type</label>
                  <select
                    value={fit}
                    onChange={(e) => setFit(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value="">None (Standard)</option>
                    {FIT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Size</label>
                  <input
                    type="text"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="e.g. L, UK 8"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-bold text-slate-700 mb-1">Color</label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="e.g. Black"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                MRP (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={mrp}
                onChange={(e) => {
                  const val = e.target.value;
                  setMrp(val);
                  const num = Number(val);
                  if (val.trim() && Number.isFinite(num) && num > 0) {
                    setSellingPrice(String(Math.round(num * (1 - defaultMinPct / 100) * 100) / 100));
                  }
                }}
                placeholder="599"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Min Selling Price (₹) *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder={`Auto ${defaultMinPct}% off`}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            {isAdmin && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Cost Price (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Opening Stock *
              </label>
              <input
                type="number"
                required
                min="0"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {allowAddToCart && (
            <label className="flex items-center gap-2.5 text-sm text-slate-700 bg-indigo-50 p-3 rounded-xl border border-indigo-200 cursor-pointer">
              <input
                type="checkbox"
                checked={addToCart}
                onChange={(e) => setAddToCart(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span className="font-medium">Save to Inventory &amp; add directly to current Bill</span>
            </label>
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Product'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
