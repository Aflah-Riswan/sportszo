import React, { useState } from 'react';
import { AlertTriangle, ArrowUpDown, Edit3, History, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { inventoryApi } from '../../services/inventory.service';
import { Product, ProductVariant, StockMovement } from '../../types';
import { formatDateTime, formatINR } from '../../utils/format';

const FIT_OPTIONS = ['Senior', 'Junior', 'Kids', 'Unisex / Free Fit'];

interface VariantManagerModalProps {
  product: Product | null;
  readOnly?: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

export const VariantManagerModal: React.FC<VariantManagerModalProps> = ({
  product,
  readOnly = false,
  onClose,
  onUpdated,
}) => {
  const { isAdmin, settings } = useAuth();
  const defaultMinPct = settings?.defaultSellingPricePercent ?? 10;
  const canEditOrDelete = !readOnly && isAdmin;
  const canAddOrRestock = !readOnly;
  const [showAddForm, setShowAddForm] = useState(false);
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [fit, setFit] = useState('Senior');
  const [barcode, setBarcode] = useState('');
  const [mrp, setMrp] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [costPrice, setCostPrice] = useState('0');
  const [stockQty, setStockQty] = useState('10');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');

  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(null);
  const [editSize, setEditSize] = useState('');
  const [editColor, setEditColor] = useState('');
  const [editFit, setEditFit] = useState('');
  const [editBarcode, setEditBarcode] = useState('');
  const [editMrp, setEditMrp] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCost, setEditCost] = useState('');
  const [editThreshold, setEditThreshold] = useState('');

  const [adjustingVariant, setAdjustingVariant] = useState<ProductVariant | null>(null);
  const [adjustType, setAdjustType] = useState<'IN' | 'OUT'>('IN');
  const [adjustQty, setAdjustQty] = useState('1');
  const [adjustReason, setAdjustReason] = useState('');

  const [damagingVariant, setDamagingVariant] = useState<ProductVariant | null>(null);
  const [damageQty, setDamageQty] = useState('1');
  const [damageReason, setDamageReason] = useState('');

  const [historyVariant, setHistoryVariant] = useState<ProductVariant | null>(null);
  const [historyItems, setHistoryItems] = useState<StockMovement[]>([]);
  const [deletingVariant, setDeletingVariant] = useState<ProductVariant | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!product) return null;

  const handleAddVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const mrpNum = Number(mrp);
    const sellNum = Math.max(0, Number(sellingPrice) || 0);
    if (mrp.trim() && mrpNum > 0 && sellNum > mrpNum) {
      setError(`Min Selling Price (₹${sellNum}) cannot be higher than MRP (₹${mrpNum}).`);
      return;
    }
    setBusy(true);
    try {
      await inventoryApi.createVariant({
        productId: product._id,
        barcode: barcode.trim() || undefined,
        attributes: {
          ...(size.trim() ? { size: size.trim() } : {}),
          ...(color.trim() ? { color: color.trim() } : {}),
          ...(fit.trim() ? { fit: fit.trim() } : {}),
        },
        costPrice: isAdmin ? Math.max(0, Number(costPrice) || 0) : 0,
        mrp: mrp.trim() && mrpNum > 0 ? mrpNum : undefined,
        sellingPrice: sellNum,
        stockQty: Math.max(0, parseInt(stockQty, 10) || 0),
        lowStockThreshold: Math.max(0, parseInt(lowStockThreshold, 10) || 5),
      });
      setSize('');
      setColor('');
      setFit('Senior');
      setBarcode('');
      setMrp('');
      setSellingPrice('');
      setCostPrice('0');
      setStockQty('10');
      setLowStockThreshold('5');
      setShowAddForm(false);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add variant');
    } finally {
      setBusy(false);
    }
  };

  const openEditVariant = (v: ProductVariant) => {
    if (editingVariant?._id === v._id) {
      setEditingVariant(null);
      return;
    }
    setAdjustingVariant(null);
    setDamagingVariant(null);
    setDeletingVariant(null);
    setEditingVariant(v);
    setEditSize(v.attributes?.size || '');
    setEditColor(v.attributes?.color || '');
    setEditFit(v.attributes?.fit || '');
    setEditBarcode(v.barcode || '');
    setEditMrp(v.mrp && v.mrp > 0 ? String(v.mrp) : '');
    setEditPrice(String(v.sellingPrice));
    setEditCost(String(v.costPrice ?? 0));
    setEditThreshold(String(v.lowStockThreshold));
  };

  const handleSaveEditVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVariant) return;
    setError(null);
    const mrpNum = Number(editMrp);
    const sellNum = Math.max(0, Number(editPrice) || 0);
    if (editMrp.trim() && mrpNum > 0 && sellNum > mrpNum) {
      setError(`Min Selling Price (₹${sellNum}) cannot be higher than MRP (₹${mrpNum}).`);
      return;
    }
    setBusy(true);
    try {
      await inventoryApi.updateVariant(editingVariant._id, {
        barcode: editBarcode.trim(),
        attributes: {
          ...editingVariant.attributes,
          size: editSize.trim() || undefined,
          color: editColor.trim() || undefined,
          fit: editFit.trim() || undefined,
        },
        mrp: editMrp.trim() && mrpNum > 0 ? mrpNum : 0,
        sellingPrice: sellNum,
        costPrice: Math.max(0, Number(editCost) || 0),
        lowStockThreshold: Math.max(0, parseInt(editThreshold, 10) || 5),
      });
      setEditingVariant(null);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update variant');
    } finally {
      setBusy(false);
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingVariant) return;
    setError(null);
    setBusy(true);
    try {
      await inventoryApi.adjustStock(adjustingVariant._id, {
        type: isAdmin ? adjustType : 'IN',
        quantity: Math.max(1, parseInt(adjustQty, 10) || 1),
        reason: adjustReason.trim() || undefined,
      });
      setAdjustingVariant(null);
      setAdjustQty('1');
      setAdjustReason('');
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to adjust stock');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkDamaged = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!damagingVariant) return;
    setError(null);
    setBusy(true);
    try {
      await inventoryApi.markDamaged(damagingVariant._id, {
        quantity: Math.max(1, parseInt(damageQty, 10) || 1),
        reason: damageReason.trim() || 'Damaged stock',
      });
      setDamagingVariant(null);
      setDamageQty('1');
      setDamageReason('');
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark damaged');
    } finally {
      setBusy(false);
    }
  };

  const loadHistory = async (variant: ProductVariant) => {
    setHistoryVariant(variant);
    const logs = await inventoryApi.getStockHistory(variant._id);
    setHistoryItems(logs);
  };

  const handleConfirmDeleteVariant = async () => {
    if (!deletingVariant) return;
    setError(null);
    setBusy(true);
    try {
      await inventoryApi.deleteVariant(deletingVariant._id);
      setDeletingVariant(null);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove variant');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden my-auto max-h-[90vh] flex flex-col border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-indigo-600 uppercase tracking-wide">
              {product.categoryName}
            </p>
            <h3 className="font-extrabold text-lg text-slate-900">
              {product.name} — Sizes, Colors, Fit &amp; Stock
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <div className="flex justify-between items-center">
            <p className="text-sm font-medium text-slate-600">
              {product.variants.length} variant(s) available
            </p>
            {canAddOrRestock && (
              <button
                onClick={() => setShowAddForm((s) => !s)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>{showAddForm ? 'Close Form' : 'Add New Variant'}</span>
              </button>
            )}
          </div>

          {canAddOrRestock && showAddForm && (
            <form
              onSubmit={handleAddVariant}
              className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3"
            >
              <h4 className="text-xs font-extrabold uppercase tracking-wide text-indigo-900">
                Add New Fit / Size / Color Variant
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Fit Type
                  </label>
                  <select
                    value={fit}
                    onChange={(e) => setFit(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    <option value="">None (No Fit / Bag / Ball)</option>
                    {FIT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Size
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. XL, UK 9"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Color
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Red, Black"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Barcode (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Scan or leave blank"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    MRP (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 599"
                    value={mrp}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMrp(val);
                      const num = Number(val);
                      if (val.trim() && Number.isFinite(num) && num > 0) {
                        setSellingPrice(String(Math.round(num * (1 - defaultMinPct / 100) * 100) / 100));
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Min Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    placeholder={`Auto ${defaultMinPct}% off MRP`}
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  />
                </div>
                {isAdmin && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Purchase / Cost (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="e.g. 280"
                      value={costPrice}
                      onChange={(e) => setCostPrice(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Opening Stock Qty *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="e.g. 10"
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Low Stock Alert At
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 5"
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  Save Variant
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {product.variants.map((v) => (
              <div
                key={v._id}
                className="p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-300 bg-white space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm text-slate-900">{v.variantLabel}</p>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">
                      SKU: {v.sku} {v.barcode ? `• Barcode: ${v.barcode}` : '• Manual Added'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-right mr-2">
                      <p className="font-extrabold text-sm text-indigo-700">
                        {v.mrp && v.mrp > 0 ? `MRP ${formatINR(v.mrp)}` : formatINR(v.sellingPrice)}
                      </p>
                      {v.mrp && v.mrp > 0 && (
                        <p className="text-[11px] font-semibold text-slate-500">
                          Min Sell: {formatINR(v.sellingPrice)}
                        </p>
                      )}
                      <p
                        className={`text-xs font-semibold ${
                          v.stockQty <= v.lowStockThreshold ? 'text-rose-600' : 'text-slate-600'
                        }`}
                      >
                        Stock: {v.stockQty}
                        {(v.damagedQty ?? 0) > 0 && (
                          <span className="ml-1.5 text-rose-600 font-bold">
                            • Damaged: {v.damagedQty}
                          </span>
                        )}
                      </p>
                    </div>

                    {canEditOrDelete && (
                      <button
                        type="button"
                        onClick={() => openEditVariant(v)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 ${
                          editingVariant?._id === v._id
                            ? 'bg-sky-600 text-white'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{editingVariant?._id === v._id ? 'Editing' : 'Edit'}</span>
                      </button>
                    )}

                    {canAddOrRestock && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVariant(null);
                          setDamagingVariant(null);
                          setDeletingVariant(null);
                          setAdjustType('IN');
                          setAdjustingVariant(adjustingVariant?._id === v._id ? null : v);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 ${
                          adjustingVariant?._id === v._id
                            ? 'bg-amber-600 text-white'
                            : 'bg-amber-50 hover:bg-amber-100 text-amber-800'
                        }`}
                      >
                        <ArrowUpDown className="w-3.5 h-3.5" />
                        <span>{isAdmin ? 'Stock' : '+ Add Stock'}</span>
                      </button>
                    )}

                    {canEditOrDelete && (
                      <>
                    {!product.isCustomService && v.stockQty > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVariant(null);
                          setAdjustingVariant(null);
                          setDeletingVariant(null);
                          if (damagingVariant?._id === v._id) {
                            setDamagingVariant(null);
                          } else {
                            setDamagingVariant(v);
                            setDamageQty('1');
                            setDamageReason('');
                          }
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 ${
                          damagingVariant?._id === v._id
                            ? 'bg-rose-600 text-white'
                            : 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                        }`}
                        title="Mark Damaged"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Damaged</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        historyVariant?._id === v._id ? setHistoryVariant(null) : loadHistory(v)
                      }
                      className={`p-2 rounded-xl ${
                        historyVariant?._id === v._id
                          ? 'bg-slate-800 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                      }`}
                      title="Stock History"
                    >
                      <History className="w-4 h-4" />
                    </button>

                    {product.variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVariant(null);
                          setAdjustingVariant(null);
                          setDamagingVariant(null);
                          setDeletingVariant(deletingVariant?._id === v._id ? null : v);
                        }}
                        className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600"
                        title="Delete Variant"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                      </>
                    )}
                  </div>
                </div>

                {editingVariant?._id === v._id && (
                  <form
                    onSubmit={handleSaveEditVariant}
                    className="p-4 rounded-xl bg-sky-50 border border-sky-200 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold uppercase text-sky-900">
                        Edit Variant: {editingVariant.variantLabel}
                      </p>
                      <button
                        type="button"
                        onClick={() => setEditingVariant(null)}
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                      >
                        Close
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Fit Type
                        </label>
                        <select
                          value={editFit}
                          onChange={(e) => setEditFit(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                        >
                          <option value="">None (No Fit / Bag / Ball)</option>
                          {FIT_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Size
                        </label>
                        <input
                          type="text"
                          value={editSize}
                          onChange={(e) => setEditSize(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Color
                        </label>
                        <input
                          type="text"
                          value={editColor}
                          onChange={(e) => setEditColor(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Barcode
                        </label>
                        <input
                          type="text"
                          value={editBarcode}
                          onChange={(e) => setEditBarcode(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          MRP (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={editMrp}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditMrp(val);
                            const num = Number(val);
                            if (val.trim() && Number.isFinite(num) && num > 0) {
                              setEditPrice(String(Math.round(num * (1 - defaultMinPct / 100) * 100) / 100));
                            }
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Min Selling Price (₹)
                        </label>
                        <input
                          type="number"
                          required
                          min="0"
                          step="0.01"
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Cost Price (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={editCost}
                          onChange={(e) => setEditCost(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Low Stock Alert At
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={editThreshold}
                          onChange={(e) => setEditThreshold(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingVariant(null)}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                      >
                        {busy ? 'Updating...' : 'Update Variant'}
                      </button>
                    </div>
                  </form>
                )}

                {adjustingVariant?._id === v._id && (
                  <form
                    onSubmit={handleAdjustStock}
                    className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-amber-900">
                        Update Stock: {adjustingVariant.variantLabel} (Current:{' '}
                        {adjustingVariant.stockQty})
                      </p>
                      <button
                        type="button"
                        onClick={() => setAdjustingVariant(null)}
                        className="text-xs font-semibold text-slate-600"
                      >
                        Close
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Action Type
                        </label>
                        {isAdmin ? (
                          <select
                            value={adjustType}
                            onChange={(e) => setAdjustType(e.target.value as 'IN' | 'OUT')}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-semibold"
                          >
                            <option value="IN">Add Stock (+ IN)</option>
                            <option value="OUT">Remove Stock (- OUT)</option>
                          </select>
                        ) : (
                          <div className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-100 font-semibold text-emerald-800">
                            Add Stock (+ IN)
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Quantity
                        </label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={adjustQty}
                          onChange={(e) => setAdjustQty(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Reason (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. New wholesale batch"
                          value={adjustReason}
                          onChange={(e) => setAdjustReason(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                    >
                      Confirm Stock Update
                    </button>
                  </form>
                )}

                {damagingVariant?._id === v._id && (
                  <form
                    onSubmit={handleMarkDamaged}
                    className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-rose-900">
                        Mark Damaged Stock: {damagingVariant.variantLabel} (Available:{' '}
                        {damagingVariant.stockQty})
                      </p>
                      <button
                        type="button"
                        onClick={() => setDamagingVariant(null)}
                        className="text-xs font-semibold text-slate-600"
                      >
                        Close
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Damaged Qty *
                        </label>
                        <input
                          type="number"
                          min="1"
                          max={damagingVariant.stockQty || 1}
                          required
                          value={damageQty}
                          onChange={(e) => setDamageQty(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-rose-300 text-xs bg-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Damage Reason *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Torn stitch, sole defect, customer damage"
                          value={damageReason}
                          onChange={(e) => setDamageReason(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-rose-300 text-xs bg-white"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                    >
                      Confirm Damaged Units
                    </button>
                  </form>
                )}

                {deletingVariant?._id === v._id && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-rose-900">
                      Remove variant <strong>{deletingVariant.variantLabel}</strong> from the app?
                      Historical bills remain in the database.
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDeletingVariant(null)}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleConfirmDeleteVariant}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                      >
                        {busy ? 'Removing...' : 'Confirm Remove'}
                      </button>
                    </div>
                  </div>
                )}

                {historyVariant?._id === v._id && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex justify-between items-center">
                      <h4 className="text-xs font-bold uppercase text-slate-700">
                        Stock History — {historyVariant.variantLabel}
                      </h4>
                      <button
                        type="button"
                        onClick={() => setHistoryVariant(null)}
                        className="text-xs text-slate-500 hover:text-slate-800"
                      >
                        Hide
                      </button>
                    </div>
                    {historyItems.length === 0 ? (
                      <p className="text-xs text-slate-500">No stock movements logged yet.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {historyItems.map((h) => (
                          <div
                            key={h._id}
                            className="text-xs flex justify-between items-center py-1.5 border-b border-slate-200 last:border-0"
                          >
                            <div>
                              <span className="font-semibold">{h.type}</span> (
                              {h.quantityChange > 0 ? `+${h.quantityChange}` : h.quantityChange}) —{' '}
                              {h.reason}
                              <p className="text-[11px] text-slate-500">
                                By {h.performedByName} • {formatDateTime(h.createdAt)}
                              </p>
                            </div>
                            <span className="font-mono font-semibold">
                              {h.previousStock} → {h.newStock}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
