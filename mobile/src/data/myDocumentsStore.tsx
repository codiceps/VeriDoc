/**
 * Penyimpanan bersama daftar pengajuan milik mahasiswa (Task 13.5-fix2).
 *
 * Beranda dan Cari memakai SATU sumber data ini, sehingga `listMyDocuments()`
 * tanpa parameter (daftar penuh, tanpa paginasi) hanya dipanggil sekali dan
 * dipakai ulang lintas tab. Riwayat (pengajuan/index.tsx) TETAP berpaginasi
 * dan tidak memakai modul ini.
 *
 * Muat ulang hanya saat:
 *  - tarik-ke-bawah (refresh),
 *  - event push (subscribePengajuanRefresh),
 *  - pengajuan baru terkirim (invalidate),
 *  - data lebih tua dari 60 detik saat layar fokus (ensureFresh).
 * BUKAN setiap kali layar fokus.
 *
 * Cache dikosongkan saat sesi berakhir tanpa mengubah src/auth/: provider
 * di-remount lewat `key={status}` auth di src/app/_layout.tsx saat resetToGuest.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { listMyDocuments, type DocumentSummary } from '@/api/documents';
import { subscribePengajuanRefresh } from '@/notifications/pushEvents';
import { mapApiError } from '@/utils/apiError';

/** Data dianggap segar selama 60 detik; lewat itu, fokus layar memuat ulang. */
export const FRESH_TTL_MS = 60_000;

type LoadMode = 'initial' | 'refresh' | 'silent';

type MyDocumentsValue = {
  documents: DocumentSummary[];
  hasLoaded: boolean;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  /** Tarik-ke-bawah: paksa muat ulang. */
  refresh: () => Promise<void>;
  /** Fokus layar: muat hanya bila belum ada atau data lebih tua dari TTL. */
  ensureFresh: () => void;
  /** Setelah pengajuan baru terkirim: paksa muat ulang. */
  invalidate: () => Promise<void>;
};

const MyDocumentsContext = createContext<MyDocumentsValue | null>(null);

export function MyDocumentsProvider({ children }: { children: ReactNode }) {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const inFlightRef = useRef(false);
  const hasLoadedRef = useRef(false);
  const lastFetchedAtRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async (mode: LoadMode) => {
    // Koalesensi: satu permintaan berjalan pada satu waktu (Beranda + Cari
    // yang fokus berdekatan tidak mengunduh dua kali).
    if (inFlightRef.current) return;

    inFlightRef.current = true;
    const seq = ++requestSeqRef.current;
    if (mode === 'initial') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);

    try {
      const data = await listMyDocuments();
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
      setDocuments(data.documents);
      setHasLoaded(true);
      hasLoadedRef.current = true;
      lastFetchedAtRef.current = Date.now();
      setError(null);
    } catch (err) {
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
      // Muat ulang latar (silent) tidak menimpa tampilan yang sudah terisi;
      // hanya kegagalan muat awal / saat belum ada data yang dilaporkan.
      if (mode !== 'silent' || !hasLoadedRef.current) {
        setError(mapApiError(err));
      }
    } finally {
      if (mountedRef.current && seq === requestSeqRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
      inFlightRef.current = false;
    }
  }, []);

  const refresh = useCallback(() => load('refresh'), [load]);

  const invalidate = useCallback(() => load('silent'), [load]);

  const ensureFresh = useCallback(() => {
    if (!hasLoadedRef.current) {
      void load('initial');
      return;
    }
    if (Date.now() - lastFetchedAtRef.current > FRESH_TTL_MS) {
      void load('silent');
    }
  }, [load]);

  // Event push foreground → muat ulang daftar penuh.
  useEffect(() => {
    const unsub = subscribePengajuanRefresh(() => {
      void load('silent');
    });
    return unsub;
  }, [load]);

  // Sesi berakhir (logout / ditolak server) → provider di-remount lewat
  // perubahan `key` dari status auth di src/app/_layout.tsx, sehingga cache
  // ini kosong kembali tanpa setState di efek dan tanpa mengubah src/auth/.

  const value = useMemo<MyDocumentsValue>(
    () => ({
      documents,
      hasLoaded,
      loading,
      refreshing,
      error,
      refresh,
      ensureFresh,
      invalidate,
    }),
    [documents, hasLoaded, loading, refreshing, error, refresh, ensureFresh, invalidate],
  );

  return <MyDocumentsContext.Provider value={value}>{children}</MyDocumentsContext.Provider>;
}

export function useMyDocuments(): MyDocumentsValue {
  const ctx = useContext(MyDocumentsContext);
  if (!ctx) {
    throw new Error('useMyDocuments harus dipakai di dalam MyDocumentsProvider');
  }
  return ctx;
}
