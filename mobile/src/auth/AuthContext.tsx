import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { refreshAccessToken, setSessionExpiredHandler } from '@/api/client';
import { login as apiLogin, logout as apiLogout, me, type User } from '@/api/auth';
import { clearTokens, getRefreshToken } from '@/auth/tokenStorage';
import {
  GENERIC_ERROR_MESSAGE,
  MOBILE_ROLE_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  isNetworkError,
  isServerRejection,
} from '@/utils/apiError';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export type AuthContextValue = {
  status: AuthStatus;
  user: User | null;
  /** Diisi hanya saat bootstrap gagal (jaringan/server); layar menampilkan tombol "Coba lagi". */
  bootstrapError: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  retryBootstrap: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  const resetToGuest = useCallback(() => {
    setUser(null);
    setBootstrapError(null);
    setStatus('unauthenticated');
  }, []);

  /**
   * Bootstrap sesi saat aplikasi dibuka:
   * refresh token ada → refresh → /auth/me → cek role mahasiswa.
   * Token hanya dihapus bila server menolak (401/403) atau role salah;
   * kegagalan jaringan/timeout membiarkan token tetap tersimpan.
   */
  const bootstrap = useCallback(async () => {
    // Baca storage dulu (async) supaya tidak ada setState sinkron di dalam effect.
    const refreshToken = await getRefreshToken();

    setStatus('loading');
    setBootstrapError(null);

    if (!refreshToken) {
      resetToGuest();
      return;
    }

    try {
      await refreshAccessToken();
      const currentUser = await me();

      if (currentUser.role !== 'mahasiswa') {
        await clearTokens();
        resetToGuest();
        return;
      }

      setUser(currentUser);
      setBootstrapError(null);
      setStatus('authenticated');
    } catch (err) {
      setUser(null);
      setStatus('unauthenticated');

      if (isNetworkError(err)) {
        // Jangan hapus token: sesi masih mungkin valid, hanya jaringan bermasalah.
        setBootstrapError(NETWORK_ERROR_MESSAGE);
        return;
      }

      if (isServerRejection(err)) {
        await clearTokens();
        setBootstrapError(null);
        return;
      }

      // Error server lain (mis. 5xx): token dipertahankan, tampilkan opsi coba lagi.
      setBootstrapError(GENERIC_ERROR_MESSAGE);
    }
  }, [resetToGuest]);

  useEffect(() => {
    // Ditunda satu tick: bootstrap melakukan setState, dan effect tidak boleh
    // memicu setState secara sinkron.
    const timer = setTimeout(() => {
      void bootstrap();
    }, 0);
    return () => clearTimeout(timer);
  }, [bootstrap]);

  // "Session expired" dari API client: bersihkan state lokal, TANPA memanggil endpoint logout.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      setBootstrapError(null);
      setStatus('unauthenticated');
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await apiLogin(email, password);

    // Pertahanan berlapis: backend sudah menolak non-mahasiswa, klien memeriksa ulang.
    if (result.user.role !== 'mahasiswa') {
      await clearTokens();
      throw new Error(MOBILE_ROLE_ERROR_MESSAGE);
    }

    setUser(result.user);
    setBootstrapError(null);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } catch {
      // Gagal jaringan saat logout: sesi lokal tetap dibersihkan (apiLogout juga `finally clearTokens`).
    }
    resetToGuest();
  }, [resetToGuest]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      bootstrapError,
      login,
      logout,
      retryBootstrap: () => {
        void bootstrap();
      },
    }),
    [status, user, bootstrapError, login, logout, bootstrap],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus dipakai di dalam <AuthProvider>');
  }
  return ctx;
}
