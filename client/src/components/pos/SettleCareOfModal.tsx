import React, { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, QrCode, X } from 'lucide-react';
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
  const [method, setMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [upiId, setUpiId] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (bill) {
      setUpiId(settings?.upiId || '');
      setReferenceId('');
    }
  }, [bill, settings?.upiId]);

  if (!bill) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await billApi.settleCareOf(
        bill._id,
        method,
        referenceId.trim() || undefined,
        method === 'UPI' ? upiId.trim() || undefined : undefined
      );
      setReferenceId('');
      onSettled();
      onClose();
    } finally {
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
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setMethod('CASH')}
                className={`py-3 rounded-2xl border-2 flex items-center justify-center gap-2 text-sm font-bold ${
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
                className={`py-3 rounded-2xl border-2 flex items-center justify-center gap-2 text-sm font-bold ${
                  method === 'UPI'
                    ? 'border-violet-600 bg-violet-50 text-violet-800'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                <QrCode className="w-5 h-5" />
                <span>QR Code</span>
              </button>
            </div>
          </div>

          {method === 'UPI' && (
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
