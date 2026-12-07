import React from 'react';
import { Outlet } from 'react-router-dom';
import { BottomNav, MobileHeader } from './MobileNav';
import { Sidebar } from './Sidebar';

export const AppLayout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-50/70 via-slate-50 to-sky-50/60">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 pb-20 max-sm:pb-24 lg:pb-0">
        <MobileHeader />
        <main className="flex-1 p-3.5 sm:p-5 lg:p-7 max-w-[1640px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </div>
  );
};
