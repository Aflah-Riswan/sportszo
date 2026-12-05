import React, { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CalendarDays, LogOut, PlusCircle, Store, Trophy } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { NAV_ITEMS } from './Sidebar';

const ROUTE_SUBTITLES: Record<string, string> = {
  '/pos': 'Scan barcodes or add items to bill customers',
  '/sales': 'View bills, profits, Care Of settlements & exports',
  '/expenses': 'Record wholesale purchases & auto-restock',
  '/inventory': 'Manage products, variants, prices & barcodes',
  '/dashboard': 'Live sales, item profit, expenditure & low stock',
  '/settings': 'Shop profile, UPI QR setup & co-owner accounts',
};

export const TopHeader: React.FC = () => {
  const { owner, settings, logout } = useAuth();
  const { pathname } = useLocation();

  const currentNav = useMemo(
    () => NAV_ITEMS.find((item) => pathname.startsWith(item.to)) || NAV_ITEMS[0],
    [pathname]
  );

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    []
  );

  const ActiveIcon = currentNav.icon;
  const subtitle = ROUTE_SUBTITLES[currentNav.to] || 'Sports Shop POS & Inventory';
  const isPosPage = pathname.startsWith('/pos');

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3.5 sm:px-5 lg:px-6 flex items-center justify-between gap-3 no-print">
      {/* Left: Brand on mobile/portrait tablet, Page Title & Subtitle on landscape tablet/desktop */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="lg:hidden w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-500 text-white flex items-center justify-center shrink-0 shadow-xs">
          <Trophy className="w-4 h-4" />
        </div>

        <span
          className={`hidden lg:flex w-8 h-8 rounded-xl items-center justify-center shrink-0 ${currentNav.iconIdleClass}`}
        >
          <ActiveIcon className="w-4 h-4" />
        </span>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-extrabold text-sm sm:text-base text-slate-900 truncate lg:hidden">
              {settings?.shopName || 'ProSport Hub'}
            </h2>
            <h2 className="hidden lg:block font-extrabold text-base text-slate-900 truncate">
              {currentNav.label}
            </h2>
          </div>
          <p className="text-[11px] font-medium text-slate-500 truncate lg:hidden">
            {currentNav.label} • {owner?.name}
          </p>
          <p className="hidden lg:block text-xs text-slate-500 truncate">{subtitle}</p>
        </div>
      </div>

      {/* Right: Shop badge, Live Date, Quick New Bill, Active Owner & Sign Out */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200/70 text-xs font-bold text-slate-700">
          <Store className="w-3.5 h-3.5 text-indigo-600" />
          <span className="max-w-[160px] truncate">{settings?.shopName || 'ProSport Hub'}</span>
        </div>

        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-semibold text-slate-600">
          <CalendarDays className="w-3.5 h-3.5 text-slate-500" />
          <span>{todayLabel}</span>
        </div>

        {!isPosPage && (
          <Link
            to="/pos"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>New Bill</span>
          </Link>
        )}

        <Link
          to="/settings"
          title={`Signed in as ${owner?.name || 'Owner'} — Open Settings`}
          className="hidden lg:flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-indigo-50/80 hover:bg-indigo-100/80 border border-indigo-200/80 transition-colors"
        >
          <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-[11px] font-extrabold flex items-center justify-center">
            {(owner?.name || 'O').charAt(0).toUpperCase()}
          </span>
          <span className="text-xs font-bold text-indigo-950 max-w-[130px] truncate">
            {owner?.name}
          </span>
        </Link>

        <button
          onClick={logout}
          title="Switch Owner / Logout"
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 border border-transparent hover:border-rose-200 text-xs font-bold text-slate-700 hover:text-rose-700 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="lg:hidden xl:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};
