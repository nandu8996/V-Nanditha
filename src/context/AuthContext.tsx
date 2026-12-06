import React, { createContext, useCallback, useContext, useState } from 'react';
import type { AuthUser, DonorAlert, DonorProfile } from '../types';

interface AuthContextValue {
  userToken: string | null;
  adminToken: string | null;
  user: AuthUser | null;
  donorProfile: DonorProfile | null;
  alerts: DonorAlert[];
  setUserSession: (token: string, user: AuthUser, donorProfile: DonorProfile | null) => void;
  setAdminSession: (token: string) => void;
  clearUserSession: () => void;
  clearAdminSession: () => void;
  refreshMe: (overrideToken?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Stores Bearer authentication tokens strictly in React memory (never localStorage/sessionStorage).
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [userToken, setUserToken] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [donorProfile, setDonorProfile] = useState<DonorProfile | null>(null);
  const [alerts, setAlerts] = useState<DonorAlert[]>([]);

  const refreshMe = useCallback(
    async (overrideToken?: string) => {
      const token = overrideToken ?? userToken;
      if (!token) return;
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        if (res.status === 401) {
          setUserToken(null);
          setUser(null);
          setDonorProfile(null);
          setAlerts([]);
        }
        return;
      }
      const data = await res.json();
      setUser(data.user);
      setDonorProfile(data.donorProfile ?? null);
      setAlerts(Array.isArray(data.alerts) ? data.alerts : []);
    },
    [userToken]
  );

  const setUserSession = useCallback(
    (token: string, nextUser: AuthUser, nextDonor: DonorProfile | null) => {
      setUserToken(token);
      setUser(nextUser);
      setDonorProfile(nextDonor);
      void refreshMe(token);
    },
    [refreshMe]
  );

  const setAdminSession = useCallback((token: string) => {
    setAdminToken(token);
  }, []);

  const clearUserSession = useCallback(() => {
    setUserToken(null);
    setUser(null);
    setDonorProfile(null);
    setAlerts([]);
  }, []);

  const clearAdminSession = useCallback(() => {
    setAdminToken(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        userToken,
        adminToken,
        user,
        donorProfile,
        alerts,
        setUserSession,
        setAdminSession,
        clearUserSession,
        clearAdminSession,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
