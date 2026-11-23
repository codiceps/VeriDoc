/**
 * Token tema VeriDoc Mahasiswa — palet dari acuan visual (mobil_ui.html):
 * blok `:root` (terang) dan `[data-theme="dark"]` (gelap).
 * `colors` statis = mode terang (kompatibilitas bertahap; 13.5a mengganti
 * hardcode ke token ini).
 */

/** Warna mode terang (dari `:root` acuan). */
type Widen<T> = { -readonly [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };
export type ThemeColors = Widen<typeof lightColors>;
export const lightColors = {
  background: '#f7f7f8',
  surface: '#ffffff',
  surface2: '#fafafa',
  surface3: '#f2f2f4',
  text: {
    primary: '#18181b',
    secondary: '#52525b',
    subtle: '#a1a1aa',
    muted: '#a1a1aa',
  },
  line: '#ececef',
  line2: '#e0e0e4',
  border: '#e2e8f0',
  borderStrong: '#cbd5e1',
  primary: '#4f46e5',
  primarySoft: '#eef2ff',
  ok: '#059669',
  okSoft: '#ecfdf5',
  warn: '#d97706',
  warnSoft: '#fffbeb',
  err: '#dc2626',
  errSoft: '#fef2f2',
  info: '#2563eb',
  infoSoft: '#eff6ff',
  /** Warna solid pengganti gradien avatar (tanpa paket gradien). */
  avatar: '#6366f1',
  onBrand: '#ffffff',
  danger: '#dc2626',
  warning: '#d97706',
  banner: {
    bg: '#fef3c7',
    border: '#f59e0b',
    text: '#92400e',
  },
  log: {
    bg: '#0f172a',
    text: '#e2e8f0',
    time: '#64748b',
    empty: '#94a3b8',
  },
} as const;

/** Warna mode gelap (dari `[data-theme="dark"]` acuan). */
export const darkColors: ThemeColors = {
  background: '#0f0f11',
  surface: '#18181b',
  surface2: '#1f1f23',
  surface3: '#27272a',
  text: {
    primary: '#f4f4f5',
    secondary: '#a1a1aa',
    subtle: '#71717a',
    muted: '#71717a',
  },
  line: '#27272a',
  line2: '#333338',
  border: '#333338',
  borderStrong: '#52525b',
  primary: '#818cf8',
  primarySoft: '#1e1b4b',
  ok: '#34d399',
  okSoft: '#052e22',
  warn: '#fbbf24',
  warnSoft: '#2a1e05',
  err: '#f87171',
  errSoft: '#2a0e0e',
  info: '#60a5fa',
  infoSoft: '#0c1a2e',
  avatar: '#818cf8',
  onBrand: '#ffffff',
  danger: '#f87171',
  warning: '#fbbf24',
  banner: {
    bg: '#2a1e05',
    border: '#fbbf24',
    text: '#fbbf24',
  },
  log: {
    bg: '#18181b',
    text: '#e4e4e7',
    time: '#71717a',
    empty: '#71717a',
  },
} as const;

/** Tipe warna yang dipakai ThemeProvider. */

/** Warna legacy = terang (dipakai komponen yang belum diberi hook tema). */
export const colors: ThemeColors = lightColors;

export const spacing = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  xxl: 20,
  xxxl: 24,
  xl6: 48,
} as const;

export const radius = {
  sm: 8,
  md: 10,
} as const;

export const typography = {
  heading: { fontSize: 22, fontWeight: '800' as const },
  title: { fontSize: 20, fontWeight: '800' as const },
  sectionTitle: { fontSize: 18, fontWeight: '800' as const },
  body: { fontSize: 14 },
  small: { fontSize: 13 },
  caption: { fontSize: 12 },
  hint: { fontSize: 11 },
} as const;
