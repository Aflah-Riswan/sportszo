import React, { useEffect, useRef, useState } from 'react';
import { Banknote, CheckCircle2, QrCode, Split, UserCheck, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { billApi } from '../../services/bill.service';
import { Bill, PaymentMethod } from '../../types';
import { formatINR } from '../../utils/format';
import { buildUpiPaymentUri } from '../../utils/upiQr';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBillCreated: (bill: Bill) => void;
}

const PAYMENT_MODES: Array<{
  id: PaymentMethod;
  label: string;
  sub: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'CASH', label: 'Hand Cash', sub: 'Paid now', icon: Banknote },
  { id: 'UPI', label: 'QR Code', sub: 'Paid now', icon: QrCode },
  { id: 'SPLIT', label: 'Cash + GPay', sub: 'Split pay', icon: Split },
  { id: 'CARE_OF', label: 'Care Of', sub: 'Pay later', icon: UserCheck },
];

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  onBillCreated,
}) => {
  const { settings } = useAuth();
  const { items, grandTotal, clearCart } = useCart();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [splitCash, setSplitCash] = useState('');
  const [splitUpi, setSplitUpi] = useState('');
  const [careOfName, setCareOfName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setPaymentMethod('CASH');
      const halfCash = Math.floor(grandTotal / 2);
      setSplitCash(grandTotal > 0 ? String(halfCash) : '0');
      setSplitUpi(grandTotal > 0 ? String(Math.round((grandTotal - halfCash) * 100) / 100) : '0');
      setCareOfName('');
      setUpiId(settings?.upiId || '');
      setReferenceId('');
      setCustomerName('');
      setCustomerPhone('');
      setNotes('');
    }
  }, [isOpen, grandTotal, settings?.upiId]);

  if (!isOpen) return null;

  const splitCashNum = Math.round((Number(splitCash) || 0) * 100) / 100;
  const splitUpiNum = Math.round((Number(splitUpi) || 0) * 100) / 100;
  const qrAmount = paymentMethod === 'SPLIT' ? splitUpiNum : grandTotal;
  const showQrCode =
    (paymentMethod === 'UPI' || (paymentMethod === 'SPLIT' && splitUpiNum > 0)) &&
    Boolean(settings?.upiId);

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

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    setError(null);

    if (paymentMethod === 'CARE_OF' && !careOfName.trim()) {
      setError('Please enter the Care Of name.');
      return;
    }

    if (paymentMethod === 'SPLIT') {
      if (splitCashNum <= 0 || splitUpiNum <= 0) {
        setError('For split payment, both Hand Cash and GPay/QR amounts must be greater than 0.');
        return;
      }
      if (Math.abs(splitCashNum + splitUpiNum - grandTotal) > 0.01) {
        setError(
          `Split amounts (${formatINR(splitCashNum + splitUpiNum)}) must equal Grand Total (${formatINR(grandTotal)}).`
        );
        return;
      }
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const bill = await billApi.createBill({
        items: items.map((it) => ({
          productId: it.productId,
          variantId: it.variantId,
          productName: it.productName,
          variantLabel: it.variantLabel,
          sku: it.sku,
          barcode: it.barcode,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          costPrice: it.costPrice,
          itemDiscount: it.itemDiscount,
          isCustomItem: it.isCustomItem,
          customNote: it.customNote,
        })),
        billDiscount: 0,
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
        ...(paymentMethod === 'CARE_OF'
          ? { careOfOwnerName: careOfName.trim() }
          : {}),
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      clearCart();
      onBillCreated(bill);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden my-auto border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
          <div>
            <p className="text-xs text-sky-300 font-semibold">Complete Sale (Tax-Free)</p>
            <h3 className="text-xl font-extrabold">Total: {formatINR(grandTotal)}</h3>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-slate-300 hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
              Payment Mode
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {PAYMENT_MODES.map(({ id, label, sub, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`py-3.5 px-3 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${
                    paymentMethod === id
                      ? id === 'CARE_OF'
                        ? 'border-amber-500 bg-amber-50 text-amber-900 shadow-xs'
                        : 'border-indigo-600 bg-indigo-50 text-indigo-800 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-xs sm:text-sm font-bold">{label}</span>
                  <span className="text-[10px] opacity-75 font-semibold">{sub}</span>
                </button>
              ))}
            </div>
          </div>

          {paymentMethod === 'SPLIT' && (
            <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-200 space-y-3">
              <div className="flex items-center justify-between text-xs font-extrabold text-indigo-900">
                <span>Split Payment (Hand Cash + GPay / QR)</span>
                <span>Total: {formatINR(grandTotal)}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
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
                    className="w-full px-3 py-2 rounded-xl border border-teal-300 bg-white text-sm font-bold text-slate-900 focus:ring-2 focus:ring-teal-500 focus:outline-none"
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
                    className="w-full px-3 py-2 rounded-xl border border-violet-300 bg-white text-sm font-bold text-slate-900 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {paymentMethod === 'CARE_OF' && (
            <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200 space-y-2">
              <label className="block text-xs font-extrabold text-amber-900">
                Care Of Name *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={careOfName}
                onChange={(e) => setCareOfName(e.target.value)}
                placeholder="Type person / owner name (required)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-amber-400 focus:outline-none"
              />
              <p className="text-[11px] text-amber-800">
                You can mark this bill as paid via Hand Cash or QR Code later when settled.
              </p>
            </div>
          )}

          {showQrCode && settings?.upiId && (
            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row items-center gap-4">
              <div className="bg-white p-2.5 rounded-xl border border-indigo-200 shadow-sm">
                <QRCodeSVG
                  value={buildUpiPaymentUri({
                    upiId: settings.upiId,
                    payeeName: settings.upiPayeeName || settings.shopName,
                    amount: qrAmount,
                  })}
                  size={120}
                />
              </div>
              <div className="text-center sm:text-left">
                <p className="text-xs font-bold uppercase text-indigo-800">Scan QR Code to Pay</p>
                <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                  {formatINR(qrAmount)}
                </p>
                <p className="text-xs text-slate-600 font-mono mt-1">{settings.upiId}</p>
              </div>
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  QR / UTR Reference (Optional)
                </label>
                <input
                  type="text"
                  value={referenceId}
                  onChange={(e) => setReferenceId(e.target.value)}
                  placeholder="e.g. Last 4 digits of UPI Ref"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Customer Name (Optional)
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in Customer"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Customer Phone (Optional)
              </label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Bill Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Will pay on Friday"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-[1.5] py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>{submitting ? 'Saving Bill...' : 'Complete & Print Bill'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
