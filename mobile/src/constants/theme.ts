/**
 * Tema terpusat VeriDoc Mahasiswa.
 * Nilai diambil dari tampilan yang sudah ada (Task 10.1–10.3) agar tidak ada
 * perubahan visual yang tidak perlu. Tanpa dark mode.
 */

export const colors = {
  background: '#f8fafc',
  surface: '#ffffff',
  border: '#e2e8f0',
  borderStrong: '#cbd5e1',
  text: {
    primary: '#0f172a',
    secondary: '#475569',
    subtle: '#64748b',
    muted: '#94a3b8',
  },
  primary: '#1d4ed8',
  danger: '#b91c1c',
  warning: '#b45309',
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
