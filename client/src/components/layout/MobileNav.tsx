import React from 'react';
import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from './Sidebar';

export const BottomNav: React.FC = () => {
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-6 px-1 py-1.5 shadow-[0_-4px_20px_rgba(15,23,42,0.05)] no-print">
      {NAV_ITEMS.map(({ to, shortLabel, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-semibold transition-all ${
              isActive
                ? 'text-indigo-700 bg-indigo-50 font-bold'
                : 'text-slate-500 hover:text-slate-900'
            }`
          }
        >
          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="truncate">{shortLabel}</span>
        </NavLink>
      ))}
    </nav>
  );
};
