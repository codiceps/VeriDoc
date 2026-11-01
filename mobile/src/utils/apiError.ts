import { isAxiosError } from 'axios';
import type { AxiosError } from 'axios';

export const NETWORK_ERROR_MESSAGE = 'Tidak dapat terhubung ke server. Periksa koneksi Anda.';
export const MOBILE_ROLE_ERROR_MESSAGE = 'Akun ini tidak dapat masuk di aplikasi mobile.';
export const GENERIC_ERROR_MESSAGE = 'Terjadi kesalahan. Silakan coba lagi.';

// Pesan untuk mapApiError (di luar kasus login).
export const SESSION_EXPIRED_MESSAGE = 'Sesi Anda telah berakhir. Silakan masuk kembali.';
export const FORBIDDEN_MESSAGE = 'Anda tidak memiliki izin untuk aksi ini.';
export const NOT_FOUND_MESSAGE = 'Data tidak ditemukan.';
export const INVALID_DATA_MESSAGE = 'Data yang dikirim tidak valid.';
export const SERVER_ERROR_MESSAGE = 'Server sedang bermasalah. Coba lagi nanti.';
/** Batas panjang pesan server yang boleh ditampilkan langsung. */
const SERVER_MESSAGE_MAX_LENGTH = 120;

export function isApiError(error: unknown): error is AxiosError {
  return isAxiosError(error);
}

export function getErrorStatus(error: unknown): number | undefined {
  return isApiError(error) ? error.response?.status : undefined;
}

/** Server menjawab dan menolak sesi (bukan masalah jaringan). */
export function isServerRejection(error: unknown): boolean {
  const status = getErrorStatus(error);
  return status === 401 || status === 403;
}

/**
 * Tidak ada respons dari server: jaringan mati, DNS gagal, koneksi ditolak,
 * timeout (ECONNABORTED/ETIMEDOUT), dsb. Token TIDAK boleh dihapus untuk kasus ini.
 */
export function isNetworkError(error: unknown): boolean {
  if (!isApiError(error)) return false;
  return !error.response;
}

function getServerMessage(error: unknown): string | null {
  if (!isApiError(error)) return null;
  const message = (error.response?.data as { message?: unknown } | undefined)?.message;
  if (typeof message !== 'string') return null;
  const trimmed = message.trim();
  if (trimmed.length === 0 || trimmed.length > SERVER_MESSAGE_MAX_LENGTH) return null;
  return trimmed;
}

/**
 * Pemetaan error API ke pesan Indonesia untuk seluruh layar (di luar login),
 * tanpa stack trace maupun pesan mentah axios ("Request failed with status code ...").
 */
export function mapApiError(error: unknown): string {
  if (isNetworkError(error)) {
    return NETWORK_ERROR_MESSAGE;
  }

  const status = getErrorStatus(error);

  if (status === 401) {
    return SESSION_EXPIRED_MESSAGE;
  }

  if (status === 403) {
    return getServerMessage(error) ?? FORBIDDEN_MESSAGE;
  }

  if (status === 404) {
    return NOT_FOUND_MESSAGE;
  }

  if (status === 400 || status === 422) {
    return getServerMessage(error) ?? INVALID_DATA_MESSAGE;
  }

  if (status !== undefined && status >= 500) {
    return SERVER_ERROR_MESSAGE;
  }

  return GENERIC_ERROR_MESSAGE;
}

/** Pesan error login (Bahasa Indonesia, tanpa stack trace / pesan mentah server). */
export function mapLoginError(error: unknown): string {
  if (isNetworkError(error)) {
    return NETWORK_ERROR_MESSAGE;
  }

  const status = getErrorStatus(error);

  if (status === 401) {
    return 'Email atau password salah';
  }

  if (status === 403) {
    const message = isApiError(error) ? (error.response?.data as { message?: unknown } | undefined)?.message : undefined;
    if (typeof message === 'string' && message.trim().length > 0) {
      return message;
    }
    return MOBILE_ROLE_ERROR_MESSAGE;
  }

  if (status === 429) {
    return 'Terlalu banyak percobaan. Coba lagi sebentar.';
  }

  return GENERIC_ERROR_MESSAGE;
}
