import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Plus,
  PlusCircle,
  QrCode,
  Search,
  Split,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDebounce } from '../../hooks/useDebounce';
import { billApi } from '../../services/bill.service';
import { inventoryApi } from '../../services/inventory.service';
import { Bill, PaymentMethod, Product, ProductVariant } from '../../types';
import { formatINR } from '../../utils/format';

interface EditableBillItem {
  uid: string;
  productId?: string;
  variantId?: string;
  productName: string;
  variantLabel: string;
  sku?: string;
  barcode?: string;
  quantity: string;
  unitPrice: string;
  costPrice?: number;
  itemDiscount: string;
  isCustomItem: boolean;
  customNote?: string;
}

interface EditBillModalProps {
  bill: Bill | null;
  onClose: () => void;
  onUpdated: (bill: Bill) => void;
}

function makeUid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const PAYMENT_MODES: Array<{
  id: PaymentMethod;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'CASH', label: 'Hand Cash', icon: Banknote },
  { id: 'UPI', label: 'QR Code', icon: QrCode },
  { id: 'SPLIT', label: 'Cash + GPay', icon: Split },
  { id: 'CARE_OF', label: 'Care Of', icon: UserCheck },
];

export const EditBillModal: React.FC<EditBillModalProps> = ({
  bill,
  onClose,
  onUpdated,
}) => {
  const { settings } = useAuth();

  const [items, setItems] = useState<EditableBillItem[]>([]);
  const [billDiscount, setBillDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [splitCash, setSplitCash] = useState('0');
  const [splitUpi, setSplitUpi] = useState('0');
  const [careOfName, setCareOfName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');

  // Quick product adder
  const [productQuery, setProductQuery] = useState('');
  const debouncedQuery = useDebounce(productQuery, 200);
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);

  // Quick custom item adder
  const [showCustomAdd, setShowCustomAdd] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customQty, setCustomQty] = useState('1');

  const [saving, setSaving] = useState(false);
  const saveLockRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bill) return;
    setError(null);
    setItems(
      bill.items.map((it) => ({
        uid: makeUid(),
        productId: it.productId,
        variantId: it.variantId,
        productName: it.productName,
        variantLabel: it.variantLabel,
        sku: it.sku,
        barcode: it.barcode,
        quantity: String(it.quantity),
        unitPrice: String(it.unitPrice),
        costPrice: it.costPrice,
        itemDiscount: String(it.itemDiscount || 0),
        isCustomItem: it.isCustomItem,
        customNote: it.customNote,
      }))
    );
    setBillDiscount(String(bill.billDiscount || 0));
    setPaymentMethod(bill.paymentMethod);
    setSplitCash(String(bill.paymentBreakdown.cashAmount || 0));
    setSplitUpi(String(bill.paymentBreakdown.upiAmount || 0));
    setCareOfName(bill.careOfOwnerName || '');
    setUpiId(bill.paymentBreakdown.upiId || settings?.upiId || '');
    setReferenceId(bill.paymentBreakdown.referenceId || '');
    setCustomerName(bill.customerName || '');
    setCustomerPhone(bill.customerPhone || '');
    setNotes(bill.notes || '');
    setProductQuery('');
    setSearchResults([]);
    setShowCustomAdd(false);
  }, [bill, settings?.upiId]);

  useEffect(() => {
    const q = debouncedQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    inventoryApi
      .getProducts({ search: q, limit: 10 })
      .then((res) => {
        if (!cancelled) setSearchResults(res.items);
      })
      .catch(() => {
        if (!cancelled) setSearchResults([]);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  const subtotal = useMemo(() => {
    return items.reduce((sum, it) => {
      const qty = Math.max(0, parseInt(it.quantity, 10) || 0);
      const price = Math.max(0, Number(it.unitPrice) || 0);
      const disc = Math.max(0, Number(it.itemDiscount) || 0);
      const line = Math.max(0, qty * price - Math.min(qty * price, disc));
      return sum + line;
    }, 0);
  }, [items]);

  const billDiscNum = Math.min(subtotal, Math.max(0, Number(billDiscount) || 0));
  const grandTotal = Math.round(Math.max(0, subtotal - billDiscNum) * 100) / 100;

  if (!bill) return null;

  const handlePaymentModeChange = (mode: PaymentMethod) => {
    setPaymentMethod(mode);
    if (mode === 'SPLIT') {
      const curCash = Number(splitCash) || 0;
      const curUpi = Number(splitUpi) || 0;
      if (Math.abs(curCash + curUpi - grandTotal) > 0.05 || curCash <= 0 || curUpi <= 0) {
        const half = Math.floor(grandTotal / 2);
        setSplitCash(String(half));
        setSplitUpi(String(Math.round((grandTotal - half) * 100) / 100));
      }
    }
  };

  const handleSplitCashChange = (val: string) => {
    setSplitCash(val);
    const num = Number(val);
    if (!Number.isNaN(num) && num >= 0 && num <= grandTotal) {
      setSplitUpi(String(Math.round((grandTotal - num) * 100) / 100));
    }
  };

  const handleSplitUpiChange = (val: string) => {
    setSplitUpi(val);
    const num = Number(val);
    if (!Number.isNaN(num) && num >= 0 && num <= grandTotal) {
      setSplitCash(String(Math.round((grandTotal - num) * 100) / 100));
    }
  };

  const handleAddVariant = (prod: Product, variant: ProductVariant) => {
    setItems((prev) => {
      const idx = prev.findIndex((x) => !x.isCustomItem && x.variantId === variant._id);
      if (idx >= 0) {
        return prev.map((x, i) =>
          i === idx ? { ...x, quantity: String((parseInt(x.quantity, 10) || 1) + 1) } : x
        );
      }
      return [
        ...prev,
        {
          uid: makeUid(),
          productId: prod._id,
          variantId: variant._id,
          productName: prod.name,
          variantLabel: variant.variantLabel,
          sku: variant.sku,
          barcode: variant.barcode,
          quantity: '1',
          unitPrice: String(variant.sellingPrice),
          costPrice: variant.costPrice,
          itemDiscount: '0',
          isCustomItem: prod.isCustomService,
        },
      ];
    });
    setProductQuery('');
    setSearchResults([]);
  };

  const handleAddCustom = () => {
    if (!customName.trim() || Number(customPrice) < 0) return;
    setItems((prev) => [
      ...prev,
      {
        uid: makeUid(),
        productName: customName.trim(),
        variantLabel: 'Custom',
        quantity: String(Math.max(1, parseInt(customQty, 10) || 1)),
        unitPrice: String(Math.max(0, Number(customPrice) || 0)),
        itemDiscount: '0',
        isCustomItem: true,
      },
    ]);
    setCustomName('');
    setCustomPrice('');
    setCustomQty('1');
    setShowCustomAdd(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saveLockRef.current) return;
    setError(null);

    if (items.length === 0) {
      setError('A bill must contain at least one item.');
      return;
    }

    for (const it of items) {
      if (!it.productName.trim()) {
        setError('Every item must have a name.');
        return;
      }
      if ((parseInt(it.quantity, 10) || 0) < 1) {
        setError(`Quantity must be at least 1 for "${it.productName}".`);
        return;
      }
    }

    if (paymentMethod === 'CARE_OF' && !careOfName.trim()) {
      setError('Please enter the Care Of name.');
      return;
    }

    const splitCashNum = Math.round((Number(splitCash) || 0) * 100) / 100;
    const splitUpiNum = Math.round((Number(splitUpi) || 0) * 100) / 100;
    if (paymentMethod === 'SPLIT') {
      if (splitCashNum <= 0 || splitUpiNum <= 0) {
        setError('Both Hand Cash and GPay/QR amounts must be greater than 0.');
        return;
      }
      if (Math.abs(splitCashNum + splitUpiNum - grandTotal) > 0.05) {
        setError(
          `Split amounts (${formatINR(splitCashNum + splitUpiNum)}) must equal Grand Total (${formatINR(grandTotal)}).`
        );
        return;
      }
    }

    saveLockRef.current = true;
    setSaving(true);
    try {
      const updated = await billApi.updateBill(bill._id, {
        items: items.map((it) => ({
          productId: it.productId,
          variantId: it.variantId,
          productName: it.productName.trim(),
          variantLabel: it.variantLabel.trim() || 'Standard',
          sku: it.sku,
          barcode: it.barcode,
          quantity: Math.max(1, parseInt(it.quantity, 10) || 1),
          unitPrice: Math.max(0, Number(it.unitPrice) || 0),
          costPrice: it.costPrice,
          itemDiscount: Math.max(0, Number(it.itemDiscount) || 0),
          isCustomItem: it.isCustomItem,
          customNote: it.customNote,
        })),
        billDiscount: billDiscNum,
        paymentMethod,
        paymentBreakdown:
          paymentMethod === 'CASH'
            ? { cashAmount: grandTotal, upiAmount: 0, bankAmount: 0, careOfAmount: 0 }
            : paymentMethod === 'UPI'
              ? {
                  cashAmount: 0,
                  upiAmount: grandTotal,
                  bankAmount: 0,
                  careOfAmount: 0,
                  upiId: upiId.trim() || undefined,
                  referenceId: referenceId.trim() || undefined,
                }
              : paymentMethod === 'SPLIT'
                ? {
                    cashAmount: splitCashNum,
                    upiAmount: splitUpiNum,
                    bankAmount: 0,
                    careOfAmount: 0,
                    upiId: upiId.trim() || undefined,
                    referenceId: referenceId.trim() || undefined,
                  }
                : {
                    cashAmount: 0,
                    upiAmount: 0,
                    bankAmount: 0,
                    careOfAmount: grandTotal,
                  },
        ...(paymentMethod === 'CARE_OF' ? { careOfOwnerName: careOfName.trim() } : {}),
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      onUpdated(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update bill');
    } finally {
      saveLockRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden my-auto max-h-[93vh] flex flex-col border border-slate-200">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-sky-300">
              Admin Edit Bill (Auto-Adjusts Stock)
            </p>
            <h3 className="font-mono font-extrabold text-lg">
              {bill.billNumber} • {formatINR(grandTotal)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-300 hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Add Product / Custom Item Bar */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search inventory item to add to bill..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowCustomAdd((v) => !v)}
                className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold border border-indigo-200 inline-flex items-center gap-1"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Custom Item</span>
              </button>
            </div>

            {searching && <p className="text-xs text-slate-500">Searching...</p>}
            {searchResults.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                {searchResults.map((p) =>
                  p.variants.map((v) => (
                    <button
                      key={v._id}
                      type="button"
                      onClick={() => handleAddVariant(p, v)}
                      className="p-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 text-left flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{p.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {v.variantLabel} • Stock: {v.stockQty}
                        </p>
                      </div>
                      <span className="font-extrabold text-indigo-700 shrink-0 inline-flex items-center gap-1">
                        {formatINR(v.sellingPrice)}
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            {showCustomAdd && (
              <div className="grid grid-cols-12 gap-2 pt-2 border-t border-slate-200 items-end">
                <div className="col-span-6">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Custom Item Name *
                  </label>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="e.g. Embroidery"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Qty</label>
                  <input
                    type="number"
                    min="1"
                    value={customQty}
                    onChange={(e) => setCustomQty(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Price</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                </div>
                <div className="col-span-2">
                  <button
                    type="button"
                    onClick={handleAddCustom}
                    className="w-full py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Items Editor */}
          <div className="space-y-2">
            <p className="text-xs font-extrabold uppercase text-slate-600">
              Bill Items ({items.length})
            </p>
            {items.map((it) => {
              const qty = Math.max(0, parseInt(it.quantity, 10) || 0);
              const price = Math.max(0, Number(it.unitPrice) || 0);
              const disc = Math.max(0, Number(it.itemDiscount) || 0);
              const lineTotal = Math.max(0, qty * price - Math.min(qty * price, disc));
              return (
                <div
                  key={it.uid}
                  className="p-3 rounded-2xl border border-slate-200 bg-white grid grid-cols-12 gap-2 items-end"
                >
                  <div className="col-span-12 sm:col-span-4">
                    <p className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                      {it.productName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {it.variantLabel} {it.isCustomItem ? '• Custom' : ''}
                    </p>
                  </div>
                  <div className="col-span-3 sm:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Qty</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={it.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row) =>
                            row.uid === it.uid ? { ...row, quantity: e.target.value } : row
                          )
                        )
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                      Price (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={it.unitPrice}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row) =>
                            row.uid === it.uid ? { ...row, unitPrice: e.target.value } : row
                          )
                        )
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                      Disc (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={it.itemDiscount}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row) =>
                            row.uid === it.uid ? { ...row, itemDiscount: e.target.value } : row
                          )
                        )
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="col-span-2 flex items-center justify-end gap-1.5 pb-1">
                    <span className="text-xs font-extrabold text-slate-900">
                      {formatINR(lineTotal)}
                    </span>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((row) => row.uid !== it.uid))}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg"
                        title="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bill Discount + Totals */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Bill Discount (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={billDiscount}
                onChange={(e) => setBillDiscount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              />
            </div>
            <div className="text-xs text-slate-600">
              Subtotal: <strong className="text-slate-900">{formatINR(subtotal)}</strong>
            </div>
            <div className="sm:text-right">
              <span className="text-xs text-slate-500 block">Updated Grand Total</span>
              <span className="text-xl font-extrabold text-indigo-700">
                {formatINR(grandTotal)}
              </span>
            </div>
          </div>

          {/* Payment Mode */}
          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase text-slate-500">
              Payment Mode
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PAYMENT_MODES.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handlePaymentModeChange(id)}
                  className={`py-2.5 px-3 rounded-2xl border-2 flex items-center justify-center gap-1.5 text-xs font-bold ${
                    paymentMethod === id
                      ? id === 'CARE_OF'
                        ? 'border-amber-500 bg-amber-50 text-amber-900'
                        : 'border-indigo-600 bg-indigo-50 text-indigo-800'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {paymentMethod === 'SPLIT' && (
              <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200">
                <div>
                  <label className="block text-[11px] font-bold text-teal-800 mb-1">
                    Hand Cash (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={splitCash}
                    onChange={(e) => handleSplitCashChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-teal-300 bg-white text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-violet-800 mb-1">
                    GPay / QR (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={splitUpi}
                    onChange={(e) => handleSplitUpiChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-violet-300 bg-white text-sm font-bold"
                  />
                </div>
              </div>
            )}

            {paymentMethod === 'CARE_OF' && (
              <div>
                <label className="block text-xs font-bold text-amber-900 mb-1">
                  Care Of Name *
                </label>
                <input
                  type="text"
                  required
                  value={careOfName}
                  onChange={(e) => setCareOfName(e.target.value)}
                  placeholder="Person / Partner Name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-amber-50/60 text-sm"
                />
              </div>
            )}

            {(paymentMethod === 'UPI' || paymentMethod === 'SPLIT') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Received UPI ID
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g. shop@okaxis"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    QR / UTR Reference
                  </label>
                  <input
                    type="text"
                    value={referenceId}
                    onChange={(e) => setReferenceId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Customer & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Customer Name</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Bill Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-[1.5] py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-bold flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{saving ? 'Saving Bill & Stock...' : 'Save Bill Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
