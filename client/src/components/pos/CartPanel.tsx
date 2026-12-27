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
    updateQuantity,
    updateItemPriceAndDiscount,
    removeItem,
    clearCart,
    subtotal,
    grandTotal,
    totalItemsCount,
  } = useCart();

  const totalItemDiscount = items.reduce((sum, it) => sum + Math.max(0, it.itemDiscount || 0), 0);

  const billFloorErrors = items.reduce<string[]>((acc, item) => {
    const enforce =
      item.enforcePriceRange ??
      Boolean(item.mrp && item.minSellingPrice !== undefined && item.mrp > item.minSellingPrice);
    if (enforce && item.mrp && item.minSellingPrice !== undefined) {
      const lineNet = Math.max(0, item.quantity * item.unitPrice - (item.itemDiscount || 0));
      const effectiveUnit = lineNet / item.quantity;
      if (item.unitPrice < item.minSellingPrice - 0.01) {
        acc.push(`${item.productName}: min ₹${item.minSellingPrice}`);
      } else if (item.unitPrice > item.mrp + 0.01) {
        acc.push(`${item.productName}: max MRP ₹${item.mrp}`);
      } else if (effectiveUnit < item.minSellingPrice - 0.01) {
        acc.push(
          `${item.productName}: discount drops price below min ₹${item.minSellingPrice}`
        );
      }
    }
    return acc;
  }, []);

  const hasPriceViolation = billFloorErrors.length > 0;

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
            const itemDisc = Math.min(lineGross, Math.max(0, item.itemDiscount || 0));
            const lineNet = Math.max(0, lineGross - itemDisc);
            const hasBounds =
              item.enforcePriceRange ??
              Boolean(
                item.mrp && item.minSellingPrice !== undefined && item.mrp > item.minSellingPrice
              );
            const displayMrp = item.mrp ?? item.unitPrice;
            const displayMin = item.minSellingPrice ?? item.unitPrice;
            const effectiveUnitNet = lineNet / item.quantity;
            const belowMin =
              hasBounds && effectiveUnitNet < (item.minSellingPrice ?? 0) - 0.01;
            const aboveMrp = hasBounds && item.unitPrice > (item.mrp ?? 0) + 0.01;
            const maxAllowedDisc = hasBounds
              ? Math.max(0, Math.round((lineGross - item.quantity * (item.minSellingPrice ?? 0)) * 100) / 100)
              : lineGross;

            return (
              <div
                key={item.cartKey}
                className={`p-3.5 rounded-2xl border space-y-2.5 ${
                  belowMin || aboveMrp
                    ? 'bg-rose-50/70 border-rose-300'
                    : 'bg-slate-50 border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 truncate">{item.productName}</p>
                    <p className="text-xs text-slate-500 truncate">{item.variantLabel}</p>
                    {!item.isCustomItem && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10.5px] font-bold">
                          MRP: {formatINR(displayMrp)}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10.5px] font-bold">
                          Min Sell: {formatINR(displayMin)}
                        </span>
                      </div>
                    )}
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

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1" title="Unit Selling Price (₹)">
                      <span className="text-[10px] text-slate-500 font-bold">₹</span>
                      <input
                        type="number"
                        min={hasBounds ? item.minSellingPrice : 0}
                        max={hasBounds ? item.mrp : undefined}
                        value={item.unitPrice}
                        onChange={(e) =>
                          updateItemPriceAndDiscount(item.cartKey, {
                            unitPrice: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        onBlur={() => {
                          if (!hasBounds) return;
                          if (item.unitPrice < (item.minSellingPrice ?? 0)) {
                            updateItemPriceAndDiscount(item.cartKey, {
                              unitPrice: item.minSellingPrice,
                            });
                          } else if (item.mrp && item.unitPrice > item.mrp) {
                            updateItemPriceAndDiscount(item.cartKey, {
                              unitPrice: item.mrp,
                            });
                          }
                        }}
                        aria-label="Unit price"
                        className={`w-16 px-2 py-1 rounded-lg border bg-white text-xs font-bold text-right ${
                          belowMin || aboveMrp ? 'border-rose-400 text-rose-700' : 'border-slate-300'
                        }`}
                      />
                    </div>
                    <div className="flex items-center gap-1" title="Item Discount (₹)">
                      <span className="text-[10px] text-rose-600 font-bold">Disc</span>
                      <input
                        type="number"
                        min="0"
                        max={maxAllowedDisc}
                        step="0.01"
                        value={item.itemDiscount || ''}
                        placeholder="0"
                        onChange={(e) =>
                          updateItemPriceAndDiscount(item.cartKey, {
                            itemDiscount: Math.min(
                              lineGross,
                              Math.max(0, Number(e.target.value) || 0)
                            ),
                          })
                        }
                        onBlur={() => {
                          if (hasBounds && (item.itemDiscount || 0) > maxAllowedDisc) {
                            updateItemPriceAndDiscount(item.cartKey, {
                              itemDiscount: maxAllowedDisc,
                            });
                          }
                        }}
                        aria-label="Item discount"
                        className={`w-14 px-2 py-1 rounded-lg border bg-white text-xs font-bold text-right ${
                          belowMin ? 'border-rose-400 text-rose-700' : 'border-slate-300 text-rose-700'
                        }`}
                      />
                    </div>
                    <span className="font-extrabold text-sm text-indigo-700 min-w-[58px] text-right">
                      {formatINR(lineNet)}
                    </span>
                  </div>
                </div>

                {hasBounds && (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px] pt-1 border-t border-slate-200/70">
                    <span className={belowMin || aboveMrp ? 'text-rose-700 font-bold' : 'text-slate-500'}>
                      Allowed: {formatINR(item.minSellingPrice ?? 0)} – {formatINR(item.mrp ?? 0)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateItemPriceAndDiscount(item.cartKey, {
                            unitPrice: item.minSellingPrice,
                            itemDiscount: 0,
                          })
                        }
                        className="px-1.5 py-0.5 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold"
                      >
                        Min {formatINR(item.minSellingPrice ?? 0)}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateItemPriceAndDiscount(item.cartKey, {
                            unitPrice: item.mrp,
                            itemDiscount: 0,
                          })
                        }
                        className="px-1.5 py-0.5 rounded bg-indigo-100 hover:bg-indigo-200 text-indigo-800 font-bold"
                      >
                        MRP {formatINR(item.mrp ?? 0)}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="p-4 border-t border-slate-200 bg-slate-50/80 space-y-3 rounded-b-3xl">
        {hasPriceViolation && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            Cannot sell below minimum price ({billFloorErrors[0]}).
          </div>
        )}

        <div className="space-y-1.5 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-bold text-slate-800">{formatINR(subtotal)}</span>
          </div>

          {totalItemDiscount > 0 && (
            <div className="flex justify-between text-rose-600 text-xs font-semibold">
              <span>Total Item Discounts</span>
              <span>-{formatINR(totalItemDiscount)}</span>
            </div>
          )}

          <div className="flex justify-between items-center text-lg font-extrabold text-slate-900 pt-2 border-t border-slate-200">
            <span>Grand Total</span>
            <span className="text-indigo-700">{formatINR(grandTotal)}</span>
          </div>
        </div>

        <button
          disabled={items.length === 0 || hasPriceViolation}
          onClick={onCheckout}
          className="w-full py-3.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold text-base shadow-sm transition-colors active:scale-[0.99]"
        >
          Pay &amp; Print ({formatINR(grandTotal)})
        </button>
      </div>
    </div>
  );
};
