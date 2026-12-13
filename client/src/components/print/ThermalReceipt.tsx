import React from 'react';
import { Bill, ShopSettings } from '../../types';
import { formatDateTime, formatINR } from '../../utils/format';

interface ThermalReceiptProps {
  bill: Bill;
  settings: ShopSettings | null;
  widthMm: 80 | 58;
}

export const ThermalReceipt: React.FC<ThermalReceiptProps> = ({
  bill,
  settings,
  widthMm,
}) => {
  const sym = settings?.currencySymbol || '₹';

  return (
    <div
      style={{ width: `${widthMm}mm` }}
      className="mx-auto bg-white text-black font-mono text-[11px] leading-snug p-3 border border-dashed border-slate-300 print:border-0"
    >
      <div className="text-center border-b border-dashed border-black pb-2 mb-2">
        <p className="font-bold text-sm uppercase tracking-wide">
          {settings?.shopName || 'Sportzo'}
        </p>
        {settings?.tagline && <p className="text-[10px]">{settings.tagline}</p>}
        {settings?.address && <p className="text-[10px]">{settings.address}</p>}
        {settings?.phone && <p className="text-[10px]">Tel: {settings.phone}</p>}
      </div>

      <div className="text-[10px] space-y-0.5 border-b border-dashed border-black pb-2 mb-2">
        <div className="flex justify-between">
          <span>Bill No:</span>
          <span className="font-bold">{bill.billNumber}</span>
        </div>
        <div className="flex justify-between">
          <span>Date:</span>
          <span>{formatDateTime(bill.createdAt)}</span>
        </div>
        <div className="flex justify-between">
          <span>Billed By:</span>
          <span>{bill.createdByName}</span>
        </div>
        {bill.customerName && (
          <div className="flex justify-between">
            <span>Customer:</span>
            <span>{bill.customerName}</span>
          </div>
        )}
      </div>

      <table className="w-full text-[10px] border-b border-dashed border-black mb-2">
        <thead>
          <tr className="border-b border-dashed border-black text-left">
            <th className="py-1">Item</th>
            <th className="py-1 text-center">Qty</th>
            <th className="py-1 text-right">Amt</th>
          </tr>
        </thead>
        <tbody>
          {bill.items.map((item, idx) => (
            <tr key={idx} className="align-top">
              <td className="py-1 pr-1">
                <div className="font-semibold">{item.productName}</div>
                <div className="text-[9px] text-slate-700">{item.variantLabel}</div>
                {item.customNote && (
                  <div className="text-[9px] italic">Note: {item.customNote}</div>
                )}
                {item.itemDiscount > 0 && (
                  <div className="text-[9px]">Disc: -{formatINR(item.itemDiscount, sym)}</div>
                )}
              </td>
              <td className="py-1 text-center">
                {item.quantity}x{item.unitPrice}
              </td>
              <td className="py-1 text-right font-semibold">
                {formatINR(item.lineTotal, sym)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="space-y-1 text-[11px] border-b border-dashed border-black pb-2 mb-2">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatINR(bill.subtotal, sym)}</span>
        </div>
        {bill.billDiscount > 0 && (
          <div className="flex justify-between">
            <span>Bill Discount</span>
            <span>-{formatINR(bill.billDiscount, sym)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-sm pt-1 border-t border-black">
          <span>TOTAL</span>
          <span>{formatINR(bill.grandTotal, sym)}</span>
        </div>
      </div>

      <div className="text-[10px] space-y-0.5 border-b border-dashed border-black pb-2 mb-2">
        <div className="flex justify-between font-semibold">
          <span>Payment Mode:</span>
          <span>
            {bill.paymentMethod === 'CASH'
              ? 'Hand Cash'
              : bill.paymentMethod === 'UPI'
                ? 'QR Code'
                : bill.paymentMethod === 'SPLIT'
                  ? 'Split (Cash + QR)'
                  : 'Care Of (Pay Later)'}
          </span>
        </div>
        {bill.paymentBreakdown.cashAmount > 0 && (
          <div className="flex justify-between">
            <span>Hand Cash Paid:</span>
            <span>{formatINR(bill.paymentBreakdown.cashAmount, sym)}</span>
          </div>
        )}
        {bill.paymentBreakdown.upiAmount > 0 && (
          <div className="flex justify-between">
            <span>QR Code Paid:</span>
            <span>{formatINR(bill.paymentBreakdown.upiAmount, sym)}</span>
          </div>
        )}
        {(bill.paymentBreakdown.careOfAmount ?? 0) > 0 && (
          <div className="flex justify-between font-semibold">
            <span>Care Of ({bill.careOfOwnerName || bill.createdByName}):</span>
            <span>{formatINR(bill.paymentBreakdown.careOfAmount, sym)} (Pending)</span>
          </div>
        )}
        {bill.paymentBreakdown.referenceId && (
          <div className="flex justify-between">
            <span>Ref / UTR:</span>
            <span>{bill.paymentBreakdown.referenceId}</span>
          </div>
        )}
      </div>

      {bill.status === 'VOIDED' && (
        <div className="text-center font-bold border border-black py-1 mb-2">
          *** VOIDED BILL ***
        </div>
      )}

      <p className="text-center text-[9px] leading-tight">
        {settings?.receiptFooterNote || 'Thank you for your visit!'}
      </p>
    </div>
  );
};
