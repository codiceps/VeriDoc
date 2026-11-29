import axios, { AxiosError, InternalAxiosRequestConfig, create as createAxiosInstance } from 'axios';

import { getApiBaseUrl, loadApiUrl } from '@/api/config';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setAccessToken,
} from '@/auth/tokenStorage';
import { redactTokensInText } from '@/utils/redact';
import { isServerRejection } from '@/utils/apiError';

type RetriableConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
  _authTokenUsed?: string | null;
  /**
   * Factory FormData (Task 11.1): dipakai untuk MEMBANGUN ULANG body sebelum
   * retry. FormData di React Native tidak menjamin bisa di-stream dua kali,
   * jadi request multipart memasok fungsi pembuat body yang sama.
   */
  _formDataFactory?: () => unknown;
};

/** Endpoint yang TIDAK boleh memicu refresh-retry: login & refresh itu sendiri. */
const NO_REFRESH_PATHS = ['/auth/login', '/auth/refresh'];

let refreshCallCount = 0;
let refreshPromise: Promise<string> | null = null;
let sessionExpiredHandler: (() => void) | null = null;
let debugLogger: ((line: string) => void) | null = null;

export function getRefreshCallCount(): number {
  return refreshCallCount;
}

export function resetRefreshCallCount(): void {
  refreshCallCount = 0;
}

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

export function setDebugLogger(logger: ((line: string) => void) | null): void {
  debugLogger = logger;
}

function log(line: string): void {
  debugLogger?.(redactTokensInText(line));
}

function isNoRefreshPath(url?: string): boolean {
  if (!url) return false;
  return NO_REFRESH_PATHS.some((path) => url.endsWith(path));
}

export const client = createAxiosInstance({
  baseURL: getApiBaseUrl(),
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
    'X-Client-Type': 'mobile',
  },
});

client.interceptors.request.use(async (config) => {
  // Muat alamat tersimpan SEKALI sebelum request pertama, lalu pakai alamat aktif.
  await loadApiUrl();
  config.baseURL = getApiBaseUrl();
  log(`→ ${(config.method || 'get').toUpperCase()} ${config.url}`);
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  (config as RetriableConfig)._authTokenUsed = token;
  return config;
});

/**
 * Single-flight: semua pemanggil bersamaan menunggu promise yang sama, jadi
 * hanya ada satu request POST /auth/refresh meski banyak request kena 401.
 */
export async function refreshAccessToken(): Promise<string> {
  if (refreshPromise) {
    log('↻ refresh sedang berjalan, menunggu promise yang sama');
    return refreshPromise;
  }

  refreshPromise = (async () => {
    refreshCallCount += 1;
    const callNo = refreshCallCount;
    log(`↻ refresh #${callNo} dimulai`);

    const refreshToken = await getRefreshToken();
    if (!refreshToken) {
      await clearTokens();
      sessionExpiredHandler?.();
      throw new Error('Refresh token tidak tersedia, sesi berakhir');
    }

    try {
      await loadApiUrl();
      const response = await axios.post(
        `${getApiBaseUrl()}/auth/refresh`,
        { refreshToken },
        {
          timeout: 20000,
          headers: {
            'Content-Type': 'application/json',
            'X-Client-Type': 'mobile',
          },
        },
      );

      const nextAccessToken: string | undefined = response.data?.data?.accessToken;
      if (!nextAccessToken) {
        throw new Error('Respons refresh tidak berisi accessToken');
      }

      setAccessToken(nextAccessToken);
      log(`↻ refresh #${callNo} sukses (access token baru disimpan di memori)`);
      return nextAccessToken;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'gagal';
      log(`↻ refresh #${callNo} gagal: ${message}`);

      // Token hanya dihapus bila server menolak sesi (401/403). Kegagalan jaringan
      // (tanpa respons, timeout) tidak boleh menghapus refresh token yang valid.
      if (isServerRejection(err)) {
        await clearTokens();
        sessionExpiredHandler?.();
      } else {
        log(`↻ refresh #${callNo}: bukan penolakan server, token dipertahankan`);
      }
      throw err;
    }
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

client.interceptors.response.use(
  (response) => {
    log(`← ${response.status} ${response.config.url}`);
    return response;
  },
  async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined;
    const status = error.response?.status;
    log(`← ${status ?? 'ERR'} ${config?.url ?? '?'}`);

    const shouldRefresh = !!config && status === 401 && !config._retry && !isNoRefreshPath(config.url);
    if (!shouldRefresh) {
      return Promise.reject(error);
    }

    config._retry = true;

    // Body multipart dibangun ulang dari factory bila tersedia; request JSON
    // biasa tidak memakai factory dan langsung memakai body yang ada.
    if (config._formDataFactory) {
      config.data = config._formDataFactory();
    }

    // Request paralel bisa menerima 401 setelah request lain selesai refresh.
    // Kalau access token di memori sudah berubah sejak request ini dikirim,
    // cukup retry dengan token baru tanpa memicu refresh tambahan.
    // `_authTokenUsed` boleh null (request dikirim tanpa access token), jadi jangan
    // memakai cek truthiness: yang penting token saat ini sudah berbeda.
    const currentToken = getAccessToken();
    if (currentToken && config._authTokenUsed !== currentToken) {
      log(`↻ ${config.method?.toUpperCase()} ${config.url}: access token sudah diperbarui, retry tanpa refresh tambahan`);
      config.headers.Authorization = `Bearer ${currentToken}`;
      return client.request(config);
    }

    log(`↻ ${config.method?.toUpperCase()} ${config.url} kena 401, mencoba refresh lalu retry sekali`);

    try {
      const token = await refreshAccessToken();
      config.headers.Authorization = `Bearer ${token}`;
      return client.request(config);
    } catch {
      // refresh gagal: teruskan error 401 asli ke pemanggil
      return Promise.reject(error);
    }
  },
);
