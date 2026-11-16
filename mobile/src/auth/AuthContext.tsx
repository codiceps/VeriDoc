import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { refreshAccessToken, setSessionExpiredHandler } from '@/api/client';
import { clearPdfCache } from '@/api/pdf';
import { login as apiLogin, logout as apiLogout, me, type User } from '@/api/auth';
import { clearTokens, getRefreshToken } from '@/auth/tokenStorage';
import { registerPushToken, unregisterPushToken } from '@/notifications/pushRegistration';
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
  /** Muat ulang data user tanpa mengubah status auth (dipakai pull-to-refresh). */
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const resetToGuest = useCallback(() => {
    setUser(null);
    setBootstrapError(null);
    setStatus('unauthenticated');
    // Bersihkan PDF cache dokumen (Task 11.3). Kegagalan bersih-bersih
    // TIDAK boleh menggagalkan logout (clearPdfCache menelan errornya).
    clearPdfCache();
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
      // Daftarkan push token (Task 12.1B): SELALU POST (upsert idempoten).
      // Non-blocking; gagal jaringan tidak menyentuh sesi.
      void registerPushToken().catch(() => {});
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
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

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
    // Daftarkan push token (Task 12.1B): SELALU POST (upsert idempoten).
    void registerPushToken().catch(() => {});
  }, []);

  const logout = useCallback(async () => {
    // Hapus push token SEBELUM sesi dibersihkan (access token masih valid).
    // Timeout ±5 detik: gagal/timeout → lanjut logout normal (cache token
    // dipertahankan agar bisa dihapus saat login berikutnya).
    await Promise.race([
      unregisterPushToken().catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
    try {
      await apiLogout();
    } catch {
      // Gagal jaringan saat logout: sesi lokal tetap dibersihkan (apiLogout juga `finally clearTokens`).
    }
    resetToGuest();
  }, [resetToGuest]);

  /**
   * Pull-to-refresh profil: hanya memperbarui `user`, TIDAK menyentuh `status`
   * (status "loading" akan melepas navigator karena root layout early-return).
   */
  const refreshUser = useCallback(async () => {
    const currentUser = await me();

    if (!mountedRef.current) return;

    if (currentUser.role !== 'mahasiswa') {
      await clearTokens();
      if (mountedRef.current) resetToGuest();
      throw new Error(MOBILE_ROLE_ERROR_MESSAGE);
    }

    setUser(currentUser);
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
      refreshUser,
    }),
    [status, user, bootstrapError, login, logout, bootstrap, refreshUser],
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
