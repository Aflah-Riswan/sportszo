import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bluetooth, Printer, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Bill, PrintFormat } from '../../types';
import {
  buildEscPosReceipt,
  isAndroidDevice,
  sendEscPosViaRawBt,
} from '../../utils/escposPrinter';
import { A4Invoice } from './A4Invoice';
import { ThermalReceipt } from './ThermalReceipt';

const PRINT_ENGINE_KEY = 'sportzo_print_engine_v1';
type PrintEngine = 'RAWBT' | 'SYSTEM';

function getInitialPrintEngine(): PrintEngine {
  try {
    const saved = localStorage.getItem(PRINT_ENGINE_KEY);
    if (saved === 'RAWBT' || saved === 'SYSTEM') return saved;
  } catch {
    // Ignore storage issues
  }
  return isAndroidDevice() ? 'RAWBT' : 'SYSTEM';
}

interface PrintBillModalProps {
  bill: Bill | null;
  onClose: () => void;
  onPrinted?: () => void;
}

const FORMAT_OPTIONS: Array<{ value: PrintFormat; label: string }> = [
  { value: 'THERMAL_80MM', label: '80mm Thermal' },
  { value: 'THERMAL_58MM', label: '58mm Thermal' },
  { value: 'A4', label: 'A4 Invoice' },
  { value: 'A5', label: 'A5 Invoice' },
];

export const PrintBillModal: React.FC<PrintBillModalProps> = ({
  bill,
  onClose,
  onPrinted,
}) => {
  const { settings } = useAuth();
  const isPrintingRef = useRef(false);
  const [format, setFormat] = useState<PrintFormat>(
    settings?.defaultPrintFormat || 'THERMAL_80MM'
  );
  const [printEngine, setPrintEngine] = useState<PrintEngine>(getInitialPrintEngine);

  useEffect(() => {
    if (settings?.defaultPrintFormat) {
      setFormat(settings.defaultPrintFormat);
    }
  }, [settings?.defaultPrintFormat]);

  if (!bill) return null;

  const isThermalFormat = format === 'THERMAL_80MM' || format === 'THERMAL_58MM';

  const handleEngineChange = (engine: PrintEngine) => {
    setPrintEngine(engine);
    try {
      localStorage.setItem(PRINT_ENGINE_KEY, engine);
    } catch {
      // Ignore storage issues
    }
  };

  const finishAndRedirect = () => {
    isPrintingRef.current = false;
    onClose();
    onPrinted?.();
  };

  const handlePrint = () => {
    if (isPrintingRef.current) return;
    isPrintingRef.current = true;

    if (isThermalFormat && printEngine === 'RAWBT') {
      const widthMm = format === 'THERMAL_58MM' ? 58 : 80;
      const escpos = buildEscPosReceipt(bill, settings, widthMm);
      sendEscPosViaRawBt(escpos);
      window.setTimeout(finishAndRedirect, 250);
      return;
    }

    const onAfterPrint = () => {
      window.removeEventListener('afterprint', onAfterPrint);
      finishAndRedirect();
    };
    window.addEventListener('afterprint', onAfterPrint);
    window.print();
  };

  const renderReceiptContent = () => (
    <>
      {format === 'THERMAL_80MM' && (
        <ThermalReceipt bill={bill} settings={settings} widthMm={80} />
      )}
      {format === 'THERMAL_58MM' && (
        <ThermalReceipt bill={bill} settings={settings} widthMm={58} />
      )}
      {(format === 'A4' || format === 'A5') && (
        <A4Invoice bill={bill} settings={settings} size={format} />
      )}
    </>
  );

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto no-print">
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

            {isThermalFormat && (
              <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                <button
                  type="button"
                  onClick={() => handleEngineChange('RAWBT')}
                  title="Print directly to Bluetooth printer via RawBT (skips Android print preview)"
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                    printEngine === 'RAWBT'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Bluetooth className="w-3.5 h-3.5" />
                  <span>Direct BT</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEngineChange('SYSTEM')}
                  title="Use browser / Android system print dialog"
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    printEngine === 'SYSTEM'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>System</span>
                </button>
              </div>
            )}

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
          {renderReceiptContent()}
        </div>
      </div>
    </div>

    {typeof document !== 'undefined' &&
      createPortal(
        <div id="print-bill-portal" className="hidden print:block">
          <div id="print-bill-root">{renderReceiptContent()}</div>
        </div>,
        document.body
      )}
  </>
  );
};
