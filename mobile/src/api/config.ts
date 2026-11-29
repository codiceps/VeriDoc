/**
 * Sumber alamat backend yang DAPAT DIUBAH saat runtime (Task 13.7).
 *
 * - Bawaan build: process.env.EXPO_PUBLIC_API_URL (di-inline Expo saat build).
 * - Pengaturan manual: SecureStore key `veridoc_api_url` (bertahan saat APK
 *   diperbarui karena SecureStore tidak dibersihkan oleh update APK).
 *
 * Semua pemakai runtime (client, verifyPublic, dev) WAJIB lewat resolver di
 * sini — jangan membaca API_BASE_URL/@/constants/config secara statis.
 */
import axios, { type AxiosError } from 'axios';
import * as SecureStore from 'expo-secure-store';

const RAW_BUILD_URL = process.env.EXPO_PUBLIC_API_URL?.trim() ?? '';

/** Bawaan build (slash akhir dibuang). Boleh string kosong bila env tidak diisi. */
export const BUILD_DEFAULT_API_URL = RAW_BUILD_URL ? RAW_BUILD_URL.replace(/\/+$/, '') : '';

export const API_URL_KEY = 'veridoc_api_url';

export const API_URL_MISSING_MESSAGE =
  'Alamat server belum diisi. Buka "Pengaturan server" untuk mengaturnya.';

export type ApiUrlSource = 'build' | 'manual';

export type NormalizeResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

const SCHEME_RE = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\//;
const HOST_RE = /^[a-zA-Z0-9.-]+$/;
const INVALID_CHARS_RE = /[\s<>{}|\\^`"']/;
const PRIVATE_IPV4_RE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

function isLocalHost(host: string): boolean {
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '10.0.2.2' || // emulator Android
    PRIVATE_IPV4_RE.test(host)
  );
}

/** True bila alamat menunjuk ke localhost atau IP privat (untuk peringatan). */
export function isLocalApiUrl(value: string): boolean {
  const match = value.match(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/([^/?#:]+)/);
  return match ? isLocalHost(match[1]) : false;
}

/**
 * Normalisasi + validasi alamat server.
 * - trim; tambah `http://` bila tanpa skema
 * - hanya http/https
 * - https boleh untuk host mana pun
 * - http HANYA untuk localhost / IP privat (10.x, 192.168.x, 172.16-31.x)
 * - buang slash akhir; tambah `/api` bila path kosong
 */
export function normalizeApiUrl(input: string): NormalizeResult {
  const raw = (input ?? '').trim();
  if (!raw) return { ok: false, error: 'Alamat server wajib diisi.' };
  if (INVALID_CHARS_RE.test(raw)) {
    return { ok: false, error: 'Alamat mengandung karakter yang tidak valid.' };
  }

  const withScheme = SCHEME_RE.test(raw) ? raw : `http://${raw}`;
  const schemeMatch = withScheme.match(SCHEME_RE);
  if (!schemeMatch) {
    return { ok: false, error: 'Alamat tidak valid. Contoh: http://10.1.2.3:3001/api' };
  }
  const scheme = schemeMatch[1].toLowerCase();
  if (scheme !== 'http' && scheme !== 'https') {
    return { ok: false, error: 'Hanya alamat http atau https yang didukung.' };
  }

  const rest = withScheme.slice(schemeMatch[0].length);
  const slash = rest.search(/[/?#]/);
  const authority = slash === -1 ? rest : rest.slice(0, slash);
  let path = slash === -1 ? '' : rest.slice(slash);
  path = path.split(/[?#]/)[0];

  const colon = authority.lastIndexOf(':');
  const host = colon === -1 ? authority : authority.slice(0, colon);
  const portPart = colon === -1 ? '' : authority.slice(colon + 1);

  if (!host || !HOST_RE.test(host)) {
    return { ok: false, error: 'Nama host tidak valid.' };
  }
  if (portPart && !/^\d{1,5}$/.test(portPart)) {
    return { ok: false, error: 'Port tidak valid.' };
  }
  if (portPart && (Number(portPart) < 1 || Number(portPart) > 65535)) {
    return { ok: false, error: 'Port harus antara 1 dan 65535.' };
  }

  if (scheme === 'http' && !isLocalHost(host)) {
    return {
      ok: false,
      error:
        'Alamat http hanya diizinkan untuk localhost atau jaringan lokal. Gunakan https untuk server publik.',
    };
  }

  let cleanPath = path.replace(/\/+$/, '');
  if (!cleanPath) cleanPath = '/api';

  const port = portPart ? `:${portPart}` : '';
  return { ok: true, value: `${scheme}://${host}${port}${cleanPath}` };
}

// ---- status modul (dimuat sekali) ----
let activeApiUrl = BUILD_DEFAULT_API_URL;
let urlSource: ApiUrlSource = 'build';
let loaded = false;
let loadPromise: Promise<void> | null = null;

export function getApiBaseUrl(): string {
  return activeApiUrl;
}

export function getApiUrlSource(): ApiUrlSource {
  return urlSource;
}

export function isApiUrlConfigured(): boolean {
  return activeApiUrl.length > 0;
}

/** Muat nilai tersimpan SEKALI (single-flight). Gagal baca → bawaan build. */
export function loadApiUrl(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const stored = await SecureStore.getItemAsync(API_URL_KEY);
      if (stored) {
        const norm = normalizeApiUrl(stored);
        if (norm.ok) {
          activeApiUrl = norm.value;
          urlSource = 'manual';
        } else {
          // nilai tersimpan rusak → buang, pakai bawaan
          await SecureStore.deleteItemAsync(API_URL_KEY).catch(() => {});
        }
      }
    } catch {
      // fallback ke bawaan build
    } finally {
      loaded = true;
      loadPromise = null;
    }
  })();

  return loadPromise;
}

/** Simpan alamat manual. Tidak mengurus token — pemanggil yang menghapus token. */
export async function saveApiUrl(input: string): Promise<NormalizeResult> {
  const norm = normalizeApiUrl(input);
  if (!norm.ok) return norm;

  await SecureStore.setItemAsync(API_URL_KEY, norm.value);
  activeApiUrl = norm.value;
  urlSource = 'manual';
  loaded = true;
  return norm;
}

/** Kembalikan ke bawaan build. Tidak mengurus token. */
export async function resetApiUrl(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(API_URL_KEY);
  } catch {
    // abaikan: tidak ada nilai tersimpan / storage tidak tersedia
  }
  activeApiUrl = BUILD_DEFAULT_API_URL;
  urlSource = 'build';
  loaded = true;
}

/**
 * Tes koneksi TANPA Authorization dan TANPA mengirim token apa pun.
 * GET {base}/health, timeout 8 detik (Task 13.7 butir 5).
 */
export async function testApiConnection(
  input: string,
): Promise<{ ok: boolean; message: string }> {
  const norm = normalizeApiUrl(input);
  if (!norm.ok) return { ok: false, message: norm.error };

  try {
    const response = await axios.get(`${norm.value}/health`, {
      timeout: 8000,
      headers: { 'X-Client-Type': 'mobile' },
      // Terhubung bila server menjawab (termasuk 4xx); hanya jaringan/timeout yang gagal.
      validateStatus: () => true,
    });
    if (response.status >= 200 && response.status < 500) {
      return { ok: true, message: 'Terhubung' };
    }
    return { ok: false, message: `Gagal (kode ${response.status})` };
  } catch (err) {
    const code = (err as AxiosError)?.code;
    if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
      return { ok: false, message: 'Gagal: waktu tunggu habis' };
    }
    return { ok: false, message: 'Gagal: tidak dapat terhubung' };
  }
}
