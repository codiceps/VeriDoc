/**
 * Panggilan API token perangkat (Task 12.1B). Kontrak backend:
 * POST /api/device-tokens { token, platform: "android" } — upsert by token,
 * kepemilikan berpindah ke pemanggil (deviceTokenController.register).
 * DELETE /api/device-tokens { token } — 404 (tidak ditemukan) dianggap sukses.
 */
import { AxiosError } from 'axios';

import { client } from '@/api/client';

export async function registerDeviceToken(token: string): Promise<void> {
  await client.post('/device-tokens', { token, platform: 'android' });
}

export async function removeDeviceToken(token: string): Promise<void> {
  try {
    await client.delete('/device-tokens', { data: { token } });
  } catch (err) {
    // 404 = token memang tidak ada di backend → sudah sesuai tujuan, sukses.
    const axiosErr = err as AxiosError;
    if (axiosErr?.response?.status === 404) return;
    throw err;
  }
}
