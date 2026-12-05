import React, { useState } from 'react';
import { DailyTrendPoint, PaymentChannelSummary } from '../../types';
import { formatINR } from '../../utils/format';

interface SalesExpenseChartProps {
  weeklyTrend: DailyTrendPoint[];
  periodSummary: PaymentChannelSummary;
  chartSubtitle?: string;
}

export const SalesExpenseChart: React.FC<SalesExpenseChartProps> = ({
  weeklyTrend,
  periodSummary,
  chartSubtitle = 'Daily sales vs product purchases for the selected window',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxVal = Math.max(
    100,
    ...weeklyTrend.flatMap((d) => [d.salesTotal, d.expenseTotal])
  );

  const careOfTotal = periodSummary.totalCareOf ?? 0;
  const totalFunds = Math.max(1, periodSummary.totalCash + periodSummary.totalUpi + careOfTotal);
  const cashPct = Math.round((periodSummary.totalCash / totalFunds) * 100);
  const upiPct = Math.round((periodSummary.totalUpi / totalFunds) * 100);
  const careOfPct = Math.max(0, 100 - cashPct - upiPct);

  const activePoint = hoveredIdx !== null ? weeklyTrend[hoveredIdx] : null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
      {/* Sales vs Expenditure Interactive Bar Chart */}
      <div className="xl:col-span-2 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 sm:p-6 flex flex-col justify-between">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
              Sales vs Stock Expenditure Graph
            </h3>
            <p className="text-xs text-slate-500">{chartSubtitle}</p>
          </div>

          <div className="flex items-center gap-4 text-xs font-bold">
            <span className="flex items-center gap-1.5 text-sky-700">
              <span className="w-3 h-3 rounded-sm bg-sky-500 inline-block" />
              Sales
            </span>
            <span className="flex items-center gap-1.5 text-emerald-700">
              <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block" />
              Profit
            </span>
            <span className="flex items-center gap-1.5 text-rose-600">
              <span className="w-3 h-3 rounded-sm bg-rose-400 inline-block" />
              Expenditure
            </span>
          </div>
        </div>

        {/* Interactive Tooltip Banner */}
        <div className="min-h-[42px] mb-3 px-4 py-2 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          {activePoint ? (
            <>
              <span className="font-extrabold text-slate-900">
                {activePoint.label} ({activePoint.billCount} bills)
              </span>
              <div className="flex flex-wrap items-center gap-3 font-semibold">
                <span className="text-sky-700">
                  Sales: {formatINR(activePoint.salesTotal)}
                </span>
                <span className="text-emerald-700">
                  Profit: {formatINR(activePoint.profitTotal ?? 0)}
                </span>
                <span className="text-rose-600">
                  Expense: {formatINR(activePoint.expenseTotal)}
                </span>
                <span className="text-slate-600">
                  Hand Cash {formatINR(activePoint.cashTotal)} • QR Code{' '}
                  {formatINR(activePoint.upiTotal)}
                </span>
              </div>
            </>
          ) : (
            <span className="text-slate-500">
              Hover or tap any day column to see Sales, Profit &amp; Expenditure details.
            </span>
          )}
        </div>

        {/* Bar Chart Canvas */}
        <div className="relative h-56 flex items-end justify-between gap-1.5 sm:gap-3 pt-4 pb-2 border-b border-slate-200 overflow-x-auto no-scrollbar">
          {weeklyTrend.map((day, idx) => {
            const salesHeight = Math.round((day.salesTotal / maxVal) * 100);
            const profitHeight = Math.round((Math.max(0, day.profitTotal ?? 0) / maxVal) * 100);
            const expHeight = Math.round((day.expenseTotal / maxVal) * 100);
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={day.date}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => setHoveredIdx(idx)}
                className={`flex-1 min-w-[26px] h-full flex flex-col justify-end items-center gap-2 rounded-2xl px-0.5 pt-2 cursor-pointer transition-colors ${
                  isHovered ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="w-full flex-1 flex items-end justify-center gap-1 px-0.5">
                  <div
                    style={{ height: `${Math.max(day.salesTotal > 0 ? 6 : 2, salesHeight)}%` }}
                    className={`w-full max-w-[16px] rounded-t-lg transition-all duration-300 ${
                      day.salesTotal > 0
                        ? 'bg-gradient-to-t from-sky-600 to-indigo-400 shadow-xs'
                        : 'bg-slate-200'
                    }`}
                  />
                  <div
                    style={{
                      height: `${Math.max((day.profitTotal ?? 0) > 0 ? 6 : 2, profitHeight)}%`,
                    }}
                    className={`w-full max-w-[16px] rounded-t-lg transition-all duration-300 ${
                      (day.profitTotal ?? 0) > 0
                        ? 'bg-gradient-to-t from-emerald-600 to-teal-400 shadow-xs'
                        : 'bg-slate-200'
                    }`}
                  />
                  <div
                    style={{ height: `${Math.max(day.expenseTotal > 0 ? 6 : 2, expHeight)}%` }}
                    className={`w-full max-w-[16px] rounded-t-lg transition-all duration-300 ${
                      day.expenseTotal > 0
                        ? 'bg-gradient-to-t from-rose-500 to-rose-300 shadow-xs'
                        : 'bg-slate-200'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* X-Axis Labels */}
        <div className="flex justify-between gap-1.5 sm:gap-3 pt-2.5 overflow-x-auto no-scrollbar">
          {weeklyTrend.map((day, idx) => (
            <div
              key={day.date}
              onClick={() => setHoveredIdx(idx)}
              className={`flex-1 min-w-[26px] text-center text-[10px] sm:text-[11px] font-bold truncate cursor-pointer ${
                hoveredIdx === idx ? 'text-sky-700' : 'text-slate-500'
              }`}
            >
              {day.label}
            </div>
          ))}
        </div>
      </div>

      {/* Payment Channels Breakdown Visual (Hand Cash vs QR Code) */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 sm:p-6 flex flex-col justify-between">
        <div>
          <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
            Funds by Payment Mode
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Hand Cash vs QR Code split for selected period
          </p>
        </div>

        <div className="my-5 flex items-center justify-center">
          <svg viewBox="0 0 120 120" className="w-40 h-40 -rotate-90">
            <circle cx="60" cy="60" r="46" fill="none" stroke="#e2e8f0" strokeWidth="16" />
            {periodSummary.grandTotal > 0 && (
              <>
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#0d9488"
                  strokeWidth="16"
                  strokeDasharray={`${(cashPct / 100) * 289} 289`}
                  strokeDashoffset="0"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#7c3aed"
                  strokeWidth="16"
                  strokeDasharray={`${(upiPct / 100) * 289} 289`}
                  strokeDashoffset={`${-((cashPct / 100) * 289)}`}
                />
                {careOfTotal > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="16"
                    strokeDasharray={`${(careOfPct / 100) * 289} 289`}
                    strokeDashoffset={`${-(((cashPct + upiPct) / 100) * 289)}`}
                  />
                )}
              </>
            )}
          </svg>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between p-3 rounded-xl bg-teal-50/80 border border-teal-200/70">
            <span className="font-bold text-teal-950 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-600" />
              Hand Cash ({periodSummary.grandTotal > 0 ? `${cashPct}%` : '0%'})
            </span>
            <span className="font-extrabold text-teal-800">
              {formatINR(periodSummary.totalCash)}
            </span>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-violet-50/80 border border-violet-200/70">
            <span className="font-bold text-violet-950 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-violet-600" />
              QR Code ({periodSummary.grandTotal > 0 ? `${upiPct}%` : '0%'})
            </span>
            <span className="font-extrabold text-violet-800">
              {formatINR(periodSummary.totalUpi)}
            </span>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-amber-50/80 border border-amber-200/70">
            <span className="font-bold text-amber-950 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              Care Of ({periodSummary.grandTotal > 0 ? `${careOfPct}%` : '0%'})
            </span>
            <span className="font-extrabold text-amber-800">
              {formatINR(careOfTotal)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
