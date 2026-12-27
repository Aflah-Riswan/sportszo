import React, { useState } from 'react';
import { Check, PackagePlus, X } from 'lucide-react';
import { Product, ProductVariant } from '../../types';
import { formatINR } from '../../utils/format';

interface VariantPickerModalProps {
  product: Product | null;
  onClose: () => void;
  onSelect: (product: Product, variant: ProductVariant, customNote?: string) => void;
}

export const VariantPickerModal: React.FC<VariantPickerModalProps> = ({
  product,
  onClose,
  onSelect,
}) => {
  const [customNote, setCustomNote] = useState('');

  if (!product) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden max-h-[88vh] flex flex-col border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">
              {product.categoryName}
            </p>
            <h3 className="text-lg font-extrabold text-slate-900">{product.name}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {product.isCustomService && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Custom Note (e.g. Player Name / Jersey Number / Logo Details)
              </label>
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="e.g. MESSI #10 (Back Print)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          )}

          {product.variants.length === 0 ? (
            <div className="text-center py-8 text-slate-500 text-sm">
              <PackagePlus className="w-8 h-8 mx-auto mb-2 text-slate-400" />
              No variants added for this product yet. Add variants in Inventory.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {product.variants.map((variant) => {
                const outOfStock = !product.isCustomService && variant.stockQty <= 0;
                return (
                  <button
                    key={variant._id}
                    disabled={outOfStock}
                    onClick={() => {
                      onSelect(product, variant, customNote.trim() || undefined);
                      setCustomNote('');
                      onClose();
                    }}
                    className={`text-left p-4 rounded-2xl border-2 transition-all flex flex-col justify-between gap-2 ${
                      outOfStock
                        ? 'border-slate-200 bg-slate-100 opacity-50 cursor-not-allowed'
                        : 'border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/40 active:scale-[0.98]'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-slate-900 text-sm">{variant.variantLabel}</p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {variant.sku}
                        {variant.barcode ? ` • ${variant.barcode}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div>
                        <span className="font-extrabold text-indigo-700 text-base block">
                          {formatINR(variant.mrp && variant.mrp > 0 ? variant.mrp : variant.sellingPrice)}
                        </span>
                        {variant.mrp && variant.mrp > variant.sellingPrice && (
                          <span className="text-[10.5px] font-semibold text-slate-500">
                            Min {formatINR(variant.sellingPrice)}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          outOfStock
                            ? 'bg-rose-100 text-rose-700'
                            : variant.stockQty <= variant.lowStockThreshold
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {product.isCustomService
                          ? 'Service'
                          : outOfStock
                            ? 'Out of stock'
                            : `${variant.stockQty} left`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-white flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            <span>Done</span>
          </button>
        </div>
      </div>
    </div>
  );
};
