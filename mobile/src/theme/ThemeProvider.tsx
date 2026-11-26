/**
 * ThemeProvider (Task 13.5a): mode 'system' | 'light' | 'dark'.
 * - Ikut sistem bila belum dipilih (useColorScheme).
 * - Pilihan eksplisit disimpan di SecureStore key `veridoc_theme`
 *   (try/catch; gagal simpan tidak menggagalkan ganti tema).
 * - Render TIDAK diblokir: mulai dari tema sistem, pilihan tersimpan
 *   diterapkan sesudah dibaca.
 */
import * as SecureStore from 'expo-secure-store';
import { useColorScheme } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { darkColors, lightColors, type ThemeColors } from '@/constants/theme';

export type ThemeMode = 'system' | 'light' | 'dark';

const THEME_KEY = 'veridoc_theme';

type ThemeContextValue = {
  /** Mode pilihan pengguna ('system' = ikut sistem). */
  mode: ThemeMode;
  /** Warna efektif setelah mode diterapkan ke skema perangkat. */
  colors: ThemeColors;
  /** true bila warna efektif gelap (untuk StatusBar dkk). */
  isDark: boolean;
  /** Tombol tema app bar: terang <-> gelap (set eksplisit). */
  toggleLightDark: () => void;
  /** Pilihan 3 arah (Terang / Gelap / Ikuti sistem); tersimpan via SecureStore. */
  setThemeMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme(); // 'light' | 'dark' | null
  const [mode, setMode] = useState<ThemeMode>('system');

  // Baca preferensi tersimpan SETELAH render pertama (tidak memblokir).
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const saved = await SecureStore.getItemAsync(THEME_KEY);
        if (alive && (saved === 'light' || saved === 'dark' || saved === 'system')) {
          setMode(saved);
        }
      } catch {
        // storage tak tersedia: pakai sistem
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const applyMode = useCallback((next: ThemeMode) => {
    setMode(next);
    void SecureStore.setItemAsync(THEME_KEY, next).catch(() => {
      // gagal simpan: pilihan tetap berlaku untuk sesi ini
    });
  }, []);

  const isDark = mode === 'dark' || (mode === 'system' && systemScheme === 'dark');
  const colors = isDark ? darkColors : lightColors;

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      colors,
      isDark,
      toggleLightDark: () => applyMode(isDark ? 'light' : 'dark'),
      setThemeMode: applyMode,
    }),
    [mode, colors, isDark, applyMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  // Pertahanan (13.5a-fix2): bila dipakai di luar ThemeProvider, kembalikan
  // palet terang default — TIDAK melempar (tidak memutus render).
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      mode: 'system',
      colors: lightColors,
      isDark: false,
      toggleLightDark: () => {
        // tanpa provider: tidak ada yang bisa diubah
      },
      setThemeMode: () => {
        // tanpa provider: tidak ada yang bisa diubah
      },
    };
  }
  return ctx;
}
