import { isAxiosError } from 'axios';
import type { AxiosError } from 'axios';

export const NETWORK_ERROR_MESSAGE = 'Tidak dapat terhubung ke server. Periksa koneksi Anda.';
export const MOBILE_ROLE_ERROR_MESSAGE = 'Akun ini tidak dapat masuk di aplikasi mobile.';
export const GENERIC_ERROR_MESSAGE = 'Terjadi kesalahan. Silakan coba lagi.';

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
