const rawBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

/**
 * Base URL backend VeriDoc. Nilai diambil dari EXPO_PUBLIC_API_URL (.env lokal).
 * Contoh:
 *  - emulator Android: http://10.0.2.2:3001/api
 *  - HP fisik (Expo Go): http://<IP-LAN-laptop>:3001/api
 */
export const API_BASE_URL = rawBaseUrl ? rawBaseUrl.replace(/\/+$/, '') : '';

export const API_URL_MISSING_MESSAGE =
  'EXPO_PUBLIC_API_URL belum diisi. Salin .env.example menjadi .env lalu sesuaikan host backend.';

export function isApiUrlConfigured(): boolean {
  return API_BASE_URL.length > 0;
}
