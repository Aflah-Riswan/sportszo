import React from 'react';
import { Bill, ShopSettings } from '../../types';
import { formatDateTime, formatINR } from '../../utils/format';

interface A4InvoiceProps {
  bill: Bill;
  settings: ShopSettings | null;
  size: 'A4' | 'A5';
}

export const A4Invoice: React.FC<A4InvoiceProps> = ({ bill, settings, size }) => {
  const sym = settings?.currencySymbol || '₹';
  const widthClass = size === 'A5' ? 'max-w-[148mm]' : 'max-w-[210mm]';

  return (
    <div
      className={`${widthClass} mx-auto bg-white text-slate-900 p-6 sm:p-8 border border-slate-200 print:border-0 text-sm`}
    >
      <div className="flex flex-wrap justify-between items-start gap-4 border-b-2 border-slate-900 pb-4 mb-5">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {settings?.shopName || 'Sportzo'}
          </h2>
          {settings?.tagline && <p className="text-xs text-slate-600">{settings.tagline}</p>}
          {settings?.address && <p className="text-xs text-slate-600 mt-1">{settings.address}</p>}
          {settings?.phone && <p className="text-xs text-slate-600">Phone: {settings.phone}</p>}
        </div>

        <div className="text-right">
          <span className="inline-block px-3 py-1 rounded-md bg-slate-900 text-white text-xs font-bold uppercase tracking-wider">
            Sales Bill (Tax-Free)
          </span>
          <p className="font-bold text-base mt-2">{bill.billNumber}</p>
          <p className="text-xs text-slate-600">{formatDateTime(bill.createdAt)}</p>
          <p className="text-xs text-slate-600">Handled by: {bill.createdByName}</p>
        </div>
      </div>

      {(bill.customerName || bill.customerPhone || bill.notes) && (
        <div className="mb-5 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex flex-wrap gap-6">
          {bill.customerName && (
            <div>
              <span className="text-slate-500">Customer: </span>
              <span className="font-semibold">{bill.customerName}</span>
            </div>
          )}
          {bill.customerPhone && (
            <div>
              <span className="text-slate-500">Phone: </span>
              <span className="font-semibold">{bill.customerPhone}</span>
            </div>
          )}
          {bill.notes && (
            <div>
              <span className="text-slate-500">Notes: </span>
              <span className="font-medium">{bill.notes}</span>
            </div>
          )}
        </div>
      )}

      <table className="w-full border-collapse mb-6 text-xs sm:text-sm">
        <thead>
          <tr className="bg-slate-100 border-y border-slate-300 text-left">
            <th className="py-2.5 px-2">#</th>
            <th className="py-2.5 px-2">Item & Variant</th>
            <th className="py-2.5 px-2 text-center">Qty</th>
            <th className="py-2.5 px-2 text-right">Rate</th>
            <th className="py-2.5 px-2 text-right">Disc</th>
            <th className="py-2.5 px-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {bill.items.map((item, idx) => (
            <tr key={idx} className="border-b border-slate-200">
              <td className="py-2.5 px-2 text-slate-500">{idx + 1}</td>
              <td className="py-2.5 px-2">
                <p className="font-semibold text-slate-900">{item.productName}</p>
                <p className="text-xs text-slate-600">
                  {item.variantLabel}
                  {item.sku ? ` • ${item.sku}` : ''}
                </p>
                {item.customNote && (
                  <p className="text-xs text-emerald-700 italic mt-0.5">
                    Custom Note: {item.customNote}
                  </p>
                )}
              </td>
              <td className="py-2.5 px-2 text-center font-medium">{item.quantity}</td>
              <td className="py-2.5 px-2 text-right">{formatINR(item.unitPrice, sym)}</td>
              <td className="py-2.5 px-2 text-right">
                {item.itemDiscount > 0 ? formatINR(item.itemDiscount, sym) : '—'}
              </td>
              <td className="py-2.5 px-2 text-right font-semibold">
                {formatINR(item.lineTotal, sym)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-wrap justify-between items-start gap-6">
        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1 min-w-[220px]">
          <p className="font-bold text-slate-700 uppercase tracking-wide text-[11px] mb-1">
            Payment Details (
            {bill.paymentMethod === 'CASH'
              ? 'Hand Cash'
              : bill.paymentMethod === 'UPI'
                ? 'QR Code'
                : bill.paymentMethod === 'SPLIT'
                  ? 'Split (Cash + QR)'
                  : 'Care Of — Pay Later'}
            )
          </p>
          {bill.paymentBreakdown.cashAmount > 0 && (
            <div className="flex justify-between gap-4">
              <span>Hand Cash:</span>
              <span className="font-semibold">{formatINR(bill.paymentBreakdown.cashAmount, sym)}</span>
            </div>
          )}
          {bill.paymentBreakdown.upiAmount > 0 && (
            <div className="flex justify-between gap-4">
              <span>QR Code:</span>
              <span className="font-semibold">{formatINR(bill.paymentBreakdown.upiAmount, sym)}</span>
            </div>
          )}
          {(bill.paymentBreakdown.careOfAmount ?? 0) > 0 && (
            <div className="flex justify-between gap-4 text-amber-800 font-semibold">
              <span>Care Of ({bill.careOfOwnerName || bill.createdByName}):</span>
              <span>{formatINR(bill.paymentBreakdown.careOfAmount, sym)} (Pending)</span>
            </div>
          )}
          {bill.paymentBreakdown.referenceId && (
            <div className="flex justify-between gap-4 pt-1 border-t border-slate-200">
              <span>Ref / UTR:</span>
              <span className="font-mono">{bill.paymentBreakdown.referenceId}</span>
            </div>
          )}
        </div>

        <div className="min-w-[220px] ml-auto space-y-1.5 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{formatINR(bill.subtotal, sym)}</span>
          </div>
          {bill.billDiscount > 0 && (
            <div className="flex justify-between text-rose-600">
              <span>Bill Discount</span>
              <span>-{formatINR(bill.billDiscount, sym)}</span>
            </div>
          )}
          <div className="flex justify-between text-lg font-extrabold text-slate-900 pt-2 border-t-2 border-slate-900">
            <span>Grand Total</span>
            <span>{formatINR(bill.grandTotal, sym)}</span>
          </div>
        </div>
      </div>

      {bill.status === 'VOIDED' && (
        <div className="mt-5 p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-center font-bold">
          VOIDED BILL {bill.voidReason ? `— ${bill.voidReason}` : ''}
        </div>
      )}

      <div className="mt-8 pt-4 border-t border-slate-200 text-center text-xs text-slate-500">
        {settings?.receiptFooterNote || 'Thank you for shopping with us!'}
      </div>
    </div>
  );
};
