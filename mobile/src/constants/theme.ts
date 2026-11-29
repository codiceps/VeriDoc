/**
 * Token tema VeriDoc Mahasiswa — palet Sky Blue (terang & gelap)
 * beserta token font Plus Jakarta Sans.
 */

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

/** Warna mode terang (Sky Blue). */
type Widen<T> = { -readonly [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };
export type ThemeColors = Widen<typeof lightColors>;
export const lightColors = {
  background: '#f2f9ff',
  surface: '#ffffff',
  surface2: '#e8f4fe',
  surface3: '#dff0fe',
  text: {
    primary: '#0c2340',
    secondary: '#456282',
    subtle: '#7a95b3',
    muted: '#7a95b3',
  },
  line: '#d6e9fa',
  line2: '#b8dbf7',
  border: '#d6e9fa',
  borderStrong: '#b8dbf7',
  primary: '#0b7ef5',
  primarySoft: '#e0f1fe',
  primaryDeep: '#0369a1',
  ok: '#059669',
  okSoft: '#ecfdf5',
  warn: '#d97706',
  warnSoft: '#fffbeb',
  err: '#dc2626',
  errSoft: '#fef2f2',
  info: '#0284c7',
  infoSoft: '#e0f2fe',
  /** Warna utama avatar & tombol Scan QR. */
  avatar: '#0b7ef5',
  onBrand: '#ffffff',
  danger: '#dc2626',
  warning: '#d97706',
  banner: {
    bg: '#fffbeb',
    border: '#f59e0b',
    text: '#92400e',
  },
  log: {
    bg: '#0b1626',
    text: '#e6f2ff',
    time: '#6989ab',
    empty: '#7a95b3',
  },
} as const;

/** Warna mode gelap (Sky Blue Dark). */
export const darkColors: ThemeColors = {
  background: '#0b1626',
  surface: '#112036',
  surface2: '#172b47',
  surface3: '#1d3659',
  text: {
    primary: '#edf6ff',
    secondary: '#9ec0e0',
    subtle: '#6989ab',
    muted: '#6989ab',
  },
  line: '#1f3754',
  line2: '#2d4e75',
  border: '#1f3754',
  borderStrong: '#2d4e75',
  primary: '#38bdf8',
  primarySoft: '#10314d',
  primaryDeep: '#0284c7',
  ok: '#34d399',
  okSoft: '#062c22',
  warn: '#fbbf24',
  warnSoft: '#2c1f06',
  err: '#f87171',
  errSoft: '#2e1116',
  info: '#38bdf8',
  infoSoft: '#0c2942',
  avatar: '#38bdf8',
  onBrand: '#061a2e',
  danger: '#f87171',
  warning: '#fbbf24',
  banner: {
    bg: '#2c1f06',
    border: '#fbbf24',
    text: '#fbbf24',
  },
  log: {
    bg: '#0b1626',
    text: '#e6f2ff',
    time: '#6989ab',
    empty: '#6989ab',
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
  heading: { fontSize: 22, fontFamily: fonts.extrabold },
  title: { fontSize: 20, fontFamily: fonts.extrabold },
  sectionTitle: { fontSize: 18, fontFamily: fonts.bold },
  body: { fontSize: 14, fontFamily: fonts.regular },
  small: { fontSize: 13, fontFamily: fonts.regular },
  caption: { fontSize: 12, fontFamily: fonts.medium },
  hint: { fontSize: 11, fontFamily: fonts.regular },
} as const;
