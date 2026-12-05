import React from 'react';
import { Outlet } from 'react-router-dom';
import { BottomNav } from './MobileNav';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';

export const AppLayout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-gradient-to-br from-[#F7F8FC] via-[#F4F6FB] to-[#EEF2FA]">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        <TopHeader />
        <main className="flex-1 p-3.5 sm:p-5 lg:p-6 max-w-[1640px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </div>
  );
};
