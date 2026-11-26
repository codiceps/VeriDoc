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
 * 13.5-fix2b: penyimpanan dipindah dari React Context ke PENYIMPAN EKSTERNAL
 * (modul + `useSyncExternalStore`) agar cache bisa dikosongkan TANPA remount
 * navigator/gateway. Komponen <AuthCacheReset /> memanggil clear() saat sesi
 * berakhir atau akun berganti. Hasil muat yang tiba sesudah clear() dibuang
 * lewat epoch + requestSeq.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';

import { listMyDocuments, type DocumentSummary } from '@/api/documents';
import { useAuth } from '@/auth/AuthContext';
import { subscribePengajuanRefresh } from '@/notifications/pushEvents';
import { mapApiError } from '@/utils/apiError';

/** Data dianggap segar selama 60 detik; lewat itu, fokus layar memuat ulang. */
export const FRESH_TTL_MS = 60_000;

type LoadMode = 'initial' | 'refresh' | 'silent';

export type MyDocumentsValue = {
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

type StoreState = {
  documents: DocumentSummary[];
  hasLoaded: boolean;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
};

const EMPTY_STATE: StoreState = {
  documents: [],
  hasLoaded: false,
  loading: false,
  refreshing: false,
  error: null,
};

// ---- state eksternal (di luar React) ----
let state: StoreState = EMPTY_STATE;
const listeners = new Set<() => void>();
let epoch = 0;
let requestSeq = 0;
let inFlight = false;
let lastFetchedAt = 0;
let pushSubscribed = false;

function emit(): void {
  for (const listener of listeners) listener();
}

function setState(patch: Partial<StoreState>): void {
  state = { ...state, ...patch };
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  ensurePushSubscription();
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): StoreState {
  return state;
}

/** Langganan event push sekali saja (modul tetap hidup, tidak per-komponen). */
function ensurePushSubscription(): void {
  if (pushSubscribed) return;
  pushSubscribed = true;
  subscribePengajuanRefresh(() => {
    void load('silent');
  });
}

async function load(mode: LoadMode): Promise<void> {
  // Koalesensi: satu permintaan berjalan pada satu waktu (Beranda + Cari
  // yang fokus berdekatan tidak mengunduh dua kali).
  if (inFlight) return;

  inFlight = true;
  const seq = ++requestSeq;
  const myEpoch = epoch;
  if (mode === 'initial') setState({ loading: true });
  if (mode === 'refresh') setState({ refreshing: true });

  try {
    const data = await listMyDocuments();
    if (myEpoch !== epoch || seq !== requestSeq) return;
    lastFetchedAt = Date.now();
    setState({ documents: data.documents, hasLoaded: true, error: null });
  } catch (err) {
    if (myEpoch !== epoch || seq !== requestSeq) return;
    // Muat ulang latar (silent) tidak menimpa tampilan yang sudah terisi;
    // hanya kegagalan muat awal / saat belum ada data yang dilaporkan.
    if (mode !== 'silent' || !state.hasLoaded) {
      setState({ error: mapApiError(err) });
    }
  } finally {
    if (myEpoch === epoch && seq === requestSeq) {
      setState({ loading: false, refreshing: false });
    }
    if (seq === requestSeq) inFlight = false;
  }
}

export function refresh(): Promise<void> {
  return load('refresh');
}

export function ensureFresh(): void {
  if (!state.hasLoaded) {
    void load('initial');
    return;
  }
  if (Date.now() - lastFetchedAt > FRESH_TTL_MS) {
    void load('silent');
  }
}

export function invalidate(): Promise<void> {
  return load('silent');
}

/**
 * Kosongkan cache (logout, sesi berakhir, atau ganti akun). Menaikkan epoch
 * dan requestSeq sehingga hasil muat yang masih terbang tidak mengisi cache.
 */
export function clear(): void {
  epoch += 1;
  requestSeq += 1;
  inFlight = false;
  lastFetchedAt = 0;
  state = EMPTY_STATE;
  emit();
}

export function useMyDocuments(): MyDocumentsValue {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    documents: snapshot.documents,
    hasLoaded: snapshot.hasLoaded,
    loading: snapshot.loading,
    refreshing: snapshot.refreshing,
    error: snapshot.error,
    refresh,
    ensureFresh,
    invalidate,
  };
}

/**
 * Komponen tanpa UI di dalam AuthProvider: kosongkan cache saat sesi berakhir
 * (status menjadi tamu) atau akun berganti (user.id berubah). Tidak memakai
 * setState di efek — hanya memutasi penyimpan eksternal. Perubahan identitas
 * tidak me-remount navigator/gateway.
 */
export function AuthCacheReset(): null {
  const { status, user } = useAuth();
  const userId = user?.id ?? null;
  const prevRef = useRef<{ status: string; userId: string | null } | null>(null);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = { status, userId };
    if (!prev) return; // render pertama: belum ada transisi untuk dibersihkan

    const becameGuest = status === 'unauthenticated' && prev.status !== 'unauthenticated';
    const accountChanged =
      prev.userId !== null && userId !== null && prev.userId !== userId;
    if (becameGuest || accountChanged) clear();
  }, [status, userId]);

  return null;
}
