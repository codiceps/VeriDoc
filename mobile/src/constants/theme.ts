/**
 * Token tema VeriDoc Mahasiswa — palet Sage / Olive (Matcha) dari acuan visual
 * (`matcha_ui.html`): blok `:root` (terang) dan `[data-theme="dark"]` (gelap).
 * `colors` statis = mode terang.
 */

/** Warna mode terang (dari `:root` matcha_ui.html). */
type Widen<T> = { -readonly [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };
export type ThemeColors = Widen<typeof lightColors>;
export const lightColors = {
  background: '#f8f5ed',
  surface: '#fffdf8',
  surface2: '#faf3e9',
  surface3: '#f1ecdf',
  text: {
    primary: '#30452b',
    secondary: '#72745f',
    subtle: '#9b9d87',
    muted: '#9b9d87',
  },
  line: '#e7e7d7',
  line2: '#d6d6c2',
  border: '#e7e7d7',
  borderStrong: '#d6d6c2',
  primary: '#596f2b',
  primarySoft: '#edf0db',
  primaryDeep: '#3e5a2e',
  ok: '#3a7d52',
  okSoft: '#e7f2ec',
  warn: '#b8780a',
  warnSoft: '#fdf3e2',
  err: '#c94e3b',
  errSoft: '#fbe9e5',
  info: '#4878a8',
  infoSoft: '#e9eff6',
  /** Warna solid pengganti gradien avatar/FAB (#596f2b → #3e5a2e). */
  avatar: '#4b642c',
  onBrand: '#fffdf3',
  danger: '#c94e3b',
  warning: '#b8780a',
  banner: {
    bg: '#fdf3e2',
    border: '#b8780a',
    text: '#8a5907',
  },
  log: {
    bg: '#19221b',
    text: '#eef1df',
    time: '#7d8570',
    empty: '#9b9d87',
  },
} as const;

/** Warna mode gelap (dari `[data-theme="dark"]` matcha_ui.html). */
export const darkColors: ThemeColors = {
  background: '#19221b',
  surface: '#222e23',
  surface2: '#2b3a2a',
  surface3: '#303d2f',
  text: {
    primary: '#eef1df',
    secondary: '#b3b9a1',
    subtle: '#7d8570',
    muted: '#7d8570',
  },
  line: '#3c4735',
  line2: '#4d5a45',
  border: '#3c4735',
  borderStrong: '#4d5a45',
  primary: '#c1d783',
  primarySoft: '#354126',
  primaryDeep: '#6b8f3a',
  ok: '#6dbd88',
  okSoft: '#0e2818',
  warn: '#dba741',
  warnSoft: '#2a1d06',
  err: '#e07560',
  errSoft: '#2b120c',
  info: '#7aa8d0',
  infoSoft: '#0e1e30',
  avatar: '#8eb156',
  onBrand: '#19221b',
  danger: '#e07560',
  warning: '#dba741',
  banner: {
    bg: '#2a1d06',
    border: '#dba741',
    text: '#dba741',
  },
  log: {
    bg: '#19221b',
    text: '#eef1df',
    time: '#7d8570',
    empty: '#7d8570',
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
