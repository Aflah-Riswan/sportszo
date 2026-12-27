import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/auth.service';
import { setStoredToken, getStoredToken } from '../services/api.client';
import { settingsApi } from '../services/analytics.service';
import { Owner, ShopSettings } from '../types';

interface AuthContextValue {
  owner: Owner | null;
  isAdmin: boolean;
  isStaff: boolean;
  settings: ShopSettings | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshSettings: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [owner, setOwner] = useState<Owner | null>(null);
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSettings = useCallback(async () => {
    try {
      const data = await settingsApi.getSettings();
      setSettings(data);
    } catch {
      // Ignore if unauthenticated
    }
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setOwner(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => logout();
    window.addEventListener('prosport:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('prosport:unauthorized', handleUnauthorized);
  }, [logout]);

  useEffect(() => {
    async function hydrate() {
      const token = getStoredToken();
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const [me, shopSettings] = await Promise.all([authApi.me(), settingsApi.getSettings()]);
        setOwner(me);
        setSettings(shopSettings);
      } catch {
        setStoredToken(null);
        setOwner(null);
      } finally {
        setIsLoading(false);
      }
    }
    hydrate();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    setStoredToken(res.token);
    setOwner(res.owner);
    const shopSettings = await settingsApi.getSettings();
    setSettings(shopSettings);
  }, []);

  const isStaff = owner?.role === 'STAFF';
  const isAdmin = Boolean(owner) && !isStaff;

  return (
    <AuthContext.Provider
      value={{ owner, isAdmin, isStaff, settings, isLoading, login, logout, refreshSettings }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
