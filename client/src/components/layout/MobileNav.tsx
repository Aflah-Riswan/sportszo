import React from 'react';
import { NavLink } from 'react-router-dom';
import { LogOut, Trophy } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { NAV_ITEMS, SHOP_EXPENSE_NAV_ITEM } from './Sidebar';

export const MobileHeader: React.FC = () => {
  const { owner, isAdmin, settings, logout } = useAuth();

  return (
    <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md text-slate-900 px-4 py-2.5 flex items-center justify-between border-b border-slate-200 max-sm:bg-gradient-to-r max-sm:from-slate-900 max-sm:via-indigo-950 max-sm:to-slate-900 max-sm:text-white max-sm:border-b-0 max-sm:shadow-md max-sm:px-3.5 max-sm:py-2.5 no-print">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white flex items-center justify-center shrink-0 shadow-xs max-sm:ring-2 max-sm:ring-white/20">
          <Trophy className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="font-extrabold text-sm truncate max-sm:text-[15px] max-sm:tracking-tight">
            {settings?.shopName || 'Sportzo'}
          </p>
          <p className="text-[11px] text-indigo-600 font-semibold truncate max-sm:text-sky-300">
            {owner?.name} • {isAdmin ? 'Admin' : 'Staff'}
          </p>
        </div>
      </div>

      <button
        onClick={logout}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-xs font-bold text-slate-700 max-sm:bg-white/10 max-sm:text-white max-sm:hover:bg-rose-500/30 max-sm:hover:text-white max-sm:border max-sm:border-white/15 transition-colors"
      >
        <LogOut className="w-3.5 h-3.5" />
        <span>Logout</span>
      </button>
    </header>
  );
};

export const BottomNav: React.FC = () => {
  const { isAdmin } = useAuth();
  const visibleItems = isAdmin
    ? NAV_ITEMS
    : [NAV_ITEMS[0], NAV_ITEMS[1], SHOP_EXPENSE_NAV_ITEM, NAV_ITEMS[3]];

  return (
    <nav
      className={`lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 ${
        isAdmin ? 'grid-cols-6' : 'grid-cols-4'
      } grid px-1 py-1.5 shadow-[0_-4px_20px_rgba(15,23,42,0.05)] max-sm:bottom-2.5 max-sm:inset-x-2.5 max-sm:rounded-2xl max-sm:bg-slate-900/95 max-sm:border max-sm:border-slate-700/80 max-sm:shadow-2xl max-sm:shadow-slate-950/35 max-sm:px-1.5 max-sm:py-1.5 no-print`}
    >
      {visibleItems.map(({ to, shortLabel, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-semibold transition-all ${
              isActive
                ? 'text-indigo-700 bg-indigo-50 font-bold max-sm:bg-gradient-to-b max-sm:from-indigo-500 max-sm:to-blue-600 max-sm:text-white max-sm:shadow-sm'
                : 'text-slate-500 hover:text-slate-900 max-sm:text-slate-400 max-sm:hover:text-white'
            }`
          }
        >
          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="truncate max-sm:text-[9.5px]">{shortLabel}</span>
        </NavLink>
      ))}
    </nav>
  );
};
