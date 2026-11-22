/**
 * Registrasi/pembatalan Expo push token (Task 12.1B).
 * - POST /api/device-tokens SELALU dikirim sekali tiap login/bootstrap sukses
 *   (upsert idempoten; kepemilikan token berpindah ke pemanggil bila logout
 *   sebelumnya gagal jaringan).
 * - Cache token di SecureStore HANYA untuk tahu token mana yang di-DELETE saat
 *   logout. Token penuh tidak pernah muncul di log (6 karakter awal + ...).
 * - Error apa pun TIDAK mengubah sesi dan TIDAK memblokir login.
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { registerDeviceToken, removeDeviceToken } from '@/api/deviceTokens';

const TOKEN_CACHE_KEY = 'veridoc_push_token';
/**
 * Channel HIGH untuk heads-up banner (12.1-fix). TANPA properti `sound` —
 * dari kode native (AndroidXNotificationsChannelManager.createSoundUriFrom
 * Arguments): tanpa kunci sound → Settings.System.DEFAULT_NOTIFICATION_URI
 * (suara bawaan sistem); string 'default' justru dibaca sebagai nama FILE
 * kustom → Console Error "Custom sound 'default' not found". Id baru per
 * revisi (pengaturan channel Android tak bisa diubah setelah dibuat);
 * channel lama (pengajuan, pengajuan_v2) dibiarkan.
 */
const CHANNEL_ID = 'pengajuan_v3'; // sama dengan backend (12.1-fix2)

/** Ambil projectId dari konfigurasi (expoConfig extra.eas, fallback easConfig). */
function resolveProjectId(): string | null {
  const fromExtra = Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof fromExtra === 'string' && fromExtra.length > 0) return fromExtra;
  const fromEasConfig = Constants.easConfig?.projectId;
  if (typeof fromEasConfig === 'string' && fromEasConfig.length > 0) return fromEasConfig;
  return null;
}

/** Samarkan token untuk log: 6 karakter awal + '...'. */
function maskToken(token: string): string {
  return token.length <= 6 ? '...' : `${token.slice(0, 6)}...`;
}

/** Channel dibuat SEBELUM meminta izin (android: channel + izin POST_NOTIFICATIONS). */
/** Channel dibuat SEBELUM meminta izin; importance HIGH untuk heads-up. */
async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Notifikasi Pengajuan',
    importance: AndroidImportance.HIGH,
    enableVibrate: true,
    vibrationPattern: [0, 400, 200, 400],
    // TANPA `sound`: suara bawaan sistem (bukan senyap, bukan file kustom).
  });
}

async function readCachedToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_CACHE_KEY);
  } catch {
    return null;
  }
}

async function writeCachedToken(token: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(TOKEN_CACHE_KEY, token);
  } catch {
    // cache gagal: DELETE berikutnya 404 → dianggap sukses di api/deviceTokens
  }
}

export async function clearCachedToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_CACHE_KEY);
  } catch {
    // abaikan
  }
}

/**
 * Daftarkan push token ke backend. Aman dipanggil berulang: selalu POST
 * (upsert idempoten). Mengembalikan token bila terdaftar, null bila tidak
 * (izin ditolak / emulator / tanpa projectId / error jaringan).
 */
export async function registerPushToken(): Promise<string | null> {
  try {
    if (!Device.isDevice) {
      if (__DEV__) console.log('[push] Emulator: registrasi dilewati');
      return null;
    }

    const projectId = resolveProjectId();
    if (!projectId) {
      console.warn('[push] projectId tidak ditemukan: registrasi dilewati');
      return null;
    }

    // 1) Channel dulu, baru izin.
    await ensureChannel();

    // 2) Izin: jangan meminta ulang bila sistem tidak mengizinkan bertanya lagi.
    let settings = await Notifications.getPermissionsAsync();
    if (!settings.granted) {
      if (!settings.canAskAgain) {
        console.log('[push] Izin notifikasi ditolak permanen (canAskAgain=false)');
        return null;
      }
      settings = await Notifications.requestPermissionsAsync();
      if (!settings.granted) {
        console.log('[push] Izin notifikasi ditolak pengguna');
        return null;
      }
    }

    // 3) Ambil Expo push token (hanya di perangkat fisik; lihat Device.isDevice).
    const pushToken = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = pushToken.data;
    if (typeof token !== 'string' || token.length === 0) {
      console.warn('[push] Token kosong dari Expo');
      return null;
    }

    // 4) SELALU kirim POST (upsert idempoten, pemindahan kepemilikan antar akun).
    await registerDeviceToken(token);
    await writeCachedToken(token);
    console.log(`[push] Token terdaftar: ${maskToken(token)}`);
    return token;
  } catch (err) {
    // Error jaringan/server: tertelan, tidak mengubah sesi, tidak memblokir login.
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[push] Registrasi gagal: ${msg}`);
    return null;
  }
}

/**
 * Hapus token dari backend (dipanggil saat logout, sebelum sesi dibersihkan).
 * 404 dianggap sukses (api/deviceTokens). Gagal jaringan: cache DIPERTAHANKAN
 * agar percobaan berikutnya tetap tahu token mana yang harus dihapus.
 */
export async function unregisterPushToken(): Promise<void> {
  try {
    const token = await readCachedToken();
    if (!token) return; // tidak pernah terdaftar
    await removeDeviceToken(token);
    await clearCachedToken();
    console.log(`[push] Token dihapus: ${maskToken(token)}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[push] Penghapusan token gagal (cache dipertahankan): ${msg}`);
  }
}
