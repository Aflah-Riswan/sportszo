import React, { useEffect, useRef, useState } from 'react';
import { Banknote, CheckCircle2, QrCode, Split, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { billApi } from '../../services/bill.service';
import { Bill } from '../../types';
import { formatINR } from '../../utils/format';

interface SettleCareOfModalProps {
  bill: Bill | null;
  onClose: () => void;
  onSettled: () => void;
}

export const SettleCareOfModal: React.FC<SettleCareOfModalProps> = ({
  bill,
  onClose,
  onSettled,
}) => {
  const { settings } = useAuth();
  const [method, setMethod] = useState<'CASH' | 'UPI' | 'SPLIT'>('CASH');
  const [splitCash, setSplitCash] = useState('');
  const [splitUpi, setSplitUpi] = useState('');
  const [upiId, setUpiId] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [saving, setSaving] = useState(false);
  const saveLockRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (bill) {
      setMethod('CASH');
      const halfCash = Math.floor(bill.grandTotal / 2);
      setSplitCash(String(halfCash));
      setSplitUpi(String(Math.round((bill.grandTotal - halfCash) * 100) / 100));
      setUpiId(settings?.upiId || '');
      setReferenceId('');
      setError(null);
    }
  }, [bill, settings?.upiId]);

  if (!bill) return null;

  const splitCashNum = Math.round((Number(splitCash) || 0) * 100) / 100;
  const splitUpiNum = Math.round((Number(splitUpi) || 0) * 100) / 100;

  const handleSplitCashChange = (val: string) => {
    setSplitCash(val);
    const num = Number(val);
    if (!Number.isNaN(num) && num >= 0 && num <= bill.grandTotal) {
      setSplitUpi(String(Math.round((bill.grandTotal - num) * 100) / 100));
    }
  };

  const handleSplitUpiChange = (val: string) => {
    setSplitUpi(val);
    const num = Number(val);
    if (!Number.isNaN(num) && num >= 0 && num <= bill.grandTotal) {
      setSplitCash(String(Math.round((bill.grandTotal - num) * 100) / 100));
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saveLockRef.current) return;
    setError(null);
    if (method === 'SPLIT') {
      if (splitCashNum <= 0 || splitUpiNum <= 0) {
        setError('Both Hand Cash and GPay/QR amounts must be greater than 0.');
        return;
      }
      if (Math.abs(splitCashNum + splitUpiNum - bill.grandTotal) > 0.01) {
        setError(`Split total must equal ${formatINR(bill.grandTotal)}.`);
        return;
      }
    }

    saveLockRef.current = true;
    setSaving(true);
    try {
      await billApi.settleCareOf(
        bill._id,
        method,
        referenceId.trim() || undefined,
        method === 'UPI' || method === 'SPLIT' ? upiId.trim() || undefined : undefined,
        method === 'SPLIT' ? splitCashNum : undefined,
        method === 'SPLIT' ? splitUpiNum : undefined
      );
      setReferenceId('');
      onSettled();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Settlement failed');
    } finally {
      saveLockRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 bg-amber-50 flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-slate-900">Settle Care Of Bill</h3>
            <p className="text-xs text-amber-800">
              {bill.billNumber} • {bill.customerName || 'Customer'} (C/O{' '}
              {bill.careOfOwnerName || bill.createdByName})
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-slate-500 hover:bg-amber-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Amount to Receive</span>
            <span className="text-xl font-extrabold text-slate-900">
              {formatINR(bill.grandTotal)}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              How did the customer pay? *
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setMethod('CASH')}
                className={`py-3 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 text-xs font-bold ${
                  method === 'CASH'
                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                <Banknote className="w-5 h-5" />
                <span>Hand Cash</span>
              </button>

              <button
                type="button"
                onClick={() => setMethod('UPI')}
                className={`py-3 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 text-xs font-bold ${
                  method === 'UPI'
                    ? 'border-violet-600 bg-violet-50 text-violet-800'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                <QrCode className="w-5 h-5" />
                <span>QR Code</span>
              </button>

              <button
                type="button"
                onClick={() => setMethod('SPLIT')}
                className={`py-3 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 text-xs font-bold ${
                  method === 'SPLIT'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                <Split className="w-5 h-5" />
                <span>Cash + GPay</span>
              </button>
            </div>
          </div>

          {method === 'SPLIT' && (
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-indigo-50/80 border border-indigo-200">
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

          {(method === 'UPI' || method === 'SPLIT') && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Received UPI ID
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="e.g. shop@okaxis"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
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
                  placeholder="e.g. UPI Ref ID"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Mark as Paid'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
