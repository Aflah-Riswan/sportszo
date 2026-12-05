import React from 'react';
import { Minus, Plus, Receipt, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatINR } from '../../utils/format';

interface CartPanelProps {
  onCheckout: () => void;
}

export const CartPanel: React.FC<CartPanelProps> = ({ onCheckout }) => {
  const {
    items,
    billDiscount,
    setBillDiscount,
    updateQuantity,
    updateItemPriceAndDiscount,
    removeItem,
    clearCart,
    subtotal,
    grandTotal,
    totalItemsCount,
  } = useCart();

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm flex flex-col h-full">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <ShoppingBag className="w-4 h-4" />
          </div>
          <h3 className="font-extrabold text-slate-900">Current Bill</h3>
          <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-xs font-extrabold">
            {totalItemsCount}
          </span>
        </div>
        {items.length > 0 && (
          <button
            onClick={clearCart}
            className="text-xs font-bold text-rose-600 hover:text-rose-700 px-2.5 py-1 rounded-lg hover:bg-rose-50"
          >
            Clear
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 min-h-[220px]">
        {items.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4 text-slate-400">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
              <Receipt className="w-7 h-7 text-slate-400" />
            </div>
            <p className="text-sm font-bold text-slate-600">Your bill is empty</p>
            <p className="text-xs text-slate-400 mt-1">
              Tap any item on the left or scan a barcode to start billing.
            </p>
          </div>
        ) : (
          items.map((item) => {
            const lineGross = item.quantity * item.unitPrice;
            const lineNet = Math.max(0, lineGross - (item.itemDiscount || 0));

            return (
              <div
                key={item.cartKey}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 truncate">{item.productName}</p>
                    <p className="text-xs text-slate-500 truncate">{item.variantLabel}</p>
                    {item.customNote && (
                      <p className="text-xs text-indigo-700 italic mt-0.5">
                        Note: {item.customNote}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => removeItem(item.cartKey)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => updateQuantity(item.cartKey, -1)}
                      className="w-8 h-8 rounded-xl bg-white border border-slate-300 flex items-center justify-center hover:bg-slate-100 active:scale-95"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center font-extrabold text-sm">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.cartKey, 1)}
                      className="w-8 h-8 rounded-xl bg-white border border-slate-300 flex items-center justify-center hover:bg-slate-100 active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-slate-500 font-semibold">₹</span>
                      <input
                        type="number"
                        min="0"
                        value={item.unitPrice}
                        onChange={(e) =>
                          updateItemPriceAndDiscount(item.cartKey, {
                            unitPrice: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        aria-label="Unit price"
                        className="w-16 px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-right"
                      />
                    </div>
                    <span className="font-extrabold text-sm text-indigo-700 min-w-[64px] text-right">
                      {formatINR(lineNet)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="p-4 border-t border-slate-200 bg-slate-50/80 space-y-3 rounded-b-3xl">
        <div className="space-y-1.5 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-bold text-slate-800">{formatINR(subtotal)}</span>
          </div>

          <div className="flex items-center justify-between text-slate-600">
            <span>Bill Discount (₹)</span>
            <input
              type="number"
              min="0"
              value={billDiscount || ''}
              placeholder="0"
              onChange={(e) => setBillDiscount(Math.max(0, Number(e.target.value) || 0))}
              className="w-24 px-2.5 py-1 rounded-xl border border-slate-300 bg-white text-right text-sm font-bold"
            />
          </div>

          <div className="flex justify-between items-center text-lg font-extrabold text-slate-900 pt-2 border-t border-slate-200">
            <span>Grand Total</span>
            <span className="text-indigo-700">{formatINR(grandTotal)}</span>
          </div>
        </div>

        <button
          disabled={items.length === 0}
          onClick={onCheckout}
          className="w-full py-3.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold text-base shadow-sm transition-colors active:scale-[0.99]"
        >
          Pay &amp; Print ({formatINR(grandTotal)})
        </button>
      </div>
    </div>
  );
};
