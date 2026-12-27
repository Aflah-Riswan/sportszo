import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';

const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const PosBillingPage = lazy(() =>
  import('./pages/PosBillingPage').then((m) => ({ default: m.PosBillingPage }))
);
const TransactionsPage = lazy(() =>
  import('./pages/TransactionsPage').then((m) => ({ default: m.TransactionsPage }))
);
const ExpensesPage = lazy(() =>
  import('./pages/ExpensesPage').then((m) => ({ default: m.ExpensesPage }))
);
const ShopExpensesPage = lazy(() =>
  import('./pages/ShopExpensesPage').then((m) => ({ default: m.ShopExpensesPage }))
);
const InventoryPage = lazy(() =>
  import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ProfitSummaryPage = lazy(() =>
  import('./pages/ProfitSummaryPage').then((m) => ({ default: m.ProfitSummaryPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const PageLoader: React.FC = () => (
  <div className="min-h-[45vh] flex items-center justify-center text-sm font-semibold text-slate-500">
    Loading...
  </div>
);

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { owner, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 font-semibold">
        Loading Sportzo POS...
      </div>
    );
  }

  if (!owner) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin } = useAuth();
  if (!isAdmin) {
    return <Navigate to="/pos" replace />;
  }
  return <>{children}</>;
};

const RoleHomeRedirect: React.FC = () => {
  const { isAdmin } = useAuth();
  return <Navigate to={isAdmin ? '/dashboard' : '/pos'} replace />;
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <AppLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<RoleHomeRedirect />} />
                  <Route path="pos" element={<PosBillingPage />} />
                  <Route
                    path="sales"
                    element={
                      <AdminRoute>
                        <TransactionsPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="transactions"
                    element={
                      <AdminRoute>
                        <Navigate to="/sales" replace />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="expenses"
                    element={
                      <AdminRoute>
                        <ExpensesPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="shop-expenses"
                    element={
                      <AdminRoute>
                        <ShopExpensesPage />
                      </AdminRoute>
                    }
                  />
                  <Route path="inventory" element={<InventoryPage />} />
                  <Route
                    path="dashboard"
                    element={
                      <AdminRoute>
                        <DashboardPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="profit-summary"
                    element={
                      <AdminRoute>
                        <ProfitSummaryPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="settings"
                    element={
                      <AdminRoute>
                        <SettingsPage />
                      </AdminRoute>
                    }
                  />
                </Route>
                <Route path="*" element={<RoleHomeRedirect />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
