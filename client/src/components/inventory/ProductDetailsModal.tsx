import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  Building2,
  Edit3,
  History,
  Layers,
  Package,
  Trash2,
  X,
} from 'lucide-react';
import { inventoryApi } from '../../services/inventory.service';
import { Product, StockMovement } from '../../types';
import { formatDateTime, formatINR } from '../../utils/format';

interface ProductDetailsModalProps {
  product: Product | null;
  onClose: () => void;
  onEdit: (product: Product) => void;
  onManageVariants: (product: Product) => void;
  onDelete?: (product: Product) => void;
  readOnly?: boolean;
}

export const ProductDetailsModal: React.FC<ProductDetailsModalProps> = ({
  product,
  onClose,
  onEdit,
  onManageVariants,
  onDelete,
  readOnly = false,
}) => {
  const [detailProduct, setDetailProduct] = useState<Product | null>(product);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!product) {
      setDetailProduct(null);
      setMovements([]);
      return;
    }
    setDetailProduct(product);
    let active = true;
    setLoading(true);
    inventoryApi
      .getProductDetails(product._id)
      .then((res) => {
        if (!active) return;
        setDetailProduct(res.product);
        setMovements(res.stockMovements || []);
      })
      .catch(() => {
        // Fallback to existing product prop if request fails
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [product]);

  if (!product || !detailProduct) return null;

  const totalStock = detailProduct.variants.reduce((s, v) => s + v.stockQty, 0);
  const totalDamaged = detailProduct.variants.reduce((s, v) => s + (v.damagedQty ?? 0), 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden my-auto max-h-[92vh] flex flex-col border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5 text-sky-300" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-200 border border-sky-400/30">
                  {detailProduct.categoryName || 'Product'}
                </span>
                {!readOnly && detailProduct.supplierName && (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 inline-flex items-center gap-1">
                    <Building2 className="w-3 h-3" />
                    Seller: {detailProduct.supplierName}
                  </span>
                )}
              </div>
              <h3 className="font-extrabold text-lg truncate mt-0.5">{detailProduct.name}</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* Meta summary grid */}
          <div
            className={`grid grid-cols-2 ${readOnly ? 'sm:grid-cols-3' : 'sm:grid-cols-4'} gap-3`}
          >
            {!readOnly && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-bold uppercase text-slate-500">Purchased From</p>
                <p className="text-sm font-extrabold text-slate-900 mt-1 truncate">
                  {detailProduct.supplierName || 'Not specified'}
                </p>
              </div>
            )}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-bold uppercase text-slate-500">Brand</p>
              <p className="text-sm font-extrabold text-slate-900 mt-1 truncate">
                {detailProduct.brand || 'Unbranded'}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200">
              <p className="text-[11px] font-bold uppercase text-indigo-700">Available Stock</p>
              <p className="text-lg font-extrabold text-indigo-950 mt-0.5">
                {detailProduct.isCustomService ? 'Service' : `${totalStock} units`}
              </p>
            </div>
            <div
              className={`p-3.5 rounded-2xl border ${
                totalDamaged > 0
                  ? 'bg-rose-50 border-rose-200'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <p
                className={`text-[11px] font-bold uppercase ${
                  totalDamaged > 0 ? 'text-rose-700' : 'text-slate-500'
                }`}
              >
                Damaged Units
              </p>
              <p
                className={`text-lg font-extrabold mt-0.5 ${
                  totalDamaged > 0 ? 'text-rose-800' : 'text-slate-900'
                }`}
              >
                {totalDamaged}
              </p>
            </div>
          </div>

          {detailProduct.description && (
            <div className="p-3.5 rounded-2xl bg-sky-50/60 border border-sky-200 text-xs text-slate-700">
              <span className="font-bold text-sky-900">Notes / Material:</span>{' '}
              {detailProduct.description}
            </div>
          )}

          {/* Variants Breakdown */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Variants Breakdown ({detailProduct.variants.length})
              </h4>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="text-left px-3.5 py-2.5 font-bold">Variant</th>
                    <th className="text-left px-3.5 py-2.5 font-bold">SKU / Barcode</th>
                    {!readOnly && <th className="text-right px-3.5 py-2.5 font-bold">Cost</th>}
                    <th className="text-right px-3.5 py-2.5 font-bold">MRP</th>
                    <th className="text-right px-3.5 py-2.5 font-bold">Min Sell</th>
                    {!readOnly && <th className="text-right px-3.5 py-2.5 font-bold">Margin</th>}
                    <th className="text-right px-3.5 py-2.5 font-bold">Stock</th>
                    <th className="text-right px-3.5 py-2.5 font-bold">Damaged</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detailProduct.variants.map((v) => {
                    const costPrice = v.costPrice ?? 0;
                    const margin = v.sellingPrice - costPrice;
                    const damaged = v.damagedQty ?? 0;
                    return (
                      <tr key={v._id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-2.5 font-bold text-slate-900">
                          {v.variantLabel}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-500">
                          <div>{v.sku}</div>
                          {v.barcode && (
                            <div className="inline-flex items-center gap-1 text-indigo-600">
                              <Barcode className="w-3 h-3" />
                              {v.barcode}
                            </div>
                          )}
                        </td>
                        {!readOnly && (
                          <td className="px-3.5 py-2.5 text-right text-slate-600">
                            {formatINR(costPrice)}
                          </td>
                        )}
                        <td className="px-3.5 py-2.5 text-right font-semibold text-slate-700">
                          {v.mrp && v.mrp > 0 ? formatINR(v.mrp) : '—'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-bold text-indigo-700">
                          {formatINR(v.sellingPrice)}
                        </td>
                        {!readOnly && (
                          <td
                            className={`px-3.5 py-2.5 text-right font-semibold ${
                              margin >= 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {formatINR(margin)}
                          </td>
                        )}
                        <td
                          className={`px-3.5 py-2.5 text-right font-bold ${
                            !detailProduct.isCustomService && v.stockQty <= v.lowStockThreshold
                              ? 'text-rose-600'
                              : 'text-slate-900'
                          }`}
                        >
                          {detailProduct.isCustomService ? 'Svc' : v.stockQty}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          {damaged > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 font-bold">
                              <AlertTriangle className="w-3 h-3" />
                              {damaged}
                            </span>
                          ) : (
                            <span className="text-slate-400">0</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Stock Movements History */}
          {!readOnly && (
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <History className="w-4 h-4 text-slate-500" />
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  Recent Stock &amp; Damage Activity
                </h4>
              </div>
              {loading ? (
                <div className="h-20 rounded-2xl bg-slate-100 animate-pulse" />
              ) : movements.length === 0 ? (
                <p className="text-xs text-slate-500 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  No stock movement history recorded yet for this product.
                </p>
              ) : (
                <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 max-h-56 overflow-y-auto">
                  {movements.map((m) => (
                    <div
                      key={m._id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              m.type === 'DAMAGED'
                                ? 'bg-rose-100 text-rose-800'
                                : m.type === 'SALE'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {m.type}
                          </span>
                          <span className="font-semibold text-slate-800 truncate">
                            {m.reason || 'Stock movement'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          By {m.performedByName} • {formatDateTime(m.createdAt)}
                        </p>
                      </div>
                      <div className="text-right shrink-0 font-mono">
                        <span
                          className={`font-bold ${
                            m.quantityChange > 0
                              ? 'text-emerald-700'
                              : m.quantityChange < 0
                              ? 'text-rose-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
                        </span>
                        <div className="text-[10px] text-slate-400">
                          {m.previousStock} → {m.newStock}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
            >
              Close
            </button>
            {!readOnly && onDelete && (
              <button
                onClick={() => onDelete(detailProduct)}
                className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {!readOnly && (
              <button
                onClick={() => {
                  onClose();
                  onEdit(detailProduct);
                }}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-800 flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Product
              </button>
            )}
            <button
              onClick={() => {
                onClose();
                onManageVariants(detailProduct);
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5" />
              {readOnly ? 'View Variants & Stock' : 'Manage Variants & Stock'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
