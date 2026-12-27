import React from 'react';
import { Barcode, Package, ShoppingCart, X } from 'lucide-react';
import { ProductVariant } from '../../types';
import { formatINR } from '../../utils/format';

interface BarcodeLookupModalProps {
  variant: ProductVariant | null;
  onClose: () => void;
  onAddToCart?: (variant: ProductVariant) => void;
}

export const BarcodeLookupModal: React.FC<BarcodeLookupModalProps> = ({
  variant,
  onClose,
  onAddToCart,
}) => {
  if (!variant) return null;

  const isLowStock = variant.stockQty <= variant.lowStockThreshold;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-emerald-50">
          <div className="flex items-center gap-2.5">
            <Package className="w-5 h-5 text-emerald-700" />
            <h3 className="font-bold text-slate-900">Scanned Product Details</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-white hover:text-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              {variant.product?.categoryName || 'Sports Product'}
            </p>
            <h4 className="text-xl font-bold text-slate-900 mt-0.5">
              {variant.product?.name || 'Product'}
            </h4>
            {variant.product?.brand && (
              <p className="text-sm text-slate-500">Brand: {variant.product.brand}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Variant</p>
              <p className="font-semibold text-slate-900">{variant.variantLabel}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">MRP / Bill Price</p>
              <p className="font-bold text-lg text-emerald-700">
                {formatINR(
                  variant.mrp && variant.mrp > 0 ? variant.mrp : variant.sellingPrice
                )}
              </p>
              {variant.mrp && variant.mrp > variant.sellingPrice && (
                <p className="text-[11px] text-amber-700 font-semibold">
                  Min Sell: {formatINR(variant.sellingPrice)}
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-slate-500">SKU</p>
              <p className="font-mono text-xs text-slate-800">{variant.sku}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Available Stock</p>
              <p
                className={`font-bold text-sm ${
                  variant.stockQty === 0
                    ? 'text-rose-600'
                    : isLowStock
                      ? 'text-amber-600'
                      : 'text-emerald-700'
                }`}
              >
                {variant.stockQty} units
              </p>
            </div>
            {variant.barcode && (
              <div className="col-span-2 flex items-center gap-1.5 text-xs text-slate-600 pt-1 border-t border-slate-200">
                <Barcode className="w-4 h-4 text-slate-400" />
                <span className="font-mono">{variant.barcode}</span>
              </div>
            )}
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50"
            >
              Close
            </button>
            {onAddToCart && (
              <button
                disabled={variant.stockQty <= 0}
                onClick={() => {
                  onAddToCart(variant);
                  onClose();
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-semibold text-sm flex items-center justify-center gap-2"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Add to Bill</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
