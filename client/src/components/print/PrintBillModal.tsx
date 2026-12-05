import React, { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Bill, PrintFormat } from '../../types';
import { A4Invoice } from './A4Invoice';
import { ThermalReceipt } from './ThermalReceipt';

interface PrintBillModalProps {
  bill: Bill | null;
  onClose: () => void;
}

const FORMAT_OPTIONS: Array<{ value: PrintFormat; label: string }> = [
  { value: 'THERMAL_80MM', label: '80mm Thermal' },
  { value: 'THERMAL_58MM', label: '58mm Thermal' },
  { value: 'A4', label: 'A4 Invoice' },
  { value: 'A5', label: 'A5 Invoice' },
];

export const PrintBillModal: React.FC<PrintBillModalProps> = ({ bill, onClose }) => {
  const { settings } = useAuth();
  const [format, setFormat] = useState<PrintFormat>(
    settings?.defaultPrintFormat || 'THERMAL_80MM'
  );

  if (!bill) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-emerald-600" />
            <h3 className="font-bold text-slate-900">Print Bill — {bill.billNumber}</h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setFormat(opt.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    format === opt.value
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>Print Now</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100">
          <div id="print-bill-root">
            {format === 'THERMAL_80MM' && (
              <ThermalReceipt bill={bill} settings={settings} widthMm={80} />
            )}
            {format === 'THERMAL_58MM' && (
              <ThermalReceipt bill={bill} settings={settings} widthMm={58} />
            )}
            {(format === 'A4' || format === 'A5') && (
              <A4Invoice bill={bill} settings={settings} size={format} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
