import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { login as apiLogin } from '../api/auth';
import { setUnauthorizedHandler } from '../api/client';
import { secureStorage } from '../storage/secureStorage';
import { useHistoryStore } from '../store/historyStore';
import type { LoginRequest, User } from '../types';

interface AuthContextValue {
  token: string | null;
  user: User | null;
  isBootstrapping: boolean;
  isAuthenticated: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const isHandlingUnauthorizedRef = useRef(false);

  const logout = useCallback(async () => {
    await secureStorage.clearSession();
    useHistoryStore.getState().clearHistory();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (isHandlingUnauthorizedRef.current) return;
      isHandlingUnauthorizedRef.current = true;
      void logout().finally(() => {
        Alert.alert(
          'Sesión expirada',
          'Tu sesión expiró. Inicia sesión nuevamente para continuar escaneando.'
        );
        setTimeout(() => {
          isHandlingUnauthorizedRef.current = false;
        }, 2000);
      });
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  useEffect(() => {
    let mounted = true;

    async function hydrate() {
      try {
        const [savedToken, savedUser] = await Promise.all([
          secureStorage.getToken(),
          secureStorage.getUser(),
        ]);

        if (mounted && savedToken && savedUser) {
          setToken(savedToken);
          setUser(savedUser);
        }
      } finally {
        if (mounted) {
          setIsBootstrapping(false);
        }
      }
    }

    void hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (credentials: LoginRequest) => {
    const result = await apiLogin(credentials);
    await secureStorage.saveSession(result.token, result.user);
    setToken(result.token);
    setUser(result.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isBootstrapping,
        isAuthenticated: Boolean(token && user),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider.');
  }
  return ctx;
}
