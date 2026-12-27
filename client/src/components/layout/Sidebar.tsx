import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Building2,
  LayoutDashboard,
  ReceiptIndianRupee,
  Package,
  Settings,
  LogOut,
  TrendingUp,
  Trophy,
  Wallet,
  PlusCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const NAV_ITEMS = [
  {
    to: '/pos',
    label: 'Create a Bill',
    shortLabel: 'Bill',
    icon: PlusCircle,
    activeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    iconActiveClass: 'bg-sky-600 text-white',
    iconIdleClass: 'bg-sky-50 text-sky-600',
  },
  {
    to: '/sales',
    label: 'Sales & Reports',
    shortLabel: 'Sales',
    icon: ReceiptIndianRupee,
    activeClass: 'bg-violet-50 text-violet-800 border-violet-200',
    iconActiveClass: 'bg-violet-600 text-white',
    iconIdleClass: 'bg-violet-50 text-violet-600',
  },
  {
    to: '/expenses',
    label: 'Seller Purchases',
    shortLabel: 'Costs',
    icon: Wallet,
    activeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    iconActiveClass: 'bg-rose-500 text-white',
    iconIdleClass: 'bg-rose-50 text-rose-600',
  },
  {
    to: '/inventory',
    label: 'Inventory',
    shortLabel: 'Stock',
    icon: Package,
    activeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    iconActiveClass: 'bg-amber-500 text-white',
    iconIdleClass: 'bg-amber-50 text-amber-600',
  },
  {
    to: '/dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    icon: LayoutDashboard,
    activeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    iconActiveClass: 'bg-teal-600 text-white',
    iconIdleClass: 'bg-teal-50 text-teal-600',
  },
  {
    to: '/settings',
    label: 'Settings',
    shortLabel: 'Settings',
    icon: Settings,
    activeClass: 'bg-slate-100 text-slate-900 border-slate-300',
    iconActiveClass: 'bg-slate-700 text-white',
    iconIdleClass: 'bg-slate-100 text-slate-600',
  },
];

export const SHOP_EXPENSE_NAV_ITEM = {
  to: '/shop-expenses',
  label: 'Shop Expenses',
  shortLabel: 'Expenses',
  icon: Building2,
  activeClass: 'bg-fuchsia-50 text-fuchsia-900 border-fuchsia-200',
  iconActiveClass: 'bg-fuchsia-600 text-white',
  iconIdleClass: 'bg-fuchsia-50 text-fuchsia-600',
};

export const SIDEBAR_NAV_ITEMS = [
  NAV_ITEMS[0],
  NAV_ITEMS[1],
  NAV_ITEMS[2],
  SHOP_EXPENSE_NAV_ITEM,
  NAV_ITEMS[3],
  NAV_ITEMS[4],
  {
    to: '/profit-summary',
    label: 'Profit Summary',
    shortLabel: 'Profit',
    icon: TrendingUp,
    activeClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    iconActiveClass: 'bg-emerald-600 text-white',
    iconIdleClass: 'bg-emerald-50 text-emerald-600',
  },
  NAV_ITEMS[5],
];

export const Sidebar: React.FC = () => {
  const { owner, isAdmin, settings, logout } = useAuth();
  const visibleItems = isAdmin
    ? SIDEBAR_NAV_ITEMS
    : SIDEBAR_NAV_ITEMS.filter((item) =>
        ['/pos', '/sales', '/shop-expenses', '/inventory'].includes(item.to)
      ).map((item) => (item.to === '/sales' ? { ...item, label: 'Sales & History' } : item));

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white/95 backdrop-blur-md text-slate-800 h-screen sticky top-0 border-r border-slate-200/80 no-print">
      <div className="px-5 py-5 border-b border-slate-100 flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-200/70">
          <Trophy className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h1 className="font-extrabold text-base tracking-tight truncate text-slate-900">
            {settings?.shopName || 'Sportzo'}
          </h1>
          <p className="text-[11px] font-semibold text-indigo-600 truncate">
            Sports POS &amp; Inventory
          </p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {visibleItems.map(
          ({ to, label, icon: Icon, activeClass, iconActiveClass, iconIdleClass }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-bold border transition-all duration-150 ${
                  isActive
                    ? `${activeClass} shadow-xs`
                    : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isActive ? iconActiveClass : iconIdleClass
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          )
        )}
      </nav>

      <div className="p-4 border-t border-slate-100 bg-slate-50/70 space-y-3">
        <div className="flex items-center gap-3 px-1">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-100 to-indigo-100 border border-indigo-200 text-indigo-700 flex items-center justify-center font-extrabold text-sm shrink-0">
            {(owner?.name || 'O').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-bold text-slate-900 truncate">{owner?.name}</p>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold uppercase ${
                  isAdmin ? 'bg-indigo-100 text-indigo-700' : 'bg-sky-100 text-sky-700'
                }`}
              >
                {isAdmin ? 'Admin' : 'Staff'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">{owner?.email}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-700 hover:text-rose-700 text-xs font-bold transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};
