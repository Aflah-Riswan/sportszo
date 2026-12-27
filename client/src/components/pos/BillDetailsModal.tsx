import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  FileText,
  Printer,
  QrCode,
  RotateCcw,
  StickyNote,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { billApi } from '../../services/bill.service';
import { Bill } from '../../types';
import { formatDateTime, formatINR } from '../../utils/format';

interface BillDetailsModalProps {
  bill: Bill | null;
  onClose: () => void;
  onPrint: (bill: Bill) => void;
  onEdit?: (bill: Bill) => void;
  onSettleCareOf?: (bill: Bill) => void;
  onUpdated?: (updatedBill: Bill) => void;
}

export const BillDetailsModal: React.FC<BillDetailsModalProps> = ({
  bill,
  onClose,
  onPrint,
  onEdit,
  onSettleCareOf,
  onUpdated,
}) => {
  const { isAdmin } = useAuth();
  const [returnItemIdx, setReturnItemIdx] = useState<number | null>(null);
  const [returnQty, setReturnQty] = useState('1');
  const [condition, setCondition] = useState<'DAMAGED' | 'GOOD'>('DAMAGED');
  const [resolution, setResolution] = useState<'EXCHANGE' | 'REFUND'>('EXCHANGE');
  const [refundAmount, setRefundAmount] = useState('0');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const returnLockRef = useRef(false);
  const [returnError, setReturnError] = useState<string | null>(null);

  if (!bill) return null;

  const paymentBadge =
    bill.paymentMethod === 'CASH'
      ? { label: 'Hand Cash', cls: 'bg-teal-100 text-teal-800' }
      : bill.paymentMethod === 'UPI'
        ? { label: 'QR Code', cls: 'bg-violet-100 text-violet-800' }
        : bill.paymentMethod === 'SPLIT'
          ? { label: 'Split (Cash + GPay)', cls: 'bg-indigo-100 text-indigo-800' }
          : {
              label: `Care Of (${bill.careOfOwnerName || 'Pay Later'})`,
              cls: 'bg-amber-100 text-amber-900',
            };

  const openReturnForm = (idx: number) => {
    const item = bill.items[idx];
    setReturnItemIdx(idx);
    setReturnQty('1');
    setCondition('DAMAGED');
    setResolution('EXCHANGE');
    setRefundAmount(String(item ? item.unitPrice : 0));
    setReason('');
    setReturnError(null);
  };

  const handleConfirmReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (returnItemIdx === null || returnLockRef.current) return;
    setReturnError(null);
    if (reason.trim().length < 2) {
      setReturnError('Please enter a short reason for this return / damage');
      return;
    }

    const qtyNum = Math.max(1, parseInt(returnQty, 10) || 1);
    returnLockRef.current = true;
    setBusy(true);
    try {
      const updated = await billApi.recordCustomerReturn(bill._id, {
        itemIndex: returnItemIdx,
        quantity: qtyNum,
        condition,
        resolution,
        refundAmount: resolution === 'REFUND' ? Math.max(0, Number(refundAmount) || 0) : 0,
        reason: reason.trim(),
      });
      setReturnItemIdx(null);
      onUpdated?.(updated);
    } catch (err) {
      setReturnError(err instanceof Error ? err.message : 'Failed to record return');
    } finally {
      returnLockRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-mono font-extrabold text-base text-slate-900">
                  {bill.billNumber}
                </h3>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${paymentBadge.cls}`}>
                  {paymentBadge.label}
                </span>
                {bill.status === 'VOIDED' && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                    VOIDED
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {formatDateTime(bill.createdAt)} • Billed by <strong>{bill.createdByName}</strong>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Customer, Payment & Notes Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500">
                <User className="w-3.5 h-3.5" />
                <span>Customer &amp; Payment</span>
              </div>
              <p className="text-sm font-bold text-slate-900">
                {bill.customerName || 'Walk-in Customer'}
              </p>
              {bill.customerPhone && (
                <p className="text-xs text-slate-600">Phone: {bill.customerPhone}</p>
              )}
              {bill.careOfOwnerName && (
                <p className="text-xs text-amber-800 font-semibold">
                  Care Of: {bill.careOfOwnerName}
                </p>
              )}
              {bill.isCareOfSettled && bill.settledAt && (
                <p className="text-xs text-emerald-700 font-semibold">
                  Settled via{' '}
                  {bill.settledMethod === 'CASH'
                    ? 'Hand Cash'
                    : bill.settledMethod === 'SPLIT'
                      ? 'Split (Cash + GPay)'
                      : 'QR Code'}{' '}
                  on {formatDateTime(bill.settledAt)}
                  {bill.settledByName ? ` by ${bill.settledByName}` : ''}
                </p>
              )}
              {(bill.paymentBreakdown.cashAmount > 0 || bill.paymentBreakdown.upiAmount > 0) && (
                <div className="flex flex-wrap gap-2 pt-0.5 text-[11px] font-semibold text-slate-700">
                  {bill.paymentBreakdown.cashAmount > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200">
                      Cash: {formatINR(bill.paymentBreakdown.cashAmount)}
                    </span>
                  )}
                  {bill.paymentBreakdown.upiAmount > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-violet-50 text-violet-800 border border-violet-200">
                      GPay / QR: {formatINR(bill.paymentBreakdown.upiAmount)}
                    </span>
                  )}
                </div>
              )}
              {bill.paymentBreakdown.upiId && (
                <p className="text-xs font-mono text-violet-800 bg-violet-100/70 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                  <QrCode className="w-3 h-3" />
                  UPI ID: {bill.paymentBreakdown.upiId}
                </p>
              )}
              {bill.paymentBreakdown.referenceId && (
                <p className="text-xs font-mono text-slate-600">
                  Ref / UTR: {bill.paymentBreakdown.referenceId}
                </p>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-amber-800">
                <StickyNote className="w-3.5 h-3.5" />
                <span>Sale Notes</span>
              </div>
              {bill.notes ? (
                <p className="text-sm font-medium text-slate-900 whitespace-pre-wrap">
                  {bill.notes}
                </p>
              ) : (
                <p className="text-xs text-slate-500 italic">No bill notes added</p>
              )}
              {bill.status === 'VOIDED' && bill.voidReason && (
                <p className="text-xs text-rose-700 font-semibold pt-1 border-t border-amber-200">
                  Void Reason: {bill.voidReason}
                </p>
              )}
            </div>
          </div>

          {/* Return / Mark Damaged Form */}
          {returnItemIdx !== null && bill.items[returnItemIdx] && (
            <form
              onSubmit={handleConfirmReturn}
              className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase text-rose-900">
                  Customer Return / Damaged: {bill.items[returnItemIdx].productName} (
                  {bill.items[returnItemIdx].variantLabel})
                </p>
                <button
                  type="button"
                  onClick={() => setReturnItemIdx(null)}
                  className="text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
              </div>
              {returnError && (
                <div className="p-2.5 rounded-xl bg-white border border-rose-300 text-rose-700 text-xs">
                  {returnError}
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={
                      bill.items[returnItemIdx].quantity -
                      (bill.items[returnItemIdx].returnedQty ?? 0)
                    }
                    required
                    value={returnQty}
                    onChange={(e) => {
                      setReturnQty(e.target.value);
                      const q = Math.max(1, parseInt(e.target.value, 10) || 1);
                      setRefundAmount(String(q * bill.items[returnItemIdx].unitPrice));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-rose-300 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Condition *
                  </label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as 'DAMAGED' | 'GOOD')}
                    className="w-full px-3 py-2 rounded-xl border border-rose-300 text-xs bg-white font-semibold"
                  >
                    <option value="DAMAGED">Damaged Item</option>
                    <option value="GOOD">Good / Resalable</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Resolution *
                  </label>
                  <select
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value as 'EXCHANGE' | 'REFUND')}
                    className="w-full px-3 py-2 rounded-xl border border-rose-300 text-xs bg-white font-semibold"
                  >
                    <option value="EXCHANGE">Exchange Item</option>
                    <option value="REFUND">Money Refund</option>
                  </select>
                </div>
                {resolution === 'REFUND' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Refund Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-rose-300 text-xs bg-white"
                    />
                  </div>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Reason / Damage Detail *
                </label>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Sole tore after 2 days / Customer exchanged for L"
                  className="w-full px-3 py-2 rounded-xl border border-rose-300 text-xs bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                {busy ? 'Saving...' : 'Confirm Customer Return'}
              </button>
            </form>
          )}

          {/* Items Table */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="py-2.5 px-3.5 font-bold">Item &amp; Variant</th>
                  <th className="py-2.5 px-2 text-center font-bold">Qty</th>
                  <th className="py-2.5 px-2 text-right font-bold">Price</th>
                  <th className="py-2.5 px-3.5 text-right font-bold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bill.items.map((item, idx) => {
                  const remainingReturnable = item.quantity - (item.returnedQty ?? 0);
                  return (
                    <tr key={idx}>
                      <td className="py-3 px-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-bold text-slate-900">{item.productName}</p>
                          {(item.damagedReturnedQty ?? 0) > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-bold inline-flex items-center gap-0.5">
                              <AlertTriangle className="w-2.5 h-2.5" />
                              Damaged Return: {item.damagedReturnedQty}
                            </span>
                          )}
                          {(item.returnedQty ?? 0) > (item.damagedReturnedQty ?? 0) && (
                            <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10px] font-bold">
                              Returned: {(item.returnedQty ?? 0) - (item.damagedReturnedQty ?? 0)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {item.variantLabel}
                          {item.sku ? ` • ${item.sku}` : ''}
                        </p>
                        {(item.costPrice !== undefined || item.lineProfit !== undefined) && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Cost: {formatINR(item.costPrice ?? 0)} × {item.quantity} •{' '}
                            <span
                              className={`font-bold ${
                                (item.lineProfit ?? 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              Profit: {(item.lineProfit ?? 0) >= 0 ? '+' : ''}
                              {formatINR(item.lineProfit ?? 0)}
                            </span>
                          </p>
                        )}
                        {item.customNote && (
                          <p className="text-xs text-indigo-700 font-medium mt-0.5 bg-indigo-50 px-2 py-0.5 rounded-md inline-block">
                            Note: {item.customNote}
                          </p>
                        )}
                        {item.itemDiscount > 0 && (
                          <p className="text-[11px] text-rose-600 mt-0.5">
                            Item Discount: -{formatINR(item.itemDiscount)}
                          </p>
                        )}
                        {isAdmin && bill.status === 'COMPLETED' && remainingReturnable > 0 && (
                          <button
                            type="button"
                            onClick={() => openReturnForm(idx)}
                            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:underline"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Mark Damaged / Customer Return</span>
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-2 text-center font-semibold">{item.quantity}</td>
                      <td className="py-3 px-2 text-right text-slate-600">
                        {formatINR(item.unitPrice)}
                      </td>
                      <td className="py-3 px-3.5 text-right font-extrabold text-slate-900">
                        {formatINR(item.lineTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Customer Return History */}
          {bill.customerReturns && bill.customerReturns.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-1.5 text-xs">
              <p className="text-[11px] font-extrabold uppercase text-purple-900">
                Customer Returns &amp; Damaged Claims ({bill.customerReturns.length})
              </p>
              {bill.customerReturns.map((r, i) => (
                <div key={i} className="flex justify-between items-center text-slate-700">
                  <span>
                    {r.quantity}× {r.productName} ({r.condition} • {r.resolution}) — {r.reason}
                  </span>
                  <span className="font-bold text-purple-900">
                    {r.refundAmount > 0 ? `-${formatINR(r.refundAmount)}` : 'Exchanged'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Totals */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-semibold">{formatINR(bill.subtotal)}</span>
            </div>
            {bill.billDiscount > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>Bill Discount</span>
                <span className="font-semibold">-{formatINR(bill.billDiscount)}</span>
              </div>
            )}
            {(bill.refundTotal ?? 0) > 0 && (
              <div className="flex justify-between text-purple-700">
                <span>Customer Refunds</span>
                <span className="font-semibold">-{formatINR(bill.refundTotal ?? 0)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-extrabold text-slate-900 pt-2 border-t border-slate-200">
              <span>Grand Total</span>
              <span className="text-indigo-700">{formatINR(bill.grandTotal)}</span>
            </div>
            {isAdmin && bill.status === 'COMPLETED' && (
              <div className="flex justify-between items-center text-xs pt-2 border-t border-dashed border-slate-200">
                <span className="text-slate-500">
                  Total Item Cost: <strong>{formatINR(bill.totalCost ?? 0)}</strong>
                </span>
                <span
                  className={`font-extrabold text-sm ${
                    (bill.totalProfit ?? 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  Sale Profit: {(bill.totalProfit ?? 0) >= 0 ? '+' : ''}
                  {formatINR(bill.totalProfit ?? 0)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap justify-end gap-2.5">
          {isAdmin && bill.status === 'COMPLETED' && onEdit && (
            <button
              onClick={() => {
                onClose();
                onEdit(bill);
              }}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
            >
              <Edit3 className="w-4 h-4" />
              <span>Edit Bill</span>
            </button>
          )}

          {bill.status === 'COMPLETED' &&
            bill.paymentMethod === 'CARE_OF' &&
            onSettleCareOf && (
              <button
                onClick={() => {
                  onClose();
                  onSettleCareOf(bill);
                }}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mark Paid</span>
              </button>
            )}

          <button
            onClick={() => {
              onClose();
              onPrint(bill);
            }}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>Print Bill</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
